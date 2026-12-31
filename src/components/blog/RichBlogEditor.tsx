import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Film,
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
  Search,
  Strikethrough,
  Underline,
  Undo2,
  X,
} from "lucide-react-native";
import { supabase } from "@/integrations/supabase/client";
import { uploadPostMedia } from "@/lib/data/mediaUpload";
import { formatViewCount } from "@/lib/utils/postMetrics";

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

export const CODE_LANGUAGES: Array<{ value: string; label: string }> = [
  { value: "plaintext", label: "Plain Text" },
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "python", label: "Python" },
  { value: "java", label: "Java" },
  { value: "c", label: "C" },
  { value: "cpp", label: "C++" },
  { value: "csharp", label: "C#" },
  { value: "go", label: "Go" },
  { value: "rust", label: "Rust" },
  { value: "ruby", label: "Ruby" },
  { value: "php", label: "PHP" },
  { value: "swift", label: "Swift" },
  { value: "kotlin", label: "Kotlin" },
  { value: "sql", label: "SQL" },
  { value: "html", label: "HTML" },
  { value: "css", label: "CSS" },
  { value: "bash", label: "Bash / Shell" },
  { value: "json", label: "JSON" },
  { value: "yaml", label: "YAML" },
  { value: "markdown", label: "Markdown" },
];

export const CODE_THEMES = [
  { value: "midnight", label: "Midnight" },
  { value: "paper", label: "Paper" },
  { value: "dracula", label: "Dracula" },
] as const;
export type CodeTheme = (typeof CODE_THEMES)[number]["value"];

const HEADING_OPTIONS = ["P", "H1", "H2", "H3", "H4", "H5"] as const;
type HeadingOpt = (typeof HEADING_OPTIONS)[number];

type ActiveFormats = {
  block: HeadingOpt | "BLOCKQUOTE" | "PRE" | "UL" | "OL";
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  ul: boolean;
  ol: boolean;
  align: "left" | "center" | "right";
};

const DEFAULT_FORMATS: ActiveFormats = {
  block: "P",
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  ul: false,
  ol: false,
  align: "left",
};

type SlashCommand = {
  id: string;
  label: string;
  hint: string;
  keywords: string;
};

const SLASH_COMMANDS: SlashCommand[] = [
  { id: "p", label: "Text", hint: "Normal paragraph", keywords: "text p paragraph normal" },
  { id: "h1", label: "Heading 1", hint: "Big section title", keywords: "h1 heading title 1" },
  { id: "h2", label: "Heading 2", hint: "Medium section heading", keywords: "h2 heading subtitle 2" },
  { id: "h3", label: "Heading 3", hint: "Subheading", keywords: "h3 heading 3" },
  { id: "h4", label: "Heading 4", hint: "Small heading", keywords: "h4 heading 4" },
  { id: "h5", label: "Heading 5", hint: "Uppercase label heading", keywords: "h5 heading 5 label" },
  { id: "ul", label: "Bullet List", hint: "Simple dotted list", keywords: "bullet list ul dots" },
  { id: "ol", label: "Numbered List", hint: "Ordered 1, 2, 3 list", keywords: "number ordered list ol 123" },
  { id: "quote", label: "Blockquote", hint: "Highlight a quote", keywords: "quote blockquote callout" },
  { id: "code", label: "Code Block", hint: "Monospace code snippet", keywords: "code snippet pre block" },
  { id: "hr", label: "Divider", hint: "Dashed horizontal rule", keywords: "divider line hr separator" },
  { id: "img", label: "Image", hint: "Upload an image", keywords: "image photo picture upload" },
  { id: "video", label: "Postrama Video", hint: "Embed a video from Postrama", keywords: "video postrama embed clip watch" },
];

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
  background: #0d1117;
  border: 1.2px solid #2e2c2a;
  border-radius: 12px;
  padding: 14px 16px;
  overflow-x: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13.5px;
  line-height: 1.6;
  color: #f5f0e6;
  margin: 0.85rem 0;
  white-space: pre;
  tab-size: 2;
}
.postrama-rich-editor pre[data-theme="paper"] {
  background: #f8f6f1;
  border-color: #d6d0c4;
  color: #1f1e1c;
}
.postrama-rich-editor pre[data-theme="dracula"] {
  background: #282a36;
  border-color: #6272a4;
  color: #f8f8f2;
}
.postrama-rich-editor pre code {
  background: transparent;
  color: inherit;
  padding: 0;
  border-radius: 0;
  font-size: inherit;
  font-family: inherit;
}
.postrama-rich-editor code {
  background: rgba(200,163,75,0.14);
  color: #f5f0e6;
  padding: 1px 5px;
  border-radius: 5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.92em;
}
.postrama-code-wrapper {
  border-radius: 14px;
  overflow: hidden;
  border: 1.2px solid #2e2c2a;
  margin: 0.9rem 0;
  background: #0d1117;
}
.postrama-code-wrapper[data-theme="paper"] {
  background: #f8f6f1;
  border-color: #d6d0c4;
}
.postrama-code-wrapper[data-theme="dracula"] {
  background: #282a36;
  border-color: #6272a4;
}
.postrama-code-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 12px;
  font-size: 11.5px;
  font-weight: 700;
  border-bottom: 1px solid rgba(255,255,255,0.08);
  color: #9e9890;
  background: rgba(255,255,255,0.03);
}
.postrama-code-wrapper[data-theme="paper"] .postrama-code-header {
  color: #57534e;
  border-bottom-color: #e4ded3;
  background: #efece4;
}
.postrama-code-wrapper[data-theme="dracula"] .postrama-code-header {
  color: #bd93f9;
  border-bottom-color: rgba(98,114,164,0.45);
  background: #21222c;
}
.postrama-code-copy-btn {
  background: transparent;
  border: 1px solid rgba(255,255,255,0.18);
  border-radius: 7px;
  color: inherit;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 9px;
  cursor: pointer;
}
.postrama-code-wrapper[data-theme="paper"] .postrama-code-copy-btn {
  border-color: #c8c2b8;
}
.postrama-code-wrapper pre {
  margin: 0 !important;
  border: none !important;
  border-radius: 0 !important;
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
.postrama-rich-editor figure.postrama-video-embed {
  margin: 1rem 0;
  border-radius: 16px;
  overflow: hidden;
  border: 1.2px solid #2e2c2a;
  background: #0a0a0b;
}
.postrama-rich-editor figure.postrama-video-embed video {
  width: 100%;
  max-height: 460px;
  display: block;
  background: #000000;
}
.postrama-rich-editor figure.postrama-video-embed figcaption {
  padding: 8px 12px;
  font-size: 12.5px;
  font-weight: 700;
  color: #c8c2b8;
  background: #131315;
  border-top: 1px solid #262523;
}
.postrama-tb-btn {
  height: 32px;
  min-width: 32px;
  padding: 0 7px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #f5f0e6;
  font-size: 12.5px;
  font-weight: 800;
  transition: background 120ms ease, border-color 120ms ease;
}
.postrama-tb-btn:hover {
  background: rgba(255,255,255,0.08);
}
.postrama-tb-btn.active {
  background: rgba(250,130,49,0.22);
  border-color: #fa8231;
  color: #fa8231;
}
`;

export function ensureRichEditorStyles() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  let style = document.getElementById("postrama-rich-editor-css") as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = "postrama-rich-editor-css";
    document.head.appendChild(style);
  }
  style.textContent = EDITOR_CSS;
}

type PickerVideo = {
  id: string;
  title: string;
  media_url: string;
  thumbnail_url: string | null;
  view_count: number;
  author_username: string;
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Rich WYSIWYG Blog Editor:
 * - Active formatting indicators (H1–H5, P, Bold, Italic, Underline, Strike, Lists, Quote, Align)
 * - Stable caret & selection preservation (never jumps to top on Enter or toolbar click!)
 * - Working Highlight & Text Color swatches (onMouseDown preventDefault + saved Range + <mark>)
 * - Slash `/` command menu (filter with typing, Arrow keys + Enter + Esc, or click)
 * - Wrapped 2-row toolbar so every button is visible on desktop without horizontal scrolling
 */
export function RichBlogEditor({
  value,
  onChange,
  userId,
  minHeight = 420,
  placeholder = "Start writing… Type / for commands (H1–H5, lists, quote, code, image & more).",
}: RichBlogEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedRef = useRef<string | null>(null);

  const [activeFormats, setActiveFormats] = useState<ActiveFormats>(DEFAULT_FORMATS);
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Active Code Block tracking (dedicated control bar when caret is inside <pre>)
  const activePreRef = useRef<HTMLElement | null>(null);
  const [codeLang, setCodeLang] = useState("plaintext");
  const [codeTheme, setCodeTheme] = useState<CodeTheme>("midnight");
  const [codeCopied, setCodeCopied] = useState(false);

  // Postrama Video Picker modal state (no external video links allowed)
  const [videoPickerOpen, setVideoPickerOpen] = useState(false);
  const [pickerVideos, setPickerVideos] = useState<PickerVideo[]>([]);
  const [pickerSearch, setPickerSearch] = useState("");
  const [loadingPickerVideos, setLoadingPickerVideos] = useState(false);

  // Slash command menu state
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashCoords, setSlashCoords] = useState<{ top: number; left: number }>({
    top: 52,
    left: 20,
  });

  useEffect(() => {
    ensureRichEditorStyles();
  }, []);

  // Only push external `value` into DOM (e.g. initial load of saved article) — NEVER overwrite while typing!
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const el = editorRef.current;
    if (!el) return;
    if (value === lastEmittedRef.current) return;
    el.innerHTML = value || "";
    lastEmittedRef.current = value || "";
  }, [value]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    lastEmittedRef.current = html;
    onChange(html);
  }, [onChange]);

  const saveSelection = useCallback(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }, []);

  const restoreSelection = useCallback(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current && el.contains(savedRangeRef.current.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  }, []);

  const syncActiveFormats = useCallback(() => {
    if (Platform.OS !== "web" || typeof document === "undefined" || typeof window === "undefined") {
      return;
    }
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const node = sel.anchorNode;
    if (!node || !el.contains(node)) return;

    saveSelection();

    // Detect closest block element
    let cur: Node | null = node.nodeType === 1 ? node : node.parentNode;
    let block: ActiveFormats["block"] = "P";
    let inUl = false;
    let inOl = false;
    let foundPre: HTMLElement | null = null;
    while (cur && cur !== el) {
      const tag = (cur as HTMLElement).tagName?.toUpperCase();
      if (tag === "UL") inUl = true;
      if (tag === "OL") inOl = true;
      if (tag === "PRE" && !foundPre) foundPre = cur as HTMLElement;
      if (
        block === "P" &&
        (tag === "H1" ||
          tag === "H2" ||
          tag === "H3" ||
          tag === "H4" ||
          tag === "H5" ||
          tag === "BLOCKQUOTE" ||
          tag === "PRE")
      ) {
        block = tag as ActiveFormats["block"];
      }
      cur = cur.parentNode;
    }
    if (inOl) block = "OL";
    else if (inUl) block = "UL";

    activePreRef.current = foundPre;
    if (foundPre) {
      const t = foundPre.getAttribute("data-theme") as CodeTheme | null;
      setCodeTheme(t === "paper" || t === "dracula" ? t : "midnight");
      const codeEl = foundPre.querySelector("code");
      const cls = codeEl?.className || "";
      const m = cls.match(/language-([a-z0-9]+)/i);
      setCodeLang(m ? m[1].toLowerCase() : "plaintext");
    }

    let align: ActiveFormats["align"] = "left";
    try {
      if (document.queryCommandState("justifyCenter")) align = "center";
      else if (document.queryCommandState("justifyRight")) align = "right";
    } catch {
      align = "left";
    }

    const safeState = (cmd: string) => {
      try {
        return document.queryCommandState(cmd);
      } catch {
        return false;
      }
    };

    setActiveFormats({
      block,
      bold: safeState("bold"),
      italic: safeState("italic"),
      underline: safeState("underline"),
      strike: safeState("strikeThrough"),
      ul: inUl || safeState("insertUnorderedList"),
      ol: inOl || safeState("insertOrderedList"),
      align,
    });
  }, [saveSelection]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const onSel = () => syncActiveFormats();
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, [syncActiveFormats]);

  const exec = useCallback(
    (cmd: string, arg?: string) => {
      if (Platform.OS !== "web" || typeof document === "undefined") return;
      restoreSelection();
      document.execCommand(cmd, false, arg);
      emitChange();
      syncActiveFormats();
    },
    [restoreSelection, emitChange, syncActiveFormats]
  );

  const applyHeading = useCallback(
    (h: HeadingOpt) => {
      exec("formatBlock", h === "P" ? "<p>" : `<${h.toLowerCase()}>`);
    },
    [exec]
  );

  const applyHighlight = useCallback(
    (color: string) => {
      if (Platform.OS !== "web" || typeof document === "undefined" || typeof window === "undefined") {
        return;
      }
      restoreSelection();
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        const range = sel.getRangeAt(0);
        if (color === "transparent") {
          document.execCommand("hiliteColor", false, "transparent");
          document.execCommand("removeFormat", false);
        } else {
          // Wrap cleanly in <mark> so color is crisp & consistent on OLED black
          const ok = document.execCommand("hiliteColor", false, color);
          if (!ok) {
            const mark = document.createElement("mark");
            mark.style.backgroundColor = color;
            mark.style.color = "#111111";
            try {
              range.surroundContents(mark);
            } catch {
              const frag = range.extractContents();
              mark.appendChild(frag);
              range.insertNode(mark);
            }
          } else {
            // Also force dark readable text inside highlighted span
            document.execCommand("foreColor", false, "#111111");
          }
        }
      } else if (color !== "transparent") {
        document.execCommand("hiliteColor", false, color);
        document.execCommand("foreColor", false, "#111111");
      }
      emitChange();
      syncActiveFormats();
      setShowHighlightMenu(false);
    },
    [restoreSelection, emitChange, syncActiveFormats]
  );

  const applyTextColor = useCallback(
    (color: string) => {
      exec("foreColor", color);
      setShowColorMenu(false);
    },
    [exec]
  );

  const handleLink = useCallback(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    saveSelection();
    const url = window.prompt("Enter URL (https://...)");
    if (!url || !url.trim()) return;
    const safeUrl = url.trim().startsWith("http") ? url.trim() : `https://${url.trim()}`;
    exec("createLink", safeUrl);
  }, [saveSelection, exec]);

  const exitCodeBlockToNewLine = useCallback((pre: HTMLElement) => {
    if (Platform.OS !== "web" || typeof document === "undefined" || typeof window === "undefined") {
      return;
    }
    const p = document.createElement("p");
    p.innerHTML = "<br>";
    pre.insertAdjacentElement("afterend", p);
    const range = document.createRange();
    range.setStart(p, 0);
    range.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    savedRangeRef.current = range.cloneRange();
    activePreRef.current = null;
    emitChange();
    syncActiveFormats();
  }, [emitChange, syncActiveFormats]);

  const handleCodeBlock = useCallback(() => {
    if (Platform.OS !== "web" || typeof document === "undefined" || typeof window === "undefined") {
      return;
    }
    restoreSelection();
    // Toggle off cleanly if caret is already inside a <pre> code block
    if (activePreRef.current) {
      exitCodeBlockToNewLine(activePreRef.current);
      return;
    }

    const sel = window.getSelection();
    const selectedText = sel ? sel.toString() : "";
    const pre = document.createElement("pre");
    pre.setAttribute("data-theme", "midnight");
    const code = document.createElement("code");
    code.className = "language-plaintext";
    code.textContent = selectedText || "";
    pre.appendChild(code);

    const trailing = document.createElement("p");
    trailing.innerHTML = "<br>";

    const el = editorRef.current;
    if (!el) return;

    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (el.contains(range.commonAncestorContainer)) {
        range.deleteContents();
        // Insert after the current direct child block if inside a <p>/<div>
        let blockNode: Node | null = range.startContainer;
        while (blockNode && blockNode.parentNode !== el) {
          blockNode = blockNode.parentNode;
        }
        if (blockNode && blockNode.parentNode === el) {
          const isEmptyBlock = (blockNode.textContent || "").trim() === "";
          if (isEmptyBlock) {
            el.replaceChild(pre, blockNode);
          } else {
            (blockNode as HTMLElement).insertAdjacentElement("afterend", pre);
          }
        } else {
          el.appendChild(pre);
        }
      } else {
        el.appendChild(pre);
      }
    } else {
      el.appendChild(pre);
    }

    pre.insertAdjacentElement("afterend", trailing);

    // Place caret directly inside <code>
    const innerRange = document.createRange();
    innerRange.selectNodeContents(code);
    innerRange.collapse(false);
    sel?.removeAllRanges();
    sel?.addRange(innerRange);
    savedRangeRef.current = innerRange.cloneRange();
    activePreRef.current = pre;

    emitChange();
    syncActiveFormats();
  }, [restoreSelection, exitCodeBlockToNewLine, emitChange, syncActiveFormats]);

  const handleSetCodeLanguage = useCallback((lang: string) => {
    setCodeLang(lang);
    const pre = activePreRef.current;
    if (!pre) return;
    let code = pre.querySelector("code");
    if (!code) {
      code = document.createElement("code");
      code.textContent = pre.textContent || "";
      pre.innerHTML = "";
      pre.appendChild(code);
    }
    code.className = `language-${lang}`;
    emitChange();
  }, [emitChange]);

  const handleSetCodeTheme = useCallback((theme: CodeTheme) => {
    setCodeTheme(theme);
    const pre = activePreRef.current;
    if (!pre) return;
    pre.setAttribute("data-theme", theme);
    emitChange();
  }, [emitChange]);

  const handleCopyCodeBlock = useCallback(() => {
    const pre = activePreRef.current;
    if (!pre || typeof navigator === "undefined" || !navigator.clipboard) return;
    const text = pre.textContent || "";
    void navigator.clipboard.writeText(text).then(() => {
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 1800);
    });
  }, []);

  const openVideoPicker = useCallback(async () => {
    saveSelection();
    setPickerSearch("");
    setVideoPickerOpen(true);
    if (!supabase) return;
    setLoadingPickerVideos(true);
    try {
      const { data } = await supabase
        .from("posts")
        .select("id, user_id, title, content, media_urls, thumbnail_url, view_count")
        .eq("media_type", "video")
        .is("community_id", null)
        .order("created_at", { ascending: false })
        .limit(40);
      const rows = data ?? [];
      const userIds = Array.from(new Set(rows.map((r) => r.user_id).filter(Boolean)));
      const profMap = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: profs } = await supabase
          .from("public_profiles")
          .select("id, username")
          .in("id", userIds);
        (profs ?? []).forEach((p) => {
          if (p.id && p.username) profMap.set(p.id, p.username);
        });
      }
      const mapped: PickerVideo[] = [];
      for (const r of rows) {
        const urls = Array.isArray(r.media_urls) ? (r.media_urls as string[]) : [];
        if (!urls[0]) continue;
        mapped.push({
          id: r.id,
          title: r.title || r.content?.slice(0, 60) || "Untitled video",
          media_url: urls[0],
          thumbnail_url: r.thumbnail_url ?? null,
          view_count: r.view_count ?? 0,
          author_username: profMap.get(r.user_id) ?? "member",
        });
      }
      setPickerVideos(mapped);
    } finally {
      setLoadingPickerVideos(false);
    }
  }, [saveSelection]);

  const handleEmbedPostramaVideo = useCallback(
    (vid: PickerVideo) => {
      if (Platform.OS !== "web" || typeof document === "undefined") return;
      setVideoPickerOpen(false);
      restoreSelection();
      const posterAttr = vid.thumbnail_url
        ? ` poster="${escapeHtml(vid.thumbnail_url)}"`
        : "";
      const html = `<figure class="postrama-video-embed" data-postrama-video="${escapeHtml(
        vid.id
      )}" contenteditable="false"><video src="${escapeHtml(
        vid.media_url
      )}"${posterAttr} controls playsinline preload="metadata"></video><figcaption>${escapeHtml(
        vid.title
      )} · @${escapeHtml(vid.author_username)}</figcaption></figure><p><br></p>`;
      document.execCommand("insertHTML", false, html);
      emitChange();
      syncActiveFormats();
    },
    [restoreSelection, emitChange, syncActiveFormats]
  );

  const filteredPickerVideos = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return pickerVideos;
    return pickerVideos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.author_username.toLowerCase().includes(q)
    );
  }, [pickerVideos, pickerSearch]);

  const handleInsertImage = useCallback(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    saveSelection();
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,image/gif";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (!userId) {
        const url = window.prompt("Sign in to upload, or paste an image URL:");
        if (url) {
          restoreSelection();
          document.execCommand("insertImage", false, url.trim());
          emitChange();
        }
        return;
      }
      setUploadingImg(true);
      try {
        const uploaded = await uploadPostMedia(userId, {
          file,
          uri: URL.createObjectURL(file),
          kind: "image",
        });
        restoreSelection();
        document.execCommand("insertImage", false, uploaded.url);
        emitChange();
      } catch (err) {
        window.alert(err instanceof Error ? err.message : "Could not upload image.");
      } finally {
        setUploadingImg(false);
      }
    };
    input.click();
  }, [saveSelection, restoreSelection, emitChange, userId]);

  const filteredSlashCommands = useMemo(() => {
    const q = slashQuery.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.keywords.includes(q) ||
        c.hint.toLowerCase().includes(q)
    );
  }, [slashQuery]);

  // Detect `/...` trigger right before caret
  const checkSlashTrigger = useCallback(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0 || !sel.isCollapsed) {
      setSlashOpen(false);
      return;
    }
    const range = sel.getRangeAt(0);
    const node = range.startContainer;
    if (!el.contains(node) || node.nodeType !== 3) {
      setSlashOpen(false);
      return;
    }
    const before = (node.textContent || "").slice(0, range.startOffset);
    const match = before.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
    if (match) {
      const rect = range.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      setSlashCoords({
        top: Math.max(40, rect.bottom - box.top + 8),
        left: Math.max(12, Math.min(rect.left - box.left, Math.max(12, box.width - 250))),
      });
      setSlashQuery(match[1] || "");
      setSlashIndex(0);
      setSlashOpen(true);
    } else {
      setSlashOpen(false);
    }
  }, []);

  const runSlashCommand = useCallback(
    (cmdId: string) => {
      if (Platform.OS !== "web" || typeof window === "undefined") return;
      restoreSelection();
      // Remove the `/query` trigger text before running the command
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const node = range.startContainer;
        if (node.nodeType === 3) {
          const text = node.textContent || "";
          const before = text.slice(0, range.startOffset);
          const match = before.match(/(?:^|(\s))(\/[a-zA-Z0-9]*)$/);
          if (match) {
            const triggerLen = match[2].length;
            const start = range.startOffset - triggerLen;
            range.setStart(node, Math.max(0, start));
            range.deleteContents();
            savedRangeRef.current = range.cloneRange();
          }
        }
      }
      setSlashOpen(false);
      setSlashQuery("");

      if (cmdId === "p") applyHeading("P");
      else if (cmdId === "h1") applyHeading("H1");
      else if (cmdId === "h2") applyHeading("H2");
      else if (cmdId === "h3") applyHeading("H3");
      else if (cmdId === "h4") applyHeading("H4");
      else if (cmdId === "h5") applyHeading("H5");
      else if (cmdId === "ul") exec("insertUnorderedList");
      else if (cmdId === "ol") exec("insertOrderedList");
      else if (cmdId === "quote") exec("formatBlock", "<blockquote>");
      else if (cmdId === "code") handleCodeBlock();
      else if (cmdId === "hr") exec("insertHorizontalRule");
      else if (cmdId === "img") handleInsertImage();
      else if (cmdId === "video") void openVideoPicker();
    },
    [restoreSelection, applyHeading, exec, handleCodeBlock, handleInsertImage, openVideoPicker]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (slashOpen && filteredSlashCommands.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % filteredSlashCommands.length);
        return;
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + filteredSlashCommands.length) % filteredSlashCommands.length);
        return;
      } else if (e.key === "Enter") {
        e.preventDefault();
        const picked = filteredSlashCommands[slashIndex] ?? filteredSlashCommands[0];
        if (picked) runSlashCommand(picked.id);
        return;
      } else if (e.key === "Escape") {
        e.preventDefault();
        setSlashOpen(false);
        return;
      }
    }

    // Proper Enter & Tab behavior inside <pre><code> blocks!
    if (activePreRef.current && Platform.OS === "web" && typeof document !== "undefined") {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        document.execCommand("insertText", false, "\n");
        emitChange();
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        document.execCommand("insertText", false, "  ");
        emitChange();
        return;
      }
      if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        exitCodeBlockToNewLine(activePreRef.current);
        return;
      }
    }
  };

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

  // Native HTML <button> with onMouseDown preventDefault so editor NEVER loses focus/selection!
  const tbBtn = (
    key: string,
    title: string,
    isActive: boolean,
    onAction: () => void,
    child: React.ReactNode
  ) =>
    React.createElement(
      "button",
      {
        key,
        type: "button",
        title,
        "aria-label": title,
        "aria-pressed": isActive,
        className: `postrama-tb-btn${isActive ? " active" : ""}`,
        onMouseDown: (ev: React.MouseEvent) => {
          ev.preventDefault();
          onAction();
        },
      },
      child
    );

  const sep = (key: string) =>
    React.createElement("span", {
      key,
      style: {
        display: "inline-block",
        width: 1,
        height: 18,
        backgroundColor: "#2e2c2a",
        margin: "0 4px",
      },
    });

  return (
    <View
      style={{
        borderRadius: 20,
        borderWidth: 1.4,
        borderColor: "#2e2c2a",
        backgroundColor: "#0a0a0b",
        position: "relative",
        overflow: "visible",
      }}
    >
      {/* Wrapped 2-Row Rich Toolbar (every button visible without horizontal scroll!) */}
      <View
        style={{
          borderBottomWidth: 1,
          borderBottomColor: "#262523",
          backgroundColor: "#131315",
          borderTopLeftRadius: 19,
          borderTopRightRadius: 19,
          paddingHorizontal: 10,
          paddingVertical: 8,
          gap: 6,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            rowGap: 4,
            columnGap: 2,
          }}
        >
          {tbBtn("undo", "Undo", false, () => exec("undo"), React.createElement(Undo2, { size: 15, color: "#c8c2b8" }))}
          {tbBtn("redo", "Redo", false, () => exec("redo"), React.createElement(Redo2, { size: 15, color: "#c8c2b8" }))}
          {sep("d0")}

          {HEADING_OPTIONS.map((h) =>
            tbBtn(
              h,
              h === "P" ? "Normal text" : `Heading ${h[1]}`,
              activeFormats.block === h,
              () => applyHeading(h),
              h
            )
          )}
          {sep("d1")}

          {tbBtn("bold", "Bold", activeFormats.bold, () => exec("bold"), React.createElement(Bold, { size: 15, color: activeFormats.bold ? "#fa8231" : "#f5f0e6" }))}
          {tbBtn("italic", "Italic", activeFormats.italic, () => exec("italic"), React.createElement(Italic, { size: 15, color: activeFormats.italic ? "#fa8231" : "#f5f0e6" }))}
          {tbBtn("underline", "Underline", activeFormats.underline, () => exec("underline"), React.createElement(Underline, { size: 15, color: activeFormats.underline ? "#fa8231" : "#f5f0e6" }))}
          {tbBtn("strike", "Strikethrough", activeFormats.strike, () => exec("strikeThrough"), React.createElement(Strikethrough, { size: 15, color: activeFormats.strike ? "#fa8231" : "#f5f0e6" }))}
          {sep("d2")}

          {tbBtn(
            "highlight",
            "Highlight color",
            showHighlightMenu,
            () => {
              saveSelection();
              setShowHighlightMenu((v) => !v);
              setShowColorMenu(false);
            },
            React.createElement(Highlighter, { size: 15, color: showHighlightMenu ? "#fa8231" : "#fff3a0" })
          )}
          {tbBtn(
            "color",
            "Text color",
            showColorMenu,
            () => {
              saveSelection();
              setShowColorMenu((v) => !v);
              setShowHighlightMenu(false);
            },
            React.createElement(Palette, { size: 15, color: showColorMenu ? "#fa8231" : "#c8a34b" })
          )}
          {sep("d3")}

          {tbBtn("left", "Align left", activeFormats.align === "left", () => exec("justifyLeft"), React.createElement(AlignLeft, { size: 15, color: activeFormats.align === "left" ? "#fa8231" : "#c8c2b8" }))}
          {tbBtn("center", "Align center", activeFormats.align === "center", () => exec("justifyCenter"), React.createElement(AlignCenter, { size: 15, color: activeFormats.align === "center" ? "#fa8231" : "#c8c2b8" }))}
          {tbBtn("right", "Align right", activeFormats.align === "right", () => exec("justifyRight"), React.createElement(AlignRight, { size: 15, color: activeFormats.align === "right" ? "#fa8231" : "#c8c2b8" }))}
          {sep("d4")}

          {tbBtn("ul", "Bullet list", activeFormats.ul, () => exec("insertUnorderedList"), React.createElement(List, { size: 15, color: activeFormats.ul ? "#fa8231" : "#f5f0e6" }))}
          {tbBtn("ol", "Numbered list", activeFormats.ol, () => exec("insertOrderedList"), React.createElement(ListOrdered, { size: 15, color: activeFormats.ol ? "#fa8231" : "#f5f0e6" }))}
          {tbBtn("quote", "Blockquote", activeFormats.block === "BLOCKQUOTE", () => exec("formatBlock", "<blockquote>"), React.createElement(Quote, { size: 15, color: activeFormats.block === "BLOCKQUOTE" ? "#fa8231" : "#c8c2b8" }))}
          {tbBtn("code", "Code block", activeFormats.block === "PRE", handleCodeBlock, React.createElement(Code, { size: 15, color: activeFormats.block === "PRE" ? "#fa8231" : "#c8a34b" }))}
          {tbBtn("hr", "Divider", false, () => exec("insertHorizontalRule"), React.createElement(Minus, { size: 15, color: "#c8c2b8" }))}
          {sep("d5")}

          {tbBtn("link", "Insert link", false, handleLink, React.createElement(Link2, { size: 15, color: "#fa8231" }))}
          {tbBtn("img", "Insert image", uploadingImg, handleInsertImage, React.createElement(ImagePlus, { size: 15, color: uploadingImg ? "#fa8231" : "#6ee7b7" }))}
          {tbBtn("video", "Embed Postrama video", videoPickerOpen, () => void openVideoPicker(), React.createElement(Film, { size: 15, color: videoPickerOpen ? "#fa8231" : "#c8a34b" }))}
        </View>

        {/* Highlight Color Swatches Row (onMouseDown preventDefault preserves selection!) */}
        {showHighlightMenu ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4, paddingTop: 2 }}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: "#9e9890" }}>Highlight:</Text>
            {HIGHLIGHT_COLORS.map((c) =>
              React.createElement("button", {
                key: c.value,
                type: "button",
                title: c.label,
                onMouseDown: (ev: React.MouseEvent) => {
                  ev.preventDefault();
                  applyHighlight(c.value);
                },
                style: {
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: c.value,
                  border: "1.5px solid #2e2c2a",
                  cursor: "pointer",
                  padding: 0,
                },
              })
            )}
            {React.createElement(
              "button",
              {
                type: "button",
                onMouseDown: (ev: React.MouseEvent) => {
                  ev.preventDefault();
                  applyHighlight("transparent");
                },
                style: {
                  background: "transparent",
                  border: "1px solid #2e2c2a",
                  borderRadius: 999,
                  color: "#9e9890",
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "2px 8px",
                  cursor: "pointer",
                },
              },
              "Clear"
            )}
          </View>
        ) : null}

        {/* Text Color Swatches Row */}
        {showColorMenu ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4, paddingTop: 2 }}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: "#9e9890" }}>Text:</Text>
            {TEXT_COLORS.map((c) =>
              React.createElement("button", {
                key: c.value,
                type: "button",
                title: c.label,
                onMouseDown: (ev: React.MouseEvent) => {
                  ev.preventDefault();
                  applyTextColor(c.value);
                },
                style: {
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: c.value,
                  border: "1.5px solid #2e2c2a",
                  cursor: "pointer",
                  padding: 0,
                },
              })
            )}
          </View>
        ) : null}
        {/* Dedicated Code Block Controls Bar (appears whenever caret is inside a code block!) */}
        {activeFormats.block === "PRE" ? (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              borderTopWidth: 1,
              borderTopColor: "#262523",
              paddingTop: 7,
              marginTop: 2,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Text style={{ fontSize: 11, fontWeight: "800", color: "#c8a34b" }}>
                CODE BLOCK
              </Text>
              {React.createElement(
                "select",
                {
                  value: codeLang,
                  onChange: (ev: React.ChangeEvent<HTMLSelectElement>) =>
                    handleSetCodeLanguage(ev.target.value),
                  style: {
                    backgroundColor: "#0a0a0b",
                    color: "#f5f0e6",
                    border: "1px solid #2e2c2a",
                    borderRadius: 8,
                    padding: "4px 8px",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  },
                },
                CODE_LANGUAGES.map((l) =>
                  React.createElement("option", { key: l.value, value: l.value }, l.label)
                )
              )}

              <View style={{ flexDirection: "row", gap: 4 }}>
                {CODE_THEMES.map((t) =>
                  React.createElement(
                    "button",
                    {
                      key: t.value,
                      type: "button",
                      onMouseDown: (ev: React.MouseEvent) => {
                        ev.preventDefault();
                        handleSetCodeTheme(t.value);
                      },
                      style: {
                        borderRadius: 999,
                        border: `1px solid ${codeTheme === t.value ? "#fa8231" : "#2e2c2a"}`,
                        backgroundColor:
                          codeTheme === t.value ? "rgba(250,130,49,0.2)" : "#0a0a0b",
                        color: codeTheme === t.value ? "#fa8231" : "#c8c2b8",
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "3px 9px",
                        cursor: "pointer",
                      },
                    },
                    t.label
                  )
                )}
              </View>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {React.createElement(
                "button",
                {
                  type: "button",
                  onMouseDown: (ev: React.MouseEvent) => {
                    ev.preventDefault();
                    handleCopyCodeBlock();
                  },
                  style: {
                    borderRadius: 8,
                    border: `1px solid ${codeCopied ? "#10b981" : "#2e2c2a"}`,
                    backgroundColor: codeCopied ? "rgba(16,185,129,0.16)" : "#0a0a0b",
                    color: codeCopied ? "#6ee7b7" : "#f5f0e6",
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "4px 10px",
                    cursor: "pointer",
                  },
                },
                codeCopied ? "Copied ✓" : "Copy"
              )}
              {React.createElement(
                "button",
                {
                  type: "button",
                  onMouseDown: (ev: React.MouseEvent) => {
                    ev.preventDefault();
                    if (activePreRef.current) exitCodeBlockToNewLine(activePreRef.current);
                  },
                  style: {
                    borderRadius: 8,
                    border: "1px solid #2e2c2a",
                    backgroundColor: "#0a0a0b",
                    color: "#9e9890",
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "4px 9px",
                    cursor: "pointer",
                  },
                },
                "Exit block ↓"
              )}
            </View>
          </View>
        ) : null}
      </View>

      {/* Editable WYSIWYG Canvas + Slash Command Menu */}
      <View style={{ position: "relative" }}>
        {React.createElement("div", {
          ref: editorRef,
          contentEditable: true,
          suppressContentEditableWarning: true,
          className: "postrama-rich-editor",
          "data-placeholder": placeholder,
          onInput: () => {
            emitChange();
            saveSelection();
            syncActiveFormats();
            checkSlashTrigger();
          },
          onKeyUp: () => {
            saveSelection();
            syncActiveFormats();
            checkSlashTrigger();
          },
          onMouseUp: () => {
            saveSelection();
            syncActiveFormats();
            checkSlashTrigger();
          },
          onKeyDown: handleKeyDown,
          onBlur: () => {
            emitChange();
            setTimeout(() => setSlashOpen(false), 180);
          },
          style: {
            minHeight,
            padding: 20,
            backgroundColor: "#0a0a0b",
            borderBottomLeftRadius: 19,
            borderBottomRightRadius: 19,
          },
        })}

        {/* Floating Slash `/` Command Menu */}
        {slashOpen && filteredSlashCommands.length > 0 ? (
          <View
            style={{
              position: "absolute",
              top: slashCoords.top,
              left: slashCoords.left,
              width: 244,
              maxHeight: 280,
              borderRadius: 16,
              borderWidth: 1.4,
              borderColor: "#c8a34b",
              backgroundColor: "#131315",
              padding: 6,
              zIndex: 50,
              overflow: "scroll",
            }}
          >
            <Text
              style={{
                fontSize: 10,
                fontWeight: "800",
                color: "#9e9890",
                letterSpacing: 0.7,
                paddingHorizontal: 8,
                paddingVertical: 4,
              }}
            >
              COMMANDS (↑↓ · ENTER · ESC)
            </Text>
            {filteredSlashCommands.map((cmd, idx) => {
              const selected = idx === slashIndex;
              return React.createElement(
                "button",
                {
                  key: cmd.id,
                  type: "button",
                  onMouseEnter: () => setSlashIndex(idx),
                  onMouseDown: (ev: React.MouseEvent) => {
                    ev.preventDefault();
                    runSlashCommand(cmd.id);
                  },
                  style: {
                    width: "100%",
                    textAlign: "left",
                    border: "none",
                    borderRadius: 10,
                    backgroundColor: selected ? "rgba(250,130,49,0.22)" : "transparent",
                    padding: "7px 10px",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 1,
                  },
                },
                React.createElement(
                  "span",
                  {
                    style: {
                      fontSize: 13,
                      fontWeight: 800,
                      color: selected ? "#fa8231" : "#f5f0e6",
                    },
                  },
                  cmd.label
                ),
                React.createElement(
                  "span",
                  { style: { fontSize: 11, color: "#9e9890" } },
                  cmd.hint
                )
              );
            })}
          </View>
        ) : null}
      </View>

      {/* Postrama Video Picker Modal (only Postrama videos, no external URLs) */}
      <Modal
        visible={videoPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setVideoPickerOpen(false)}
      >
        <Pressable
          onPress={() => setVideoPickerOpen(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.76)",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 480,
              maxHeight: "80%",
              borderRadius: 22,
              borderWidth: 1.4,
              borderColor: "#c8a34b",
              backgroundColor: "#131315",
              padding: 16,
              gap: 12,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Film size={17} color="#fa8231" />
                <Text style={{ fontSize: 15.5, fontWeight: "900", color: "#f5f0e6" }}>
                  Embed Postrama Video
                </Text>
              </View>
              <Pressable onPress={() => setVideoPickerOpen(false)} hitSlop={8}>
                <X size={17} color="#9e9890" />
              </Pressable>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                borderRadius: 12,
                borderWidth: 1.2,
                borderColor: "#2e2c2a",
                backgroundColor: "#0a0a0b",
                paddingHorizontal: 10,
              }}
            >
              <Search size={14} color="#78736c" />
              <TextInput
                value={pickerSearch}
                onChangeText={setPickerSearch}
                placeholder="Search Postrama videos..."
                placeholderTextColor="#6e6a64"
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  fontSize: 13,
                  color: "#f5f0e6",
                }}
              />
            </View>

            <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
              {loadingPickerVideos ? (
                <Text style={{ textAlign: "center", color: "#9e9890", paddingVertical: 28 }}>
                  Loading videos...
                </Text>
              ) : filteredPickerVideos.length === 0 ? (
                <Text style={{ textAlign: "center", color: "#9e9890", paddingVertical: 28 }}>
                  No Postrama videos found. Upload a video on the Videos page first.
                </Text>
              ) : (
                filteredPickerVideos.map((vid) => (
                  <Pressable
                    key={vid.id}
                    onPress={() => handleEmbedPostramaVideo(vid)}
                    style={({ pressed }) => [
                      {
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: "#2e2c2a",
                        backgroundColor: "#0a0a0b",
                        padding: 8,
                      },
                      pressed && { borderColor: "#fa8231", opacity: 0.85 },
                    ]}
                  >
                    <View
                      style={{
                        width: 82,
                        height: 48,
                        borderRadius: 8,
                        overflow: "hidden",
                        backgroundColor: "#1a1a1d",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {vid.thumbnail_url ? (
                        <Image
                          source={{ uri: vid.thumbnail_url }}
                          style={{ width: "100%", height: "100%" }}
                          resizeMode="cover"
                        />
                      ) : (
                        <Film size={16} color="#9e9890" />
                      )}
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: 13, fontWeight: "800", color: "#f5f0e6" }}
                      >
                        {vid.title}
                      </Text>
                      <Text style={{ fontSize: 11, color: "#9e9890" }}>
                        @{vid.author_username} · {formatViewCount(vid.view_count)} views
                      </Text>
                    </View>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
