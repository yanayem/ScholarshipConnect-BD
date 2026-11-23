/**
 * UNIVERSITY EXPLORER: Real-time University Search
 * - Uses Hipolabs University API for live search
 * - Browse universities by country
 * - View university details, domains, and websites
 */
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View, Text, TextInput, ScrollView, FlatList,
  TouchableOpacity, StyleSheet, StatusBar, ActivityIndicator,
  Linking, RefreshControl, Dimensions, Platform
} from 'react-native';
import { router } from 'expo-router';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../../theme';
import { cacheService } from '../../services/cache';

const { width } = Dimensions.get('window');
const API_BASE = 'http://universities.hipolabs.com';

// ─── Popular Countries for Quick Filters ────────────────────────────────────
const POPULAR_COUNTRIES = [
  { name: 'All', code: '', flag: '🌍' },
  { name: 'United States', code: 'united states', flag: '🇺🇸' },
  { name: 'United Kingdom', code: 'united kingdom', flag: '🇬🇧' },
  { name: 'Canada', code: 'canada', flag: '🇨🇦' },
  { name: 'Australia', code: 'australia', flag: '🇦🇺' },
  { name: 'Germany', code: 'germany', flag: '🇩🇪' },
  { name: 'Japan', code: 'japan', flag: '🇯🇵' },
  { name: 'Malaysia', code: 'malaysia', flag: '🇲🇾' },
  { name: 'India', code: 'india', flag: '🇮🇳' },
  { name: 'Turkey', code: 'turkey', flag: '🇹🇷' },
  { name: 'South Korea', code: 'south korea', flag: '🇰🇷' },
  { name: 'China', code: 'china', flag: '🇨🇳' },
  { name: 'France', code: 'france', flag: '🇫🇷' },
  { name: 'Netherlands', code: 'netherlands', flag: '🇳🇱' },
  { name: 'Sweden', code: 'sweden', flag: '🇸🇪' },
  { name: 'Italy', code: 'italy', flag: '🇮🇹' },
  { name: 'Saudi Arabia', code: 'saudi arabia', flag: '🇸🇦' },
];

// ─── Faculty / Department Categories ────────────────────────────────────────
const FACULTIES = [
  { name: 'All Fields', icon: 'apps', color: theme.colors.primary },
  { name: 'Engineering', icon: 'precision-manufacturing', color: '#E76F51' },
  { name: 'Medicine', icon: 'medical-services', color: '#E63946' },
  { name: 'Business', icon: 'business-center', color: '#457B9D' },
  { name: 'Computer Science', icon: 'computer', color: '#6C63FF' },
  { name: 'Law', icon: 'gavel', color: '#2D6A4F' },
  { name: 'Arts', icon: 'palette', color: '#F4A261' },
  { name: 'Science', icon: 'science', color: '#264653' },
  { name: 'Agriculture', icon: 'eco', color: '#4CAF50' },
  { name: 'Education', icon: 'menu-book', color: '#FF6B6B' },
  { name: 'Architecture', icon: 'architecture', color: '#8D6E63' },
  { name: 'Pharmacy', icon: 'local-pharmacy', color: '#00BCD4' },
];

const FACULTY_KEYWORDS = {
  Engineering: ['engineering', 'technology', 'technical', 'polytechnic'],
  Medicine: ['medical', 'medicine', 'health', 'hospital', 'nursing', 'dental'],
  Business: ['business', 'commerce', 'economics', 'management', 'finance'],
  'Computer Science': ['computer', 'technology', 'informatics', 'information', 'science'],
  Law: ['law', 'legal', 'justice'],
  Arts: ['art', 'arts', 'humanities', 'design', 'music', 'liberal'],
  Science: ['science', 'scientific', 'research', 'technology'],
  Agriculture: ['agricult', 'veterinary', 'forestry', 'fisheries'],
  Education: ['education', 'teacher', 'pedagog'],
  Architecture: ['architect', 'design', 'planning'],
  Pharmacy: ['pharmac', 'medical', 'health'],
};

export default function UniversitiesExplorer() {
  const insets = useSafeAreaInsets();
  const [universities, setUniversities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedFaculty, setSelectedFaculty] = useState('All Fields');
  const [refreshing, setRefreshing] = useState(false);
  const [totalResults, setTotalResults] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);
  const fetchedCountries = useRef(new Set());
  const searchTimeout = useRef(null);

  const mergeUniversities = useCallback((incoming, existing) => {
    const seen = new Set();
    const merged = [];
    for (const item of [...incoming, ...existing]) {
      if (!item?.name) continue;
      const key = `${item.name.toLowerCase()}__${(item.country || '').toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
    return merged;
  }, []);

  // ── Fetch Universities from Hipolabs API (silent background merge) ────────
  const fetchUniversities = useCallback(async (searchQuery = '', country = '') => {
    setLoading(true);
    try {
      let url = `${API_BASE}/search?`;
      const params = [];
      if (searchQuery.trim()) params.push(`name=${encodeURIComponent(searchQuery.trim())}`);
      if (country) params.push(`country=${encodeURIComponent(country)}`);

      // Need at least one param for Hipolabs API
      if (params.length === 0) {
        params.push('country=united states');
      }

      url += params.join('&');
      const response = await fetch(url);
      const data = await response.json();
      const incoming = Array.isArray(data) ? data : [];

      if (incoming.length > 0) {
        setUniversities((prev) => {
          const next = mergeUniversities(incoming, prev);
          setTotalResults(next.length);
          cacheService.set('universities_explorer_list', next.slice(0, 500), 1440).catch(() => {});
          return next;
        });
        if (country) fetchedCountries.current.add(country.toLowerCase());
      }
      setHasSearched(true);
    } catch (error) {
      console.error('University API Error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mergeUniversities]);

  // ── Load cached & Bangladesh universities on mount ────────────────────────
  useEffect(() => {
    cacheService.get('universities_explorer_list').then((cached) => {
      if (Array.isArray(cached) && cached.length > 0) {
        setUniversities(cached);
        setTotalResults(cached.length);
      }
    }).catch(() => {});
    fetchUniversities('', 'united states');
  }, []);

  // ── Debounced Search (only for text input changes) ────────────────────────
  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!search.trim()) return;
    searchTimeout.current = setTimeout(() => {
      if (search.length >= 2) {
        fetchUniversities(search, selectedCountry);
      }
    }, 500);
    return () => clearTimeout(searchTimeout.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const handleCountrySelect = (countryCode) => {
    setSelectedCountry(countryCode);
    // "All" — no fetch needed; show full cached pool alphabetically
    if (!countryCode) return;
    // Skip fetch if already loaded this country
    if (!search.trim() && fetchedCountries.current.has(countryCode.toLowerCase())) return;
    fetchUniversities(search, countryCode);
  };

  const filteredUniversities = useMemo(() => {
    let result = universities.filter((uni) => {
      if (selectedCountry) {
        const uniCountry = (uni.country || '').toLowerCase();
        const uniCode = (uni.alpha_two_code || '').toLowerCase();
        const countryObj = POPULAR_COUNTRIES.find(c => c.code === selectedCountry);
        // Match by alpha_two_code (e.g. 'us') or country name
        const matchesCode = countryObj && uniCode === selectedCountry.slice(0, 2).toLowerCase();
        const matchesName = uniCountry.includes(selectedCountry.toLowerCase());
        if (!matchesCode && !matchesName) return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchesName = (uni.name || '').toLowerCase().includes(q);
        const matchesCountry = (uni.country || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCountry) return false;
      }
      if (selectedFaculty !== 'All Fields') {
        const keywords = FACULTY_KEYWORDS[selectedFaculty] || [];
        const nameLower = (uni.name || '').toLowerCase();
        if (keywords.length > 0 && !keywords.some((kw) => nameLower.includes(kw))) {
          return false;
        }
      }
      return true;
    });

    // "All" country → sort alphabetically by name
    if (!selectedCountry) {
      result = [...result].sort((a, b) => a.name.localeCompare(b.name));
    }

    return result;
  }, [universities, selectedCountry, search, selectedFaculty]);

  const isShowingFallback = filteredUniversities.length === 0 && universities.length > 0 && !loading;
  const displayedUniversities = isShowingFallback
    ? [...universities].sort((a, b) => a.name.localeCompare(b.name))
    : filteredUniversities;

  const onRefresh = () => {
    setRefreshing(true);
    fetchUniversities(search, selectedCountry);
  };

  const openWebsite = (url) => {
    if (url) {
      let targetUrl = url.trim();
      if (!targetUrl.startsWith('http')) targetUrl = 'https://' + targetUrl;
      Linking.openURL(targetUrl).catch(() => {});
    }
  };

  // ── University Card ───────────────────────────────────────────────────────
  const renderUniversityCard = ({ item, index }) => (
    <Animated.View entering={FadeInDown.delay(index * 40).duration(400)}>
      <View style={styles.uniCard}>
        {/* Icon + Name */}
        <View style={styles.uniHeader}>
          <View style={styles.uniIconBox}>
            <MaterialIcons name="account-balance" size={24} color={theme.colors.primary} />
          </View>
          <View style={styles.uniNameBox}>
            <Text style={styles.uniName} numberOfLines={2}>{item.name}</Text>
            <View style={styles.uniCountryRow}>
              <MaterialIcons name="location-on" size={14} color={theme.colors.textSecondary} />
              <Text style={styles.uniCountry}>{item.country}</Text>
              {item.alpha_two_code && (
                <View style={styles.countryBadge}>
                  <Text style={styles.countryBadgeText}>{item.alpha_two_code}</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Domain & Website Info */}
        <View style={styles.uniDetails}>
          {item.domains?.length > 0 && (
            <View style={styles.detailRow}>
              <MaterialIcons name="alternate-email" size={16} color={theme.colors.primary} />
              <Text style={styles.detailText} numberOfLines={1}>
                {item.domains[0]}
              </Text>
            </View>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.uniActions}>
          {item.web_pages?.length > 0 && (
            <TouchableOpacity
              style={styles.visitBtn}
              onPress={() => openWebsite(item.web_pages[0])}
            >
              <MaterialIcons name="open-in-new" size={16} color="#FFF" />
              <Text style={styles.visitBtnText}>Website</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.scholarshipBtn}
            onPress={() => router.push({
              pathname: '/professors',
              params: { university: item.name }
            })}
          >
            <MaterialIcons name="groups" size={16} color={theme.colors.primary} />
            <Text style={styles.scholarshipBtnText}>Professors</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.scholarshipBtn}
            onPress={() => router.push({
              pathname: '/(tabs)/scholarships',
              params: { search: item.name }
            })}
          >
            <MaterialIcons name="school" size={16} color={theme.colors.primary} />
            <Text style={styles.scholarshipBtnText}>Scholarships</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.surface} />

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.heading} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>University Explorer</Text>
          <Text style={styles.headerSubtitle}>Search 10,000+ universities worldwide</Text>
        </View>
      </View>

      {/* ── Search Bar ──────────────────────────────────────────────────── */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={22} color={theme.colors.placeholder} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search university name..."
            placeholderTextColor={theme.colors.placeholder}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => { setSearch(''); fetchUniversities('', selectedCountry); }}>
              <MaterialIcons name="close" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ── Country Filters ─────────────────────────────────────────────── */}
      <View style={styles.filterSection}>
        <Text style={styles.filterLabel}>
          <MaterialIcons name="public" size={14} color={theme.colors.primary} /> Countries
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {POPULAR_COUNTRIES.map((c) => (
            <TouchableOpacity
              key={c.code + c.name}
              style={[
                styles.filterChip,
                selectedCountry === c.code && styles.filterChipActive,
              ]}
              onPress={() => handleCountrySelect(c.code)}
            >
              <Text style={styles.chipFlag}>{c.flag}</Text>
              <Text style={[
                styles.chipText,
                selectedCountry === c.code && styles.chipTextActive,
              ]}>
                {c.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* ── Faculty / Field Filters ──────────────────────────────────────── */}
      <View style={styles.filterSection}>
        <Text style={styles.filterLabel}>
          <MaterialIcons name="category" size={14} color={theme.colors.primary} /> Faculties & Fields
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FACULTIES.map((f) => (
            <TouchableOpacity
              key={f.name}
              style={[
                styles.facultyChip,
                selectedFaculty === f.name && { backgroundColor: f.color, borderColor: f.color },
              ]}
              onPress={() => setSelectedFaculty(f.name)}
            >
              <MaterialIcons
                name={f.icon}
                size={16}
                color={selectedFaculty === f.name ? '#FFF' : f.color}
              />
              <Text style={[
                styles.facultyChipText,
                selectedFaculty === f.name && { color: '#FFF' },
              ]}>
                {f.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* ── Results Count ────────────────────────────────────────────────── */}
      {(hasSearched || universities.length > 0) && (
        <View style={styles.resultsBar}>
          <Text style={styles.resultsText}>
            <MaterialIcons name="account-balance" size={14} color={theme.colors.primary} />
            {' '}{displayedUniversities.length} universities shown
          </Text>
          {isShowingFallback && (
            <Text style={{ fontSize: 11, color: theme.colors.textSecondary, marginTop: 2 }}>
              No exact match for this filter — showing loaded universities
            </Text>
          )}
        </View>
      )}

      {/* ── University List ──────────────────────────────────────────────── */}
      {loading && !refreshing && universities.length === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Searching universities...</Text>
        </View>
      ) : (
        <FlatList
          data={displayedUniversities}
          renderItem={renderUniversityCard}
          keyExtractor={(item, idx) => `${item.name}-${item.country}-${idx}`}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.colors.primary]}
              tintColor={theme.colors.primary}
            />
          }
        />
      )}
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.secondaryBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.heading,
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: theme.typography.fontFamily.regular,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: theme.colors.surface,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.secondaryBackground,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    fontFamily: theme.typography.fontFamily.medium,
    color: theme.colors.textPrimary,
  },
  filterSection: {
    paddingTop: 8,
    paddingBottom: 4,
    backgroundColor: theme.colors.surface,
  },
  filterLabel: {
    paddingHorizontal: 16,
    fontSize: 12,
    fontFamily: theme.typography.fontFamily.semiBold,
    color: theme.colors.textSecondary,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  filterRow: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: theme.colors.secondaryBackground,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 6,
  },
  filterChipActive: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  chipFlag: {
    fontSize: 16,
  },
  chipText: {
    fontSize: 13,
    fontFamily: theme.typography.fontFamily.medium,
    color: theme.colors.textPrimary,
  },
  chipTextActive: {
    color: theme.colors.primaryDark,
    fontFamily: theme.typography.fontFamily.bold,
  },
  facultyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: theme.colors.surface,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    gap: 5,
  },
  facultyChipText: {
    fontSize: 12,
    fontFamily: theme.typography.fontFamily.semiBold,
    color: theme.colors.textPrimary,
  },
  resultsBar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: theme.colors.primaryLight,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  resultsText: {
    fontSize: 13,
    fontFamily: theme.typography.fontFamily.semiBold,
    color: theme.colors.primaryDark,
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: theme.typography.fontFamily.medium,
    color: theme.colors.textSecondary,
  },
  emptyBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.heading,
    marginTop: 10,
  },
  emptyDesc: {
    fontSize: 14,
    fontFamily: theme.typography.fontFamily.regular,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
    gap: 12,
  },
  uniCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.soft,
  },
  uniHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  uniIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uniNameBox: {
    flex: 1,
  },
  uniName: {
    fontSize: 16,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.heading,
    lineHeight: 22,
  },
  uniCountryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  uniCountry: {
    fontSize: 13,
    fontFamily: theme.typography.fontFamily.medium,
    color: theme.colors.textSecondary,
  },
  countryBadge: {
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 4,
  },
  countryBadgeText: {
    fontSize: 10,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.primaryDark,
    letterSpacing: 0.5,
  },
  uniDetails: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  detailText: {
    fontSize: 13,
    fontFamily: theme.typography.fontFamily.medium,
    color: theme.colors.textSecondary,
    flex: 1,
  },
  uniActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  visitBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  visitBtnText: {
    fontSize: 13,
    fontFamily: theme.typography.fontFamily.bold,
    color: '#FFF',
  },
  scholarshipBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryLight,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  scholarshipBtnText: {
    fontSize: 13,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.primary,
  },
});
