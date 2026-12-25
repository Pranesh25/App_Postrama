/**
 * Ported 1-to-1 from twttr-clone-central/src/lib/utils/textParser.ts.
 * Parses #hashtags, @mentions, and URLs out of free text.
 */

export const HASHTAG_REGEX = /#([\p{L}\p{N}_]{1,50})/gu;
export const MENTION_REGEX = /@([a-zA-Z0-9_]{2,30})/g;

export function extractHashtags(text: string): string[] {
  if (!text) return [];
  const out = new Set<string>();
  for (const m of text.matchAll(HASHTAG_REGEX)) {
    out.add(m[1].toLowerCase());
  }
  return Array.from(out);
}

export function extractMentions(text: string): string[] {
  if (!text) return [];
  const out = new Set<string>();
  for (const m of text.matchAll(MENTION_REGEX)) {
    out.add(m[1].toLowerCase());
  }
  return Array.from(out);
}

export interface ParsedToken {
  type: "text" | "hashtag" | "mention" | "url";
  value: string;
  /** raw string including the # or @ */
  raw: string;
}

/**
 * Tokenize a string into plain text, hashtags, mentions, and URLs.
 */
export function tokenize(text: string): ParsedToken[] {
  if (!text) return [];
  const combined =
    /(https?:\/\/[^\s]+)|#([\p{L}\p{N}_]{1,50})|@([a-zA-Z0-9_]{2,30})/gu;
  const tokens: ParsedToken[] = [];
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = combined.exec(text)) !== null) {
    if (m.index > lastIndex) {
      const slice = text.slice(lastIndex, m.index);
      tokens.push({ type: "text", value: slice, raw: slice });
    }
    if (m[1]) {
      tokens.push({ type: "url", value: m[1], raw: m[1] });
    } else if (m[2]) {
      tokens.push({ type: "hashtag", value: m[2].toLowerCase(), raw: m[0] });
    } else if (m[3]) {
      tokens.push({ type: "mention", value: m[3].toLowerCase(), raw: m[0] });
    }
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < text.length) {
    const rest = text.slice(lastIndex);
    tokens.push({ type: "text", value: rest, raw: rest });
  }
  return tokens;
}
