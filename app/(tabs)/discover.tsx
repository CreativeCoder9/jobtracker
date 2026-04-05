import { useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CompanyCard } from "../../components/CompanyCard";
import { GlassHeader } from "../../components/ui/GlassHeader";
import { GridSurface } from "../../components/ui/GridSurface";
import { api } from "../../convex/_generated/api";
import { colors, fonts, radius } from "../../constants/theme";

export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const params = useLocalSearchParams<{ companyId?: string }>();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedIndustry, setSelectedIndustry] = useState("All");

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedQuery(searchInput);
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  const normalizedQuery = debouncedQuery.trim();

  const listResultsQuery = useQuery(api.companies.list, {
    industry: selectedIndustry === "All" ? undefined : selectedIndustry,
  });
  const listResults = useMemo(() => listResultsQuery ?? [], [listResultsQuery]);

  const searchResultsQuery = useQuery(
    api.companies.search,
    normalizedQuery ? { query: normalizedQuery } : "skip",
  );
  const searchResults = useMemo(
    () => searchResultsQuery ?? [],
    [searchResultsQuery],
  );

  const spotlightCompany = useQuery(api.companies.getSpotlight);
  const industryOptionsQuery = useQuery(api.companies.listIndustries);
  const industryOptions = useMemo(
    () => industryOptionsQuery ?? [],
    [industryOptionsQuery],
  );

  const industryFilters = useMemo(
    () => ["All", ...industryOptions],
    [industryOptions],
  );

  const companies = useMemo(() => {
    const baseResults = normalizedQuery ? searchResults : listResults;
    const filteredByIndustry =
      selectedIndustry === "All"
        ? baseResults
        : baseResults.filter((item) => item.industry === selectedIndustry);

    if (!params.companyId) {
      return filteredByIndustry;
    }

    const selectedId = String(params.companyId);
    const selectedCompany = filteredByIndustry.find((item) => String(item._id) === selectedId);
    if (!selectedCompany) {
      return filteredByIndustry;
    }

    return [
      selectedCompany,
      ...filteredByIndustry.filter((item) => String(item._id) !== selectedId),
    ];
  }, [listResults, normalizedQuery, params.companyId, searchResults, selectedIndustry]);

  const renderSpotlight = () => {
    if (!spotlightCompany) {
      return null;
    }

    return (
      <View style={styles.spotlightSection}>
        <Text style={styles.sectionTitle}>Spotlight</Text>
        <CompanyCard
          company={spotlightCompany}
          onPress={(companyId) => router.push(`/company/${companyId}` as never)}
          spotlight
        />
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <GlassHeader title="Discover" />
      <GridSurface>
        <FlatList
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: isDesktop ? 32 : insets.top + 88,
              paddingLeft: isDesktop ? 252 : 20,
              paddingBottom: 28,
            },
          ]}
          data={companies}
          key={isDesktop ? "grid" : "list"}
          numColumns={isDesktop ? 2 : 1}
          columnWrapperStyle={isDesktop ? styles.columnWrapper : undefined}
          keyExtractor={(item) => item._id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No companies found</Text>
              <Text style={styles.emptyBody}>
                Try a different search term or industry filter.
              </Text>
            </View>
          }
          ListFooterComponent={renderSpotlight}
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              <View style={styles.searchWrap}>
                <Text style={styles.searchLabel}>Search Companies</Text>
                <TextInput
                  onChangeText={setSearchInput}
                  placeholder="Search by company name"
                  placeholderTextColor={colors.outline}
                  style={styles.searchInput}
                  value={searchInput}
                />
              </View>

              <View style={styles.filterWrap}>
                <Text style={styles.searchLabel}>Industry</Text>
                <ScrollView
                  contentContainerStyle={styles.filtersRow}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                >
                  {industryFilters.map((industry) => {
                    const selected = selectedIndustry === industry;

                    return (
                      <Pressable
                        accessibilityRole="button"
                        key={industry}
                        onPress={() => setSelectedIndustry(industry)}
                        style={({ pressed }) => [
                          styles.filterPill,
                          selected && styles.filterPillSelected,
                          pressed && styles.filterPillPressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterPillLabel,
                            selected && styles.filterPillLabelSelected,
                          ]}
                        >
                          {industry}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <Text style={styles.sectionTitle}>Companies</Text>
            </View>
          }
          renderItem={({ item }) => (
            <CompanyCard
              company={item}
              highlighted={params.companyId ? String(item._id) === String(params.companyId) : false}
              onPress={(companyId) => router.push(`/company/${companyId}` as never)}
            />
          )}
          showsVerticalScrollIndicator={false}
        />
      </GridSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.surface,
    flex: 1,
  },
  content: {
    alignSelf: "center",
    maxWidth: 1024,
    width: "100%",
    gap: 12,
    paddingHorizontal: 20,
  },
  columnWrapper: {
    gap: 12,
  },
  headerBlock: {
    gap: 14,
    marginBottom: 4,
  },
  searchWrap: {
    gap: 8,
  },
  searchLabel: {
    color: colors.onSurface,
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  searchInput: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.12)",
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.onSurface,
    fontFamily: fonts.body,
    fontSize: 14,
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  filterWrap: {
    gap: 8,
  },
  filtersRow: {
    gap: 8,
    paddingRight: 10,
  },
  filterPill: {
    alignItems: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.12)",
    borderRadius: radius.full,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  filterPillSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterPillPressed: {
    opacity: 0.88,
  },
  filterPillLabel: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  filterPillLabelSelected: {
    color: colors.surfaceContainerLowest,
  },
  sectionTitle: {
    color: colors.onSurface,
    fontFamily: fonts.headline,
    fontSize: 20,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  spotlightSection: {
    gap: 10,
    marginBottom: 4,
    marginTop: 12,
  },
  emptyCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: "rgba(28,27,27,0.1)",
    borderRadius: radius.lg,
    borderWidth: 1,
    marginTop: 4,
    padding: 16,
  },
  emptyTitle: {
    color: colors.onSurface,
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
  },
  emptyBody: {
    color: colors.onSurfaceVariant,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
});
