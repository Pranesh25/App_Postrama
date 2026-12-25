// Ported 1-to-1 from twttr-clone-central/src/lib/communityAccess.ts
export function canReadCommunityContent(
  visibility: string | undefined,
  isMember: boolean,
  isCreator: boolean
): boolean {
  return (
    visibility === "public" ||
    (visibility === "private" && (isMember || isCreator))
  );
}

export function privateThreadPreview(post: {
  id: string;
  title?: string | null;
  created_at: string;
}) {
  return {
    id: post.id,
    title: post.title?.trim() || "Untitled discussion",
    created_at: post.created_at,
  };
}
