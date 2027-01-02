import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { ArrowLeft, Clock, Share2 } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/ui/Avatar";
import { CODE_LANGUAGES, ensureRichEditorStyles } from "@/components/blog/RichBlogEditor";
import { ShareVideoModal } from "@/components/video/ShareVideoModal";
import { sanitizeArticleHtml } from "@/lib/utils/sanitizeHtml";
import { supabase } from "@/integrations/supabase/client";
import { getAppUrl } from "@/lib/utils/appUrl";
import { formatRelativeTime } from "@/lib/utils/postMetrics";
import { isUuid } from "@/lib/seo";

type FullArticle = {
  id: string;
  title: string;
  content: string;
  cover_url: string | null;
  tags: string[];
  read_time_minutes: number;
  published_at: string | null;
  created_at: string;
  author: {
    username: string;
    display_name: string;
    avatar_url: string | null;
  };
};

/**
 * Lightweight rich block renderer inspired by old ArticleReadView:
 * supports headings (#/##/###), code blocks (```), blockquotes (>),
 * bullet lists (- / *), dividers (---), and clean body paragraphs.
 */
function renderArticleBlocks(rawBody: string) {
  const clean = rawBody.replace(/<[^>]+>/g, "");
  const lines = clean.split("\n");
  const blocks: React.ReactNode[] = [];
  let inCode = false;
  let codeBuf: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (line.trim().startsWith("```")) {
      if (!inCode) {
        inCode = true;
        codeBuf = [];
      } else {
        inCode = false;
        blocks.push(
          <View
            key={`code-${i}`}
            style={{
              borderRadius: 14,
              borderWidth: 1.2,
              borderColor: "#2e2c2a",
              backgroundColor: "#131315",
              padding: 14,
            }}
          >
            <Text
              style={{
                fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
                fontSize: 13,
                color: "#f5f0e6",
                lineHeight: 20,
              }}
            >
              {codeBuf.join("\n")}
            </Text>
          </View>
        );
        codeBuf = [];
      }
      continue;
    }

    if (inCode) {
      codeBuf.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) continue;

    if (/^---+$/.test(trimmed)) {
      blocks.push(
        <View
          key={`hr-${i}`}
          style={{
            borderBottomWidth: 1,
            borderStyle: "dashed",
            borderBottomColor: "#2e2c2a",
            marginVertical: 8,
          }}
        />
      );
    } else if (trimmed.startsWith("### ")) {
      blocks.push(
        <Text
          key={`h3-${i}`}
          style={{ fontSize: 18, fontWeight: "800", color: "#ffffff", marginTop: 8 }}
        >
          {trimmed.slice(4)}
        </Text>
      );
    } else if (trimmed.startsWith("## ")) {
      blocks.push(
        <Text
          key={`h2-${i}`}
          style={{ fontSize: 21, fontWeight: "900", color: "#ffffff", marginTop: 12 }}
        >
          {trimmed.slice(3)}
        </Text>
      );
    } else if (trimmed.startsWith("# ")) {
      blocks.push(
        <Text
          key={`h1-${i}`}
          style={{ fontSize: 24, fontWeight: "900", color: "#ffffff", marginTop: 12 }}
        >
          {trimmed.slice(2)}
        </Text>
      );
    } else if (trimmed.startsWith("> ")) {
      blocks.push(
        <View
          key={`q-${i}`}
          style={{
            borderLeftWidth: 3,
            borderLeftColor: "#fa8231",
            paddingLeft: 14,
            paddingVertical: 4,
          }}
        >
          <Text
            style={{
              fontSize: 15,
              fontStyle: "italic",
              color: "#d6d0c6",
              lineHeight: 24,
            }}
          >
            {trimmed.slice(2)}
          </Text>
        </View>
      );
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      blocks.push(
        <View
          key={`li-${i}`}
          style={{ flexDirection: "row", gap: 8, paddingLeft: 6 }}
        >
          <Text style={{ color: "#fa8231", fontWeight: "900", fontSize: 16 }}>•</Text>
          <Text style={{ flex: 1, fontSize: 15.5, color: "#e8dec8", lineHeight: 25 }}>
            {trimmed.slice(2)}
          </Text>
        </View>
      );
    } else {
      blocks.push(
        <Text
          key={`p-${i}`}
          style={{ fontSize: 15.5, color: "#e8dec8", lineHeight: 26 }}
        >
          {trimmed.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1")}
        </Text>
      );
    }
  }

  return blocks;
}

/**
 * Distraction-free OLED black Blog Article Reader with:
 * - Reading Progress Bar along the top (inspired by old ReadingProgressBar.tsx)
 * - Cover image, rich markdown-lite blocks, author link, and Share modal
 */
export default function BlogArticleScreen() {
  const { articleId } = useLocalSearchParams<{ articleId: string }>();
  const [progress, setProgress] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const htmlContainerRef = useRef<HTMLDivElement | null>(null);

  const { data: article, isLoading } = useQuery({
    queryKey: ["blog-article-v2", articleId],
    queryFn: async (): Promise<FullArticle | null> => {
      if (!supabase || !articleId) return null;
      const lookupCol = isUuid(articleId) ? "id" : "slug";
      const { data: row, error } = await supabase
        .from("articles")
        .select(
          "id, slug, user_id, title, content, cover_url, cover_image_url, tags, read_time_minutes, published_at, created_at"
        )
        .eq(lookupCol, articleId)
        .maybeSingle();
      if (error || !row) return null;

      let author = {
        username: "member",
        display_name: "Member",
        avatar_url: null as string | null,
      };
      if (row.user_id) {
        const { data: prof } = await supabase
          .from("public_profiles")
          .select("username, display_name, avatar_url")
          .eq("id", row.user_id)
          .maybeSingle();
        if (prof) {
          author = {
            username: prof.username ?? "member",
            display_name: prof.display_name ?? prof.username ?? "Member",
            avatar_url: prof.avatar_url ?? null,
          };
        }
      }

      return {
        id: row.id,
        title: row.title ?? "Untitled article",
        content: row.content ?? "",
        cover_url: (row as any).cover_url || (row as any).cover_image_url || null,
        tags: Array.isArray(row.tags) ? row.tags : [],
        read_time_minutes: row.read_time_minutes ?? 1,
        published_at: row.published_at ?? null,
        created_at: row.created_at,
        author,
      };
    },
    enabled: Boolean(articleId),
  });

  useEffect(() => {
    ensureRichEditorStyles();
    if (Platform.OS === "web" && typeof document !== "undefined" && article?.title) {
      document.title = `${article.title} — Postrama Blog`;
    }
  }, [article?.title]);

  // Enhance published <pre><code> blocks with header bar, language label, theme & working Copy button
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const container = htmlContainerRef.current;
    if (!container) return;

    const pres = Array.from(container.querySelectorAll("pre"));
    pres.forEach((pre) => {
      if (pre.parentElement?.classList.contains("postrama-code-wrapper")) return;
      const theme = pre.getAttribute("data-theme") || "midnight";
      const codeEl = pre.querySelector("code");
      const cls = codeEl?.className || "";
      const match = cls.match(/language-([a-z0-9]+)/i);
      const langSlug = match ? match[1].toLowerCase() : "plaintext";
      const langLabel =
        CODE_LANGUAGES.find((l) => l.value === langSlug)?.label || langSlug.toUpperCase();

      const wrapper = document.createElement("div");
      wrapper.className = "postrama-code-wrapper";
      wrapper.setAttribute("data-theme", theme);

      const header = document.createElement("div");
      header.className = "postrama-code-header";

      const labelSpan = document.createElement("span");
      labelSpan.textContent = langLabel;

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "postrama-code-copy-btn";
      copyBtn.textContent = "Copy";
      copyBtn.onclick = () => {
        const text = codeEl?.textContent || pre.textContent || "";
        void navigator.clipboard?.writeText(text).then(() => {
          copyBtn.textContent = "Copied ✓";
          setTimeout(() => {
            copyBtn.textContent = "Copy";
          }, 1800);
        });
      };

      header.appendChild(labelSpan);
      header.appendChild(copyBtn);
      pre.parentNode?.insertBefore(wrapper, pre);
      wrapper.appendChild(header);
      wrapper.appendChild(pre);
    });
  }, [article?.content]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const maxScroll = Math.max(1, contentSize.height - layoutMeasurement.height);
    const pct = Math.max(0, Math.min(1, contentOffset.y / maxScroll));
    setProgress(pct);
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1"
      style={{ backgroundColor: "#000000" }}
    >
      {/* Reading Progress Bar */}
      <View style={{ height: 3, width: "100%", backgroundColor: "#131315" }}>
        <View
          style={{
            height: 3,
            width: `${Math.round(progress * 100)}%`,
            backgroundColor: "#fa8231",
          }}
        />
      </View>

      {/* Top Bar */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: "#1f1f22",
        }}
      >
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/blog" as Href)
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

        <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#9e9890" }}>
          Article
        </Text>

        <Pressable
          onPress={() => setShareOpen(true)}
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
          <Share2 size={16} color="#fa8231" />
        </Pressable>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#fa8231" />
        </View>
      ) : !article ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text style={{ fontSize: 16, fontWeight: "800", color: "#f5f0e6" }}>
            Article not found
          </Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{
            alignItems: "center",
            paddingBottom: 64,
          }}
        >
          <View style={{ width: "100%", maxWidth: 720, paddingHorizontal: 18, paddingTop: 18, gap: 16 }}>
            {article.cover_url ? (
              <Image
                source={{ uri: article.cover_url }}
                style={{
                  width: "100%",
                  height: 240,
                  borderRadius: 20,
                  borderWidth: 1.2,
                  borderColor: "#2e2c2a",
                }}
                resizeMode="cover"
              />
            ) : null}

            {article.tags.length > 0 ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {article.tags.map((t) => (
                  <View
                    key={t}
                    style={{
                      borderRadius: 999,
                      backgroundColor: "rgba(250,130,49,0.14)",
                      paddingHorizontal: 11,
                      paddingVertical: 4,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#fa8231" }}>
                      {t}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <Text
              style={{
                fontSize: 28,
                fontWeight: "900",
                color: "#ffffff",
                lineHeight: 35,
                letterSpacing: -0.4,
              }}
            >
              {article.title}
            </Text>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/blog/author/[username]",
                  params: { username: article.author.username },
                })
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                borderTopWidth: 1,
                borderBottomWidth: 1,
                borderStyle: "dashed",
                borderColor: "#2e2c2a",
                paddingVertical: 12,
              }}
            >
              <Avatar
                size="sm"
                src={article.author.avatar_url}
                fallback={article.author.display_name}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#f5f0e6" }}>
                  {article.author.display_name}
                </Text>
                <Text style={{ fontSize: 12, color: "#9e9890" }}>
                  @{article.author.username} ·{" "}
                  {formatRelativeTime(article.published_at || article.created_at)}
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Clock size={13} color="#c8a34b" />
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#c8a34b" }}>
                  {article.read_time_minutes} min read
                </Text>
              </View>
            </Pressable>

            <View style={{ gap: 14 }}>
              {Platform.OS === "web" && /<[a-z][\s\S]*>/i.test(article.content)
                ? React.createElement("div", {
                    ref: htmlContainerRef,
                    className: "postrama-rich-editor",
                    dangerouslySetInnerHTML: { __html: sanitizeArticleHtml(article.content) },
                  })
                : renderArticleBlocks(article.content)}
            </View>
          </View>
        </ScrollView>
      )}

      <ShareVideoModal
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        title={article?.title || "Read on Postrama"}
        url={`${getAppUrl()}/blog/${articleId}`}
      />
    </SafeAreaView>
  );
}
