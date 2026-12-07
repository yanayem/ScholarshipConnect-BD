/**
 * SCHOLARSHIPS FEED: Displays the list of available scholarships.
 * - Handles advanced search, multi-layer filtering (Country, Level, Field, Funding).
 * - Real-time eligibility highlighting based on user profile.
 * - Features a Deadline Tracker and AI Matchmaker integration.
 */
import { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TextInput, ScrollView,
  TouchableOpacity, StyleSheet, StatusBar, RefreshControl, Platform,
  ActivityIndicator, Linking
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { theme } from '../../../theme';
import { apiService } from '../../../services/api';
import { cacheService } from '../../../services/cache';
import { useToast } from '../../../components/Toast';
import ScholarshipCard from '../../../components/cards/ScholarshipCard';

const COUNTRIES = ['All', 'Japan', 'UK', 'Germany', 'Europe', 'Australia', 'Korea', 'USA', 'China', 'Turkey', 'Canada'];
const LEVELS = ['All', 'Bachelors', 'Masters', 'PhD', 'Diploma'];
const FIELDS = ['All', 'Engineering', 'STEM', 'Arts', 'Business', 'Medicine', 'Social Science', 'Computer Science'];
const FUNDING = ['All', 'Full Funded', 'Partial Funded', 'Self Funded', 'Other'];

const detectFundingType = (item) => {
  if (item?.funding_type) return item.funding_type;
  const text = `${item?.amount || ''} ${item?.title || ''} ${item?.description || ''}`.toLowerCase();
  if (text.includes('fully funded') || text.includes('full funded') || text.includes('full tuition') || text.includes('100%')) {
    return 'Full Funded';
  }
  if (text.includes('self funded') || text.includes('self-funded')) {
    return 'Self Funded';
  }
  if (text.includes('partial') || text.includes('stipend') || text.includes('waiver') || text.includes('up to $') || text.includes('grant')) {
    return 'Partial Funded';
  }
  return 'Other';
};

const stripHtml = (html) => (html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export default function ScholarshipsScreen() {
  const { search: initialSearch, country: initialCountry } = useLocalSearchParams();
  const [search, setSearch] = useState(initialSearch || '');
  const [country, setCountry] = useState(initialCountry || 'All');
  const [level, setLevel] = useState('All');
  const [field, setField] = useState('All');
  const [funding, setFunding] = useState('All');
  const [showFilters, setShowFilters] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const [sortBy, setSortBy] = useState('deadline');

  const [scholarships, setScholarships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { showToast, ToastComponent } = useToast();

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
    if (initialCountry) setCountry(initialCountry);
  }, [initialSearch, initialCountry]);

  const loadData = async (showLoading = true) => {
    // 1. Try Cache First
    let hasCache = false;
    try {
      const cachedData = await cacheService.get('scholarships_list');
      const cachedProfile = await cacheService.get('user_profile');

      if (cachedData && cachedData.length > 0) {
        setScholarships(cachedData);
        setLoading(false);
        hasCache = true;
      }
      if (cachedProfile) {
        setUserProfile(cachedProfile);
      }
    } catch (e) {
      console.log('[Scholarships] Cache Error:', e);
    }

    // Only show loader if we have NO cached data and it's the first load
    if (showLoading && !hasCache) {
      setLoading(true);
    }

    // 2. Refresh from API + Live External Feeds in the background
    try {
      const [scholarRes, profileRes, grudgedRes, oppRes, scholars4devRes, roarRes] = await Promise.allSettled([
        apiService.getScholarships(),
        apiService.getProfile(),
        fetch('https://scholarships.grudged.io/api/scholarships?limit=25').then(r => r.json()),
        fetch('https://opportunitiescorners.com/wp-json/wp/v2/posts?search=scholarship&per_page=30').then(r => r.json()),
        fetch('https://www.scholars4dev.com/wp-json/wp/v2/posts?per_page=20').then(r => r.json()),
        fetch('https://www.scholarshiproar.com/wp-json/wp/v2/posts?per_page=20').then(r => r.json()),
      ]);

      const backendList =
        scholarRes.status === 'fulfilled' && scholarRes.value?.ok
          ? (Array.isArray(scholarRes.value.data) ? scholarRes.value.data : (scholarRes.value.data?.results || []))
          : [];

      const liveList = [];
      const addWpPosts = (res, sourcePrefix, providerName) => {
        if (res.status !== 'fulfilled' || !Array.isArray(res.value)) return;
        for (const p of res.value) {
          const title = stripHtml(p?.title?.rendered || '');
          if (!title) continue;
          const summary = stripHtml(p?.excerpt?.rendered || '');
          const ft = detectFundingType({ title, description: summary });
          liveList.push({
            id: `${sourcePrefix}-${p.id}`,
            title,
            provider: providerName,
            country: 'International',
            amount: ft,
            funding_type: ft,
            level: 'All Levels',
            deadline: null,
            description: summary,
            official_link: p.link || '',
            is_external: true,
          });
        }
      };

      addWpPosts(oppRes, 'live-opp', 'Opportunities Corners');
      addWpPosts(scholars4devRes, 'live-s4d', 'Scholars4Dev');
      addWpPosts(roarRes, 'live-roar', 'ScholarshipRoar');

      if (grudgedRes.status === 'fulfilled' && Array.isArray(grudgedRes.value?.results)) {
        for (const s of grudgedRes.value.results) {
          if (!s?.name) continue;
          const amountStr = s?.award?.amount_max
            ? `Up to $${Number(s.award.amount_max).toLocaleString()} ${s.award.currency || 'USD'}`
            : (s?.award?.basis || 'Merit Award');
          const ft = detectFundingType({ title: s.name, description: s.summary, amount: amountStr });
          liveList.push({
            id: `live-grudged-${s.id}`,
            title: s.name,
            provider: s.sponsor || 'Open Scholarships',
            country: 'USA / International',
            amount: amountStr,
            funding_type: ft,
            level: 'Undergraduate / Graduate',
            deadline: typeof s.deadline === 'object' && s.deadline !== null ? (s.deadline.date || s.deadline.type || null) : (s.deadline || null),
            description: s.summary || '',
            official_link: s.url || s.application_url || '',
            is_external: true,
          });
        }
      }

      const seen = new Set();
      const merged = [];
      for (const item of [...backendList, ...liveList]) {
        const key = (item.title || '').toLowerCase().trim();
        if (key && !seen.has(key)) {
          seen.add(key);
          merged.push(item);
        }
      }

      if (merged.length > 0) {
        setScholarships(merged);
        cacheService.set('scholarships_list', merged, 15);
      }

      if (profileRes.status === 'fulfilled' && profileRes.value?.ok) {
        setUserProfile(profileRes.value.data);
        cacheService.set('user_profile', profileRes.value.data, 30);
      }
    } catch (error) {
      console.log('Failed to fetch data', error);
      if (!scholarships.length) showToast('Network error loading data', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData(scholarships.length === 0);
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData(false);
  };

  const toggleBookmark = async (item) => {
    try {
      if (item.is_saved) {
        const res = await apiService.unsaveScholarship(item.save_id);
        if (res.ok) {
          setScholarships(prev => prev.map(s =>
            s.id === item.id ? { ...s, is_saved: false, save_id: null } : s
          ));
          showToast('Removed from bookmarks', 'info');
        }
      } else {
        const res = await apiService.saveScholarship(item.id);
        if (res.ok) {
          setScholarships(prev => prev.map(s =>
            s.id === item.id ? { ...s, is_saved: true, save_id: res.data.id } : s
          ));
          showToast('Saved to bookmarks!', 'success');
        }
      }
    } catch (e) {
      showToast('Error updating bookmarks', 'error');
    }
  };

  const getDaysLeft = (deadline) => {
    if (!deadline) return null;
    const target = new Date(deadline);
    if (isNaN(target.getTime())) return null;
    const diff = target - new Date();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  const filtered = scholarships.filter(s => {
    // 1. Expiry Check: ONLY filter expired deadlines when a valid deadline exists
    if (s.deadline && !s.is_external) {
      const today = new Date();
      today.setHours(0,0,0,0);
      const deadlineDate = new Date(s.deadline);
      if (!isNaN(deadlineDate.getTime()) && deadlineDate < today) return false;
    }

    const q = search.trim().toLowerCase();
    const searchableText = `${s.title || ''} ${s.provider || ''} ${s.description || ''} ${s.country || ''} ${s.field || ''} ${s.level || ''}`.toLowerCase();
    const matchSearch = !q || searchableText.includes(q);

    const countryLower = country.toLowerCase();
    const matchCountry = country === 'All' ||
      (s.country || '').toLowerCase().includes(countryLower) ||
      (s.title || '').toLowerCase().includes(countryLower) ||
      (s.description || '').toLowerCase().includes(countryLower);

    const levelText = `${s.level || ''} ${s.title || ''} ${s.description || ''}`.toLowerCase();
    let matchLevel = level === 'All' || levelText.includes('all level');
    if (!matchLevel) {
      if (level === 'Bachelors') {
        matchLevel = levelText.includes('bachelor') || levelText.includes('undergraduate');
      } else if (level === 'Masters') {
        matchLevel = levelText.includes('master') || levelText.includes('graduate') || levelText.includes('postgraduate');
      } else if (level === 'PhD') {
        matchLevel = levelText.includes('phd') || levelText.includes('doctor');
      } else {
        matchLevel = levelText.includes(level.toLowerCase());
      }
    }

    const fieldText = `${s.field || ''} ${s.title || ''} ${s.description || ''}`.toLowerCase();
    let matchField = field === 'All' || (s.field || '').toLowerCase().includes('all');
    if (!matchField) {
      if (field === 'STEM') {
        matchField = fieldText.includes('stem') || fieldText.includes('science') || fieldText.includes('technology') || fieldText.includes('engineering') || fieldText.includes('math');
      } else if (field === 'Computer Science') {
        matchField = fieldText.includes('computer science') || fieldText.includes('software') || fieldText.includes('computing') || fieldText.includes('data science') || fieldText.includes('ai');
      } else {
        matchField = fieldText.includes(field.toLowerCase());
      }
    }

    const matchFunding = funding === 'All' || detectFundingType(s) === funding;

    return matchSearch && matchCountry && matchLevel && matchField && matchFunding;
  }).sort((a, b) => {
    if (sortBy === 'deadline') {
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return new Date(a.deadline) - new Date(b.deadline);
    }
    if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
    return 0;
  });

  const isEligible = (s) => {
    if (!userProfile?.cgpa || !s.min_cgpa) return true;
    return parseFloat(userProfile.cgpa) >= parseFloat(s.min_cgpa);
  };

  return (
    <View style={styles.root}>
      <StatusBar backgroundColor={theme.colors.surface} barStyle="dark-content" />

      {/* Search & Filter Header */}
      <View style={styles.fixedHeader}>
        <View style={styles.searchRow}>
          <View style={styles.searchWrap}>
            <MaterialIcons name="search" size={22} color={theme.colors.placeholder} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search title, field, country..."
              placeholderTextColor={theme.colors.placeholder}
              value={search}
              onChangeText={setSearch}
            />
          </View>
          <TouchableOpacity
            style={[styles.filterBtn, showFilters && styles.filterBtnActive]}
            onPress={() => setShowFilters(!showFilters)}
          >
            <MaterialIcons name="tune" size={24} color={showFilters ? '#fff' : theme.colors.primary} />
          </TouchableOpacity>
        </View>

        {showFilters && (
          <Animated.View entering={FadeInDown} style={styles.advancedFilters}>
             <View style={styles.filterGroup}>
               <Text style={styles.filterTitle}>Field of Study</Text>
               <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                 {FIELDS.map(f => (
                   <TouchableOpacity key={f} onPress={() => setField(f)} style={[styles.miniChip, field === f && styles.chipActive]}>
                     <Text style={[styles.miniChipText, field === f && styles.chipTextActive]}>{f}</Text>
                   </TouchableOpacity>
                 ))}
               </ScrollView>
             </View>

             <View style={styles.filterGroup}>
               <Text style={styles.filterTitle}>Funding Type</Text>
               <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                 {FUNDING.map(f => (
                   <TouchableOpacity key={f} onPress={() => setFunding(f)} style={[styles.miniChip, funding === f && styles.chipActive]}>
                     <Text style={[styles.miniChipText, funding === f && styles.chipTextActive]}>{f}</Text>
                   </TouchableOpacity>
                 ))}
               </ScrollView>
             </View>

             <View style={styles.sortRow}>
                <Text style={styles.filterTitle}>Sort By:</Text>
                <TouchableOpacity onPress={() => setSortBy('deadline')} style={styles.sortToggle}>
                   <MaterialIcons name={sortBy === 'deadline' ? "radio-button-checked" : "radio-button-unchecked"} size={18} color={theme.colors.primary} />
                   <Text style={styles.sortText}>Deadline</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSortBy('title')} style={styles.sortToggle}>
                   <MaterialIcons name={sortBy === 'title' ? "radio-button-checked" : "radio-button-unchecked"} size={18} color={theme.colors.primary} />
                   <Text style={styles.sortText}>Title</Text>
                </TouchableOpacity>
             </View>
          </Animated.View>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.colors.primary]} />
        }
      >
        {/* AI Matchmaker Banner */}
        {/* <TouchableOpacity
          style={styles.aiMatchBanner}
          onPress={() => router.push('/scholarships/matchmaker')}
        >
          <View style={styles.aiMatchIcon}>
            <MaterialIcons name="auto-awesome" size={24} color="#fff" />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.aiMatchTitle}>find you best scholarship</Text>
            <Text style={styles.aiMatchSub}>Based on your profile: CGPA {userProfile?.cgpa || 'N/A'}</Text>
          </View>
          <View style={styles.matchBadge}>
            <Text style={styles.matchBadgeText}>PRO</Text>
          </View>
        </TouchableOpacity> */}

        {/* Quick Filters */}
        <View style={styles.quickFilterSection}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {COUNTRIES.map(c => (
              <TouchableOpacity
                key={c}
                onPress={() => setCountry(c)}
                style={[styles.chip, country === c && styles.chipActive]}
              >
                <Text style={[styles.chipText, country === c && styles.chipTextActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {LEVELS.map(l => (
              <TouchableOpacity
                key={l}
                onPress={() => setLevel(l)}
                style={[styles.chip, level === l && styles.chipActive]}
              >
                <Text style={[styles.chipText, level === l && styles.chipTextActive]}>{l}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {FUNDING.map(f => (
              <TouchableOpacity
                key={f}
                onPress={() => setFunding(f)}
                style={[styles.chip, funding === f && styles.chipActive]}
              >
                <Text style={[styles.chipText, funding === f && styles.chipTextActive]}>{f}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Results Header */}
        <View style={styles.resultsHeader}>
          <Text style={styles.resultCount}>
            {loading ? 'Searching...' : `${filtered.length} scholarships found`}
          </Text>
          {(search || country !== 'All' || level !== 'All' || field !== 'All' || funding !== 'All') ? (
             <TouchableOpacity onPress={() => {setSearch(''); setCountry('All'); setLevel('All'); setField('All'); setFunding('All');}}>
               <Text style={styles.clearFilters}>Clear All</Text>
             </TouchableOpacity>
          ) : null}
        </View>

        {/* Scholarship List */}
        {loading && scholarships.length === 0 ? (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <MaterialIcons name="search-off" size={48} color={theme.colors.placeholder} />
            <Text style={styles.emptyText}>No scholarships match your filters.</Text>
            <TouchableOpacity style={styles.resetBtn} onPress={() => {setSearch(''); setCountry('All'); setLevel('All'); setField('All'); setFunding('All');}}>
              <Text style={styles.resetBtnText}>Reset Filters</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map((item, index) => (
            <ScholarshipCard
              key={item.id}
              item={item}
              index={index}
              userProfile={userProfile}
              onPress={() => {
                if (item.is_external && item.official_link) {
                  Linking.openURL(item.official_link).catch(() => {});
                } else {
                  router.push(`/scholarships/${item.id}`);
                }
              }}
              onBookmark={toggleBookmark}
            />
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Floating Action Button for Adding Scholarship */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/add-scholarship')}
        activeOpacity={0.8}
      >
        <MaterialIcons name="add" size={30} color="#fff" />
      </TouchableOpacity>

      {ToastComponent}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  fixedHeader: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingBottom: 15,
    paddingTop: Platform.OS === 'ios' ? 10 : 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
    zIndex: 100,
  },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    borderRadius: 12,
    paddingHorizontal: 15,
    height: 48,
  },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 14, color: theme.colors.textPrimary },
  filterBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.divider,
  },
  filterBtnActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  advancedFilters: {
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  filterGroup: { marginBottom: 12 },
  filterTitle: { fontSize: 12, fontWeight: 'bold', color: theme.colors.textSecondary, marginBottom: 8 },
  chipScroll: { flexDirection: 'row' },
  miniChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: theme.colors.background,
    marginRight: 8,
    borderWidth: 1,
    borderColor: theme.colors.divider
  },
  miniChipText: { fontSize: 11, color: theme.colors.textPrimary },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 15, marginTop: 5 },
  sortToggle: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sortText: { fontSize: 12, color: theme.colors.textPrimary },
  scroll: { paddingHorizontal: 20, paddingBottom: 20 },
  aiMatchBanner: {
    backgroundColor: theme.colors.surface,
    padding: 16,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
    borderWidth: 1,
    borderColor: theme.colors.divider,
    ...theme.shadows.soft,
  },
  aiMatchIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiMatchTitle: { fontSize: 15, fontWeight: 'bold', color: theme.colors.heading },
  aiMatchSub: { fontSize: 11, color: theme.colors.textSecondary, marginTop: 2 },
  matchBadge: { backgroundColor: '#FFD700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  matchBadgeText: { fontSize: 9, fontWeight: 'bold', color: '#000' },
  quickFilterSection: { marginBottom: 15 },
  chipRow: { marginBottom: 10 },
  chip: {
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.divider,
  },
  chipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontSize: 13, color: theme.colors.textSecondary, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  resultsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  resultCount: { fontSize: 13, color: theme.colors.textSecondary },
  clearFilters: { fontSize: 12, color: theme.colors.primary, fontWeight: 'bold' },
  card: {
    backgroundColor: theme.colors.surface,
    padding: 20,
    borderRadius: 20,
    marginBottom: 16,
    ...theme.shadows.soft,
    position: 'relative',
    overflow: 'hidden'
  },
  ineligibleCard: { opacity: 0.7, backgroundColor: '#fcfcfc' },
  ineligibleBadge: {
    position: 'absolute', top: 0, right: 0,
    backgroundColor: theme.colors.error,
    paddingHorizontal: 8, paddingVertical: 4,
    borderBottomLeftRadius: 10,
    flexDirection: 'row', alignItems: 'center', gap: 4, zIndex: 1
  },
  ineligibleText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: theme.colors.heading, flex: 1, marginRight: 8 },
  statusBadge: { alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginTop: 4 },
  statusBadgeText: { color: '#fff', fontSize: 9, fontWeight: 'bold' },
  bookmarkBtn: { padding: 4 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  metaBadge: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, gap: 4,
  },
  metaText: { fontSize: 12, color: theme.colors.primary, fontWeight: '600' },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  deadline: { fontSize: 13, color: theme.colors.error, fontWeight: '500' },
  amountBadge: { backgroundColor: theme.colors.mintCard, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  amountText: { color: theme.colors.success, fontWeight: 'bold', fontSize: 14 },
  trackerContainer: { marginBottom: 20, backgroundColor: '#f9f9f9', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#eee' },
  trackerHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  trackerText: { fontSize: 11, color: theme.colors.textSecondary, fontWeight: '600' },
  daysLeftText: { fontSize: 11, color: theme.colors.error, fontWeight: 'bold' },
  progressBarBg: { height: 6, backgroundColor: '#eee', borderRadius: 3, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 3 },
  applyBtn: {
    backgroundColor: theme.colors.primary, borderRadius: 12, paddingVertical: 14,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
    ...theme.shadows.soft,
  },
  applyText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  emptyBox: { alignItems: 'center', paddingVertical: 50 },
  emptyText: { fontSize: 15, color: theme.colors.placeholder, marginTop: 12 },
  resetBtn: { marginTop: 15, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: theme.colors.primary, borderRadius: 8 },
  resetBtnText: { color: '#fff', fontWeight: 'bold' },
  fab: {
    position: 'absolute',
    bottom: 25,
    right: 25,
    backgroundColor: theme.colors.primary,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    zIndex: 999,
  },
});
