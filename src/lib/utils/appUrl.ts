/**
 * React Native replacement for twttr-clone-central/src/lib/utils/getAppUrl.ts.
 * Never reads browser location globals.
 */
export const getAppUrl = (): string => {
  const configured = process.env.EXPO_PUBLIC_APP_URL?.trim();
  if (configured && configured.startsWith("https://")) {
    return configured.replace(/\/+$/, "");
  }
  return "https://postrama.com";
};
