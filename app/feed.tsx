import { Redirect } from "expo-router";

/**
 * Alias route so both "/" and "/feed" land on the main Feed tab.
 */
export default function FeedAliasRedirect() {
  return <Redirect href="/" />;
}
