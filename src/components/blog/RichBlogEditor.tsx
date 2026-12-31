import React, { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  Youtube,
} from "lucide-react-native";
import { uploadPostMedia } from "@/lib/data/mediaUpload";

const HIGHLIGHT_COLORS = [
  { value: "#fff3a0", label: "Yellow" },
  { value: "#ffd0a0", label: "Orange" },
  { value: "#ffb3b3", label: "Red" },
  { value: "#b8f0c5", label: "Green" },
  { value: "#b3d9ff", label: "Blue" },
  { value: "#ffb6e1", label: "Pink" },
  { value: "#d9b3ff", label: "Purple" },
];

const TEXT_COLORS = [
  { value: "#f5f0e6", label: "Cream" },
  { value: "#ffffff", label: "White" },
  { value: "#fa8231", label: "Orange" },
  { value: "#c8a34b", label: "Gold" },
  { value: "#6ee7b7", label: "Green" },
  { value: "#93c5fd", label: "Blue" },
  { value: "#fca5a5", label: "Red" },
  { value: "#9e9890", label: "Muted" },
];

const HEADING_OPTIONS = ["P", "H1", "H2", "H3", "H4", "H5"] as const;

type RichBlogEditorProps = {
  value: string;
  onChange: (html: string) => void;
  userId?: string | null;
  minHeight?: number;
  placeholder?: string;
};

const EDITOR_CSS = `
.postrama-rich-editor {
  outline: none !important;
  color: #e8dec8;
  font-size: 16px;
  line-height: 1.72;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  caret-color: #fa8231;
}
.postrama-rich-editor:empty::before {
  content: attr(data-placeholder);
  color: #6e6a64;
  pointer-events: none;
}
.postrama-rich-editor h1 { font-size: 2rem; font-weight: 900; color: #ffffff; margin: 1.1rem 0 0.5rem; line-height: 1.22; letter-spacing: -0.02em; }
.postrama-rich-editor h2 { font-size: 1.6rem; font-weight: 800; color: #ffffff; margin: 1rem 0 0.45rem; line-height: 1.26; }
.postrama-rich-editor h3 { font-size: 1.32rem; font-weight: 800; color: #f5f0e6; margin: 0.9rem 0 0.4rem; line-height: 1.32; }
.postrama-rich-editor h4 { font-size: 1.12rem; font-weight: 700; color: #f5f0e6; margin: 0.75rem 0 0.35rem; }
.postrama-rich-editor h5 { font-size: 0.98rem; font-weight: 700; color: #c8a34b; text-transform: uppercase; letter-spacing: 0.04em; margin: 0.65rem 0 0.3rem; }
.postrama-rich-editor p { margin: 0.45rem 0; }
.postrama-rich-editor blockquote {
  border-left: 3px solid #fa8231;
  padding: 6px 14px;
  margin: 0.85rem 0;
  color: #d6d0c6;
  font-style: italic;
  background: rgba(250,130,49,0.06);
  border-radius: 0 10px 10px 0;
}
.postrama-rich-editor ul { list-style: disc; padding-left: 1.5rem; margin: 0.55rem 0; }
.postrama-rich-editor ol { list-style: decimal; padding-left: 1.5rem; margin: 0.55rem 0; }
.postrama-rich-editor li { margin: 0.25rem 0; }
.postrama-rich-editor a { color: #fa8231; text-decoration: underline; }
.postrama-rich-editor pre {
  background: #131315;
  border: 1.2px solid #2e2c2a;
  border-radius: 12px;
  padding: 12px 14px;
  overflow-x: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13.5px;
  color: #f5f0e6;
  margin: 0.85rem 0;
}
.postrama-rich-editor code {
  background: rgba(200,163,75,0.14);
  color: #f5f0e6;
  padding: 1px 5px;
  border-radius: 5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.92em;
}
.postrama-rich-editor hr {
  border: none;
  border-top: 1px dashed #3a3734;
  margin: 1.2rem 0;
}
.postrama-rich-editor img {
  max-width: 100%;
  border-radius: 14px;
  margin: 0.75rem 0;
  display: block;
}
.postrama-rich-editor mark {
  border-radius: 4px;
  padding: 0 3px;
  color: #111111;
}
.postrama-rich-editor iframe {
  width: 100%;
  aspect-ratio: 16 / 9;
  border: none;
  border-radius: 14px;
  margin: 0.8rem 0;
}
`;

function parseYouTubeId(url: string): string | null {
  const m = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{6,15})/
  );
  return m ? m[1] : null;
}

export function ensureRichEditorStyles() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  if (document.getElementById("postrama-rich-editor-css")) return;
  const style = document.createElement("style");
  style.id = "postrama-rich-editor-css";
  style.textContent = EDITOR_CSS;
  document.head.appendChild(style);
}

/**
 * Rich WYSIWYG Blog Editor (inspired by old_web WysiwygEditor.tsx):
 * H1–H5, Bold, Italic, Underline, Strikethrough, Inline/Block Code,
 * Highlight & Text Color pickers, Alignment, Lists, Blockquote, Divider,
 * Link, Image upload, YouTube embed, Undo/Redo.
 */
export function RichBlogEditor({
  value,
  onChange,
  userId,
  minHeight = 420,
  placeholder = "Start writing your story… Use the toolbar above for H1–H5, bold, italic, quotes, code, images & more.",
}: RichBlogEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Inject editor stylesheet once on web
  useEffect(() => {
    ensureRichEditorStyles();
  }, []);

  // Sync external initial value (e.g. when loading an existing article to edit)
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const el = editorRef.current;
    if (!el) return;
    if (el.innerHTML !== value) {
      el.innerHTML = value || "";
    }
  }, [value]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    onChange(el.innerHTML);
  };

  const exec = (cmd: string, arg?: string) => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    editorRef.current?.focus();
    document.execCommand(cmd, false, arg);
    emitChange();
  };

  const applyHeading = (h: (typeof HEADING_OPTIONS)[number]) => {
    exec("formatBlock", h === "P" ? "<p>" : `<${h.toLowerCase()}>`);
  };

  const handleLink = () => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const url = window.prompt("Enter URL (https://...)");
    if (!url || !url.trim()) return;
    const safeUrl = url.trim().startsWith("http") ? url.trim() : `https://${url.trim()}`;
    exec("createLink", safeUrl);
  };

  const handleCodeBlock = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    editorRef.current?.focus();
    document.execCommand("insertHTML", false, "<pre><code>// your code here</code></pre><p><br></p>");
    emitChange();
  };

  const handleYouTube = () => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const url = window.prompt("Paste a YouTube video URL:");
    if (!url) return;
    const id = parseYouTubeId(url.trim());
    if (!id) {
      window.alert("Could not find a YouTube video ID in that URL.");
      return;
    }
    exec(
      "insertHTML",
      `<iframe src="https://www.youtube.com/embed/${id}" allowfullscreen></iframe><p><br></p>`
    );
  };

  const handleInsertImage = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,image/gif";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (!userId) {
        const url = window.prompt("Sign in to upload, or paste an image URL:");
        if (url) exec("insertImage", url.trim());
        return;
      }
      setUploadingImg(true);
      try {
        const uploaded = await uploadPostMedia(userId, {
          file,
          uri: URL.createObjectURL(file),
          kind: "image",
        });
        exec("insertImage", uploaded.url);
      } catch (err) {
        window.alert(err instanceof Error ? err.message : "Could not upload image.");
      } finally {
        setUploadingImg(false);
      }
    };
    input.click();
  };

  // Native fallback (clean multiline input)
  if (Platform.OS !== "web") {
    return (
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#6e6a64"
        multiline
        textAlignVertical="top"
        style={{
          minHeight,
          borderRadius: 18,
          borderWidth: 1.3,
          borderColor: "#2e2c2a",
          backgroundColor: "#0a0a0b",
          padding: 16,
          fontSize: 16,
          lineHeight: 25,
          color: "#e8dec8",
        }}
      />
    );
  }

  const toolBtn = (
    key: string,
    label: string,
    onPress: () => void,
    node: React.ReactNode
  ) => (
    <Pressable
      key={key}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: 32,
          minWidth: 32,
          paddingHorizontal: 6,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: "transparent",
          alignItems: "center",
          justifyContent: "center",
        },
        pressed && { backgroundColor: "rgba(250,130,49,0.18)", borderColor: "#fa8231" },
      ]}
    >
      {node}
    </Pressable>
  );

  const divider = (key: string) => (
    <View
      key={key}
      style={{
        width: 1,
        height: 20,
        backgroundColor: "#2e2c2a",
        marginHorizontal: 3,
      }}
    />
  );

  return (
    <View
      style={{
        borderRadius: 20,
        borderWidth: 1.4,
        borderColor: "#2e2c2a",
        backgroundColor: "#0a0a0b",
        overflow: "hidden",
      }}
    >
      {/* Rich Formatting Toolbar */}
      <View
        style={{
          borderBottomWidth: 1,
          borderBottomColor: "#262523",
          backgroundColor: "#131315",
          paddingHorizontal: 8,
          paddingVertical: 7,
          gap: 6,
        }}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexDirection: "row", alignItems: "center", gap: 2 }}
        >
          {/* Undo / Redo */}
          {toolBtn("undo", "Undo", () => exec("undo"), <Undo2 size={15} color="#c8c2b8" />)}
          {toolBtn("redo", "Redo", () => exec("redo"), <Redo2 size={15} color="#c8c2b8" />)}
          {divider("d0")}

          {/* Headings: P, H1, H2, H3, H4, H5 */}
          {HEADING_OPTIONS.map((h) =>
            toolBtn(
              h,
              h === "P" ? "Normal text" : `Heading ${h[1]}`,
              () => applyHeading(h),
              <Text
                style={{
                  fontSize: h === "P" ? 12 : 12.5,
                  fontWeight: "900",
                  color: h === "P" ? "#9e9890" : "#f5f0e6",
                }}
              >
                {h}
              </Text>
            )
          )}
          {divider("d1")}

          {/* Inline styles */}
          {toolBtn("bold", "Bold", () => exec("bold"), <Bold size={15} color="#f5f0e6" />)}
          {toolBtn("italic", "Italic", () => exec("italic"), <Italic size={15} color="#f5f0e6" />)}
          {toolBtn("underline", "Underline", () => exec("underline"), <Underline size={15} color="#f5f0e6" />)}
          {toolBtn("strike", "Strikethrough", () => exec("strikeThrough"), <Strikethrough size={15} color="#f5f0e6" />)}
          {divider("d2")}

          {/* Highlight & Text Color */}
          {toolBtn(
            "highlight",
            "Highlight color",
            () => {
              setShowHighlightMenu((v) => !v);
              setShowColorMenu(false);
            },
            <Highlighter size={15} color={showHighlightMenu ? "#fa8231" : "#fff3a0"} />
          )}
          {toolBtn(
            "color",
            "Text color",
            () => {
              setShowColorMenu((v) => !v);
              setShowHighlightMenu(false);
            },
            <Palette size={15} color={showColorMenu ? "#fa8231" : "#c8a34b"} />
          )}
          {divider("d3")}

          {/* Alignment */}
          {toolBtn("left", "Align left", () => exec("justifyLeft"), <AlignLeft size={15} color="#c8c2b8" />)}
          {toolBtn("center", "Align center", () => exec("justifyCenter"), <AlignCenter size={15} color="#c8c2b8" />)}
          {toolBtn("right", "Align right", () => exec("justifyRight"), <AlignRight size={15} color="#c8c2b8" />)}
          {divider("d4")}

          {/* Lists & Blocks */}
          {toolBtn("ul", "Bullet list", () => exec("insertUnorderedList"), <List size={15} color="#f5f0e6" />)}
          {toolBtn("ol", "Numbered list", () => exec("insertOrderedList"), <ListOrdered size={15} color="#f5f0e6" />)}
          {toolBtn("quote", "Blockquote", () => exec("formatBlock", "<blockquote>"), <Quote size={15} color="#fa8231" />)}
          {toolBtn("code", "Code block", handleCodeBlock, <Code size={15} color="#c8a34b" />)}
          {toolBtn("hr", "Divider", () => exec("insertHorizontalRule"), <Minus size={15} color="#c8c2b8" />)}
          {divider("d5")}

          {/* Inserts */}
          {toolBtn("link", "Insert link", handleLink, <Link2 size={15} color="#fa8231" />)}
          {toolBtn(
            "img",
            "Insert image",
            handleInsertImage,
            <ImagePlus size={15} color={uploadingImg ? "#fa8231" : "#6ee7b7"} />
          )}
          {toolBtn("yt", "Embed YouTube", handleYouTube, <Youtube size={15} color="#fca5a5" />)}
        </ScrollView>

        {/* Highlight Color Swatches Row */}
        {showHighlightMenu ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4, paddingTop: 2 }}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: "#9e9890" }}>Highlight:</Text>
            {HIGHLIGHT_COLORS.map((c) => (
              <Pressable
                key={c.value}
                onPress={() => {
                  exec("hiliteColor", c.value);
                  setShowHighlightMenu(false);
                }}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: c.value,
                  borderWidth: 1.2,
                  borderColor: "#2e2c2a",
                }}
              />
            ))}
            <Pressable
              onPress={() => {
                exec("hiliteColor", "transparent");
                setShowHighlightMenu(false);
              }}
              style={{ paddingHorizontal: 8, paddingVertical: 2 }}
            >
              <Text style={{ fontSize: 11, fontWeight: "700", color: "#9e9890" }}>Clear</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Text Color Swatches Row */}
        {showColorMenu ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4, paddingTop: 2 }}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: "#9e9890" }}>Text:</Text>
            {TEXT_COLORS.map((c) => (
              <Pressable
                key={c.value}
                onPress={() => {
                  exec("foreColor", c.value);
                  setShowColorMenu(false);
                }}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: c.value,
                  borderWidth: 1.2,
                  borderColor: "#2e2c2a",
                }}
              />
            ))}
          </View>
        ) : null}
      </View>

      {/* Editable WYSIWYG Canvas */}
      {React.createElement("div", {
        ref: editorRef,
        contentEditable: true,
        suppressContentEditableWarning: true,
        className: "postrama-rich-editor",
        "data-placeholder": placeholder,
        onInput: emitChange,
        onBlur: emitChange,
        style: {
          minHeight,
          padding: 20,
          backgroundColor: "#0a0a0b",
        },
      })}
    </View>
  );
}
