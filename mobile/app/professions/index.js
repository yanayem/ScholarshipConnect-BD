/**
 * PROFESSIONS EXPLORER: Real-time Career & Profession Directory
 * - Uses European Commission ESCO API (free, no key required)
 * - Persistent cache so loaded professions are never removed
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TextInput, ScrollView, FlatList,
  TouchableOpacity, StyleSheet, StatusBar, ActivityIndicator,
  RefreshControl
} from 'react-native';
import { router } from 'expo-router';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../../theme';
import { cacheService } from '../../services/cache';

const ESCO_API = 'https://ec.europa.eu/esco/api/search';

const PROFESSION_CATEGORIES = [
  { name: 'Engineering', query: 'engineer', icon: 'precision-manufacturing' },
  { name: 'Software & IT', query: 'software', icon: 'computer' },
  { name: 'Healthcare', query: 'doctor', icon: 'medical-services' },
  { name: 'Business', query: 'analyst', icon: 'business-center' },
  { name: 'Education', query: 'teacher', icon: 'menu-book' },
  { name: 'Science', query: 'scientist', icon: 'science' },
  { name: 'Law', query: 'lawyer', icon: 'gavel' },
  { name: 'Design', query: 'designer', icon: 'palette' },
];

export default function ProfessionsExplorer() {
  const insets = useSafeAreaInsets();
  const [professions, setProfessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Engineering');
  const searchTimeout = useRef(null);

  const mergeProfessions = useCallback((incoming, existing) => {
    const seen = new Set();
    const merged = [];
    for (const item of [...incoming, ...existing]) {
      if (!item?.title) continue;
      const key = item.title.toLowerCase().trim();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
    return merged;
  }, []);

  const fetchProfessions = useCallback(async (queryText = 'engineer') => {
    setLoading(true);
    try {
      const q = queryText.trim() || 'engineer';
      const url = `${ESCO_API}?type=occupation&language=en&text=${encodeURIComponent(q)}&limit=30`;
      const response = await fetch(url);
      const data = await response.json();
      const results = (data?._embedded?.results || []).map((item) => ({
        id: item.uri || item.title,
        title: item.title,
        code: item.code || '',
      }));

      if (results.length > 0) {
        setProfessions((prev) => {
          const next = mergeProfessions(results, prev);
          cacheService.set('professions_explorer_list', next.slice(0, 500), 1440).catch(() => {});
          return next;
        });
      }
    } catch (error) {
      console.error('Profession API Error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mergeProfessions]);

  useEffect(() => {
    cacheService.get('professions_explorer_list').then((cached) => {
      if (Array.isArray(cached) && cached.length > 0) {
        setProfessions(cached);
      }
    }).catch(() => {});
    fetchProfessions('engineer');
  }, [fetchProfessions]);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (search.trim().length >= 2) {
      searchTimeout.current = setTimeout(() => {
        fetchProfessions(search);
      }, 500);
    }
    return () => clearTimeout(searchTimeout.current);
  }, [search, fetchProfessions]);

  const handleCategorySelect = (cat) => {
    setSelectedCategory(cat.name);
    fetchProfessions(cat.query);
  };

  const renderProfessionCard = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardRow}>
        <View style={styles.iconBox}>
          <MaterialIcons name="work-outline" size={22} color={theme.colors.primary} />
        </View>
        <View style={styles.cardTextBox}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {item.title}
          </Text>
          {item.code ? (
            <Text style={styles.cardCode}>Code: {item.code}</Text>
          ) : null}
        </View>
      </View>

      <TouchableOpacity
        style={styles.scholarshipBtn}
        onPress={() => router.push({
          pathname: '/(tabs)/scholarships',
          params: { search: item.title }
        })}
      >
        <MaterialIcons name="school" size={16} color={theme.colors.primary} />
        <Text style={styles.scholarshipBtnText}>Find Related Scholarships</Text>
      </TouchableOpacity>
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
          <Text style={styles.headerTitle}>Professions & Careers</Text>
          <Text style={styles.headerSubtitle}>Explore global career paths</Text>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={22} color={theme.colors.placeholder} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search profession (e.g. software, nurse)..."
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
          {PROFESSION_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.name;
            return (
              <TouchableOpacity
                key={cat.name}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => handleCategorySelect(cat)}
              >
                <MaterialIcons
                  name={cat.icon}
                  size={16}
                  color={active ? '#FFF' : theme.colors.primary}
                />
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {professions.length > 0 && (
        <View style={styles.resultsBar}>
          <Text style={styles.resultsText}>{professions.length} professions loaded</Text>
          {loading && <ActivityIndicator size="small" color={theme.colors.primary} />}
        </View>
      )}

      {loading && !refreshing && professions.length === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading professions...</Text>
        </View>
      ) : (
        <FlatList
          data={professions}
          renderItem={renderProfessionCard}
          keyExtractor={(item, idx) => `${item.id}-${idx}`}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchProfessions(search || 'engineer');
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
  filterRow: {
    paddingHorizontal: 16,
    gap: 8,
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
  listContent: {
    padding: 16,
    paddingBottom: 100,
    gap: 12,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadows.soft,
    gap: 12,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTextBox: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.heading,
    textTransform: 'capitalize',
  },
  cardCode: {
    fontSize: 12,
    fontFamily: theme.typography.fontFamily.regular,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  scholarshipBtn: {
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
