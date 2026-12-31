-- =============================================================================
-- Postrama — Clean Fresh Supabase Schema (v1)
-- Target Project: hldbyogphaqdgzuycauc
--
-- Scope:
--   - Core social platform, communities, messaging, blogs (human-written),
--     clips, itches, journals, live streams, badges, referrals, leaderboards.
--   - EXCLUDES: payments (Stripe/PayU/Razorpay), legacy shop/coins/inventory,
--     automated daily AI blog engine, daily news bots, India news, Lovable MCP.
--   - Security: RLS enabled on EVERY table in public, helper SECURITY DEFINER
--     functions isolated in non-exposed `private` schema, no auth.role(),
--     no user_metadata authorization checks, explicit GRANTs.
-- =============================================================================

create extension if not exists pgcrypto;
create schema if not exists private;

revoke all on schema private from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 1. Core Identity: profiles (private columns) + public_profiles (safe columns)
-- -----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  avatar_url text,
  bio text,
  location text,
  is_verified boolean not null default false,
  subscription_tier text not null default 'free'
    check (subscription_tier in ('free', 'creator', 'pro', 'star')),
  is_suspended boolean not null default false,
  suspension_reason text,
  posting_banned_until timestamptz,
  deletion_scheduled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.public_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  avatar_url text,
  bio text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email_notifications boolean not null default true,
  push_notifications boolean not null default true,
  mention_notifications boolean not null default true,
  follow_notifications boolean not null default true,
  dm_notifications boolean not null default true,
  comment_notifications boolean not null default true,
  private_profile boolean not null default false,
  show_online_status boolean not null default true,
  searchable boolean not null default true,
  dm_permission text not null default 'everyone'
    check (dm_permission in ('everyone', 'followers', 'nobody')),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_type text not null,
  awarded_at timestamptz not null default now(),
  unique (user_id, badge_type)
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_user_id uuid not null unique references public.profiles(id) on delete cascade,
  referral_code text,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. Communities
-- -----------------------------------------------------------------------------

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),
  created_by uuid not null references public.public_profiles(id) on delete cascade,
  member_count integer not null default 0,
  is_banned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.community_members (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.public_profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (community_id, user_id)
);

-- -----------------------------------------------------------------------------
-- 3. Posts, Polls, Clips, Engagement, Hashtags, Mentions
-- -----------------------------------------------------------------------------

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text,
  content text not null,
  media_urls text[],
  media_type text check (media_type in ('image', 'video', 'audio') or media_type is null),
  thumbnail_url text,
  is_clip boolean not null default false,
  video_duration integer,
  view_count integer not null default 0,
  community_id uuid references public.communities(id) on delete cascade,
  is_poll boolean not null default false,
  poll_options text[] not null default '{}',
  poll_votes jsonb,
  is_locked boolean not null default false,
  unlock_price integer,
  preview_text text,
  subscribers_only boolean not null default false,
  flagged boolean not null default false,
  flagged_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_user_id_fkey foreign key (user_id)
    references public.public_profiles(id) on delete cascade
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null,
  content text not null,
  parent_id uuid references public.comments(id) on delete cascade,
  media_url text,
  media_type text check (media_type in ('gif', 'sticker') or media_type is null),
  created_at timestamptz not null default now(),
  constraint comments_user_id_fkey foreign key (user_id)
    references public.public_profiles(id) on delete cascade
);

create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.public_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create table if not exists public.shares (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.public_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create table if not exists public.post_views (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  viewer_id uuid not null references public.public_profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  unique (post_id, viewer_id)
);

create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.public_profiles(id) on delete cascade,
  following_id uuid not null references public.public_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (follower_id <> following_id),
  unique (follower_id, following_id)
);

create table if not exists public.hashtags (
  id uuid primary key default gen_random_uuid(),
  tag text not null unique,
  usage_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.post_hashtags (
  post_id uuid not null references public.posts(id) on delete cascade,
  hashtag_id uuid not null references public.hashtags(id) on delete cascade,
  primary key (post_id, hashtag_id)
);

create table if not exists public.comment_hashtags (
  comment_id uuid not null references public.comments(id) on delete cascade,
  hashtag_id uuid not null references public.hashtags(id) on delete cascade,
  primary key (comment_id, hashtag_id)
);

create table if not exists public.mentions (
  id uuid primary key default gen_random_uuid(),
  mentioner_id uuid not null references public.public_profiles(id) on delete cascade,
  mentioned_id uuid not null references public.public_profiles(id) on delete cascade,
  source_type text not null check (source_type in ('post', 'comment')),
  source_id uuid not null,
  created_at timestamptz not null default now(),
  unique (mentioned_id, source_type, source_id)
);

-- -----------------------------------------------------------------------------
-- 4. Messaging (Direct Messages) & Notifications
-- -----------------------------------------------------------------------------

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references public.public_profiles(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_participants (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.public_profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.public_profiles(id) on delete cascade,
  content text,
  message_type text not null default 'text',
  media_url text,
  is_read boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.public_profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (message_id, user_id, emoji)
);

-- Notifications are created ONLY by trusted DB triggers/RPCs (no client INSERT policy).
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.public_profiles(id) on delete set null,
  type text not null,
  title text,
  body text,
  reference_type text,
  reference_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 5. Content Features: Human Blogs, The Itch, Journal, Live Streams
-- -----------------------------------------------------------------------------

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.public_profiles(id) on delete cascade,
  title text not null,
  content text not null default '',
  summary text,
  tags text[] not null default '{}',
  read_time_minutes integer not null default 3,
  cover_image_url text,
  status text not null default 'draft'
    check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.itches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.public_profiles(id) on delete cascade,
  title text not null,
  description text,
  category text not null default 'General',
  status text not null default 'open',
  is_anonymous boolean not null default false,
  view_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  entry_date date not null default current_date,
  title text,
  content text not null,
  tags text[] not null default '{}',
  word_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.live_streams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.public_profiles(id) on delete cascade,
  title text not null,
  description text,
  category text not null default 'Chat',
  viewer_count integer not null default 0,
  total_views integer not null default 0,
  is_active boolean not null default true,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  last_heartbeat_at timestamptz not null default now()
);

create table if not exists public.live_comments (
  id uuid primary key default gen_random_uuid(),
  stream_id uuid not null references public.live_streams(id) on delete cascade,
  user_id uuid not null references public.public_profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 6. Indexes
-- -----------------------------------------------------------------------------

create index if not exists idx_posts_created_at on public.posts (created_at desc);
create index if not exists idx_posts_user_id on public.posts (user_id);
create index if not exists idx_posts_community_id on public.posts (community_id);
create index if not exists idx_posts_is_clip on public.posts (is_clip) where is_clip = true;
create index if not exists idx_comments_post_id on public.comments (post_id, created_at desc);
create index if not exists idx_likes_post_id on public.likes (post_id);
create index if not exists idx_follows_following on public.follows (following_id);
create index if not exists idx_community_members_user on public.community_members (user_id);
create index if not exists idx_conversation_participants_user on public.conversation_participants (user_id);
create index if not exists idx_messages_conversation_created on public.messages (conversation_id, created_at asc);
create index if not exists idx_notifications_user_created on public.notifications (user_id, created_at desc);
create index if not exists idx_articles_published on public.articles (published_at desc) where status = 'published';
create index if not exists idx_journal_user_date on public.journal_entries (user_id, entry_date desc);
create index if not exists idx_live_comments_stream on public.live_comments (stream_id, created_at asc);
create index if not exists idx_hashtags_usage on public.hashtags (usage_count desc);

-- -----------------------------------------------------------------------------
-- 7. Private Helper Functions (non-exposed schema — avoids RLS recursion)
-- -----------------------------------------------------------------------------

create or replace function private.can_read_community(_community_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.communities c
    where c.id = _community_id
      and (
        c.visibility = 'public'
        or c.created_by = _user_id
        or (
          _user_id is not null
          and exists (
            select 1 from public.community_members cm
            where cm.community_id = c.id and cm.user_id = _user_id
          )
        )
      )
  );
$$;

create or replace function private.can_read_post(_post_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.posts p
    where p.id = _post_id
      and (
        p.community_id is null
        or private.can_read_community(p.community_id, _user_id)
      )
  );
$$;

create or replace function private.is_conversation_participant(_conversation_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select _user_id is not null and exists (
    select 1
    from public.conversation_participants cp
    where cp.conversation_id = _conversation_id
      and cp.user_id = _user_id
  );
$$;

create or replace function private.is_conversation_creator(_conversation_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select _user_id is not null and exists (
    select 1
    from public.conversations c
    where c.id = _conversation_id
      and c.created_by = _user_id
  );
$$;

-- -----------------------------------------------------------------------------
-- 8. Triggers (Auth signup, public_profiles sync, counters)
-- -----------------------------------------------------------------------------

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  requested_username text;
  safe_username text;
  safe_display text;
begin
  -- Never derive username or display name from email.
  requested_username := nullif(regexp_replace(lower(coalesce(new.raw_user_meta_data ->> 'username', '')), '[^a-z0-9_]', '', 'g'), '');
  if requested_username is not null and not exists (select 1 from public.profiles where username = requested_username) then
    safe_username := requested_username;
    safe_display := requested_username;
  else
    safe_username := 'member_' || substr(replace(new.id::text, '-', ''), 1, 10);
    safe_display := 'Member';
  end if;

  insert into public.profiles (id, username, display_name)
  values (new.id, safe_username, safe_display)
  on conflict (id) do nothing;

  insert into public.public_profiles (id, username, display_name)
  values (new.id, safe_username, safe_display)
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Guard trigger runs as INVOKER so current_user accurately reflects the caller role.
-- Blocks authenticated/anon clients from self-upgrading tier, verifying, or unbanning;
-- allows SECURITY DEFINER RPCs (postgres), service_role, and SQL Editor updates.
create or replace function public.protect_profile_admin_columns()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.subscription_tier := old.subscription_tier;
    new.is_verified := old.is_verified;
    new.is_suspended := old.is_suspended;
    new.suspension_reason := old.suspension_reason;
    new.posting_banned_until := old.posting_banned_until;
    new.deletion_scheduled_at := old.deletion_scheduled_at;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_admin_columns on public.profiles;
create trigger trg_protect_profile_admin_columns
  before update on public.profiles
  for each row execute function public.protect_profile_admin_columns();

create or replace function private.sync_public_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.public_profiles (id, username, display_name, avatar_url, bio, is_verified, created_at)
  values (new.id, new.username, new.display_name, new.avatar_url, new.bio, new.is_verified, new.created_at)
  on conflict (id) do update set
    username = excluded.username,
    display_name = excluded.display_name,
    avatar_url = excluded.avatar_url,
    bio = excluded.bio,
    is_verified = excluded.is_verified;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_sync_public_profile on public.profiles;
create trigger trg_sync_public_profile
  before update on public.profiles
  for each row execute function private.sync_public_profile();

create or replace function private.sync_community_member_count()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_id uuid := coalesce(new.community_id, old.community_id);
begin
  update public.communities
  set member_count = (
    select count(*) from public.community_members where community_id = target_id
  )
  where id = target_id;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_community_member_count on public.community_members;
create trigger trg_sync_community_member_count
  after insert or delete on public.community_members
  for each row execute function private.sync_community_member_count();

create or replace function private.sync_hashtag_usage()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_id uuid := coalesce(new.hashtag_id, old.hashtag_id);
begin
  update public.hashtags
  set usage_count = (
    (select count(*) from public.post_hashtags where hashtag_id = target_id) +
    (select count(*) from public.comment_hashtags where hashtag_id = target_id)
  )
  where id = target_id;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_post_hashtag_usage on public.post_hashtags;
create trigger trg_sync_post_hashtag_usage
  after insert or delete on public.post_hashtags
  for each row execute function private.sync_hashtag_usage();

drop trigger if exists trg_sync_comment_hashtag_usage on public.comment_hashtags;
create trigger trg_sync_comment_hashtag_usage
  after insert or delete on public.comment_hashtags
  for each row execute function private.sync_hashtag_usage();

-- -----------------------------------------------------------------------------
-- 9. Public RPCs Called by postrama-expo (Strict auth.uid() checks)
-- -----------------------------------------------------------------------------

create or replace function public.cancel_account_deletion()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  update public.profiles
  set
    is_suspended = false,
    suspension_reason = null,
    deletion_scheduled_at = null
  where id = auth.uid()
    and suspension_reason = 'pending_deletion';
end;
$$;

revoke all on function public.cancel_account_deletion() from public, anon;
grant execute on function public.cancel_account_deletion() to authenticated;

-- Title-only previews for private communities (never leaks post body/author/media).
create or replace function public.community_thread_previews(_community_id uuid)
returns table (id uuid, title text, created_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, coalesce(nullif(btrim(p.title), ''), 'Private discussion') as title, p.created_at
  from public.posts p
  where p.community_id = _community_id
  order by p.created_at desc
  limit 20;
$$;

revoke all on function public.community_thread_previews(uuid) from public;
grant execute on function public.community_thread_previews(uuid) to anon, authenticated;

create or replace function public.get_unread_message_count(_user_id uuid)
returns integer
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  total integer;
begin
  if auth.uid() is null or auth.uid() <> _user_id then
    raise exception 'Not authorized';
  end if;
  select count(*)::integer into total
  from public.messages m
  join public.conversation_participants cp
    on cp.conversation_id = m.conversation_id
  where cp.user_id = _user_id
    and m.sender_id <> _user_id
    and m.is_read = false;
  return coalesce(total, 0);
end;
$$;

revoke all on function public.get_unread_message_count(uuid) from public, anon;
grant execute on function public.get_unread_message_count(uuid) to authenticated;

create or replace function public.mark_conversation_read(_conversation_id uuid, _reader_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or auth.uid() <> _reader_id then
    raise exception 'Not authorized';
  end if;
  if not private.is_conversation_participant(_conversation_id, _reader_id) then
    raise exception 'Not a participant';
  end if;
  update public.messages
  set is_read = true
  where conversation_id = _conversation_id
    and sender_id <> _reader_id
    and is_read = false;
end;
$$;

revoke all on function public.mark_conversation_read(uuid, uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 10. Leaderboard Views (security_invoker = true)
-- -----------------------------------------------------------------------------

create or replace view public.leaderboard_most_active_weekly
with (security_invoker = true) as
select
  pp.id as user_id,
  pp.username,
  pp.display_name,
  pp.avatar_url,
  (
    coalesce((select count(*) from public.posts p where p.user_id = pp.id and p.community_id is null and p.created_at >= now() - interval '7 days'), 0) * 3 +
    coalesce((select count(*) from public.comments c where c.user_id = pp.id and c.created_at >= now() - interval '7 days'), 0)
  )::bigint as activity_score
from public.public_profiles pp
order by activity_score desc
limit 50;

create or replace view public.leaderboard_most_loved
with (security_invoker = true) as
select
  pp.id as user_id,
  pp.username,
  pp.display_name,
  pp.avatar_url,
  coalesce((
    select count(*) from public.likes l
    join public.posts p on p.id = l.post_id
    where p.user_id = pp.id and p.community_id is null
  ), 0)::bigint as total_likes
from public.public_profiles pp
order by total_likes desc
limit 50;

create or replace view public.leaderboard_rising_stars
with (security_invoker = true) as
select
  pp.id as user_id,
  pp.username,
  pp.display_name,
  pp.avatar_url,
  coalesce((
    select count(*) from public.follows f
    where f.following_id = pp.id and f.created_at >= now() - interval '30 days'
  ), 0)::bigint as new_followers
from public.public_profiles pp
order by new_followers desc
limit 50;

create or replace view public.leaderboard_top_engagers
with (security_invoker = true) as
select
  pp.id as user_id,
  pp.username,
  pp.display_name,
  pp.avatar_url,
  coalesce((
    select count(*) from public.comments c where c.user_id = pp.id
  ), 0)::bigint as total_comments
from public.public_profiles pp
order by total_comments desc
limit 50;

create or replace view public.leaderboard_top_inviters
with (security_invoker = true) as
select
  pp.id as user_id,
  pp.username,
  pp.display_name,
  pp.avatar_url,
  0::bigint as referrals
from public.public_profiles pp
limit 50;

-- -----------------------------------------------------------------------------
-- 11. Grants (Data API exposure)
-- -----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;

grant select on public.public_profiles, public.communities, public.posts,
  public.comments, public.likes, public.shares, public.follows,
  public.hashtags, public.post_hashtags, public.comment_hashtags,
  public.articles, public.itches, public.live_streams, public.live_comments,
  public.leaderboard_most_active_weekly, public.leaderboard_most_loved,
  public.leaderboard_rising_stars, public.leaderboard_top_engagers,
  public.leaderboard_top_inviters
  to anon, authenticated;

grant select, insert, update, delete on
  public.profiles, public.user_settings, public.user_badges, public.referrals,
  public.communities, public.community_members, public.posts, public.comments,
  public.likes, public.shares, public.post_views, public.follows,
  public.hashtags, public.post_hashtags, public.comment_hashtags,
  public.mentions, public.conversations, public.conversation_participants,
  public.messages, public.message_reactions, public.notifications,
  public.articles, public.itches, public.journal_entries,
  public.live_streams, public.live_comments
  to authenticated;

-- -----------------------------------------------------------------------------
-- 12. Row Level Security (Enabled on ALL public tables)
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.public_profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.user_badges enable row level security;
alter table public.referrals enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.shares enable row level security;
alter table public.post_views enable row level security;
alter table public.follows enable row level security;
alter table public.hashtags enable row level security;
alter table public.post_hashtags enable row level security;
alter table public.comment_hashtags enable row level security;
alter table public.mentions enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.notifications enable row level security;
alter table public.articles enable row level security;
alter table public.itches enable row level security;
alter table public.journal_entries enable row level security;
alter table public.live_streams enable row level security;
alter table public.live_comments enable row level security;

-- profiles (owner-only; private fields never leak)
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- public_profiles (safe public projection only)
create policy "public_profiles_select_all" on public.public_profiles
  for select to anon, authenticated using (true);

-- user_settings (owner-only)
create policy "user_settings_own" on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- user_badges (owner reads own)
create policy "user_badges_select_own" on public.user_badges
  for select to authenticated using ((select auth.uid()) = user_id);

-- referrals (owner reads own)
create policy "referrals_select_own" on public.referrals
  for select to authenticated
  using ((select auth.uid()) = referrer_id or (select auth.uid()) = referred_user_id);

-- communities (metadata readable by all; create/update/delete by creator)
create policy "communities_select_all" on public.communities
  for select to anon, authenticated using (true);
create policy "communities_insert_auth" on public.communities
  for insert to authenticated with check ((select auth.uid()) = created_by);
create policy "communities_update_creator" on public.communities
  for update to authenticated
  using ((select auth.uid()) = created_by)
  with check ((select auth.uid()) = created_by);
create policy "communities_delete_creator" on public.communities
  for delete to authenticated using ((select auth.uid()) = created_by);

-- community_members
create policy "community_members_select" on public.community_members
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or private.can_read_community(community_id, (select auth.uid()))
  );
create policy "community_members_insert_self" on public.community_members
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "community_members_delete_self_or_creator" on public.community_members
  for delete to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.communities c
      where c.id = community_id and c.created_by = (select auth.uid())
    )
  );

-- posts (private community posts strictly hidden from non-members)
create policy "posts_select_authorized" on public.posts
  for select to anon, authenticated
  using (
    community_id is null
    or private.can_read_community(community_id, (select auth.uid()))
  );
create policy "posts_insert_own" on public.posts
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (community_id is null or private.can_read_community(community_id, (select auth.uid())))
  );
create policy "posts_update_own" on public.posts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "posts_delete_own" on public.posts
  for delete to authenticated using ((select auth.uid()) = user_id);

-- comments
create policy "comments_select_authorized" on public.comments
  for select to anon, authenticated
  using (private.can_read_post(post_id, (select auth.uid())));
create policy "comments_insert_own" on public.comments
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and private.can_read_post(post_id, (select auth.uid()))
  );
create policy "comments_delete_own" on public.comments
  for delete to authenticated using ((select auth.uid()) = user_id);

-- likes
create policy "likes_select_authorized" on public.likes
  for select to anon, authenticated
  using (private.can_read_post(post_id, (select auth.uid())));
create policy "likes_insert_own" on public.likes
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and private.can_read_post(post_id, (select auth.uid()))
  );
create policy "likes_delete_own" on public.likes
  for delete to authenticated using ((select auth.uid()) = user_id);

-- shares
create policy "shares_select_authorized" on public.shares
  for select to anon, authenticated
  using (private.can_read_post(post_id, (select auth.uid())));
create policy "shares_insert_own" on public.shares
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "shares_delete_own" on public.shares
  for delete to authenticated using ((select auth.uid()) = user_id);

-- post_views (owner-only telemetry)
create policy "post_views_select_own" on public.post_views
  for select to authenticated using ((select auth.uid()) = viewer_id);
create policy "post_views_insert_own" on public.post_views
  for insert to authenticated with check ((select auth.uid()) = viewer_id);

-- follows
create policy "follows_select_all" on public.follows
  for select to anon, authenticated using (true);
create policy "follows_insert_own" on public.follows
  for insert to authenticated with check ((select auth.uid()) = follower_id);
create policy "follows_delete_own" on public.follows
  for delete to authenticated using ((select auth.uid()) = follower_id);

-- hashtags & join tables
create policy "hashtags_select_all" on public.hashtags
  for select to anon, authenticated using (true);
create policy "hashtags_insert_auth" on public.hashtags
  for insert to authenticated with check (true);
create policy "hashtags_update_auth" on public.hashtags
  for update to authenticated using (true) with check (true);

create policy "post_hashtags_select_all" on public.post_hashtags
  for select to anon, authenticated using (private.can_read_post(post_id, (select auth.uid())));
create policy "post_hashtags_insert_owner" on public.post_hashtags
  for insert to authenticated
  with check (exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())));

create policy "comment_hashtags_select_all" on public.comment_hashtags
  for select to anon, authenticated using (true);
create policy "comment_hashtags_insert_owner" on public.comment_hashtags
  for insert to authenticated
  with check (exists (select 1 from public.comments c where c.id = comment_id and c.user_id = (select auth.uid())));

-- mentions
create policy "mentions_select_involved" on public.mentions
  for select to authenticated
  using ((select auth.uid()) = mentioner_id or (select auth.uid()) = mentioned_id);
create policy "mentions_insert_own" on public.mentions
  for insert to authenticated with check ((select auth.uid()) = mentioner_id);

-- conversations & participants
create policy "conversations_select_participant" on public.conversations
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or private.is_conversation_participant(id, (select auth.uid()))
  );
create policy "conversations_insert_auth" on public.conversations
  for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "conversations_update_participant" on public.conversations
  for update to authenticated
  using (private.is_conversation_participant(id, (select auth.uid())))
  with check (private.is_conversation_participant(id, (select auth.uid())));

create policy "conv_participants_select" on public.conversation_participants
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_conversation_participant(conversation_id, (select auth.uid()))
    or private.is_conversation_creator(conversation_id, (select auth.uid()))
  );
create policy "conv_participants_insert" on public.conversation_participants
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    or private.is_conversation_creator(conversation_id, (select auth.uid()))
  );

-- messages
create policy "messages_select_participant" on public.messages
  for select to authenticated
  using (private.is_conversation_participant(conversation_id, (select auth.uid())));
create policy "messages_insert_sender" on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and private.is_conversation_participant(conversation_id, (select auth.uid()))
  );

-- message_reactions
create policy "msg_reactions_select_participant" on public.message_reactions
  for select to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_id
        and private.is_conversation_participant(m.conversation_id, (select auth.uid()))
    )
  );
create policy "msg_reactions_insert_own" on public.message_reactions
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.messages m
      where m.id = message_id
        and private.is_conversation_participant(m.conversation_id, (select auth.uid()))
    )
  );
create policy "msg_reactions_delete_own" on public.message_reactions
  for delete to authenticated using (user_id = (select auth.uid()));

-- notifications (no direct client INSERT policy!)
create policy "notifications_select_own" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications_update_own" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- articles (published readable by all; drafts owner-only)
create policy "articles_select_published_or_own" on public.articles
  for select to anon, authenticated
  using (status = 'published' or user_id = (select auth.uid()));
create policy "articles_insert_own" on public.articles
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "articles_update_own" on public.articles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "articles_delete_own" on public.articles
  for delete to authenticated using (user_id = (select auth.uid()));

-- itches
create policy "itches_select_all" on public.itches
  for select to anon, authenticated using (true);
create policy "itches_insert_own" on public.itches
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "itches_update_own" on public.itches
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "itches_delete_own" on public.itches
  for delete to authenticated using (user_id = (select auth.uid()));

-- journal_entries (strictly private owner-only)
create policy "journal_own" on public.journal_entries
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- live_streams & live_comments
create policy "live_streams_select_all" on public.live_streams
  for select to anon, authenticated using (true);
create policy "live_streams_insert_own" on public.live_streams
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "live_streams_update_own" on public.live_streams
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "live_streams_delete_own" on public.live_streams
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "live_comments_select_all" on public.live_comments
  for select to anon, authenticated using (true);
create policy "live_comments_insert_own" on public.live_comments
  for insert to authenticated with check (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 13. Storage Buckets (7 kept buckets — legacy shop buckets excluded)
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public) values
  ('avatars', 'avatars', true),
  ('community-media', 'community-media', true),
  ('journal-media', 'journal-media', false),
  ('media', 'media', true),
  ('message-media', 'message-media', false),
  ('platform-updates', 'platform-updates', true),
  ('post-media', 'post-media', true)
on conflict (id) do nothing;

-- Public-read buckets (owner writes inside own `<auth.uid()>/` folder; INSERT+SELECT+UPDATE for upsert)
create policy "public_buckets_select" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('avatars', 'community-media', 'media', 'platform-updates', 'post-media'));

create policy "user_buckets_insert_own_folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('avatars', 'community-media', 'journal-media', 'media', 'message-media', 'post-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "user_buckets_update_own_folder" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('avatars', 'community-media', 'journal-media', 'media', 'message-media', 'post-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('avatars', 'community-media', 'journal-media', 'media', 'message-media', 'post-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "user_buckets_delete_own_folder" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('avatars', 'community-media', 'journal-media', 'media', 'message-media', 'post-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Private buckets (journal-media & message-media: owner-only SELECT)
create policy "private_buckets_select_own_folder" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('journal-media', 'message-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
