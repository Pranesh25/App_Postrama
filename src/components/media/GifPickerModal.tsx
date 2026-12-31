import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { RefreshCw, Search, Sparkles, X } from "lucide-react-native";
import { supabase } from "@/integrations/supabase/client";

export type GiphyKind = "gifs" | "stickers";

export interface SelectedGiphyItem {
  id: string;
  url: string;
  previewUrl: string;
  title: string;
  kind: GiphyKind;
}

interface GiphyRawItem {
  id: string;
  title?: string;
  images?: {
    fixed_width_small?: { url?: string };
    fixed_width?: { url?: string };
    downsized_medium?: { url?: string };
    original?: { url?: string };
  };
}

interface GifPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (item: SelectedGiphyItem) => void;
}

/**
 * Reusable GIF & Sticker picker backed by the live `giphy-proxy` Edge Function.
 * Keeps GIPHY_API_KEY strictly server-side.
 */
export function GifPickerModal({
  visible,
  onClose,
  onSelect,
}: GifPickerModalProps) {
  const [kind, setKind] = useState<GiphyKind>("gifs");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<SelectedGiphyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const reqIdRef = useRef(0);

  const loadItems = useCallback(async (targetKind: GiphyKind, query: string) => {
    if (!supabase) {
      setErrorMsg("Backend is not configured.");
      return;
    }
    const id = ++reqIdRef.current;
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke("giphy-proxy", {
        body: {
          searchTerm: query.trim(),
          limit: 24,
          offset: 0,
          kind: targetKind,
        },
      });
      if (id !== reqIdRef.current) return;
      if (error) {
        const msg =
          error.message?.includes("401") ||
          error.message?.toLowerCase().includes("unauthorized")
            ? "Sign in to browse GIFs & stickers."
            : error.message || "Could not load GIFs from GIPHY.";
        setErrorMsg(msg);
        setItems([]);
        return;
      }

      const rawList: GiphyRawItem[] = Array.isArray(data?.data) ? data.data : [];
      const mapped: SelectedGiphyItem[] = [];
      for (const raw of rawList) {
        const preview =
          raw.images?.fixed_width_small?.url ||
          raw.images?.fixed_width?.url ||
          raw.images?.original?.url;
        const full =
          raw.images?.fixed_width?.url ||
          raw.images?.downsized_medium?.url ||
          raw.images?.original?.url ||
          preview;
        if (!preview || !full) continue;
        mapped.push({
          id: raw.id,
          url: full,
          previewUrl: preview,
          title: raw.title || (targetKind === "stickers" ? "Sticker" : "GIF"),
          kind: targetKind,
        });
      }
      setItems(mapped);
    } catch (err) {
      if (id !== reqIdRef.current) return;
      setErrorMsg(
        err instanceof Error ? err.message : "Could not reach GIPHY proxy."
      );
      setItems([]);
    } finally {
      if (id === reqIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    const delay = search.trim() ? 350 : 0;
    const timer = setTimeout(() => {
      void loadItems(kind, search);
    }, delay);
    return () => clearTimeout(timer);
  }, [visible, kind, search, loadItems]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Sparkles size={17} color="#fa8231" />
              <Text style={styles.title}>GIFs & Stickers</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Close GIF picker"
            >
              <X size={18} color="#c8c2b8" />
            </Pressable>
          </View>

          {/* Tabs */}
          <View style={styles.tabs}>
            {(
              [
                { id: "gifs", label: "GIFs" },
                { id: "stickers", label: "Stickers" },
              ] as const
            ).map((t) => {
              const active = kind === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setKind(t.id)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                >
                  <Text
                    style={[styles.tabLabel, active && styles.tabLabelActive]}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Search */}
          <View style={styles.searchWrap}>
            <Search size={15} color="#8f8a84" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={
                kind === "stickers"
                  ? "Search GIPHY stickers..."
                  : "Search GIPHY GIFs..."
              }
              placeholderTextColor="#6b6660"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.searchInput}
            />
            {search ? (
              <Pressable onPress={() => setSearch("")} hitSlop={8}>
                <X size={15} color="#8f8a84" />
              </Pressable>
            ) : null}
          </View>

          {/* Body */}
          <View style={styles.body}>
            {loading ? (
              <View style={styles.center}>
                <ActivityIndicator size="large" color="#fa8231" />
                <Text style={styles.mutedText}>
                  Loading {search.trim() ? "results" : "trending"}...
                </Text>
              </View>
            ) : errorMsg ? (
              <View style={styles.center}>
                <Text style={styles.errorText}>{errorMsg}</Text>
                <Pressable
                  onPress={() => void loadItems(kind, search)}
                  style={styles.retryBtn}
                >
                  <RefreshCw size={14} color="#ffffff" />
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </View>
            ) : items.length === 0 ? (
              <View style={styles.center}>
                <Text style={styles.mutedText}>
                  No {kind} found for "{search.trim()}".
                </Text>
              </View>
            ) : (
              <FlatList
                data={items}
                numColumns={3}
                keyExtractor={(item) => `${item.kind}-${item.id}`}
                columnWrapperStyle={styles.gridRow}
                contentContainerStyle={styles.gridContent}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => {
                      onSelect(item);
                      onClose();
                    }}
                    style={({ pressed }) => [
                      styles.tile,
                      item.kind === "stickers" && styles.stickerTile,
                      pressed && { opacity: 0.75 },
                    ]}
                    accessibilityLabel={item.title}
                  >
                    <Image
                      source={{ uri: item.previewUrl }}
                      style={styles.tileImg}
                      resizeMode={
                        item.kind === "stickers" ? "contain" : "cover"
                      }
                    />
                  </Pressable>
                )}
              />
            )}
          </View>

          {/* Attribution (GIPHY ToS) */}
          <Text style={styles.attribution}>Powered by GIPHY</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#131315",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: "#2e2c2a",
    height: "72%",
    maxHeight: 620,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: "#f5f0e6",
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1f1e1c",
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#2e2c2a",
    backgroundColor: "#0a0a0b",
  },
  tabBtnActive: {
    backgroundColor: "#fa8231",
    borderColor: "#fa8231",
  },
  tabLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#a39d94",
  },
  tabLabelActive: {
    color: "#ffffff",
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#2a2826",
    backgroundColor: "#0a0a0b",
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#f5f0e6",
    paddingVertical: 0,
  },
  body: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 20,
  },
  mutedText: {
    fontSize: 13,
    color: "#9e9890",
    textAlign: "center",
  },
  errorText: {
    fontSize: 13,
    color: "#fca5a5",
    textAlign: "center",
    lineHeight: 18,
  },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    backgroundColor: "#fa8231",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#ffffff",
  },
  gridContent: {
    gap: 8,
    paddingBottom: 8,
  },
  gridRow: {
    gap: 8,
  },
  tile: {
    flex: 1,
    height: 110,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#0a0a0b",
    borderWidth: 1,
    borderColor: "#262523",
  },
  stickerTile: {
    backgroundColor: "#1d1c1a",
  },
  tileImg: {
    width: "100%",
    height: "100%",
  },
  attribution: {
    marginTop: 6,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.4,
    color: "#6b6660",
  },
});
