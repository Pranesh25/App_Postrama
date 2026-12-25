// Ported 1-to-1 from twttr-clone-central/src/lib/utils/tierLimits.ts

export type SubscriptionTier = "free" | "creator" | "pro" | "star";

export interface TierLimits {
  maxTextLength: number;
  maxImageWidth: number;
  maxImageHeight: number;
  maxImageSizeMB: number;
  imageQuality: number;
  maxVideoDurationSeconds: number;
  maxVideoSizeMB: number;
  maxVideoResolution: "480p" | "720p" | "1080p" | "4K";
  defaultStreamingResolution: "480p";
  videoWidth: number;
  videoHeight: number;
  maxVideosPerDay: number;
  maxVideoUploadSizeMB: number;
  maxAudioSizeMB: number;
  maxPostsPerDay: number;
  maxCommunities: number;
  canEditPosts: boolean;
  hasBasicAnalytics: boolean;
  hasAdvancedAnalytics: boolean;
  hasPrioritySupport: boolean;
  badgeType: "none" | "creator" | "pro" | "star";
  canCreatePaidCommunities: boolean;
  canReceiveTips: boolean;
  canLockPosts: boolean;
  maxPaidCommunities: number;
  platformCommission: number;
  priceMonthly: number;
  priceCurrency: string;
}

export const TIER_LIMITS: Record<SubscriptionTier, TierLimits> = {
  free: {
    maxTextLength: 400,
    maxImageWidth: 1280,
    maxImageHeight: 720,
    maxImageSizeMB: 0.2,
    imageQuality: 0.6,
    maxVideoDurationSeconds: Infinity,
    maxVideoSizeMB: Infinity,
    maxVideoResolution: "480p",
    defaultStreamingResolution: "480p",
    videoWidth: 854,
    videoHeight: 480,
    maxVideosPerDay: 1,
    maxVideoUploadSizeMB: Infinity,
    maxAudioSizeMB: 5,
    maxPostsPerDay: 5,
    maxCommunities: 2,
    canEditPosts: true,
    hasBasicAnalytics: false,
    hasAdvancedAnalytics: false,
    hasPrioritySupport: false,
    badgeType: "none",
    canCreatePaidCommunities: false,
    canReceiveTips: false,
    canLockPosts: false,
    maxPaidCommunities: 0,
    platformCommission: 0,
    priceMonthly: 0,
    priceCurrency: "₹",
  },
  creator: {
    maxTextLength: 25000,
    maxImageWidth: 1920,
    maxImageHeight: 1080,
    maxImageSizeMB: 2,
    imageQuality: 0.8,
    maxVideoDurationSeconds: Infinity,
    maxVideoSizeMB: Infinity,
    maxVideoResolution: "720p",
    defaultStreamingResolution: "480p",
    videoWidth: 1280,
    videoHeight: 720,
    maxVideosPerDay: 3,
    maxVideoUploadSizeMB: Infinity,
    maxAudioSizeMB: 15,
    maxPostsPerDay: 25,
    maxCommunities: 5,
    canEditPosts: true,
    hasBasicAnalytics: true,
    hasAdvancedAnalytics: false,
    hasPrioritySupport: false,
    badgeType: "creator",
    canCreatePaidCommunities: true,
    canReceiveTips: true,
    canLockPosts: true,
    maxPaidCommunities: 3,
    platformCommission: 15,
    priceMonthly: 299,
    priceCurrency: "₹",
  },
  pro: {
    maxTextLength: Infinity,
    maxImageWidth: 3840,
    maxImageHeight: 2160,
    maxImageSizeMB: 15,
    imageQuality: 0.95,
    maxVideoDurationSeconds: Infinity,
    maxVideoSizeMB: Infinity,
    maxVideoResolution: "1080p",
    defaultStreamingResolution: "480p",
    videoWidth: 1920,
    videoHeight: 1080,
    maxVideosPerDay: 5,
    maxVideoUploadSizeMB: Infinity,
    maxAudioSizeMB: 50,
    maxPostsPerDay: Infinity,
    maxCommunities: Infinity,
    canEditPosts: true,
    hasBasicAnalytics: true,
    hasAdvancedAnalytics: true,
    hasPrioritySupport: true,
    badgeType: "pro",
    canCreatePaidCommunities: true,
    canReceiveTips: true,
    canLockPosts: true,
    maxPaidCommunities: 10,
    platformCommission: 10,
    priceMonthly: 399,
    priceCurrency: "₹",
  },
  star: {
    maxTextLength: Infinity,
    maxImageWidth: 3840,
    maxImageHeight: 2160,
    maxImageSizeMB: 15,
    imageQuality: 0.95,
    maxVideoDurationSeconds: Infinity,
    maxVideoSizeMB: Infinity,
    maxVideoResolution: "4K",
    defaultStreamingResolution: "480p",
    videoWidth: 3840,
    videoHeight: 2160,
    maxVideosPerDay: Infinity,
    maxVideoUploadSizeMB: Infinity,
    maxAudioSizeMB: 50,
    maxPostsPerDay: Infinity,
    maxCommunities: Infinity,
    canEditPosts: true,
    hasBasicAnalytics: true,
    hasAdvancedAnalytics: true,
    hasPrioritySupport: true,
    badgeType: "star",
    canCreatePaidCommunities: true,
    canReceiveTips: true,
    canLockPosts: true,
    maxPaidCommunities: Infinity,
    platformCommission: 5,
    priceMonthly: 999,
    priceCurrency: "₹",
  },
};

export const getTierLimits = (tier: SubscriptionTier): TierLimits => {
  return TIER_LIMITS[tier] || TIER_LIMITS.free;
};

export const exceedsLimit = (value: number, limit: number): boolean => {
  if (limit === Infinity) return false;
  return value > limit;
};

export const formatLimit = (limit: number, suffix?: string): string => {
  if (limit === Infinity) return "Unlimited";
  if (suffix) return `${limit.toLocaleString()}${suffix}`;
  return limit.toLocaleString();
};

export const getTierDisplayName = (tier: SubscriptionTier): string => {
  switch (tier) {
    case "free":
      return "Free";
    case "creator":
      return "Creator";
    case "pro":
      return "Pro";
    case "star":
      return "Star";
    default:
      return "Free";
  }
};

export const getTierBadgeStyles = (
  tier: SubscriptionTier
): { bg: string; text: string; border: string } => {
  switch (tier) {
    case "creator":
      return {
        bg: "bg-blue-500/10",
        text: "text-blue-600 dark:text-blue-400",
        border: "border-blue-500/20",
      };
    case "pro":
      return {
        bg: "bg-amber-500/10",
        text: "text-amber-600 dark:text-amber-400",
        border: "border-amber-500/20",
      };
    case "star":
      return {
        bg: "bg-purple-500/10",
        text: "text-purple-600 dark:text-purple-400",
        border: "border-purple-500/20",
      };
    default:
      return {
        bg: "bg-muted dark:bg-muted-dark",
        text: "text-muted-foreground dark:text-muted-foreground-dark",
        border: "border-border dark:border-border-dark",
      };
  }
};

export const calculateCreatorEarnings = (
  grossAmount: number,
  tier: SubscriptionTier
) => {
  const limits = getTierLimits(tier);
  const commission = limits.platformCommission;
  const platformFee = Math.round(grossAmount * (commission / 100));
  const net = grossAmount - platformFee;
  return { gross: grossAmount, platformFee, net, commission };
};

export const canMonetize = (tier: SubscriptionTier): boolean => {
  const limits = getTierLimits(tier);
  return (
    limits.canCreatePaidCommunities ||
    limits.canReceiveTips ||
    limits.canLockPosts
  );
};
