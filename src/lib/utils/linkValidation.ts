// Ported 1-to-1 from twttr-clone-central/src/lib/utils/linkValidation.ts

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  twitter?: string;
  linkedin?: string;
  medium?: string;
  custom?: string;
}

export type SocialPlatform = keyof SocialLinks;

const PLATFORM_DOMAINS: Record<Exclude<SocialPlatform, "custom">, string[]> = {
  instagram: ["instagram.com", "www.instagram.com"],
  facebook: ["facebook.com", "www.facebook.com", "fb.com", "www.fb.com"],
  twitter: ["twitter.com", "www.twitter.com", "x.com", "www.x.com"],
  linkedin: ["linkedin.com", "www.linkedin.com"],
  medium: ["medium.com", "www.medium.com"],
};

const BLOCKED_PATTERNS = [
  "porn",
  "xxx",
  "adult",
  "sex",
  "nsfw",
  "onion",
  "darkweb",
  "dark-web",
  "gambling",
  "casino",
  "betting",
  "xvideos",
  "xnxx",
  "redtube",
  "youporn",
  "pornhub",
  "hentai",
  "erotic",
  "fetish",
  "escort",
  "camgirl",
  "onlyfans",
  "fansly",
  "manyvids",
  "chaturbate",
  "livejasmin",
  "bongacams",
  "tor2web",
  "torproject",
  ".onion",
];

export const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  twitter: "Twitter / X",
  linkedin: "LinkedIn",
  medium: "Medium",
  custom: "Custom Link",
};

function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export function validateSocialLink(
  platform: SocialPlatform,
  url: string
): string | null {
  if (!url || url.trim() === "") return null;
  const trimmed = url.trim();
  if (!isValidUrl(trimmed)) return "Please enter a valid URL";
  if (!trimmed.startsWith("https://")) return "URL must start with https://";
  const lower = trimmed.toLowerCase();
  if (BLOCKED_PATTERNS.some((p) => lower.includes(p))) {
    return "This URL is not allowed";
  }
  if (platform !== "custom") {
    let domain = "";
    try {
      domain = new URL(trimmed).hostname.toLowerCase();
    } catch {
      return `Please enter a valid ${PLATFORM_LABELS[platform]} URL`;
    }
    const allowed = PLATFORM_DOMAINS[platform];
    if (!allowed.some((d) => domain === d || domain.endsWith("." + d))) {
      return `Please enter a valid ${PLATFORM_LABELS[platform]} URL`;
    }
  }
  return null;
}

export function countWords(text: string): number {
  if (!text || text.trim() === "") return 0;
  return text.trim().split(/\s+/).length;
}
