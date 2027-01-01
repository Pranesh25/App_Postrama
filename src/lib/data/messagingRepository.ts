import { supabase } from "@/integrations/supabase/client";
import { reportConnectionResult } from "./postRepository";
import {
  sbGetProfilesByIds,
  sbMarkConversationRead,
} from "./supabaseAdapter";
import type {
  ConversationSummary,
  DirectMessage,
  PublicProfile,
} from "./types";

function requireClient() {
  if (!supabase) {
    reportConnectionResult("unconfigured", "Supabase is not configured.");
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  return supabase;
}

export async function listConversations(
  currentUserId: string | null,
  searchQuery = ""
): Promise<ConversationSummary[]> {
  if (!currentUserId) return [];
  const client = requireClient();

  const { data: participations, error } = await client
    .from("conversation_participants")
    .select("conversation_id, conversations (id, last_message_at, is_group, title)")
    .eq("user_id", currentUserId);
  if (error) {
    reportConnectionResult("error", error.message);
    throw error;
  }
  reportConnectionResult("connected");

  if (!participations || participations.length === 0) return [];

  const convIds = participations.map((p) => p.conversation_id);
  const { data: otherRows } = await client
    .from("conversation_participants")
    .select("conversation_id, user_id")
    .in("conversation_id", convIds)
    .neq("user_id", currentUserId);

  const otherUserByConv: Record<string, string> = {};
  const otherCountByConv: Record<string, number> = {};
  (otherRows ?? []).forEach((r) => {
    otherCountByConv[r.conversation_id] = (otherCountByConv[r.conversation_id] ?? 0) + 1;
    if (!otherUserByConv[r.conversation_id]) {
      otherUserByConv[r.conversation_id] = r.user_id;
    }
  });

  const profiles = await sbGetProfilesByIds(Object.values(otherUserByConv));

  const results = await Promise.all(
    participations.map(async (p) => {
      const convMeta = p.conversations as unknown as {
        id: string;
        last_message_at: string;
        is_group?: boolean | null;
        title?: string | null;
      } | null;
      if (!convMeta) return null;
      const isGroup = Boolean(convMeta.is_group);
      const otherId = otherUserByConv[p.conversation_id];
      const baseOther = otherId ? profiles[otherId] : undefined;
      if (!isGroup && !baseOther) return null;

      const memberCount = (otherCountByConv[p.conversation_id] ?? 0) + 1;
      const groupDisplay: PublicProfile = {
        id: convMeta.id,
        username: `${memberCount} members`,
        display_name: convMeta.title?.trim() || "Group Chat",
        avatar_url: null,
        created_at: convMeta.last_message_at,
      };
      const otherUser = isGroup ? groupDisplay : baseOther!;

      const [{ data: lastMsg }, { count }] = await Promise.all([
        client
          .from("messages")
          .select("content, message_type")
          .eq("conversation_id", p.conversation_id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        client
          .from("messages")
          .select("*", { count: "exact", head: true })
          .eq("conversation_id", p.conversation_id)
          .eq("is_read", false)
          .neq("sender_id", currentUserId),
      ]);

      return {
        id: convMeta.id,
        other_user: otherUser,
        last_message:
          lastMsg?.content ||
          (lastMsg?.message_type ? `[${lastMsg.message_type}]` : "No messages yet"),
        last_message_at: convMeta.last_message_at,
        unread_count: count ?? 0,
        is_group: isGroup,
        title: convMeta.title ?? null,
        member_count: memberCount,
      } as ConversationSummary;
    })
  );

  const q = searchQuery.trim().toLowerCase();
  return results
    .filter((c): c is ConversationSummary => c !== null)
    .filter((c) =>
      q
        ? c.other_user.display_name.toLowerCase().includes(q) ||
          c.other_user.username.toLowerCase().includes(q) ||
          c.last_message.toLowerCase().includes(q)
        : true
    )
    .sort(
      (a, b) =>
        new Date(b.last_message_at).getTime() -
        new Date(a.last_message_at).getTime()
    );
}

export async function fetchConversationDetail(
  conversationId: string,
  currentUserId: string | null
): Promise<{
  conversation: ConversationSummary | null;
  messages: DirectMessage[];
}> {
  if (!conversationId || !currentUserId) {
    return { conversation: null, messages: [] };
  }
  const client = requireClient();

  const { data: convMeta } = await client
    .from("conversations")
    .select("id, last_message_at, is_group, title")
    .eq("id", conversationId)
    .maybeSingle();

  const { data: allParticipants } = await client
    .from("conversation_participants")
    .select("user_id")
    .eq("conversation_id", conversationId);

  const otherParticipantId = (allParticipants ?? []).find(
    (p) => p.user_id !== currentUserId
  )?.user_id;

  const profiles = otherParticipantId
    ? await sbGetProfilesByIds([otherParticipantId])
    : {};
  const isGroup = Boolean(convMeta?.is_group);
  const memberCount = (allParticipants ?? []).length || 1;
  const otherUser: PublicProfile | null = isGroup && convMeta
    ? {
        id: convMeta.id,
        username: `${memberCount} members`,
        display_name: convMeta.title?.trim() || "Group Chat",
        avatar_url: null,
        created_at: convMeta.last_message_at,
      }
    : otherParticipantId
      ? (profiles[otherParticipantId] ?? null)
      : null;

  const { data: msgRows, error } = await client
    .from("messages")
    .select("id, conversation_id, sender_id, content, created_at, is_read, message_type, media_url, reply_to_id, edited_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) throw error;

  // Mark conversation read via protected RPC (never mutate others' receipts directly).
  try {
    await sbMarkConversationRead(conversationId, currentUserId);
  } catch {
    // Non-fatal if RPC is not deployed or caller lacks permission.
  }

  const msgIds = (msgRows ?? []).map((m) => m.id);
  const reactionsByMsg: Record<string, Record<string, string[]>> = {};
  if (msgIds.length > 0) {
    const { data: rxRows } = await client
      .from("message_reactions")
      .select("message_id, emoji, user_id")
      .in("message_id", msgIds);
    (rxRows ?? []).forEach((rx) => {
      if (!reactionsByMsg[rx.message_id]) reactionsByMsg[rx.message_id] = {};
      if (!reactionsByMsg[rx.message_id][rx.emoji]) {
        reactionsByMsg[rx.message_id][rx.emoji] = [];
      }
      reactionsByMsg[rx.message_id][rx.emoji].push(rx.user_id);
    });
  }

  const messages: DirectMessage[] = (msgRows ?? []).map((m) => ({
    id: m.id,
    conversation_id: m.conversation_id,
    sender_id: m.sender_id,
    content: m.content ?? "",
    created_at: m.created_at,
    is_read: Boolean(m.is_read),
    message_type: m.message_type,
    media_url: m.media_url ?? null,
    reply_to_id: m.reply_to_id ?? null,
    edited_at: m.edited_at ?? null,
    reactions: reactionsByMsg[m.id] ?? {},
  }));

  const lastMsg = messages[messages.length - 1];
  const conversation: ConversationSummary | null =
    convMeta && otherUser
      ? {
          id: convMeta.id,
          other_user: otherUser,
          last_message: lastMsg?.content ?? "",
          last_message_at: convMeta.last_message_at,
          unread_count: 0,
          is_group: isGroup,
          title: convMeta.title ?? null,
          member_count: memberCount,
        }
      : null;

  return { conversation, messages };
}

export async function sendDirectMessage(input: {
  conversationId: string;
  senderId: string;
  content: string;
  replyToId?: string | null;
  mediaUrl?: string | null;
  messageType?: "text" | "gif" | "sticker" | "image" | "video" | "audio";
}): Promise<DirectMessage> {
  const client = requireClient();
  const messageType = input.messageType ?? (input.mediaUrl ? "gif" : "text");
  // Notifications are generated strictly by DB triggers/RPCs — never client inserts.
  const { data, error } = await client
    .from("messages")
    .insert({
      conversation_id: input.conversationId,
      sender_id: input.senderId,
      content: input.content.trim() || null,
      message_type: messageType,
      media_url: input.mediaUrl ?? null,
      reply_to_id: input.replyToId ?? null,
    })
    .select("id, conversation_id, sender_id, content, created_at, is_read, message_type, media_url, reply_to_id, edited_at")
    .single();
  if (error) throw error;

  await client
    .from("conversations")
    .update({ last_message_at: data.created_at })
    .eq("id", input.conversationId);

  return {
    id: data.id,
    conversation_id: data.conversation_id,
    sender_id: data.sender_id,
    content: data.content ?? "",
    created_at: data.created_at,
    is_read: Boolean(data.is_read),
    message_type: data.message_type,
    media_url: data.media_url ?? null,
    reply_to_id: data.reply_to_id ?? null,
    edited_at: data.edited_at ?? null,
    reactions: {},
  };
}

export async function updateDirectMessage(
  messageId: string,
  content: string
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from("messages")
    .update({ content: content.trim(), edited_at: new Date().toISOString() })
    .eq("id", messageId);
  if (error) throw error;
}

export async function deleteDirectMessage(messageId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from("messages").delete().eq("id", messageId);
  if (error) throw error;
}

export async function toggleMessageReaction(
  messageId: string,
  emoji: string,
  userId: string
): Promise<void> {
  const client = requireClient();
  const { data: existing } = await client
    .from("message_reactions")
    .select("id")
    .eq("message_id", messageId)
    .eq("emoji", emoji)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await client
      .from("message_reactions")
      .delete()
      .eq("id", existing.id);
    if (error) throw error;
    return;
  }

  const { error } = await client
    .from("message_reactions")
    .insert({ message_id: messageId, emoji, user_id: userId });
  if (error) throw error;
}

export async function startConversationWithUser(
  currentUserId: string,
  target: PublicProfile
): Promise<ConversationSummary> {
  const client = requireClient();

  const { data: myConvs } = await client
    .from("conversation_participants")
    .select("conversation_id")
    .eq("user_id", currentUserId);
  const myConvIds = (myConvs ?? []).map((r) => r.conversation_id);

  if (myConvIds.length > 0) {
    const { data: shared } = await client
      .from("conversation_participants")
      .select("conversation_id")
      .in("conversation_id", myConvIds)
      .eq("user_id", target.id)
      .maybeSingle();
    if (shared?.conversation_id) {
      return {
        id: shared.conversation_id,
        other_user: target,
        last_message: "",
        last_message_at: new Date().toISOString(),
        unread_count: 0,
      };
    }
  }

  const { data: conv, error: convErr } = await client
    .from("conversations")
    .insert({})
    .select("id, last_message_at")
    .single();
  if (convErr) throw convErr;

  const { error: partErr } = await client
    .from("conversation_participants")
    .insert([
      { conversation_id: conv.id, user_id: currentUserId },
      { conversation_id: conv.id, user_id: target.id },
    ]);
  if (partErr) throw partErr;

  return {
    id: conv.id,
    other_user: target,
    last_message: "",
    last_message_at: conv.last_message_at,
    unread_count: 0,
  };
}

export async function createGroupConversation(
  currentUserId: string,
  title: string,
  memberIds: string[]
): Promise<ConversationSummary> {
  const client = requireClient();
  const cleanTitle = title.trim() || "New Group";
  const uniqueMembers = Array.from(new Set([currentUserId, ...memberIds]));

  const { data: conv, error: convErr } = await client
    .from("conversations")
    .insert({ is_group: true, title: cleanTitle })
    .select("id, last_message_at, is_group, title")
    .single();
  if (convErr) throw convErr;

  const { error: partErr } = await client
    .from("conversation_participants")
    .insert(
      uniqueMembers.map((uid) => ({
        conversation_id: conv.id,
        user_id: uid,
      }))
    );
  if (partErr) throw partErr;

  return {
    id: conv.id,
    other_user: {
      id: conv.id,
      username: `${uniqueMembers.length} members`,
      display_name: cleanTitle,
      avatar_url: null,
      created_at: conv.last_message_at,
    },
    last_message: "",
    last_message_at: conv.last_message_at,
    unread_count: 0,
    is_group: true,
    title: cleanTitle,
    member_count: uniqueMembers.length,
  };
}

export async function listMessageableUsers(
  currentUserId: string
): Promise<PublicProfile[]> {
  const client = requireClient();
  const { data, error } = await client
    .from("public_profiles")
    .select("id, username, display_name, avatar_url, created_at, bio")
    .neq("id", currentUserId)
    .limit(30);
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id ?? "",
    username: p.username ?? "member",
    display_name: p.display_name ?? p.username ?? "Member",
    avatar_url: p.avatar_url ?? null,
    created_at: p.created_at ?? new Date().toISOString(),
    bio: (p as { bio?: string | null }).bio ?? null,
  }));
}
