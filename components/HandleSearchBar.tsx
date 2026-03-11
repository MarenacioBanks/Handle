import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { handleRegistry } from '@/lib/handle-registry';
import { normalizeHandle } from '@/lib/handle-validation';
import { VerifiedBadge } from './VerifiedBadge';

interface SearchResult {
  id: string;
  handle: string;
  full_name: string;
  avatar_url: string | null;
  verified: boolean;
}

interface HandleSearchBarProps {
  onSelectUser: (user: SearchResult) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

export function HandleSearchBar({
  onSelectUser,
  placeholder = 'Search by handle...',
  autoFocus = false,
}: HandleSearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    if (!query || query.length < 2) {
      setResults([]);
      setShowResults(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const searchResults = await handleRegistry.searchByHandle(query, 10);
        setResults(searchResults);
        setShowResults(true);
      } catch (error) {
        console.error('Error searching handles:', error);
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300); // 300ms debounce

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelectUser = (user: SearchResult) => {
    setQuery('');
    setShowResults(false);
    onSelectUser(user);
  };

  const renderSearchResult = ({ item }: { item: SearchResult }) => (
    <TouchableOpacity style={styles.resultItem} onPress={() => handleSelectUser(item)}>
      <View style={styles.resultAvatar}>
        {item.avatar_url ? (
          <Text style={styles.avatarText}>{item.handle[0]?.toUpperCase()}</Text>
        ) : (
          <Ionicons name="person" size={24 as any} color={Colors.primary} />
        )}
      </View>

      <View style={styles.resultInfo}>
        <View style={styles.resultHeader}>
          <Text style={styles.resultHandle}>@{item.handle}</Text>
          {item.verified && <VerifiedBadge size="small" />}
        </View>
        <Text style={styles.resultName} numberOfLines={1}>
          {item.full_name}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={Colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={(text) => setQuery(normalizeHandle(text))}
          placeholder={placeholder}
          placeholderTextColor={Colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          autoFocus={autoFocus}
        />
        {isSearching && (
          <ActivityIndicator size="small" color={Colors.primary as any} style={styles.loader} />
        )}
        {query.length > 0 && !isSearching && (
          <TouchableOpacity onPress={() => setQuery('')} style={styles.clearButton}>
            <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {showResults && (
        <View style={styles.resultsContainer}>
          {results.length > 0 ? (
            <FlatList
              data={results}
              renderItem={renderSearchResult}
              keyExtractor={(item) => item.id}
              style={styles.resultsList}
              keyboardShouldPersistTaps="handled"
            />
          ) : (
            <View style={styles.noResults}>
              <Ionicons name="search-outline" size={48} color={Colors.textMuted} />
              <Text style={styles.noResultsText}>No users found</Text>
              <Text style={styles.noResultsSubtext}>Try a different handle</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    height: 48,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  input: {
    ...Typography.body,
    flex: 1,
    color: Colors.text,
    paddingVertical: 0,
  },
  loader: {
    marginLeft: Spacing.sm,
  },
  clearButton: {
    padding: Spacing.xs,
    marginLeft: Spacing.xs,
  },
  resultsContainer: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    maxHeight: 300,
    overflow: 'hidden',
  },
  resultsList: {
    maxHeight: 300,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  resultAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  avatarText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
  },
  resultInfo: {
    flex: 1,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  resultHandle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  resultName: {
    ...Typography.caption,
    color: Colors.textMuted,
    marginTop: 2,
  },
  noResults: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  noResultsText: {
    ...Typography.body,
    color: Colors.textMuted,
    marginTop: Spacing.sm,
    fontWeight: '600',
  },
  noResultsSubtext: {
    ...Typography.caption,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
  },
});
