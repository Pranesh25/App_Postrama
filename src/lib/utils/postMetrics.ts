import { formatDistanceToNow } from "date-fns";

/**
 * Combined pure helpers ported from:
 * - twttr-clone-central/src/components/feed/TrendingBadge.tsx (isPostTrending)
 * - twttr-clone-central/src/hooks/usePostViews.ts (formatViewCount)
 * - twttr-clone-central/src/components/ui/EarlyAdopterBadge.tsx (isEarlyAdopter)
 */

export const isPostTrending = (
  likesCount: number,
  commentsCount: number,
  sharesCount: number,
  createdAt: string
): boolean => {
  const hoursSinceCreation =
    (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60);
  if (hoursSinceCreation > 24) return false;
  const engagementScore = likesCount * 1 + commentsCount * 2 + sharesCount * 3;
  const threshold =
    hoursSinceCreation < 1 ? 5 : hoursSinceCreation < 6 ? 10 : 20;
  return engagementScore >= threshold;
};

export const formatViewCount = (count: number): string => {
  if (count < 1000) return count.toString();
  if (count < 1_000_000)
    return `${(count / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
};

export const formatRelativeTime = (isoDate: string): string => {
  try {
    return formatDistanceToNow(new Date(isoDate), { addSuffix: true });
  } catch {
    return "";
  }
};

export const EARLY_ADOPTER_CUTOFF = new Date("2026-02-01");

export const isEarlyAdopter = (
  createdAt?: string | Date | null
): boolean => {
  if (!createdAt) return false;
  return new Date(createdAt) < EARLY_ADOPTER_CUTOFF;
};
