from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions, generics, serializers
from drf_spectacular.utils import extend_schema, inline_serializer
from .services import AIService
from .models import AIChatMessage
from .serializers import AIChatMessageSerializer
from accounts.models import Profile
from scholarships.models import Scholarship
from datetime import timedelta
from django.utils import timezone

def check_ai_limit(profile):
    """
    Checks if a user has exceeded their daily AI usage limit.
    Pro users: Unlimited
    Free users: 5 operations per day
    """
    if profile.is_currently_pro:
        return True, 0

    today = timezone.now().date()
    
    # Reset count if it's a new day
    if profile.last_ai_reset != today:
        profile.ai_usage_count = 0
        profile.last_ai_reset = today
        profile.save()

    limit = 5
    if profile.ai_usage_count >= limit:
        return False, limit
    
    # Increment usage
    profile.ai_usage_count += 1
    profile.save()
    return True, limit

class AIWriteSOPView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Write Statement of Purpose with AI",
        tags=["AI Assistant"],
        request=inline_serializer('AIWriteSOPRequest', fields={'scholarship_id': serializers.IntegerField()}),
        responses={200: inline_serializer('AIWriteSOPResponse', fields={'sop': serializers.CharField(), 'usage': serializers.IntegerField(), 'limit': serializers.IntegerField()})}
    )
    def post(self, request):
        profile = request.user.profile
        allowed, limit = check_ai_limit(profile)
        if not allowed:
            return Response(
                {"error": f"Daily AI limit reached ({limit}/day). Upgrade to Pro for unlimited access."},
                status=status.HTTP_403_FORBIDDEN
            )
            
        scholarship_id = request.data.get('scholarship_id')
        try:
            scholarship = Scholarship.objects.get(id=scholarship_id)
            scholarship_data = {
                'title': scholarship.title,
                'field': scholarship.field,
                'country': scholarship.country
            }
            result = AIService.write_sop(profile, scholarship_data)
            return Response({'sop': result, 'usage': profile.ai_usage_count, 'limit': limit})
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

class AIReviewSOPView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Review Statement of Purpose with AI",
        tags=["AI Assistant"],
        request=inline_serializer('AIReviewSOPRequest', fields={'sop_text': serializers.CharField()}),
        responses={200: inline_serializer('AIReviewSOPResponse', fields={'feedback': serializers.CharField(), 'usage': serializers.IntegerField()})}
    )
    def post(self, request):
        profile = request.user.profile
        allowed, limit = check_ai_limit(profile)
        if not allowed:
            return Response({"error": "Daily AI limit reached."}, status=status.HTTP_403_FORBIDDEN)
        
        sop_text = request.data.get('sop_text')
        if not sop_text:
            return Response({'error': 'SOP text is required'}, status=status.HTTP_400_BAD_REQUEST)
        result = AIService.review_sop(sop_text)
        return Response({'feedback': result, 'usage': profile.ai_usage_count})

class AIParaphraseSOPView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Paraphrase Statement of Purpose with AI",
        tags=["AI Assistant"],
        request=inline_serializer('AIParaphraseSOPRequest', fields={'sop_text': serializers.CharField(), 'style': serializers.CharField(required=False, default='academic')}),
        responses={200: inline_serializer('AIParaphraseSOPResponse', fields={'paraphrased_sop': serializers.CharField(), 'usage': serializers.IntegerField(), 'limit': serializers.IntegerField()})}
    )
    def post(self, request):
        profile = request.user.profile
        allowed, limit = check_ai_limit(profile)
        if not allowed:
            return Response(
                {"error": f"Daily AI limit reached ({limit}/day). Upgrade to Pro for unlimited access."},
                status=status.HTTP_403_FORBIDDEN
            )
        
        sop_text = request.data.get('sop_text')
        style = request.data.get('style', 'academic')
        if not sop_text or len(sop_text.strip()) < 20:
            return Response({'error': 'SOP text (minimum 20 characters) is required for paraphrasing'}, status=status.HTTP_400_BAD_REQUEST)
        
        result = AIService.paraphrase_sop(sop_text, style=style)
        return Response({'paraphrased_sop': result, 'usage': profile.ai_usage_count, 'limit': limit})

class AIReviewCVView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Review CV with AI",
        tags=["AI Assistant"],
        request=inline_serializer('AIReviewCVRequest', fields={'cv_text': serializers.CharField()}),
        responses={200: inline_serializer('AIReviewCVResponse', fields={'feedback': serializers.CharField(), 'usage': serializers.IntegerField()})}
    )
    def post(self, request):
        profile = request.user.profile
        allowed, limit = check_ai_limit(profile)
        if not allowed:
            return Response({"error": "Daily AI limit reached."}, status=status.HTTP_403_FORBIDDEN)

        cv_text = request.data.get('cv_text')
        if not cv_text:
            return Response({'error': 'CV text is required'}, status=status.HTTP_400_BAD_REQUEST)
        result = AIService.review_cv(cv_text)
        return Response({'feedback': result, 'usage': profile.ai_usage_count})

class AICheckEligibilityView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Check Eligibility with AI",
        tags=["AI Assistant"],
        request=inline_serializer('AICheckEligibilityRequest', fields={'scholarship_id': serializers.IntegerField()}),
        responses={200: inline_serializer('AICheckEligibilityResponse', fields={'analysis': serializers.CharField(), 'usage': serializers.IntegerField()})}
    )
    def post(self, request):
        profile = request.user.profile
        allowed, limit = check_ai_limit(profile)
        if not allowed:
            return Response({
                "error": f"Daily AI limit reached ({limit}/day). Upgrade to Pro for unlimited access."
            }, status=status.HTTP_403_FORBIDDEN)
            
        scholarship_id = request.data.get('scholarship_id')
        try:
            scholarship = Scholarship.objects.get(id=scholarship_id)
            scholarship_data = {
                'title': scholarship.title,
                'field': scholarship.field,
                'level': scholarship.level,
                'min_ielts': getattr(scholarship, 'min_ielts', None),
                'eligibility': scholarship.eligibility,
            }
            overrides = {
                'ielts_score': request.data.get('ielts_score'),
                'academic_level': request.data.get('academic_level'),
                'major_course': request.data.get('major_course'),
            }
            result = AIService.check_eligibility(profile, scholarship_data, overrides=overrides)
            return Response({'analysis': result, 'usage': profile.ai_usage_count})
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

class AIImprovePostView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Improve Post with AI",
        tags=["AI Assistant"],
        request=inline_serializer('AIImprovePostRequest', fields={'content': serializers.CharField(), 'title': serializers.CharField(required=False)}),
        responses={200: inline_serializer('AIImprovePostResponse', fields={'improved_content': serializers.CharField()})}
    )
    def post(self, request):
        title = request.data.get('title', 'Community Discussion')
        content = request.data.get('content')
        if not content:
            return Response({'error': 'Content is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            result = AIService.improve_post(content, title)
            return Response({'improved_content': result})
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

class AIChatHistoryView(generics.ListAPIView):
    serializer_class = AIChatMessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        cutoff = timezone.now() - timedelta(days=30)
        # Permanently purge messages older than 30 days from database
        AIChatMessage.objects.filter(user=self.request.user, created_at__lt=cutoff).delete()
        return AIChatMessage.objects.filter(user=self.request.user).order_by('created_at')

class AIChatMessageDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AIChatMessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return AIChatMessage.objects.filter(user=self.request.user)

    def perform_destroy(self, instance):
        if instance.is_user:
            next_ai_msg = AIChatMessage.objects.filter(
                user=instance.user,
                is_user=False,
                created_at__gt=instance.created_at
            ).order_by('created_at').first()
            if next_ai_msg:
                next_ai_msg.delete()
        instance.delete()

class AILiveSupportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="AI Live Support Chat",
        tags=["AI Assistant"],
        request=inline_serializer('AILiveSupportRequest', fields={'message': serializers.CharField(), 'history': serializers.ListField(child=serializers.DictField(), required=False)}),
        responses={200: inline_serializer('AILiveSupportResponse', fields={'response': serializers.CharField(), 'user_msg_id': serializers.CharField(), 'ai_msg_id': serializers.CharField()})}
    )
    def post(self, request):
        message = request.data.get('message')
        history = request.data.get('history', [])
        if not message:
            return Response({'error': 'Message is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Cleanup messages older than 30 days for this user from database
        cutoff = timezone.now() - timedelta(days=30)
        AIChatMessage.objects.filter(user=request.user, created_at__lt=cutoff).delete()

        # Save user message
        user_msg = AIChatMessage.objects.create(user=request.user, message=message, is_user=True)
        
        try:
            from acquisition.retrieval import grounded, cited_answer
            active_scholarships = list(Scholarship.objects.filter(status='active'))
            context_block, citations = grounded(message, active_scholarships)

            grounded_message = (
                f"{context_block}\n\n"
                "INSTRUCTION: Answer the user's question using ONLY the verified records above for scholarship-specific facts. "
                "Cite sources using [1], [2], etc. If a detail is not in the records, say it is unverified.\n\n"
                f"USER QUESTION: {message}"
            ) if context_block else "No matching records. Do not claim any scholarship-specific facts. Provide general guidance only.\\n" + message

            result = cited_answer(message, AIService.live_support(grounded_message, history), citations)
            
            # Save AI response
            ai_msg = AIChatMessage.objects.create(user=request.user, message=result, is_user=False)

            return Response({
                'response': result,
                'citations': citations,
                'user_msg_id': str(getattr(user_msg, '_id', '')),
                'ai_msg_id': str(getattr(ai_msg, '_id', ''))
            })
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

class AIGenerateBioView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Generate User Bio with AI",
        tags=["AI Assistant"],
        request=None,
        responses={200: inline_serializer('AIGenerateBioResponse', fields={'bio': serializers.CharField(), 'usage': serializers.IntegerField()})}
    )
    def post(self, request):
        profile = request.user.profile
        allowed, limit = check_ai_limit(profile)
        if not allowed:
            return Response({"error": "Daily AI limit reached."}, status=status.HTTP_403_FORBIDDEN)
            
        try:
            result = AIService.generate_bio(profile)
            return Response({'bio': result, 'usage': profile.ai_usage_count})
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

from scholarships.serializers import ScholarshipSerializer
from .matchmaker import (
    validate_ielts_band,
    safe_parse_ielts_band,
    compute_tfidf_similarities,
    score_single_scholarship,
)

def calculate_hybrid_scholarship_matches(profile, request, limit=20, ielts_override=None):
    from django.utils import timezone
    today = timezone.localdate()
    scholarships = [
        s for s in Scholarship.objects.filter(status='active')
        if getattr(s, 'deadline', None) is None or s.deadline >= today
    ]
    if not scholarships:
        return []

    target_countries = [c.strip().lower() for c in (profile.target_countries or "").split(',') if c.strip() and c.strip().lower() != 'none']
    pref_fields = [f.strip().lower() for f in f"{profile.major_course or ''}, {profile.department or ''}, {profile.research_interests or ''}".split(',') if f.strip() and f.strip().lower() != 'none']
    skills = [s.strip().lower() for s in (profile.skills or "").split(',') if s.strip()]

    student_ielts = ielts_override if ielts_override is not None else safe_parse_ielts_band(getattr(profile, 'ielts_score', None))

    user_cgpa = None
    if profile.cgpa is not None:
        try:
            user_cgpa = float(profile.cgpa)
        except (ValueError, TypeError):
            user_cgpa = None

    user_level = (profile.academic_level or getattr(profile, 'current_level', '') or "").strip().lower()

    profile_tokens = [
        profile.full_name or '',
        profile.major_course or '',
        profile.department or '',
        profile.research_interests or '',
        profile.skills or '',
        profile.bio or '',
        profile.target_countries or '',
        profile.achievements or '',
        profile.university or ''
    ]
    profile_text = " ".join([t for t in profile_tokens if t and t.lower() != 'none']).lower()

    scholarship_texts = [
        f"{s.title} {s.provider or ''} {s.country or ''} {s.field or ''} {s.category or ''} {s.level or ''} {s.description or ''} {s.eligibility or ''}".lower()
        for s in scholarships
    ]

    cosine_sims = compute_tfidf_similarities(profile_text, scholarship_texts)

    results = []
    for idx, s in enumerate(scholarships):
        nlp_sim = cosine_sims[idx] if (cosine_sims is not None and idx < len(cosine_sims)) else 0.0
        scored = score_single_scholarship(
            scholarship=s,
            student_ielts=student_ielts,
            user_cgpa=user_cgpa,
            target_countries=target_countries,
            pref_fields=pref_fields,
            skills=skills,
            user_level=user_level,
            nlp_sim=nlp_sim,
        )

        s_data = ScholarshipSerializer(s, context={'request': request}).data
        results.append({
            'scholarship': s_data,
            **scored,
        })

    # Rank eligible/pending matches above confirmed ineligible ones, then by match_score
    results.sort(
        key=lambda x: (x['eligibility_status'] != 'ineligible', x['match_score']),
        reverse=True,
    )
    return results[:limit]

class AIMatchmakerView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="AI Matchmaker Recommendations",
        tags=["AI Assistant"],
        responses={200: inline_serializer('AIMatchmakerResponse', fields={'recommendations': serializers.ListField(child=serializers.DictField()), 'profile_summary': serializers.CharField(), 'is_pro_results': serializers.BooleanField(), 'total_found': serializers.IntegerField()})}
    )
    def get(self, request):
        try:
            ielts_param = request.query_params.get('ielts_score')
            ielts_override = validate_ielts_band(ielts_param) if ielts_param not in (None, '') else None

            profile, _ = Profile.objects.get_or_create(user=request.user)
            is_pro = profile.is_currently_pro
            
            limit = 20 if is_pro else 12
            recommendations = calculate_hybrid_scholarship_matches(profile, request, limit=limit, ielts_override=ielts_override)

            return Response({
                'recommendations': recommendations,
                'profile_summary': f"Matches for {profile.full_name or profile.user.username}.",
                'is_pro_results': is_pro,
                'total_found': len(recommendations)
            })
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
