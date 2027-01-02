/**
 * Strict XSS sanitizer for rich-text blog HTML rendered on Web via dangerouslySetInnerHTML.
 * Uses native DOMParser on Web (immune to regex-based XSS bypasses) and strips:
 * - Dangerous tags (<script>, <iframe>, <object>, <embed>, <form>, <svg>, <math>, <style>, etc.)
 * - All inline event handlers (onerror, onclick, onload, etc.)
 * - Dangerous URL protocols (javascript:, vbscript:, data:)
 */
const BLOCKED_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "FRAME",
  "FRAMESET",
  "OBJECT",
  "EMBED",
  "APPLET",
  "FORM",
  "INPUT",
  "BUTTON",
  "TEXTAREA",
  "SELECT",
  "OPTION",
  "META",
  "LINK",
  "BASE",
  "SVG",
  "MATH",
  "TEMPLATE",
]);

const SAFE_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

function isSafeUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return true;
  try {
    const parsed = new URL(trimmed, "https://postrama.com");
    return SAFE_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

export function sanitizeArticleHtml(dirty: string | null | undefined): string {
  if (!dirty) return "";

  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(dirty, "text/html");

      const cleanNode = (node: Node) => {
        const children = Array.from(node.childNodes);
        for (const child of children) {
          if (child.nodeType === Node.COMMENT_NODE) {
            node.removeChild(child);
            continue;
          }
          if (child.nodeType !== Node.ELEMENT_NODE) continue;
          const el = child as Element;
          const tag = el.tagName.toUpperCase();

          if (BLOCKED_TAGS.has(tag)) {
            // Allow Postrama-hosted <video> only? No — iframe/object/script are always stripped.
            node.removeChild(el);
            continue;
          }

          // Remove all on* event handlers and dangerous attributes
          for (const attr of Array.from(el.attributes)) {
            const name = attr.name.toLowerCase();
            if (name.startsWith("on") || name === "srcdoc" || name === "formaction" || name === "xlink:href") {
              el.removeAttribute(attr.name);
              continue;
            }
            if ((name === "href" || name === "src" || name === "poster") && !isSafeUrl(attr.value)) {
              el.removeAttribute(attr.name);
              continue;
            }
          }

          if (tag === "A" && el.hasAttribute("href")) {
            el.setAttribute("rel", "noopener noreferrer");
            el.setAttribute("target", "_blank");
          }

          cleanNode(el);
        }
      };

      cleanNode(doc.body);
      return doc.body.innerHTML;
    } catch {
      // Fallback below
    }
  }

  return dirty
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*["']?\s*javascript:[^"'>\s]*/gi, "");
}
