import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  ImagePlus,
  Maximize2,
  Minimize2,
  Save,
  Send,
  X,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { RichBlogEditor } from "@/components/blog/RichBlogEditor";
import { supabase } from "@/integrations/supabase/client";
import { sanitizeArticleHtml } from "@/lib/utils/sanitizeHtml";
import { estimateReadTime } from "@/lib/data/batch2Repository";
import { uploadPostMedia } from "@/lib/data/mediaUpload";
import { useAuth } from "@/providers/AuthProvider";

const PREDEFINED_TAGS = [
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

const MAX_TAGS = 3;

function stripHtmlForStats(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Full Blog Write & Edit Page (inspired by old_web BlogWrite.tsx + WysiwygEditor.tsx):
 * - Rich WYSIWYG toolbar (H1–H5, Bold, Italic, Underline, Strikethrough,
 *   Highlight, Text Color, Align, Lists, Blockquote, Code, Link, Image, YouTube)
 * - Cover image upload
 * - Up to 3 categories (matching old website)
 * - Focus Mode toggle, Live Preview mode, Auto-save draft, Edit existing article
 */
export default function BlogWriteScreen() {
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id?: string; edit?: string }>();
  const editParam = params.id || params.edit || null;
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;

  const [articleId, setArticleId] = useState<string | null>(editParam);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [focusMode, setFocusMode] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [savingMode, setSavingMode] = useState<"draft" | "published" | null>(null);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedRef = useRef(false);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = articleId ? "Edit Article — Postrama" : "Write Article — Postrama";
    }
  }, [articleId]);

  // Load existing article when editing
  useEffect(() => {
    if (!supabase || !editParam || !userId || loadedRef.current) return;
    loadedRef.current = true;
    void supabase
      .from("articles")
      .select("id, title, summary, meta_description, content, cover_url, cover_image_url, tags")
      .eq("id", editParam)
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setArticleId(data.id);
        setTitle(data.title ?? "");
        setSummary(data.summary ?? (data as any).meta_description ?? "");
        setContent(data.content ?? "");
        setCoverUrl((data as any).cover_url || (data as any).cover_image_url || null);
        setSelectedTags(Array.isArray(data.tags) ? data.tags.slice(0, MAX_TAGS) : []);
      });
  }, [editParam, userId]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= MAX_TAGS) {
        setFeedback({ text: `You can choose up to ${MAX_TAGS} categories.`, isError: true });
        return prev;
      }
      return [...prev, tag];
    });
  };

  const handlePickCover = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    if (!userId) {
      router.push({ pathname: "/auth", params: { next: "/blog/write" } });
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setUploadingCover(true);
      setFeedback(null);
      try {
        const up = await uploadPostMedia(userId, {
          file,
          uri: URL.createObjectURL(file),
          kind: "image",
        });
        setCoverUrl(up.url);
      } catch (err) {
        setFeedback({
          text: err instanceof Error ? err.message : "Could not upload cover image.",
          isError: true,
        });
      } finally {
        setUploadingCover(false);
      }
    };
    input.click();
  };

  const persistArticle = useCallback(
    async (status: "draft" | "published", silent = false) => {
      if (!supabase || !userId) {
        if (!silent) router.push({ pathname: "/auth", params: { next: "/blog/write" } });
        return null;
      }
      const plain = stripHtmlForStats(content);
      if (!title.trim() || !plain) {
        if (!silent) {
          setFeedback({
            text: "Please add both a title and article content.",
            isError: true,
          });
        }
        return null;
      }

      if (!silent) {
        setSavingMode(status);
        setFeedback(null);
      }

      const payload: Record<string, unknown> = {
        user_id: userId,
        title: title.trim(),
        content,
        summary: summary.trim() || null,
        meta_description: summary.trim() || null,
        cover_url: coverUrl,
        cover_image_url: coverUrl,
        tags: selectedTags,
        read_time_minutes: estimateReadTime(plain),
        status,
        updated_at: new Date().toISOString(),
        ...(status === "published" ? { published_at: new Date().toISOString() } : {}),
      };

      try {
        let savedId = articleId;
        if (savedId) {
          const { error } = await supabase
            .from("articles")
            .update(payload as any)
            .eq("id", savedId)
            .eq("user_id", userId);
          if (error) throw error;
        } else {
          const { data, error } = await supabase
            .from("articles")
            .insert(payload as any)
            .select("id")
            .single();
          if (error) throw error;
          savedId = data.id;
          setArticleId(savedId);
        }

        const timeLabel = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
        setLastSaved(timeLabel);

        await queryClient.invalidateQueries({ queryKey: ["blog-hub-v2"] });
        await queryClient.invalidateQueries({ queryKey: ["blog-articles"] });
        await queryClient.invalidateQueries({ queryKey: ["blog-archive"] });

        if (!silent && status === "published" && savedId) {
          router.replace({
            pathname: "/blog/[articleId]",
            params: { articleId: savedId },
          });
        } else if (!silent) {
          setFeedback({ text: `Draft saved at ${timeLabel}`, isError: false });
        }
        return savedId;
      } catch (err) {
        if (!silent) {
          setFeedback({
            text: err instanceof Error ? err.message : "Could not save article.",
            isError: true,
          });
        }
        return null;
      } finally {
        if (!silent) setSavingMode(null);
      }
    },
    [userId, title, content, summary, coverUrl, selectedTags, articleId, queryClient]
  );

  // Quiet auto-save every 4 seconds while writing
  useEffect(() => {
    if (!isAuthenticated || !userId || !title.trim() || !stripHtmlForStats(content)) return;
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      void persistArticle("draft", true);
    }, 4000);
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, [title, content, summary, coverUrl, selectedTags, isAuthenticated, userId, persistArticle]);

  const plainText = stripHtmlForStats(content);
  const wordCount = plainText ? plainText.split(/\s+/).length : 0;
  const readMins = estimateReadTime(plainText);

  return (
    <SafeAreaView
      edges={["top", "left", "right", "bottom"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      {/* Top Action Bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: "#1f1f22",
          backgroundColor: "#000000",
          gap: 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/blog")
            }
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: "#131315",
              borderWidth: 1.2,
              borderColor: "#2e2c2a",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowLeft size={17} color="#f5f0e6" />
          </Pressable>
          <View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <BookOpen size={15} color="#fa8231" />
              <Text style={{ fontSize: 15, fontWeight: "900", color: "#f5f0e6" }}>
                {articleId ? "Edit" : "Write"}
              </Text>
            </View>
            {lastSaved ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <CheckCircle2 size={10} color="#6ee7b7" />
                <Text style={{ fontSize: 10, color: "#6ee7b7", fontWeight: "600" }}>
                  Saved {lastSaved}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          <Pressable
            onPress={() => setFocusMode((v) => !v)}
            accessibilityLabel="Focus mode"
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              borderWidth: 1.2,
              borderColor: focusMode ? "#c8a34b" : "#2e2c2a",
              backgroundColor: focusMode ? "rgba(200,163,75,0.16)" : "#131315",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {focusMode ? (
              <Minimize2 size={14} color="#c8a34b" />
            ) : (
              <Maximize2 size={14} color="#9e9890" />
            )}
          </Pressable>

          <Pressable
            onPress={() => setPreviewMode((v) => !v)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              borderRadius: 999,
              borderWidth: 1.2,
              borderColor: previewMode ? "#fa8231" : "#2e2c2a",
              backgroundColor: previewMode ? "rgba(250,130,49,0.16)" : "#131315",
              paddingHorizontal: 11,
              paddingVertical: 7,
            }}
          >
            <Eye size={13} color={previewMode ? "#fa8231" : "#c8c2b8"} />
            <Text style={{ fontSize: 12, fontWeight: "700", color: previewMode ? "#fa8231" : "#c8c2b8" }}>
              {previewMode ? "Edit" : "Preview"}
            </Text>
          </Pressable>

          <Pressable
            disabled={savingMode !== null}
            onPress={() => void persistArticle("draft")}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              borderRadius: 999,
              borderWidth: 1.2,
              borderColor: "#2e2c2a",
              backgroundColor: "#131315",
              paddingHorizontal: 12,
              paddingVertical: 7,
            }}
          >
            {savingMode === "draft" ? (
              <ActivityIndicator size="small" color="#fa8231" />
            ) : (
              <Save size={13} color="#c8c2b8" />
            )}
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#f5f0e6" }}>
              Draft
            </Text>
          </Pressable>

          <Pressable
            disabled={savingMode !== null}
            onPress={() => void persistArticle("published")}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              borderRadius: 999,
              backgroundColor: "#fa8231",
              paddingHorizontal: 14,
              paddingVertical: 7,
            }}
          >
            {savingMode === "published" ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Send size={13} color="#ffffff" />
            )}
            <Text style={{ fontSize: 12, fontWeight: "800", color: "#ffffff" }}>
              Publish
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          alignItems: "center",
          paddingHorizontal: 16,
          paddingTop: 18,
          paddingBottom: 68,
        }}
      >
        <View style={{ width: "100%", maxWidth: focusMode ? 760 : 860, gap: 15 }}>
          {feedback ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                borderRadius: 12,
                borderWidth: 1,
                borderColor: feedback.isError
                  ? "rgba(239,68,68,0.45)"
                  : "rgba(16,185,129,0.45)",
                backgroundColor: feedback.isError
                  ? "rgba(239,68,68,0.12)"
                  : "rgba(16,185,129,0.12)",
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <Text
                style={{
                  flex: 1,
                  fontSize: 12.5,
                  fontWeight: "600",
                  color: feedback.isError ? "#fca5a5" : "#6ee7b7",
                }}
              >
                {feedback.text}
              </Text>
              <Pressable onPress={() => setFeedback(null)} hitSlop={8}>
                <X size={14} color={feedback.isError ? "#fca5a5" : "#6ee7b7"} />
              </Pressable>
            </View>
          ) : null}

          {previewMode ? (
            /* Live Rendered Article Preview */
            <View
              style={{
                borderRadius: 22,
                borderWidth: 1.4,
                borderColor: "#2e2c2a",
                backgroundColor: "#0a0a0b",
                padding: 22,
                gap: 14,
              }}
            >
              {coverUrl ? (
                <Image
                  source={{ uri: coverUrl }}
                  style={{ width: "100%", height: 240, borderRadius: 16 }}
                  resizeMode="cover"
                />
              ) : null}
              {selectedTags.length > 0 ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {selectedTags.map((t) => (
                    <View
                      key={t}
                      style={{
                        borderRadius: 999,
                        backgroundColor: "rgba(250,130,49,0.16)",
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
              <Text style={{ fontSize: 28, fontWeight: "900", color: "#ffffff", lineHeight: 35 }}>
                {title || "Untitled article"}
              </Text>
              {Platform.OS === "web"
                ? React.createElement("div", {
                    className: "postrama-rich-editor",
                    dangerouslySetInnerHTML: {
                      __html: sanitizeArticleHtml(content) || "<p>Nothing written yet…</p>",
                    },
                  })
                : (
                  <Text style={{ fontSize: 15.5, color: "#e8dec8", lineHeight: 25 }}>
                    {plainText || "Nothing written yet…"}
                  </Text>
                )}
            </View>
          ) : (
            <>
              {/* Cover Image (hidden in Focus Mode) */}
              {!focusMode ? (
                coverUrl ? (
                  <View style={{ position: "relative", borderRadius: 20, overflow: "hidden" }}>
                    <Image
                      source={{ uri: coverUrl }}
                      style={{
                        width: "100%",
                        height: 200,
                        borderRadius: 20,
                        borderWidth: 1.2,
                        borderColor: "#2e2c2a",
                      }}
                      resizeMode="cover"
                    />
                    <Pressable
                      onPress={() => setCoverUrl(null)}
                      style={{
                        position: "absolute",
                        top: 10,
                        right: 10,
                        width: 32,
                        height: 32,
                        borderRadius: 16,
                        backgroundColor: "rgba(0,0,0,0.78)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <X size={16} color="#ffffff" />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    onPress={handlePickCover}
                    disabled={uploadingCover}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      borderRadius: 16,
                      borderWidth: 1.3,
                      borderStyle: "dashed",
                      borderColor: "rgba(200,163,75,0.45)",
                      backgroundColor: "#0e0e10",
                      paddingVertical: 14,
                    }}
                  >
                    <ImagePlus size={17} color="#c8a34b" />
                    <Text style={{ fontSize: 13, fontWeight: "700", color: "#e8dec8" }}>
                      {uploadingCover ? "Uploading cover..." : "Add cover image"}
                    </Text>
                  </Pressable>
                )
              ) : null}

              {/* Article Title */}
              <View>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Article title..."
                  placeholderTextColor="#5a5652"
                  style={{
                    fontSize: 28,
                    fontWeight: "900",
                    color: "#ffffff",
                    paddingVertical: 6,
                    letterSpacing: -0.4,
                  }}
                />
                <Svg width={78} height={6} viewBox="0 0 78 6">
                  <Path
                    d="M1 3 Q10 0 20 3 T40 3 T60 3 T77 3"
                    fill="none"
                    stroke="#fa8231"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>

              {/* Short Summary + Categories (hidden in Focus Mode) */}
              {!focusMode ? (
                <>
                  <TextInput
                    value={summary}
                    onChangeText={setSummary}
                    placeholder="Short summary / meta description (optional)"
                    placeholderTextColor="#6e6a64"
                    style={{
                      borderRadius: 14,
                      borderWidth: 1.2,
                      borderColor: "#2e2c2a",
                      backgroundColor: "#131315",
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      fontSize: 13.5,
                      color: "#f5f0e6",
                    }}
                  />

                  <View style={{ gap: 8 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Text style={{ fontSize: 11.5, fontWeight: "800", color: "#9e9890", letterSpacing: 0.6 }}>
                        CATEGORIES
                      </Text>
                      <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#c8a34b" }}>
                        {selectedTags.length} / {MAX_TAGS}
                      </Text>
                    </View>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ flexDirection: "row", gap: 7 }}
                    >
                      {PREDEFINED_TAGS.map((tag) => {
                        const active = selectedTags.includes(tag);
                        return (
                          <Pressable
                            key={tag}
                            onPress={() => toggleTag(tag)}
                            style={{
                              borderRadius: 999,
                              borderWidth: 1.2,
                              borderColor: active ? "#fa8231" : "#2e2c2a",
                              backgroundColor: active ? "rgba(250,130,49,0.16)" : "#131315",
                              paddingHorizontal: 12,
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
                  </View>
                </>
              ) : null}

              {/* Word Count & Read Time Bar */}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Clock size={12} color="#9e9890" />
                  <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                    {readMins} min read
                  </Text>
                </View>
                <Text style={{ fontSize: 11.5, color: "#5a5652" }}>·</Text>
                <Text style={{ fontSize: 11.5, color: "#9e9890" }}>
                  {wordCount} {wordCount === 1 ? "word" : "words"}
                </Text>
              </View>

              {/* Full Rich WYSIWYG Editor (H1–H5, Bold, Italic, Underline, etc.) */}
              <RichBlogEditor
                value={content}
                onChange={setContent}
                userId={userId}
                minHeight={focusMode ? 520 : 420}
              />
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
