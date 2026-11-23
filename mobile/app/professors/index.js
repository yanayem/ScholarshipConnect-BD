/**
 * PROFESSIONS -> PROFESSORS & FACULTY EXPLORER
 * - Uses OpenAlex API (free, no key required)
 * - Persistent cache so loaded professors are never removed
 */
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View, Text, TextInput, ScrollView, FlatList,
  TouchableOpacity, StyleSheet, StatusBar, ActivityIndicator,
  RefreshControl, Linking
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../../theme';
import { cacheService } from '../../services/cache';

const OPENALEX_API = 'https://api.openalex.org/authors';

const RESEARCH_FIELDS = [
  { name: 'All', query: 'university professor', icon: 'groups', keywords: [] },
  { name: 'Computer Science', query: 'computer science', icon: 'computer', keywords: ['computer', 'software', 'machine learning', 'artificial intelligence', 'data'] },
  { name: 'Engineering', query: 'electrical mechanical engineering', icon: 'precision-manufacturing', keywords: ['engineering', 'electrical', 'mechanical', 'civil', 'robotics'] },
  { name: 'Medicine', query: 'medicine public health', icon: 'medical-services', keywords: ['medicine', 'medical', 'health', 'clinical', 'biology'] },
  { name: 'Business', query: 'economics finance management', icon: 'business-center', keywords: ['economics', 'finance', 'business', 'management'] },
  { name: 'Science', query: 'physics chemistry mathematics', icon: 'science', keywords: ['physics', 'chemistry', 'mathematics', 'quantum'] },
  { name: 'Education', query: 'education pedagogy', icon: 'menu-book', keywords: ['education', 'teaching', 'learning'] },
  { name: 'Law', query: 'international law policy', icon: 'gavel', keywords: ['law', 'legal', 'policy', 'governance'] },
];

export default function ProfessorsExplorer() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const initialUni = typeof params?.university === 'string' ? params.university : '';

  const [professors, setProfessors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState(initialUni);
  const [selectedField, setSelectedField] = useState('All');
  const searchTimeout = useRef(null);

  const mergeProfessors = useCallback((incoming, existing) => {
    const seen = new Set();
    const merged = [];
    for (const item of [...incoming, ...existing]) {
      if (!item?.name) continue;
      const key = `${item.name.toLowerCase()}__${(item.university || '').toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
    return merged;
  }, []);

  const fetchProfessors = useCallback(async (queryText = 'computer science') => {
    setLoading(true);
    try {
      const q = queryText.trim() || 'computer science';
      const url = `${OPENALEX_API}?search=${encodeURIComponent(q)}&per-page=30`;
      const response = await fetch(url);
      const data = await response.json();
      const rawResults = Array.isArray(data?.results) ? data.results : [];

      const results = rawResults.map((item) => {
        const inst = Array.isArray(item.last_known_institutions) && item.last_known_institutions.length > 0
          ? item.last_known_institutions[0]
          : null;
        const topics = Array.isArray(item.topics)
          ? item.topics.slice(0, 3).map((t) => t.display_name).filter(Boolean)
          : [];
        return {
          id: item.id || item.display_name,
          name: item.display_name || 'Unknown Researcher',
          university: inst?.display_name || 'Academic Institution',
          countryCode: inst?.country_code || '',
          topics,
          worksCount: item.works_count || 0,
          citedByCount: item.cited_by_count || 0,
          profileUrl: item.orcid || item.id || '',
        };
      });

      if (results.length > 0) {
        setProfessors((prev) => {
          const next = mergeProfessors(results, prev);
          cacheService.set('professors_explorer_list', next.slice(0, 400), 1440).catch(() => {});
          return next;
        });
      }
    } catch (error) {
      console.error('Professors API Error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mergeProfessors]);

  useEffect(() => {
    cacheService.get('professors_explorer_list').then((cached) => {
      if (Array.isArray(cached) && cached.length > 0) {
        setProfessors(cached);
      }
    }).catch(() => {});
    fetchProfessors(initialUni || 'computer science');
  }, [initialUni, fetchProfessors]);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (search.trim().length >= 2) {
      searchTimeout.current = setTimeout(() => {
        fetchProfessors(search);
      }, 500);
    }
    return () => clearTimeout(searchTimeout.current);
  }, [search, fetchProfessors]);

  const handleFieldSelect = (field) => {
    setSelectedField(field.name);
    const combined = search.trim() ? `${search.trim()} ${field.query}` : field.query;
    fetchProfessors(combined);
  };

  const filteredProfessors = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fieldObj = RESEARCH_FIELDS.find((f) => f.name === selectedField);
    const fieldKeywords = fieldObj?.keywords || [];

    return professors.filter((p) => {
      if (q) {
        const mName = p.name.toLowerCase().includes(q);
        const mUni = (p.university || '').toLowerCase().includes(q);
        const mTopic = (p.topics || []).some((t) => t.toLowerCase().includes(q));
        if (!mName && !mUni && !mTopic) return false;
      }
      if (selectedField !== 'All' && fieldKeywords.length > 0) {
        const topicText = (p.topics || []).join(' ').toLowerCase();
        if (!fieldKeywords.some((kw) => topicText.includes(kw))) return false;
      }
      return true;
    });
  }, [professors, search, selectedField]);

  const displayedProfessors =
    filteredProfessors.length === 0 && professors.length > 0 && !loading
      ? professors
      : filteredProfessors;

  const renderProfessorCard = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardRow}>
        <View style={styles.avatarBox}>
          <Text style={styles.avatarText}>{item.name.charAt(0)}</Text>
        </View>
        <View style={styles.cardTextBox}>
          <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.cardUni} numberOfLines={1}>
            {item.university}{item.countryCode ? ` (${item.countryCode})` : ''}
          </Text>
        </View>
      </View>

      {item.topics?.length > 0 && (
        <View style={styles.topicsRow}>
          {item.topics.map((t) => (
            <View key={t} style={styles.topicBadge}>
              <Text style={styles.topicText} numberOfLines={1}>{t}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.statsRow}>
        <Text style={styles.statText}>{item.worksCount} papers</Text>
        <Text style={styles.statText}>•</Text>
        <Text style={styles.statText}>{item.citedByCount} citations</Text>
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.visitBtn}
          onPress={() => {
            const url = `https://www.google.com/search?q=${encodeURIComponent(`"${item.name}" "${item.university}" email`)}`;
            Linking.openURL(url).catch(() => {});
          }}
        >
          <MaterialIcons name="mail-outline" size={15} color="#FFF" />
          <Text style={styles.visitBtnText}>Find Email</Text>
        </TouchableOpacity>
        {item.profileUrl ? (
          <TouchableOpacity
            style={styles.scholarshipBtn}
            onPress={() => Linking.openURL(item.profileUrl).catch(() => {})}
          >
            <MaterialIcons name="open-in-new" size={15} color={theme.colors.primary} />
            <Text style={styles.scholarshipBtnText}>Profile</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.surface} />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.heading} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Professors</Text>
          <Text style={styles.headerSubtitle}>Search supervisors & researchers</Text>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={22} color={theme.colors.placeholder} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search professor, university, or topic..."
            placeholderTextColor={theme.colors.placeholder}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialIcons name="close" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.filterSection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {RESEARCH_FIELDS.map((field) => {
            const active = selectedField === field.name;
            return (
              <TouchableOpacity
                key={field.name}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => handleFieldSelect(field)}
              >
                <MaterialIcons
                  name={field.icon}
                  size={16}
                  color={active ? '#FFF' : theme.colors.primary}
                />
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {field.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {displayedProfessors.length > 0 && (
        <View style={styles.resultsBar}>
          <Text style={styles.resultsText}>{displayedProfessors.length} professors shown</Text>
          {loading && <ActivityIndicator size="small" color={theme.colors.primary} />}
        </View>
      )}

      {loading && !refreshing && professors.length === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading professors...</Text>
        </View>
      ) : (
        <FlatList
          data={displayedProfessors}
          renderItem={renderProfessorCard}
          keyExtractor={(item, idx) => `${item.id}-${idx}`}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchProfessors(search || 'computer science');
              }}
              colors={[theme.colors.primary]}
              tintColor={theme.colors.primary}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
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
    paddingVertical: 8,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  filterRow: { paddingHorizontal: 16, gap: 8 },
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
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontFamily: theme.typography.fontFamily.medium,
    color: theme.colors.textPrimary,
  },
  chipTextActive: {
    color: '#FFF',
    fontFamily: theme.typography.fontFamily.bold,
  },
  resultsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  listContent: { padding: 16, paddingBottom: 100, gap: 12 },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.soft,
    gap: 10,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.primaryDark,
  },
  cardTextBox: { flex: 1 },
  cardTitle: {
    fontSize: 15,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.heading,
  },
  cardUni: {
    fontSize: 12,
    fontFamily: theme.typography.fontFamily.medium,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  topicsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  topicBadge: {
    backgroundColor: theme.colors.secondaryBackground,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  topicText: {
    fontSize: 11,
    fontFamily: theme.typography.fontFamily.medium,
    color: theme.colors.textSecondary,
  },
  statsRow: { flexDirection: 'row', gap: 8 },
  statText: {
    fontSize: 12,
    fontFamily: theme.typography.fontFamily.regular,
    color: theme.colors.textSecondary,
  },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  visitBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingVertical: 9,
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
    paddingVertical: 9,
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
