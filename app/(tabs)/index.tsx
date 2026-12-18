import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";
import { View, StyleSheet, ScrollView, TouchableOpacity, FlatList, ActivityIndicator, RefreshControl, Modal, Animated, Pressable, Dimensions } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import { radius, useThemeMode, type ThemeColors } from "@/theme";
import ScreenTransition from "@/components/ScreenTransition";
import { ListingCard } from "@/components/ListingCard";
import { ListingSkeletonGrid } from "@/components/ListingSkeleton";
import type { Listing } from "@/types";
import {
  collection,
  query,
  orderBy,
  limit,
  startAfter,
  getDocs,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "../../services/firebase";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { registerPushToken } from "../../services/notificationService";
import { useAuthUid } from "@/hooks/useAuthUid";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const PAGE_SIZE = 24;
const STALE_AFTER_MS = 15_000;

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "electronics", label: "Electronics" },
  { id: "clothing", label: "Clothing" },
  { id: "furniture", label: "Furniture" },
  { id: "food", label: "Food" },
  { id: "vehicles", label: "Vehicles" },
  { id: "others", label: "Others" },
];

const LOCATION_OPTIONS = [
  "All Locations",
  "Quezon City",
  "Manila",
  "Makati",
  "Taguig",
  "Pasig",
];

const SORT_OPTIONS = [
  { id: "newest", label: "Newest first", icon: "time-outline" },
  { id: "oldest", label: "Oldest first", icon: "hourglass-outline" },
  { id: "price_asc", label: "Price: Low to High", icon: "trending-up-outline" },
  {
    id: "price_desc",
    label: "Price: High to Low",
    icon: "trending-down-outline",
  },
  { id: "title_asc", label: "Name: A to Z", icon: "text-outline" },
];

type SortId = "newest" | "oldest" | "price_asc" | "price_desc" | "title_asc";

const keyExtractor = (item: Listing) => item.id;

const createdMs = (item: Listing) => {
  const time = item.createdAt ? new Date(item.createdAt).getTime() : 0;
  return Number.isNaN(time) ? 0 : time;
};

export default function HomeTab() {
  const { theme, isDarkMode } = useThemeMode();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const [search, setSearch] = useState("");
  const params = useLocalSearchParams<{ searchQuery?: string }>();
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedLocation, setSelectedLocation] = useState("All Locations");
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationSearch, setLocationSearch] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const cursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const hasMoreRef = useRef(true);
  const fetchingRef = useRef(false);
  const lastFetchRef = useRef(0);
  const uid = useAuthUid();
  const unreadCount = useUnreadNotifications();
  const [sortBy, setSortBy] = useState<SortId>("newest");
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const [slideAnim] = useState(() => new Animated.Value(SCREEN_HEIGHT));

  // Sync the search box when a new ?searchQuery= param arrives
  // (adjusting state during render instead of in an effect).
  const paramSearch = Array.isArray(params.searchQuery)
    ? params.searchQuery[0]
    : params.searchQuery;
  const [syncedParam, setSyncedParam] = useState<string | undefined>(undefined);
  if (paramSearch !== syncedParam) {
    setSyncedParam(paramSearch);
    if (paramSearch) setSearch(paramSearch);
  }

  const openSortModal = () => {
    setSortModalVisible(true);
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  };

  const closeSortModal = () => {
    Animated.timing(slideAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 250,
      useNativeDriver: true,
    }).start(() => setSortModalVisible(false));
  };

  const handleSelectSort = (id: SortId) => {
    setSortBy(id);
    closeSortModal();
  };

  useEffect(() => {
    const setupNotifications = async () => {
      // Check if function exists before calling to prevent crash
      if (uid && typeof registerPushToken === "function") {
        try {
          await registerPushToken(uid);
        } catch (e) {
          console.warn("Push registration failed:", e);
        }
      }
    };
    setupNotifications();
  }, [uid]);

  const fetchPage = useCallback(async (reset: boolean) => {
    if (fetchingRef.current) return;
    if (!reset && !hasMoreRef.current) return;
    fetchingRef.current = true;

    try {
      const constraints: QueryConstraint[] = [orderBy("createdAt", "desc")];
      if (!reset && cursorRef.current) {
        constraints.push(startAfter(cursorRef.current));
      }
      constraints.push(limit(PAGE_SIZE));
      const snap = await getDocs(
        query(collection(db, "listings"), ...constraints),
      );
      const page = snap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Listing,
      );
      cursorRef.current = snap.docs[snap.docs.length - 1] ?? cursorRef.current;
      hasMoreRef.current = snap.docs.length === PAGE_SIZE;
      lastFetchRef.current = Date.now();
      setListings((prev) => (reset ? page : [...prev, ...page]));
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      fetchingRef.current = false;
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  // Load on first focus and refresh when returning after a while (e.g. after posting).
  useFocusEffect(
    useCallback(() => {
      if (Date.now() - lastFetchRef.current > STALE_AFTER_MS) {
        void fetchPage(true);
      }
    }, [fetchPage]),
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    void fetchPage(true);
  }, [fetchPage]);

  const handleEndReached = useCallback(() => {
    if (!hasMoreRef.current || fetchingRef.current) return;
    setLoadingMore(true);
    void fetchPage(false);
  }, [fetchPage]);

  const openListing = useCallback(
    (id: string) => router.navigate(`/listing/${id}` as any),
    [router],
  );

  const clearFilters = () => {
    setSearch("");
    setSelectedCategory("all");
    setSelectedLocation("All Locations");
  };

  const filtered = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    let result = listings.filter((item) => {
      const matchesCategory =
        selectedCategory === "all" ||
        item.category === selectedCategory.toLowerCase();
      const searchableText = [
        item.title,
        item.description,
        item.category,
        item.location,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchesSearch = !normalizedSearch || searchableText.includes(normalizedSearch);
      const matchesLocation =
        selectedLocation === "All Locations" ||
        item.location === selectedLocation;
      return matchesCategory && matchesSearch && matchesLocation;
    });

    switch (sortBy) {
      case "newest":
        result = [...result].sort((a, b) => createdMs(b) - createdMs(a));
        break;
      case "oldest":
        result = [...result].sort((a, b) => createdMs(a) - createdMs(b));
        break;
      case "price_asc":
        result = [...result].sort(
          (a, b) => Number(a.price ?? 0) - Number(b.price ?? 0),
        );
        break;
      case "price_desc":
        result = [...result].sort(
          (a, b) => Number(b.price ?? 0) - Number(a.price ?? 0),
        );
        break;
      case "title_asc":
        result = [...result].sort((a, b) =>
          (a.title ?? "").localeCompare(b.title ?? ""),
        );
        break;
    }

    return result;
  }, [listings, selectedCategory, search, selectedLocation, sortBy]);

  const getReverseGeocodedLocation = async (
    coords: Location.LocationObjectCoords,
  ) => {
    const [address] = await Location.reverseGeocodeAsync({
      latitude: coords.latitude,
      longitude: coords.longitude,
    });
    const city =
      address.city || address.subregion || address.region || address.district;
    const barangay = address.name || address.street;
    if (barangay && city && barangay !== city) return `${barangay}, ${city}`;
    return city || barangay || "Current Location";
  };

  const fetchCurrentLocation = async () => {
    setLocationError("");
    setGpsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLocationError("GPS permission denied.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      });
      const locationLabel = await getReverseGeocodedLocation(position.coords);
      setSelectedLocation(locationLabel);
      setLocationOpen(false);
      setLocationSearch("");
    } catch {
      setLocationError("Unable to get current location.");
    } finally {
      setGpsLoading(false);
    }
  };

  const isSortActive = sortBy !== "newest";

  return (
    <ScreenTransition style={styles.container}>
      <View style={styles.container}>
      <View style={styles.topPanel}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              style={styles.locationButton}
              onPress={() => setLocationOpen((prev) => !prev)}
              activeOpacity={0.8}
            >
              <Ionicons name="location-outline" size={16} color={theme.text} />
              <Text style={styles.location}>{selectedLocation}</Text>
              <Ionicons
                name={locationOpen ? "chevron-up-outline" : "chevron-down-outline"}
                size={14}
                color={theme.muted}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.notifButton}
            onPress={() => router.push("/notifications" as any)}
            activeOpacity={0.8}
          >
            <Ionicons
              name="notifications-outline"
              size={22}
              color={theme.text}
            />
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {locationOpen && (
          <View style={styles.locationMenu}>
            <TouchableOpacity
              style={styles.locationAction}
              activeOpacity={0.8}
              onPress={fetchCurrentLocation}
            >
              <Text style={styles.locationActionText}>
                {gpsLoading
                  ? "Getting GPS location..."
                  : "Use current GPS location"}
              </Text>
            </TouchableOpacity>
            <TextInput
              style={styles.locationSearchInput}
              placeholder="Search locations"
              placeholderTextColor={theme.placeholder}
              value={locationSearch}
              onChangeText={setLocationSearch}
            />
            {locationError ? (
              <Text style={styles.locationError}>{locationError}</Text>
            ) : null}
            <ScrollView style={styles.locationList} nestedScrollEnabled>
              {LOCATION_OPTIONS.filter((loc) =>
                loc.toLowerCase().includes(locationSearch.toLowerCase()),
              ).map((loc) => (
                <TouchableOpacity
                  key={loc}
                  style={[
                    styles.locationOption,
                    selectedLocation === loc && styles.locationOptionActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => {
                    setSelectedLocation(loc);
                    setLocationOpen(false);
                    setLocationSearch("");
                  }}
                >
                  <Text
                    style={[
                      styles.locationOptionText,
                      selectedLocation === loc &&
                        styles.locationOptionTextActive,
                    ]}
                  >
                    {loc}
                  </Text>
                </TouchableOpacity>
              ))}
              {locationSearch.trim().length > 0 &&
                !LOCATION_OPTIONS.some(
                  (loc) =>
                    loc.toLowerCase() === locationSearch.trim().toLowerCase(),
                ) && (
                  <TouchableOpacity
                    style={styles.locationOption}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedLocation(locationSearch.trim());
                      setLocationOpen(false);
                      setLocationSearch("");
                    }}
                  >
                    <Text style={styles.locationOptionText}>
                      Use {locationSearch.trim()}
                    </Text>
                  </TouchableOpacity>
                )}
            </ScrollView>
          </View>
        )}

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color={theme.secondary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search listings..."
              placeholderTextColor={theme.placeholder}
              value={search}
              onChangeText={setSearch}
            />

            <TouchableOpacity
              style={styles.visualButton}
              onPress={() => router.push("/visual-search" as any)}
              activeOpacity={0.8}
            >
              <Ionicons name="camera-outline" size={20} color={theme.subtext} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[styles.sortButton, isSortActive && styles.sortButtonActive]}
            onPress={openSortModal}
            activeOpacity={0.8}
          >
            <Ionicons
              name="swap-vertical-outline"
              size={18}
              color={isSortActive ? theme.primaryText : theme.text}
            />
            {isSortActive && (
              <Text style={styles.sortButtonText} numberOfLines={1}>
                {
                  SORT_OPTIONS.find((s) => s.id === sortBy)
                    ?.label.split(":")[0]
                    .split(" ")[0]
                }
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoryScroll}
          contentContainerStyle={styles.categoryContent}
        >
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.categoryChip,
                selectedCategory === cat.id && styles.categoryChipActive,
              ]}
              onPress={() => setSelectedCategory(cat.id)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.categoryLabel,
                  selectedCategory === cat.id && styles.categoryLabelActive,
                ]}
              >
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Listings */}
      {loading ? (
        <ListingSkeletonGrid theme={theme} isDark={isDarkMode} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={keyExtractor}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.6}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons
                name={loadError ? "cloud-offline-outline" : "search-outline"}
                size={44}
                color={theme.secondary}
              />
              <Text style={styles.emptyTitle}>
                {loadError ? "Couldn't load listings" : "No listings found"}
              </Text>
              <Text style={styles.emptyText}>
                {loadError
                  ? "Check your connection and try again."
                  : "Try a different search, category or location."}
              </Text>
              <TouchableOpacity
                style={styles.emptyButton}
                activeOpacity={0.85}
                onPress={loadError ? handleRefresh : clearFilters}
                accessibilityRole="button"
              >
                <Text style={styles.emptyButtonText}>
                  {loadError ? "Retry" : "Clear filters"}
                </Text>
              </TouchableOpacity>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator
                style={styles.footerSpinner}
                color={theme.primary}
              />
            ) : null
          }
          renderItem={({ item }) => (
            <ListingCard
              item={item}
              theme={theme}
              isDark={isDarkMode}
              onPress={openListing}
            />
          )}
        />
      )}

      {/* Sort Bottom Sheet */}
      <Modal
        visible={sortModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeSortModal}
      >
        <Pressable style={styles.modalOverlay} onPress={closeSortModal}>
          <Animated.View
            style={[
              styles.bottomSheet,
              { transform: [{ translateY: slideAnim }] },
            ]}
          >
            <Pressable>
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle}>Sort by</Text>
              {SORT_OPTIONS.map((option) => {
                const isSelected = sortBy === option.id;
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[
                      styles.sortOption,
                      isSelected && styles.sortOptionActive,
                    ]}
                    onPress={() => handleSelectSort(option.id as SortId)}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.sortOptionIcon,
                        isSelected && styles.sortOptionIconActive,
                      ]}
                    >
                      <Ionicons
                        name={option.icon as any}
                        size={18}
                        color={isSelected ? theme.primary : theme.subtext}
                      />
                    </View>
                    <Text
                      style={[
                        styles.sortOptionLabel,
                        isSelected && styles.sortOptionLabelActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={20}
                        color={theme.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>
      </View>
    </ScreenTransition>
  );
}

const getStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: "transparent" },
    topPanel: { paddingHorizontal: 16, paddingTop: 52, paddingBottom: 4 },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },
    headerLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
    locationButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 6,
    },
    location: { fontSize: 16, color: theme.text, fontWeight: "600" },
    locationMenu: {
      position: "absolute",
      top: 44,
      left: 16,
      width: 264,
      borderRadius: radius.md,
      backgroundColor: theme.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      overflow: "hidden",
      zIndex: 1000,
    },
    locationAction: { paddingHorizontal: 16, paddingVertical: 14 },
    locationActionText: { fontSize: 14, color: theme.primary, fontWeight: "600" },
    locationSearchInput: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      color: theme.text,
      fontSize: 14,
      backgroundColor: theme.card,
    },
    locationError: {
      color: theme.danger,
      paddingHorizontal: 16,
      paddingVertical: 10,
      fontSize: 13,
    },
    locationList: { maxHeight: 180 },
    locationOption: { paddingVertical: 12, paddingHorizontal: 16 },
    locationOptionActive: { backgroundColor: theme.card },
    locationOptionText: { fontSize: 14, color: theme.text },
    locationOptionTextActive: { color: theme.primary, fontWeight: "600" },
    notifButton: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    badge: {
      position: "absolute",
      top: 2,
      right: 0,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 4,
    },
    badgeText: { fontSize: 10, fontWeight: "600", color: theme.primaryText },
    searchRow: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      marginBottom: 12,
    },
    searchBox: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.card,
      borderRadius: radius.md,
      paddingHorizontal: 12,
      height: 44,
      gap: 8,
    },
    searchInput: { flex: 1, fontSize: 15, color: theme.text, padding: 0 },
    visualButton: {
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    sortButton: {
      height: 44,
      minWidth: 44,
      borderRadius: radius.md,
      backgroundColor: theme.card,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 6,
      paddingHorizontal: 12,
    },
    sortButtonActive: { backgroundColor: theme.primary },
    sortButtonText: {
      fontSize: 12,
      fontWeight: "600",
      color: theme.primaryText,
      maxWidth: 60,
    },
    categoryScroll: { flexGrow: 0, flexShrink: 0 },
    categoryContent: { paddingVertical: 2, alignItems: "center", gap: 8 },
    categoryChip: {
      height: 34,
      paddingHorizontal: 14,
      borderRadius: 17,
      justifyContent: "center",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    categoryChipActive: { backgroundColor: theme.text, borderColor: theme.text },
    categoryLabel: { fontSize: 13, fontWeight: "400", color: theme.subtext },
    categoryLabelActive: { color: theme.background, fontWeight: "600" },
    listContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 },
    row: { justifyContent: "space-between", marginBottom: 12 },
    footerSpinner: { paddingVertical: 20 },
    empty: {
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 72,
      paddingHorizontal: 32,
      gap: 8,
    },
    emptyTitle: { fontSize: 17, color: theme.text, fontWeight: "600" },
    emptyText: {
      fontSize: 14,
      color: theme.secondary,
      textAlign: "center",
      lineHeight: 20,
    },
    emptyButton: {
      marginTop: 12,
      height: 44,
      paddingHorizontal: 24,
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyButtonText: { color: theme.text, fontSize: 14, fontWeight: "600" },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.4)",
      justifyContent: "flex-end",
    },
    bottomSheet: {
      backgroundColor: theme.surface,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingHorizontal: 20,
      paddingBottom: 32,
      paddingTop: 12,
    },
    sheetHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.border,
      alignSelf: "center",
      marginBottom: 16,
    },
    sheetTitle: {
      fontSize: 17,
      fontWeight: "600",
      color: theme.text,
      marginBottom: 8,
    },
    sortOption: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    sortOptionActive: {},
    sortOptionIcon: { width: 24, alignItems: "center", justifyContent: "center" },
    sortOptionIconActive: {},
    sortOptionLabel: { flex: 1, fontSize: 15, color: theme.text },
    sortOptionLabelActive: { color: theme.primary, fontWeight: "600" },
  });
