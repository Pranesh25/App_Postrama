import React, { useMemo, useState, useEffect } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  Archive,
  ArrowLeft,
  BookOpen,
  Clock,
  FileText,
  Pencil,
  PenLine,
  Share2,
  Trash2,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Avatar } from "@/components/ui/Avatar";
import { ShareVideoModal } from "@/components/video/ShareVideoModal";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/providers/AuthProvider";
import { getAppUrl } from "@/lib/utils/appUrl";
import { formatRelativeTime } from "@/lib/utils/postMetrics";

const ALL_TAGS = [
  "All",
  "Tech",
  "Business",
  "Lifestyle",
  "Opinion",
  "Health",
  "Finance",
  "Science",
  "Travel",
  "Food",
  "Entertainment",
  "Education",
  "Sports",
] as const;

type BlogTab = "all" | "following" | "mine";

type ArticleRow = {
  id: string;
  slug?: string | null;
  user_id: string;
  title: string;
  content: string;
  summary: string | null;
  cover_url: string | null;
  status: string;
  read_time_minutes: number;
  published_at: string | null;
  created_at: string;
  tags: string[];
  author: {
    username: string;
    display_name: string;
    avatar_url: string | null;
  };
};

function makeExcerpt(row: { summary?: string | null; content?: string | null }): string {
  const source = (row.summary && row.summary.trim()) || row.content || "";
  const cleaned = source
    .replace(/<[^>]+>/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_>`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > 160 ? `${cleaned.slice(0, 160)}…` : cleaned;
}

/**
 * Postrama Blog — inspired by old_web Blog.tsx + ArticleCard.tsx,
 * styled in true OLED black (#000000) Doodled/Zine theme:
 * - All 13 category filter chips
 * - Tabs: All Articles | Following | My Articles (with Edit / Delete / Share)
 * - Cover images, author avatars, read time, tags, and Share modal
 */
export default function BlogScreen() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;

  const [activeTab, setActiveTab] = useState<BlogTab>("all");
  const [selectedTag, setSelectedTag] = useState<string>("All");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<{ id: string; title: string } | null>(
    null
  );

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "Blog — Postrama";
    }
  }, []);

  const { data, isLoading, error } = useQuery({
    queryKey: ["blog-hub-v2", userId],
    queryFn: async (): Promise<{
      all: ArticleRow[];
      following: ArticleRow[];
      mine: ArticleRow[];
    }> => {
      if (!supabase) return { all: [], following: [], mine: [] };

      const [allRes, myRes, followsRes] = await Promise.all([
        supabase
          .from("articles")
          .select(
            "id, slug, title, content, summary, cover_url, cover_image_url, status, read_time_minutes, published_at, created_at, user_id, tags"
          )
          .eq("status", "published")
          .order("published_at", { ascending: false })
          .limit(50),
        userId
          ? supabase
              .from("articles")
              .select(
                "id, slug, title, content, summary, cover_url, cover_image_url, status, read_time_minutes, published_at, created_at, user_id, tags"
              )
              .eq("user_id", userId)
              .order("updated_at", { ascending: false })
              .limit(50)
          : Promise.resolve({ data: [] as any[] }),
        userId
          ? supabase.from("follows").select("following_id").eq("follower_id", userId)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const rawAll = (allRes.data ?? []) as any[];
      const rawMine = (myRes.data ?? []) as any[];
      const followingIds = ((followsRes.data ?? []) as any[])
        .map((f) => f.following_id)
        .filter(Boolean);

      let rawFollowing: any[] = [];
      if (followingIds.length > 0) {
        const fRes = await supabase
          .from("articles")
          .select(
            "id, slug, title, content, summary, cover_url, cover_image_url, status, read_time_minutes, published_at, created_at, user_id, tags"
          )
          .eq("status", "published")
          .in("user_id", followingIds)
          .order("published_at", { ascending: false })
          .limit(30);
        rawFollowing = (fRes.data ?? []) as any[];
      }

      const uniqueIds = Array.from(
        new Set([
          ...rawAll.map((a) => a.user_id),
          ...rawMine.map((a) => a.user_id),
          ...rawFollowing.map((a) => a.user_id),
        ].filter(Boolean))
      );

      const profileMap = new Map<
        string,
        { username: string; display_name: string; avatar_url: string | null }
      >();
      if (uniqueIds.length > 0) {
        const { data: profs } = await supabase
          .from("public_profiles")
          .select("id, username, display_name, avatar_url")
          .in("id", uniqueIds);
        (profs ?? []).forEach((p) => {
          if (p.id) {
            profileMap.set(p.id, {
              username: p.username ?? "member",
              display_name: p.display_name ?? p.username ?? "Member",
              avatar_url: p.avatar_url ?? null,
            });
          }
        });
      }

      const mapRow = (r: any): ArticleRow => ({
        id: r.id,
        slug: r.slug ?? null,
        user_id: r.user_id,
        title: r.title ?? "Untitled article",
        content: r.content ?? "",
        summary: r.summary ?? null,
        cover_url: r.cover_url || r.cover_image_url || null,
        status: r.status ?? "published",
        read_time_minutes: r.read_time_minutes ?? 1,
        published_at: r.published_at ?? null,
        created_at: r.created_at,
        tags: Array.isArray(r.tags) ? r.tags : [],
        author: profileMap.get(r.user_id) ?? {
          username: "member",
          display_name: "Member",
          avatar_url: null,
        },
      });

      return {
        all: rawAll.map(mapRow),
        following: rawFollowing.map(mapRow),
        mine: rawMine.map(mapRow),
      };
    },
  });

  const filterByTag = (list: ArticleRow[]) => {
    if (selectedTag === "All") return list;
    const target = selectedTag.toLowerCase();
    return list.filter((a) => a.tags.some((t) => t.toLowerCase() === target));
  };

  const allArticles = useMemo(() => filterByTag(data?.all ?? []), [data?.all, selectedTag]);
  const followingArticles = useMemo(
    () => filterByTag(data?.following ?? []),
    [data?.following, selectedTag]
  );
  const myArticles = useMemo(() => filterByTag(data?.mine ?? []), [data?.mine, selectedTag]);

  const activeList =
    activeTab === "all"
      ? allArticles
      : activeTab === "following"
        ? followingArticles
        : myArticles;

  const handleDeleteArticle = async (articleId: string) => {
    if (!supabase || !userId) return;
    setDeletingId(articleId);
    try {
      await supabase
        .from("articles")
        .delete()
        .eq("id", articleId)
        .eq("user_id", userId);
      await queryClient.invalidateQueries({ queryKey: ["blog-hub-v2"] });
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (article: ArticleRow) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm(`Delete "${article.title}"? This cannot be undone.`)) {
        void handleDeleteArticle(article.id);
      }
      return;
    }
    Alert.alert(
      "Delete article?",
      `"${article.title}" will be permanently removed.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => void handleDeleteArticle(article.id),
        },
      ]
    );
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 48,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 820, gap: 16 }}>
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Pressable
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace("/")
                }
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: "#131315",
                  borderWidth: 1.3,
                  borderColor: "#2e2c2a",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ArrowLeft size={18} color="#f5f0e6" />
              </Pressable>
              <View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                  <BookOpen size={18} color="#fa8231" />
                  <Text
                    style={{
                      fontSize: 21,
                      fontWeight: "900",
                      color: "#f5f0e6",
                      letterSpacing: -0.3,
                    }}
                  >
                    Blog
                  </Text>
                </View>
                <Svg width={48} height={6} viewBox="0 0 48 6">
                  <Path
                    d="M1 3 Q6 0 12 3 T24 3 T36 3 T47 3"
                    fill="none"
                    stroke="#fa8231"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable
                onPress={() => router.push("/blog/archive")}
                accessibilityLabel="Blog archive"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  borderWidth: 1.2,
                  borderColor: "#2e2c2a",
                  backgroundColor: "#131315",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Archive size={16} color="#c8a34b" />
              </Pressable>

              <Pressable
                onPress={() =>
                  isAuthenticated
                    ? router.push("/blog/write")
                    : router.push({ pathname: "/auth", params: { next: "/blog/write" } })
                }
                style={({ pressed }) => [
                  {
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    borderRadius: 999,
                    backgroundColor: "#fa8231",
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <PenLine size={14} color="#ffffff" />
                <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                  {isAuthenticated ? "Write Article" : "Sign in to Write"}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Tag Filter Chips (all 13 from old website) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ flexDirection: "row", gap: 8, paddingVertical: 2 }}
          >
            {ALL_TAGS.map((tag) => {
              const active = selectedTag === tag;
              return (
                <Pressable
                  key={tag}
                  onPress={() => setSelectedTag(tag)}
                  style={{
                    borderRadius: 999,
                    borderWidth: 1.2,
                    borderColor: active ? "#fa8231" : "#2e2c2a",
                    backgroundColor: active ? "rgba(250,130,49,0.16)" : "#131315",
                    paddingHorizontal: 13,
                    paddingVertical: 6,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: active ? "800" : "600",
                      color: active ? "#fa8231" : "#c8c2b8",
                    }}
                  >
                    {tag}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Tabs: All Articles | Following | My Articles */}
          <View style={{ flexDirection: "row", gap: 8 }}>
            {(
              [
                { id: "all", label: "All Articles" },
                ...(userId
                  ? [
                      { id: "following", label: "Following" },
                      { id: "mine", label: "My Articles" },
                    ]
                  : []),
              ] as Array<{ id: BlogTab; label: string }>
            ).map((t) => {
              const active = activeTab === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setActiveTab(t.id)}
                  style={{
                    borderRadius: 999,
                    borderWidth: 1.2,
                    borderColor: active ? "#c8a34b" : "#2e2c2a",
                    backgroundColor: active ? "rgba(200,163,75,0.16)" : "#131315",
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: active ? "800" : "600",
                      color: active ? "#c8a34b" : "#9e9890",
                    }}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Content */}
          {isLoading ? (
            <ActivityIndicator color="#fa8231" style={{ paddingVertical: 48 }} />
          ) : error ? (
            <Text style={{ paddingVertical: 40, textAlign: "center", fontSize: 13.5, color: "#fca5a5" }}>
              {error instanceof Error ? error.message : "Could not load articles."}
            </Text>
          ) : activeList.length === 0 ? (
            <View
              style={{
                borderRadius: 22,
                borderWidth: 1.4,
                borderStyle: "dashed",
                borderColor: "#2e2c2a",
                backgroundColor: "#0e0e10",
                paddingHorizontal: 20,
                paddingVertical: 54,
                alignItems: "center",
                gap: 10,
              }}
            >
              <FileText size={28} color="#c8a34b" />
              <Text style={{ fontSize: 15, fontWeight: "800", color: "#f5f0e6", textAlign: "center" }}>
                {activeTab === "following"
                  ? selectedTag !== "All"
                    ? `No articles tagged "${selectedTag}" from people you follow.`
                    : "No articles from people you follow yet."
                  : activeTab === "mine"
                    ? selectedTag !== "All"
                      ? `None of your articles are tagged "${selectedTag}".`
                      : "You haven't written any articles yet."
                    : selectedTag !== "All"
                      ? `No articles tagged "${selectedTag}" yet.`
                      : "No articles published yet."}
              </Text>
              <Pressable
                onPress={() => {
                  if (selectedTag !== "All") {
                    setSelectedTag("All");
                  } else if (activeTab === "following") {
                    setActiveTab("all");
                  } else {
                    router.push("/blog/write");
                  }
                }}
                style={{
                  marginTop: 4,
                  borderRadius: 999,
                  backgroundColor: "#fa8231",
                  paddingHorizontal: 18,
                  paddingVertical: 9,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#ffffff" }}>
                  {selectedTag !== "All"
                    ? "Clear filter"
                    : activeTab === "following"
                      ? "Explore all articles"
                      : "Write your first article ✦"}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              {activeList.map((article) => {
                const excerpt = makeExcerpt(article);
                const dateSource = article.published_at || article.created_at;
                const isMine = activeTab === "mine" || article.user_id === userId;

                return (
                  <Pressable
                    key={article.id}
                    onPress={() =>
                      router.push({
                        pathname: "/blog/[articleId]",
                        params: { articleId: article.slug || article.id },
                      })
                    }
                    style={({ pressed }) => [
                      {
                        borderRadius: 20,
                        borderWidth: 1.3,
                        borderColor: "#2e2c2a",
                        backgroundColor: "#131315",
                        overflow: "hidden",
                      },
                      pressed && { opacity: 0.88 },
                    ]}
                  >
                    {article.cover_url ? (
                      <Image
                        source={{ uri: article.cover_url }}
                        style={{ width: "100%", height: 190 }}
                        resizeMode="cover"
                      />
                    ) : null}

                    <View style={{ padding: 16, gap: 10 }}>
                      {/* Author + Draft badge */}
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                        }}
                      >
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            router.push({
                              pathname: "/blog/author/[username]",
                              params: { username: article.author.username },
                            });
                          }}
                          style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                        >
                          <Avatar
                            size="xs"
                            src={article.author.avatar_url}
                            fallback={article.author.display_name}
                          />
                          <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#f5f0e6" }}>
                            {article.author.display_name}
                          </Text>
                          <Text style={{ fontSize: 12, color: "#78736c" }}>
                            · {formatRelativeTime(dateSource)}
                          </Text>
                        </Pressable>

                        {article.status !== "published" ? (
                          <View
                            style={{
                              borderRadius: 999,
                              backgroundColor: "rgba(200,163,75,0.16)",
                              borderWidth: 1,
                              borderColor: "rgba(200,163,75,0.45)",
                              paddingHorizontal: 8,
                              paddingVertical: 2,
                            }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#c8a34b" }}>
                              Draft
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      {/* Title */}
                      <Text
                        numberOfLines={2}
                        style={{
                          fontSize: 18,
                          fontWeight: "900",
                          color: "#ffffff",
                          lineHeight: 24,
                          letterSpacing: -0.2,
                        }}
                      >
                        {article.title}
                      </Text>

                      {/* Excerpt */}
                      {excerpt ? (
                        <Text
                          numberOfLines={2}
                          style={{ fontSize: 13.5, color: "#b8b2a8", lineHeight: 20 }}
                        >
                          {excerpt}
                        </Text>
                      ) : null}

                      {/* Tags */}
                      {article.tags.length > 0 ? (
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                          {article.tags.map((t) => (
                            <View
                              key={t}
                              style={{
                                borderRadius: 999,
                                backgroundColor: "rgba(250,130,49,0.14)",
                                paddingHorizontal: 10,
                                paddingVertical: 3,
                              }}
                            >
                              <Text style={{ fontSize: 11, fontWeight: "700", color: "#fa8231" }}>
                                {t}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}

                      {/* Meta + Actions */}
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          borderTopWidth: 1,
                          borderStyle: "dashed",
                          borderTopColor: "#262523",
                          paddingTop: 10,
                        }}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                          <Clock size={13} color="#9e9890" />
                          <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                            {article.read_time_minutes} min read
                          </Text>
                        </View>

                        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                          {isMine ? (
                            <>
                              <Pressable
                                onPress={(e) => {
                                  e.stopPropagation();
                                  router.push({
                                    pathname: "/blog/write",
                                    params: { id: article.id },
                                  } as never);
                                }}
                                hitSlop={8}
                              >
                                <Pencil size={15} color="#c8a34b" />
                              </Pressable>
                              <Pressable
                                onPress={(e) => {
                                  e.stopPropagation();
                                  confirmDelete(article);
                                }}
                                disabled={deletingId === article.id}
                                hitSlop={8}
                              >
                                <Trash2 size={15} color="#fca5a5" />
                              </Pressable>
                            </>
                          ) : null}

                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              setShareTarget({ id: article.id, title: article.title });
                            }}
                            hitSlop={8}
                          >
                            <Share2 size={15} color="#9e9890" />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <ShareVideoModal
        visible={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        title={shareTarget?.title || "Read on Postrama"}
        url={
          shareTarget
            ? `${getAppUrl()}/blog/${shareTarget.id}`
            : `${getAppUrl()}/blog`
        }
      />
    </SafeAreaView>
  );
}
