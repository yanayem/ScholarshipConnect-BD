import requests
import os
import re
from rest_framework import viewsets, permissions, status, filters, serializers
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.throttling import UserRateThrottle
from drf_spectacular.utils import extend_schema, extend_schema_view, inline_serializer, OpenApiParameter
from django.db.models import Q
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from django.core.cache import cache
from django.apps import apps
from .models import Scholarship, SubmissionDecision
from .rewards import check_unique, adjust_points, AWARD, PENALTY
from django.db import transaction, IntegrityError
from .serializers import ScholarshipSerializer
from accounts.models import Profile
from notifications.utils import send_notification
from collections import Counter

# Throttling class for sensitive actions
class SensitiveActionThrottle(UserRateThrottle):
    scope = 'sensitive'

# NLP dependencies with robust fallback
try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
    SKLEARN_AVAILABLE = True
except (ImportError, ModuleNotFoundError):
    TfidfVectorizer = None
    cosine_similarity = None
    SKLEARN_AVAILABLE = False

class IsAdminOrOwner(permissions.BasePermission):
    """
    Custom permission to only allow owners of an object or staff to edit it.
    """
    def __init__(self):
        super(IsAdminOrOwner, self).__init__()

    def has_permission(self, request, view):
        return request.method in permissions.SAFE_METHODS or request.user.is_authenticated

    def has_object_permission(self, request, view, obj):
        # Read permissions are allowed to any request
        if request.method in permissions.SAFE_METHODS:
            return True

        # Write permissions are only allowed to the submitter or staff
        return (request.user and request.user.is_authenticated) and (
            request.user.is_staff or (obj.status == "pending" and obj.submitted_by == request.user)
        )

@extend_schema_view(
    list=extend_schema(summary="List Scholarships", tags=["Scholarships"]),
    retrieve=extend_schema(summary="Retrieve Scholarship Details", tags=["Scholarships"]),
    create=extend_schema(summary="Submit New Scholarship", tags=["Scholarships"]),
    update=extend_schema(summary="Update Scholarship", tags=["Scholarships"]),
    partial_update=extend_schema(summary="Partially Update Scholarship", tags=["Scholarships"]),
    destroy=extend_schema(summary="Delete Scholarship", tags=["Scholarships"]),
)
@method_decorator(csrf_exempt, name='dispatch')
class ScholarshipViewSet(viewsets.ModelViewSet):
    queryset = Scholarship.objects.all()
    serializer_class = ScholarshipSerializer
    permission_classes = [IsAdminOrOwner]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'provider']
    ordering_fields = ['created_at', 'deadline', 'min_cgpa']
    ordering = ['-created_at']

    def list(self, request, *args, **kwargs):
        # Optimization: Prefetch saved status for authenticated users
        response = super(ScholarshipViewSet, self).list(request, *args, **kwargs)
        return response

    def get_serializer_context(self):
        context = super(ScholarshipViewSet, self).get_serializer_context()
        user = self.request.user
        if user and user.is_authenticated:
            # Fetch all saved scholarship IDs for this user at once
            SavedScholarship = apps.get_model('applications', 'SavedScholarship')
            saved_scholarships = SavedScholarship.objects.filter(user=user).values_list('scholarship_id', 'id')
            context['saved_dict'] = {s_id: save_id for s_id, save_id in saved_scholarships}
        return context

    def get_queryset(self):
        user = self.request.user
        status_param = self.request.query_params.get('status')
        country_param = self.request.query_params.get('country')
        level_param = self.request.query_params.get('level')
        category_param = self.request.query_params.get('category')
        min_cgpa_param = self.request.query_params.get('min_cgpa')
        min_ielts_param = self.request.query_params.get('min_ielts')
        nlp_query = self.request.query_params.get('nlp') or self.request.query_params.get('smart_search')
        
        queryset = Scholarship.objects.all()
        
        if self.action == 'list':
            if user and user.is_authenticated:
                if user.is_staff:
                    if status_param:
                        queryset = queryset.filter(status=status_param)
                    else:
                        queryset = queryset.exclude(status='rejected')
                else:
                    # Regular users only see active (admin-approved) scholarships
                    queryset = queryset.filter(status='active')
            else:
                queryset = queryset.filter(status='active')

            if country_param and country_param.lower() != 'all':
                queryset = queryset.filter(country__icontains=country_param)

            if level_param and level_param.lower() != 'all':
                queryset = queryset.filter(level__icontains=level_param)

            # Module 4: Category Filter (e.g. Undergraduate, Postgraduate, Ph.D., Postdoc)
            if category_param and category_param.lower() != 'all':
                cat_lower = category_param.strip().lower()
                # Map UI filter values to actual DB terms found in both
                # 'category' and 'level' fields
                synonyms = [cat_lower]
                if 'postgraduate' in cat_lower or 'master' in cat_lower:
                    synonyms.extend(['master', "master's", 'masters', 'postgraduate', 'ms', 'msc'])
                elif 'undergraduate' in cat_lower or 'bachelor' in cat_lower:
                    synonyms.extend(['undergrad', 'undergraduate', 'bachelor', 'bachelors'])
                elif 'phd' in cat_lower or 'ph.d' in cat_lower or 'doctor' in cat_lower:
                    synonyms.extend(['phd', 'ph.d', 'doctoral', 'doctorate', 'research student'])
                elif 'postdoc' in cat_lower:
                    synonyms.extend(['postdoc', 'postdoctoral', 'post-doctoral'])

                from django.db.models import Q
                cat_filter = Q()
                for term in set(synonyms):
                    cat_filter |= Q(category__icontains=term) | Q(level__icontains=term)
                queryset = queryset.filter(cat_filter)

            # Module 4: Min CGPA Filter (0.00 <= min_cgpa <= 4.00)
            if min_cgpa_param is not None and min_cgpa_param != '':
                try:
                    cgpa_val = float(min_cgpa_param)
                    if cgpa_val > 4.00 or cgpa_val < 0.00:
                        # IEC4-2: Out-of-bounds float -> returns empty queryset
                        queryset = queryset.none()
                    else:
                        # Note: Djongo has known serialization issues with DecimalField comparisons in MongoDB queries.
                        # We evaluate eligible IDs safely in Python.
                        matched_ids = [
                            s.id for s in queryset
                            if s.min_cgpa is None or float(s.min_cgpa) <= cgpa_val
                        ]
                        queryset = queryset.filter(id__in=matched_ids)
                except (ValueError, TypeError):
                    from rest_framework.exceptions import ValidationError
                    # IEC4-3: Non-numeric CGPA -> HTTP 400 Bad Request
                    raise ValidationError({'min_cgpa': ['Enter a number.']})

            # IELTS Filter (0.0 <= min_ielts <= 9.0)
            if min_ielts_param is not None and min_ielts_param != '':
                try:
                    ielts_val = float(min_ielts_param)
                    if ielts_val > 9.0 or ielts_val < 0.0:
                        queryset = queryset.none()
                    else:
                        # Find scholarships where required IELTS is <= user's IELTS score,
                        # or where eligibility/description specifies an IELTS threshold <= user's IELTS
                        matched_ids = []
                        import re
                        for s in queryset:
                            required_ielts = None
                            if s.min_ielts is not None:
                                try:
                                    required_ielts = float(s.min_ielts)
                                except (ValueError, TypeError):
                                    pass
                            if required_ielts is None:
                                combined_text = f"{s.eligibility or ''} {s.description or ''}"
                                ielts_matches = re.findall(r'ielts[^\d]*(\d(?:\.\d)?)', combined_text, re.IGNORECASE)
                                if ielts_matches:
                                    try:
                                        required_ielts = float(ielts_matches[0])
                                    except (ValueError, TypeError):
                                        pass

                            # If no IELTS restriction is specified, user is eligible;
                            # if required IELTS exists, check if user's score satisfies it.
                            if required_ielts is None or required_ielts <= ielts_val:
                                matched_ids.append(s.id)
                        queryset = queryset.filter(id__in=matched_ids)
                except (ValueError, TypeError):
                    from rest_framework.exceptions import ValidationError
                    raise ValidationError({'min_ielts': ['Enter a valid IELTS score between 0.0 and 9.0.']})

            # NLP Semantic / Natural Language Search
            if nlp_query and nlp_query.strip():
                query_str = nlp_query.strip().lower()
                all_current = list(queryset)
                if all_current:
                    doc_texts = []
                    for s in all_current:
                        st = f"{s.title} {s.provider or ''} {s.country or ''} {s.category or ''} {s.level or ''} {s.field or ''} {s.description or ''} {s.eligibility or ''}".lower()
                        doc_texts.append(st)

                    matched_ids_ranked = []
                    if SKLEARN_AVAILABLE and TfidfVectorizer and cosine_similarity:
                        try:
                            vec = TfidfVectorizer(stop_words='english')
                            matrix = vec.fit_transform([query_str] + doc_texts)
                            sims = cosine_similarity(matrix[0:1], matrix[1:]).flatten()
                            # Filter anything with similarity > 0.05 and sort descending
                            ranked = sorted(zip(all_current, sims), key=lambda x: x[1], reverse=True)
                            matched_ids_ranked = [s.id for s, score in ranked if score > 0.04]
                        except Exception:
                            matched_ids_ranked = []

                    if not matched_ids_ranked:
                        # Fallback token matching
                        query_tokens = [tok for tok in re.split(r'\W+', query_str) if len(tok) > 2]
                        scored_items = []
                        for s, text in zip(all_current, doc_texts):
                            hits = sum(1 for tok in query_tokens if tok in text)
                            if hits > 0:
                                scored_items.append((s.id, hits))
                        scored_items.sort(key=lambda x: x[1], reverse=True)
                        matched_ids_ranked = [sid for sid, _ in scored_items]

                    queryset = queryset.filter(id__in=matched_ids_ranked)
            
        return queryset

    @action(detail=False, methods=["post"], url_path="duplicates",
            permission_classes=[permissions.IsAuthenticated])
    def duplicates(self, request):
        from .duplicates import find_matches
        fields = {
            "title": serializers.CharField(max_length=255),
            "provider": serializers.CharField(max_length=255, required=False, allow_blank=True),
            "official_link": serializers.CharField(max_length=200, required=False, allow_blank=True),
            "deadline": serializers.CharField(max_length=10, required=False, allow_blank=True, allow_null=True),
        }
        if request.user.is_staff:
            fields["id"] = serializers.IntegerField(required=False)
        payload = inline_serializer("DuplicateLookup", fields=fields, data=request.data)
        payload.is_valid(raise_exception=True)
        return Response(find_matches(payload.validated_data, staff=request.user.is_staff))

    def perform_create(self, serializer):
        from .duplicates import find_matches
        if find_matches(serializer.validated_data, exact_only=True)["matches"]:
            raise serializers.ValidationError({"error": "Already published for this cycle. Check the title, year and link."})

        user = self.request.user
        is_staff = user.is_authenticated and user.is_staff
        status_val = 'active' if is_staff else 'pending'
        
        serializer.save(
            submitted_by=user if user.is_authenticated else None, 
            status=status_val
        )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        self.perform_destroy(instance)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated], throttle_classes=[SensitiveActionThrottle])
    def approve(self, request, pk=None):
        if not request.user.is_staff:
            return Response({"error": "Admin access required"}, status=status.HTTP_403_FORBIDDEN)

        item = self.get_object()
        action_type = str(request.data.get("action", "")).lower()
        note = str(request.data.get("note") or "").strip()
        if action_type not in {"approve", "reject", "invalid"}:
            return Response({"error": "Unknown review decision."}, status=400)
        if item.status != "pending":
            return Response({"error": "Already reviewed."}, status=409)
        if item.submitted_by_id == request.user.pk:
            return Response({"error": "Another reviewer must decide."}, status=403)
        if action_type == "invalid" and not note:
            return Response({"error": "Explain the incorrect or fake information."}, status=400)

        approved = action_type == "approve"
        result = "active" if approved else "rejected"
        delta = {"approve": AWARD, "invalid": -PENALTY, "reject": 0}[action_type]
        if not item.submitted_by_id:
            delta = 0
        if approved:
            source, identity = check_unique(item)
        else:
            source = identity = f"rejected:{item.pk}"
        try:
            with transaction.atomic():
                decision = SubmissionDecision.objects.create(
                    submission=item.pk, source=source, identity=identity,
                    contributor=item.submitted_by_id, reviewer=request.user.pk,
                    points=delta, reason=note,
                )
                updated = Scholarship.objects.filter(pk=item.pk, status="pending").update(
                    status=result, admin_note=note, updated_at=timezone.now())
                if not updated:
                    decision.delete()
                    return Response({"error": "Already reviewed."}, status=409)
                if delta:
                    try:
                        adjust_points(item.submitted_by, delta)
                    except Exception:
                        # Standalone MongoDB does not roll back cross-collection writes.
                        Scholarship.objects.filter(pk=item.pk, status=result).update(status="pending", admin_note="")
                        decision.delete()
                        raise
        except IntegrityError:
            return Response({"error": "Duplicate scholarship or prior review."}, status=409)

        if item.submitted_by_id:
            title = "Scholarship approved" if approved else "Scholarship rejected"
            transaction.on_commit(lambda: send_notification(
                user=item.submitted_by, title=title, scholarship_id=item.pk,
                message=f"{item.title} — {delta:+d} ScholarPoints. {note}".strip()
            ))
        return Response({"message": "Review recorded.", "status": result,
                         "points_updated": bool(delta), "points_change": delta})

    @action(detail=False, methods=['post'], url_path='bulk-upload', permission_classes=[permissions.IsAdminUser], throttle_classes=[SensitiveActionThrottle])
    def bulk_upload(self, request):
        if not isinstance(request.data, list):
            return Response({"error": "Expected a list of scholarships"}, status=status.HTTP_400_BAD_REQUEST)
        
        for item in request.data:
            if 'status' not in item:
                item['status'] = 'active'
            if 'submitted_by' not in item and request.user.is_authenticated:
                item['submitted_by'] = request.user.id

        serializer = self.get_serializer(data=request.data, many=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['get'], url_path='check-eligibility', permission_classes=[permissions.IsAuthenticated])
    def check_eligibility(self, request):
        user = request.user
        profile, _ = Profile.objects.get_or_create(user=user)

        queryset = Scholarship.objects.filter(
            deadline__gte=timezone.now().date(), 
            status='active'
        )

        if profile.cgpa is not None:
            queryset = queryset.filter(Q(min_cgpa__lte=profile.cgpa) | Q(min_cgpa__isnull=True))

        if profile.academic_level:
            queryset = queryset.filter(level__icontains=profile.academic_level)

        serializer = self.get_serializer(queryset, many=True)
        
        return Response({
            "user_info": {
                "cgpa": profile.cgpa,
                "academic_level": profile.academic_level
            },
            "matches": serializer.data,
            "count": queryset.count()
        })

    @action(detail=False, methods=['get'], url_path='matchmaker', permission_classes=[permissions.IsAuthenticated])
    def matchmaker(self, request):
        from ai_assistant.views import calculate_hybrid_scholarship_matches
        profile, _ = Profile.objects.get_or_create(user=request.user)
        is_pro = profile.is_currently_pro
        limit = 20 if is_pro else 12
        recommendations = calculate_hybrid_scholarship_matches(profile, request, limit=limit)

        return Response({
            "profile_summary": {
                "cgpa": profile.cgpa,
                "countries": profile.target_countries,
                "major": profile.major_course,
                "interests": profile.research_interests
            },
            "is_pro_results": is_pro,
            "total_found": len(recommendations),
            "recommendations": recommendations
        })

    @action(detail=False, methods=['get'], url_path='autocomplete', permission_classes=[permissions.AllowAny])
    def autocomplete(self, request):
        query_type = request.query_params.get('type', '')
        q = request.query_params.get('q', '').strip().lower()
        
        if not q or not query_type:
            return Response([])

        cache_key = f"autocomplete_{query_type}"
        cached_list = cache.get(cache_key)

        if cached_list is None:
            if query_type == 'country':
                cached_list = list(Scholarship.objects.exclude(country__isnull=True).exclude(country='').values_list('country', flat=True).distinct())
            elif query_type == 'field':
                cached_list = list(Scholarship.objects.exclude(field__isnull=True).exclude(field='').values_list('field', flat=True).distinct())
            elif query_type == 'skills':
                profiles = Profile.objects.exclude(skills__isnull=True).exclude(skills='').values_list('skills', flat=True)
                skills_set = set()
                for skills_str in profiles:
                    for skill in str(skills_str).split(','):
                        skill = skill.strip()
                        if skill: skills_set.add(skill)
                cached_list = list(skills_set)
            else:
                return Response([])
            cache.set(cache_key, cached_list, 3600)

        suggestions = [item for item in cached_list if q in str(item).lower()]
        return Response(suggestions[:5])

    @action(detail=False, methods=['get'], url_path='check-admin', permission_classes=[permissions.IsAuthenticated])
    def check_admin(self, request):
        return Response({
            "username": request.user.username,
            "email": request.user.email,
            "is_staff": request.user.is_staff,
            "is_superuser": request.user.is_superuser
        })

    @action(detail=False, methods=['get'], url_path='submission-feedback', permission_classes=[permissions.IsAuthenticated])
    def submission_feedback(self, request):
        queryset = Scholarship.objects.filter(
            submitted_by=request.user, 
            status='rejected'
        ).order_by('-created_at')
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='cleanup-rejected', permission_classes=[permissions.IsAdminUser])
    def cleanup_rejected(self, _request):
        from django.core.management import call_command
        try:
            call_command('delete_old_rejected_scholarships')
            return Response({"message": "Cleanup successful"})
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['get'], url_path='admin-stats', permission_classes=[permissions.IsAdminUser])
    def admin_stats(self, _request):
        from django.contrib.auth.models import User
        
        ScholarshipApplication = apps.get_model('applications', 'ScholarshipApplication')
        MentorshipSession = apps.get_model('community', 'MentorshipSession')

        total_scholarships = Scholarship.objects.count()
        total_users = User.objects.count()
        valid_statuses = [
            'Applied', 'applied', 'Submitted', 'submitted',
            'Processing', 'processing', 'Under Review', 'under review',
            'Accepted', 'accepted', 'Approved', 'approved', 'Rejected', 'rejected'
        ]
        total_applications = ScholarshipApplication.objects.filter(status__in=valid_statuses).count()
        total_mentorships = MentorshipSession.objects.count()

        countries = list(Scholarship.objects.exclude(country__isnull=True).exclude(country='').values_list('country', flat=True))
        counts = Counter(countries)
        popular_countries = []
        total_with_country = len(countries)
        
        for name, count in counts.most_common(5):
            popular_countries.append({
                "name": name,
                "count": count,
                "percentage": int((count / total_with_country) * 100) if total_with_country > 0 else 0
            })

        return Response({
            "total_scholarships": total_scholarships,
            "active_scholarships": Scholarship.objects.filter(status="active").count(),
            "pending_scholarships": Scholarship.objects.filter(status="pending").count(),
            "total_users": total_users,
            "total_applications": total_applications,
            "total_mentorships": total_mentorships,
            "popular_countries": popular_countries
        })

    @action(detail=False, methods=['get'], url_path='public-stats', permission_classes=[permissions.AllowAny])
    def public_stats(self, _request):
        try:
            from django.contrib.auth.models import User
            ScholarshipApplication = apps.get_model('applications', 'ScholarshipApplication')

            total_scholarships = Scholarship.objects.count()
            total_applications = ScholarshipApplication.objects.count()
            total_scholars = User.objects.count()

            country_list = list(Scholarship.objects.exclude(country__isnull=True).exclude(country='').values_list('country', flat=True))
            countries_count = len(set(c.strip() for c in country_list if c and isinstance(c, str) and c.strip()))

            return Response({
                "total_scholarships": total_scholarships,
                "total_applications": total_applications,
                "total_scholars": total_scholars,
                "countries_count": countries_count
            })
        except Exception as e:
            print(f"Error in public_stats: {e}")
            return Response({
                "total_scholarships": 0,
                "total_applications": 0,
                "total_scholars": 0,
                "countries_count": 0
            })

    @action(detail=False, methods=['get'], url_path='live-search', permission_classes=[permissions.AllowAny])
    def live_search(self, request):
        query = request.query_params.get('q', '')
        
        # ScholarshipAPI & Parse.bot Integration
        # These keys should be added to .env
        api_key = os.environ.get('SCHOLARSHIP_API_KEY')
        parse_bot_key = os.environ.get('PARSE_BOT_API_KEY')
        
        results = []
        
        # 1. ScholarshipAPI.com Integration
        if api_key:
            try:
                # ScholarshipAPI typically tracks Global/AU/NZ data
                # Using their standard search pattern
                resp = requests.get(
                    f"https://api.scholarshipapi.com/v1/scholarships?q={query}",
                    headers={"Authorization": f"Bearer {api_key}"},
                    timeout=5
                )
                if resp.status_code == 200:
                    data = resp.json().get('data', [])
                    for item in data:
                        results.append({
                            "id": f"ext_sapi_{item.get('id')}",
                            "title": item.get('name') or item.get('title'),
                            "provider": item.get('university') or item.get('provider', 'Global Partner'),
                            "country": item.get('country', 'Global'),
                            "amount": item.get('amount', 'Contact for Details'),
                            "deadline": item.get('deadline'),
                            "official_link": item.get('url') or item.get('official_link'),
                            "is_external": True,
                            "source": "ScholarshipAPI"
                        })
            except Exception:
                pass

        # 2. Parse.bot (Scholarships.com Scraper) Integration
        if parse_bot_key and not results: # Fallback or secondary source
            try:
                # Parse.bot marketplace API for scholarships.com
                resp = requests.post(
                    "https://parse.bot/api/v1/extract",
                    json={
                        "api_key": parse_bot_key,
                        "url": f"https://www.scholarships.com/scholarship-search?q={query}",
                        "schema": "scholarship_list"
                    },
                    timeout=10
                )
                if resp.status_code == 200:
                    data = resp.json().get('results', [])
                    for i, item in enumerate(data):
                        results.append({
                            "id": f"ext_pbot_{item.get('id', i)}",
                            "title": item.get('title'),
                            "provider": item.get('provider', 'Scholarships.com Partner'),
                            "amount": item.get('amount'),
                            "deadline": item.get('deadline'),
                            "official_link": item.get('link'),
                            "is_external": True,
                            "source": "Scholarships.com (via Parse.bot)"
                        })
            except Exception:
                pass

        # If no external data found or no keys, return a few curated live examples for demo
        if not results:
            results = [
                {
                    "id": "demo_live_1",
                    "title": f"Australian Government Research Training Program (RTP) - {query or 'General'}",
                    "provider": "Australian University Consortium",
                    "country": "Australia",
                    "amount": "Full Tuition + $30,000 Stipend",
                    "deadline": "2024-12-31",
                    "official_link": "https://www.education.gov.au/research-block-grants/research-training-program",
                    "is_external": True,
                    "source": "Live Demo"
                },
                {
                    "id": "demo_live_2",
                    "title": "Fulbright Foreign Student Program",
                    "provider": "US Department of State",
                    "country": "USA",
                    "amount": "Varies by country",
                    "deadline": "2025-05-01",
                    "official_link": "https://foreign.fulbrightonline.org/",
                    "is_external": True,
                    "source": "Live Demo"
                }
            ]

        return Response(results)

    @action(detail=False, methods=['post'], url_path='extract-url', permission_classes=[permissions.IsAuthenticated])
    def extract_from_url(self, request):
        """
        URL Scraper + AI Parser:
        Fetches webpage content from an official scholarship URL and extracts structured info via AI.
        """
        import json
        from bs4 import BeautifulSoup
        from ai_assistant.services import AIService

        url = request.data.get('url', '').strip()
        if not url:
            return Response({"error": "Please provide a valid website URL."}, status=status.HTTP_400_BAD_REQUEST)

        if not (url.startswith('http://') or url.startswith('https://')):
            url = 'https://' + url

        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            }
            resp = requests.get(url, headers=headers, timeout=12)
            if resp.status_code != 200:
                return Response({"error": f"Failed to fetch website (HTTP status {resp.status_code})."}, status=status.HTTP_400_BAD_REQUEST)

            soup = BeautifulSoup(resp.content, 'html.parser')

            # Clean scripts, styles, navigations
            for tag in soup(['script', 'style', 'nav', 'footer', 'header', 'noscript', 'svg']):
                tag.decompose()

            raw_text = ' '.join(soup.stripped_strings)
            raw_text = raw_text[:8000] # limit to relevant first 8k chars

            if len(raw_text) < 50:
                return Response({"error": "Webpage content appears empty or could not be scraped."}, status=status.HTTP_400_BAD_REQUEST)

            prompt = (
                "Extract structured scholarship information from the scraped webpage text below. "
                "Respond ONLY with a valid raw JSON object (no markdown backticks, no explanation). "
                "Use these exact keys:\n"
                "- \"title\": Scholarship name/title\n"
                "- \"provider\": Organization or University offering it\n"
                "- \"country\": Country or Region (e.g. USA, UK, Germany, Europe, Japan, Canada)\n"
                "- \"amount\": Financial coverage (e.g. Fully Funded, Tuition Waiver, $10,000/year)\n"
                "- \"category\": Category (e.g. Government, University, Private, International)\n"
                "- \"level\": Study level (e.g. Bachelors, Masters, PhD)\n"
                "- \"field\": Field of study (e.g. Engineering, Computer Science, General)\n"
                "- \"min_cgpa\": Minimum CGPA required as number string (e.g. \"3.00\") or empty string \"\"\n"
                "- \"deadline\": Deadline in YYYY-MM-DD format if found, else empty string \"\"\n"
                "- \"description\": Short summary of the program\n"
                "- \"eligibility\": Bulleted list of requirements\n"
                f"Webpage Content:\n{raw_text}\n"
            )

            ai_response = AIService._call_ai(prompt)
            clean_json = re.sub(r'```(?:json)?\s*(.*?)\s*```', r'\1', ai_response, flags=re.DOTALL).strip()
            parsed = json.loads(clean_json)

            # Ensure official_link points to the requested URL
            parsed['official_link'] = url

            return Response({
                "message": "Scholarship extracted from URL successfully!",
                "scholarship": parsed
            }, status=status.HTTP_200_OK)

        except requests.exceptions.RequestException as e:
            return Response({"error": f"Network error when connecting to URL: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response({"error": f"Failed to extract information: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['post'], url_path='ai-extract', permission_classes=[permissions.IsAuthenticated])
    def ai_extract(self, request):
        """
        AI Smart Extraction: Takes raw text (from OCR, image, website, or email)
        and automatically parses & saves a draft Scholarship for Admin Review.
        """
        import json
        from ai_assistant.services import AIService

        raw_text = request.data.get('text', '').strip()
        if not raw_text:
            return Response({"error": "No text provided for AI extraction."}, status=status.HTTP_400_BAD_REQUEST)

        prompt = (
            "Extract structured scholarship information from the text below. "
            "Respond ONLY with a valid raw JSON object (no markdown backticks, no markdown formatting, no explanations). "
            "Use these exact keys:\n"
            "- \"title\": Scholarship name/title\n"
            "- \"provider\": Organization or University offering it\n"
            "- \"country\": Country or Region (e.g. USA, Europe, Germany)\n"
            "- \"amount\": Financial benefits (e.g. Fully Funded, $10,000, Tuition Waiver)\n"
            "- \"category\": Category (e.g. Government, University, Private, International)\n"
            "- \"level\": Study level (e.g. Bachelors, Masters, PhD)\n"
            "- \"field\": Field of study (e.g. Engineering, Public Policy, Journalism, General)\n"
            "- \"deadline\": Deadline in YYYY-MM-DD format if present, else empty string \"\"\n"
            "- \"description\": Short summary of the program\n"
            "- \"eligibility\": Bulleted list of requirements\n"
            "- \"official_link\": Website URL if present in text, else empty string \"\"\n\n"
            f"Input Text:\n{raw_text}\n"
        )

        ai_response = AIService._call_ai(prompt)
        
        # Strip markdown codeblocks if present
        clean_json = re.sub(r'```(?:json)?\s*(.*?)\s*```', r'\1', ai_response, flags=re.DOTALL).strip()
        
        try:
            parsed = json.loads(clean_json)
        except Exception as e:
            return Response({
                "error": "Failed to parse AI output into JSON.",
                "raw_ai_response": ai_response
            }, status=status.HTTP_422_UNPROCESSABLE_ENTITY)

        # Prepare deadline
        deadline_val = parsed.get('deadline', '').strip() or None
        if deadline_val:
            try:
                from datetime import datetime
                deadline_val = datetime.strptime(deadline_val, '%Y-%m-%d').date()
            except Exception:
                deadline_val = None

        user = request.user
        is_staff = user.is_authenticated and user.is_staff
        status_val = 'active' if is_staff else 'pending'

        scholarship = Scholarship.objects.create(
            title=parsed.get('title', 'Extracted Scholarship')[:255],
            provider=parsed.get('provider', '')[:255],
            country=parsed.get('country', '')[:100],
            amount=parsed.get('amount', '')[:255],
            category=parsed.get('category', 'International')[:100],
            level=parsed.get('level', '')[:100],
            field=parsed.get('field', '')[:100],
            deadline=deadline_val,
            description=parsed.get('description', ''),
            eligibility=parsed.get('eligibility', ''),
            official_link=parsed.get('official_link', ''),
            status=status_val,
            submitted_by=user if user.is_authenticated else None,
            is_featured=False
        )

        serializer = self.get_serializer(scholarship)
        return Response({
            "message": "Scholarship automatically extracted and saved successfully!",
            "status": status_val,
            "scholarship": serializer.data
        }, status=status.HTTP_201_CREATED)

