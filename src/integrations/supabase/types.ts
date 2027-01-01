export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      api_guardrails: {
        Row: {
          auto_stop_pct: number
          daily_limit: number
          enabled: boolean
          fallback_to_free: boolean
          label: string
          per_user_daily_limit: number
          provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_stop_pct?: number
          daily_limit?: number
          enabled?: boolean
          fallback_to_free?: boolean
          label: string
          per_user_daily_limit?: number
          provider: string
          updated_at?: string
        }
        Update: {
          auto_stop_pct?: number
          daily_limit?: number
          enabled?: boolean
          fallback_to_free?: boolean
          label?: string
          per_user_daily_limit?: number
          provider?: string
          updated_at?: string
        }
        Relationships: []
      }
      api_usage_daily: {
        Row: {
          blocked_count: number
          char_count: number
          provider: string
          request_count: number
          updated_at: string
          usage_date: string
        }
        ComputedFields: never
        Insert: {
          blocked_count?: number
          char_count?: number
          provider: string
          request_count?: number
          updated_at?: string
          usage_date?: string
        }
        Update: {
          blocked_count?: number
          char_count?: number
          provider?: string
          request_count?: number
          updated_at?: string
          usage_date?: string
        }
        Relationships: []
      }
      api_usage_user_daily: {
        Row: {
          provider: string
          request_count: number
          updated_at: string
          usage_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          provider: string
          request_count?: number
          updated_at?: string
          usage_date?: string
          user_id: string
        }
        Update: {
          provider?: string
          request_count?: number
          updated_at?: string
          usage_date?: string
          user_id?: string
        }
        Relationships: []
      }
      articles: {
        Row: {
          content: string
          cover_image_url: string | null
          cover_url: string | null
          created_at: string
          id: string
          meta_description: string | null
          published_at: string | null
          read_time_minutes: number
          slug: string | null
          status: string
          summary: string | null
          tags: string[]
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          cover_image_url?: string | null
          cover_url?: string | null
          created_at?: string
          id?: string
          meta_description?: string | null
          published_at?: string | null
          read_time_minutes?: number
          slug?: string | null
          status?: string
          summary?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          cover_image_url?: string | null
          cover_url?: string | null
          created_at?: string
          id?: string
          meta_description?: string | null
          published_at?: string | null
          read_time_minutes?: number
          slug?: string | null
          status?: string
          summary?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "articles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "articles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "articles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "articles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "articles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "articles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      call_participants: {
        Row: {
          call_id: string
          created_at: string
          id: string
          invited_by: string | null
          joined_at: string | null
          left_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          call_id: string
          created_at?: string
          id?: string
          invited_by?: string | null
          joined_at?: string | null
          left_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          call_id?: string
          created_at?: string
          id?: string
          invited_by?: string | null
          joined_at?: string | null
          left_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_participants_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "call_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      call_sessions: {
        Row: {
          call_type: string
          conversation_id: string | null
          created_at: string
          created_by: string
          ended_at: string | null
          id: string
          max_participants: number
          room_name: string
          started_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          call_type: string
          conversation_id?: string | null
          created_at?: string
          created_by: string
          ended_at?: string | null
          id?: string
          max_participants?: number
          room_name: string
          started_at?: string | null
          status?: string
        }
        Update: {
          call_type?: string
          conversation_id?: string | null
          created_at?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          max_participants?: number
          room_name?: string
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_sessions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_hashtags: {
        Row: {
          comment_id: string
          hashtag_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          hashtag_id: string
        }
        Update: {
          comment_id?: string
          hashtag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_hashtags_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_hashtags_hashtag_id_fkey"
            columns: ["hashtag_id"]
            isOneToOne: false
            referencedRelation: "hashtags"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          content: string
          created_at: string
          edited_at: string | null
          id: string
          media_type: string | null
          media_url: string | null
          parent_id: string | null
          post_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          edited_at?: string | null
          id?: string
          media_type?: string | null
          media_url?: string | null
          parent_id?: string | null
          post_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          media_type?: string | null
          media_url?: string | null
          parent_id?: string | null
          post_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      communities: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_banned: boolean
          member_count: number
          name: string
          rules: string[]
          slug: string | null
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_banned?: boolean
          member_count?: number
          name: string
          rules?: string[]
          slug?: string | null
          updated_at?: string
          visibility?: string
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_banned?: boolean
          member_count?: number
          name?: string
          rules?: string[]
          slug?: string | null
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "communities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_chat_messages: {
        Row: {
          community_id: string
          content: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          content: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          community_id?: string
          content?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_chat_messages_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      community_members: {
        Row: {
          community_id: string
          id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          community_id?: string
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_members_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      competition_participants: {
        Row: {
          agreed_at: string
          competition_id: string
          disqualified: boolean
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agreed_at?: string
          competition_id: string
          disqualified?: boolean
          id?: string
          user_id: string
        }
        Update: {
          agreed_at?: string
          competition_id?: string
          disqualified?: boolean
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "competition_participants_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      competition_results: {
        Row: {
          competition_id: string
          id: string
          published_at: string
          ranking: NonNullable<Json>
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          competition_id: string
          id?: string
          published_at?: string
          ranking?: NonNullable<Json>
          summary?: string | null
        }
        Update: {
          competition_id?: string
          id?: string
          published_at?: string
          ranking?: NonNullable<Json>
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competition_results_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: true
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      competitions: {
        Row: {
          competition_type: string
          created_at: string
          description: string
          end_date: string
          ends_at: string | null
          hashtags: string[]
          id: string
          is_draft: boolean
          prize_breakdown: string | null
          prize_minor: number
          published_at: string | null
          rules: string | null
          slug: string | null
          start_date: string
          starts_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          competition_type?: string
          created_at?: string
          description?: string
          end_date: string
          ends_at?: string | null
          hashtags?: string[]
          id?: string
          is_draft?: boolean
          prize_breakdown?: string | null
          prize_minor?: number
          published_at?: string | null
          rules?: string | null
          slug?: string | null
          start_date: string
          starts_at?: string | null
          title: string
        }
        Update: {
          competition_type?: string
          created_at?: string
          description?: string
          end_date?: string
          ends_at?: string | null
          hashtags?: string[]
          id?: string
          is_draft?: boolean
          prize_breakdown?: string | null
          prize_minor?: number
          published_at?: string | null
          rules?: string | null
          slug?: string | null
          start_date?: string
          starts_at?: string | null
          title?: string
        }
        Relationships: []
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_group: boolean
          last_message_at: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          is_group?: boolean
          last_message_at?: string
          title?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_group?: boolean
          last_message_at?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hashtags: {
        Row: {
          created_at: string
          id: string
          tag: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          tag: string
          usage_count?: number
        }
        Update: {
          created_at?: string
          id?: string
          tag?: string
          usage_count?: number
        }
        Relationships: []
      }
      itch_fixes: {
        Row: {
          content: string
          created_at: string
          id: string
          is_accepted: boolean
          itch_id: string
          upvotes: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_accepted?: boolean
          itch_id: string
          upvotes?: number
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_accepted?: boolean
          itch_id?: string
          upvotes?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "itch_fixes_itch_id_fkey"
            columns: ["itch_id"]
            isOneToOne: false
            referencedRelation: "itches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itch_fixes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "itch_fixes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "itch_fixes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "itch_fixes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "itch_fixes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "itch_fixes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      itches: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          is_anonymous: boolean
          is_featured: boolean
          status: string
          title: string
          updated_at: string
          user_id: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_anonymous?: boolean
          is_featured?: boolean
          status?: string
          title: string
          updated_at?: string
          user_id: string
          view_count?: number
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_anonymous?: boolean
          is_featured?: boolean
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "itches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "itches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "itches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "itches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "itches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "itches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_entries: {
        Row: {
          blocks: NonNullable<Json>
          content: string
          created_at: string
          energy: number | null
          entry_date: string
          id: string
          media_type: string | null
          media_url: string | null
          mood: string | null
          tags: string[]
          title: string | null
          updated_at: string
          user_id: string
          word_count: number
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          content: string
          created_at?: string
          energy?: number | null
          entry_date?: string
          id?: string
          media_type?: string | null
          media_url?: string | null
          mood?: string | null
          tags?: string[]
          title?: string | null
          updated_at?: string
          user_id: string
          word_count?: number
        }
        Update: {
          blocks?: NonNullable<Json>
          content?: string
          created_at?: string
          energy?: number | null
          entry_date?: string
          id?: string
          media_type?: string | null
          media_url?: string | null
          mood?: string | null
          tags?: string[]
          title?: string | null
          updated_at?: string
          user_id?: string
          word_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          stream_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          stream_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          stream_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_comments_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "live_streams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_stream_guests: {
        Row: {
          id: string
          is_camera_on: boolean
          is_muted: boolean
          joined_at: string
          slot_index: number
          stream_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_camera_on?: boolean
          is_muted?: boolean
          joined_at?: string
          slot_index?: number
          stream_id: string
          user_id: string
        }
        Update: {
          id?: string
          is_camera_on?: boolean
          is_muted?: boolean
          joined_at?: string
          slot_index?: number
          stream_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_stream_guests_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "live_streams"
            referencedColumns: ["id"]
          },
        ]
      }
      live_streams: {
        Row: {
          category: string
          description: string | null
          ended_at: string | null
          id: string
          is_active: boolean
          last_heartbeat_at: string
          started_at: string
          title: string
          total_views: number
          user_id: string
          viewer_count: number
        }
        ComputedFields: never
        Insert: {
          category?: string
          description?: string | null
          ended_at?: string | null
          id?: string
          is_active?: boolean
          last_heartbeat_at?: string
          started_at?: string
          title: string
          total_views?: number
          user_id: string
          viewer_count?: number
        }
        Update: {
          category?: string
          description?: string | null
          ended_at?: string | null
          id?: string
          is_active?: boolean
          last_heartbeat_at?: string
          started_at?: string
          title?: string
          total_views?: number
          user_id?: string
          viewer_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "live_streams_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_streams_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_streams_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_streams_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_streams_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_streams_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentions: {
        Row: {
          created_at: string
          id: string
          mentioned_id: string
          mentioner_id: string
          source_id: string
          source_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mentioned_id: string
          mentioner_id: string
          source_id: string
          source_type: string
        }
        Update: {
          created_at?: string
          id?: string
          mentioned_id?: string
          mentioner_id?: string
          source_id?: string
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentions_mentioned_id_fkey"
            columns: ["mentioned_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioned_id_fkey"
            columns: ["mentioned_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioned_id_fkey"
            columns: ["mentioned_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioned_id_fkey"
            columns: ["mentioned_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioned_id_fkey"
            columns: ["mentioned_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioned_id_fkey"
            columns: ["mentioned_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentions_mentioner_id_fkey"
            columns: ["mentioner_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioner_id_fkey"
            columns: ["mentioner_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioner_id_fkey"
            columns: ["mentioner_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioner_id_fkey"
            columns: ["mentioner_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioner_id_fkey"
            columns: ["mentioner_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioner_id_fkey"
            columns: ["mentioner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string | null
          conversation_id: string
          created_at: string
          edited_at: string | null
          expires_at: string | null
          id: string
          is_read: boolean
          media_url: string | null
          message_type: string
          reply_to_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          conversation_id: string
          created_at?: string
          edited_at?: string | null
          expires_at?: string | null
          id?: string
          is_read?: boolean
          media_url?: string | null
          message_type?: string
          reply_to_id?: string | null
          sender_id: string
        }
        Update: {
          content?: string | null
          conversation_id?: string
          created_at?: string
          edited_at?: string | null
          expires_at?: string | null
          id?: string
          is_read?: boolean
          media_url?: string | null
          message_type?: string
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string | null
          created_at: string
          id: string
          is_read: boolean
          reference_id: string | null
          reference_type: string | null
          title: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          reference_id?: string | null
          reference_type?: string | null
          title?: string | null
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          reference_id?: string | null
          reference_type?: string | null
          title?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          link: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          link?: string | null
          title?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          link?: string | null
          title?: string | null
        }
        Relationships: []
      }
      post_hashtags: {
        Row: {
          hashtag_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          hashtag_id: string
          post_id: string
        }
        Update: {
          hashtag_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_hashtags_hashtag_id_fkey"
            columns: ["hashtag_id"]
            isOneToOne: false
            referencedRelation: "hashtags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_hashtags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_views: {
        Row: {
          id: string
          post_id: string
          viewed_at: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          post_id: string
          viewed_at?: string
          viewer_id: string
        }
        Update: {
          id?: string
          post_id?: string
          viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_views_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          community_id: string | null
          content: string
          created_at: string
          flagged: boolean
          flagged_reason: string | null
          id: string
          is_clip: boolean
          is_locked: boolean
          is_poll: boolean
          media_type: string | null
          media_urls: string[] | null
          poll_options: string[]
          poll_votes: Json | null
          preview_text: string | null
          show_as_platform: boolean
          slug: string | null
          subscribers_only: boolean
          thumbnail_url: string | null
          title: string | null
          unlock_price: number | null
          updated_at: string
          user_id: string
          video_duration: number | null
          view_count: number
        }
        ComputedFields: never
        Insert: {
          community_id?: string | null
          content: string
          created_at?: string
          flagged?: boolean
          flagged_reason?: string | null
          id?: string
          is_clip?: boolean
          is_locked?: boolean
          is_poll?: boolean
          media_type?: string | null
          media_urls?: string[] | null
          poll_options?: string[]
          poll_votes?: Json | null
          preview_text?: string | null
          show_as_platform?: boolean
          slug?: string | null
          subscribers_only?: boolean
          thumbnail_url?: string | null
          title?: string | null
          unlock_price?: number | null
          updated_at?: string
          user_id: string
          video_duration?: number | null
          view_count?: number
        }
        Update: {
          community_id?: string | null
          content?: string
          created_at?: string
          flagged?: boolean
          flagged_reason?: string | null
          id?: string
          is_clip?: boolean
          is_locked?: boolean
          is_poll?: boolean
          media_type?: string | null
          media_urls?: string[] | null
          poll_options?: string[]
          poll_votes?: Json | null
          preview_text?: string | null
          show_as_platform?: boolean
          slug?: string | null
          subscribers_only?: boolean
          thumbnail_url?: string | null
          title?: string | null
          unlock_price?: number | null
          updated_at?: string
          user_id?: string
          video_duration?: number | null
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "posts_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          deletion_scheduled_at: string | null
          display_name: string
          hero_image_url: string | null
          hero_video_url: string | null
          id: string
          is_suspended: boolean
          is_verified: boolean
          location: string | null
          posting_banned_until: string | null
          subscription_tier: string
          suspension_reason: string | null
          updated_at: string
          username: string
          username_changed_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          deletion_scheduled_at?: string | null
          display_name: string
          hero_image_url?: string | null
          hero_video_url?: string | null
          id: string
          is_suspended?: boolean
          is_verified?: boolean
          location?: string | null
          posting_banned_until?: string | null
          subscription_tier?: string
          suspension_reason?: string | null
          updated_at?: string
          username: string
          username_changed_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          deletion_scheduled_at?: string | null
          display_name?: string
          hero_image_url?: string | null
          hero_video_url?: string | null
          id?: string
          is_suspended?: boolean
          is_verified?: boolean
          location?: string | null
          posting_banned_until?: string | null
          subscription_tier?: string
          suspension_reason?: string | null
          updated_at?: string
          username?: string
          username_changed_at?: string | null
        }
        Relationships: []
      }
      public_profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          hero_image_url: string | null
          hero_video_url: string | null
          id: string
          is_verified: boolean
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name: string
          hero_image_url?: string | null
          hero_video_url?: string | null
          id: string
          is_verified?: boolean
          username: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          hero_image_url?: string | null
          hero_video_url?: string | null
          id?: string
          is_verified?: boolean
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          referral_code: string | null
          referred_user_id: string
          referrer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          referral_code?: string | null
          referred_user_id: string
          referrer_id: string
        }
        Update: {
          created_at?: string
          id?: string
          referral_code?: string | null
          referred_user_id?: string
          referrer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shares: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shares_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      site_stats: {
        Row: {
          key: string
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: number
        }
        Update: {
          key?: string
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      site_visit_sessions: {
        Row: {
          created_at: string
          session_key: string
          visit_day: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          session_key: string
          visit_day?: string
        }
        Update: {
          created_at?: string
          session_key?: string
          visit_day?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          awarded_at: string
          badge_type: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          badge_type: string
          id?: string
          user_id: string
        }
        Update: {
          awarded_at?: string
          badge_type?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      user_reports: {
        Row: {
          admin_note: string | null
          conversation_id: string | null
          created_at: string
          id: string
          post_id: string | null
          reason: string
          reported_user_id: string
          reporter_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          post_id?: string | null
          reason: string
          reported_user_id: string
          reporter_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          post_id?: string | null
          reason?: string
          reported_user_id?: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          all_notifications: boolean
          comment_notifications: boolean
          community_notifications: boolean
          dm_notifications: boolean
          dm_permission: string
          email_notifications: boolean
          follow_notifications: boolean
          like_notifications: boolean
          mention_notifications: boolean
          private_profile: boolean
          push_notifications: boolean
          searchable: boolean
          show_online_status: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_notifications?: boolean
          comment_notifications?: boolean
          community_notifications?: boolean
          dm_notifications?: boolean
          dm_permission?: string
          email_notifications?: boolean
          follow_notifications?: boolean
          like_notifications?: boolean
          mention_notifications?: boolean
          private_profile?: boolean
          push_notifications?: boolean
          searchable?: boolean
          show_online_status?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          all_notifications?: boolean
          comment_notifications?: boolean
          community_notifications?: boolean
          dm_notifications?: boolean
          dm_permission?: string
          email_notifications?: boolean
          follow_notifications?: boolean
          like_notifications?: boolean
          mention_notifications?: boolean
          private_profile?: boolean
          push_notifications?: boolean
          searchable?: boolean
          show_online_status?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      video_playlist_items: {
        Row: {
          added_at: string
          id: string
          playlist_id: string
          position: number
          post_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          id?: string
          playlist_id: string
          position?: number
          post_id: string
        }
        Update: {
          added_at?: string
          id?: string
          playlist_id?: string
          position?: number
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_playlist_items_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "video_playlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_playlist_items_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      video_playlists: {
        Row: {
          created_at: string
          description: string | null
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      video_watch_sessions: {
        Row: {
          bucket_hits: NonNullable<Json>
          counted_view: boolean
          created_at: string
          duration_seconds: number
          id: string
          max_second_reached: number
          post_id: string
          session_key: string
          updated_at: string
          view_day: string
          viewer_id: string | null
          watched_seconds: number
        }
        ComputedFields: never
        Insert: {
          bucket_hits?: NonNullable<Json>
          counted_view?: boolean
          created_at?: string
          duration_seconds?: number
          id?: string
          max_second_reached?: number
          post_id: string
          session_key: string
          updated_at?: string
          view_day?: string
          viewer_id?: string | null
          watched_seconds?: number
        }
        Update: {
          bucket_hits?: NonNullable<Json>
          counted_view?: boolean
          created_at?: string
          duration_seconds?: number
          id?: string
          max_second_reached?: number
          post_id?: string
          session_key?: string
          updated_at?: string
          view_day?: string
          viewer_id?: string | null
          watched_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "video_watch_sessions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      leaderboard_most_active_weekly: {
        Row: {
          activity_score: number | null
          avatar_url: string | null
          display_name: string | null
          user_id: string | null
          username: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "public_profiles_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leaderboard_most_loved: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          total_likes: number | null
          user_id: string | null
          username: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "public_profiles_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leaderboard_rising_stars: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          new_followers: number | null
          user_id: string | null
          username: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "public_profiles_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leaderboard_top_engagers: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          total_comments: number | null
          user_id: string | null
          username: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "public_profiles_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leaderboard_top_inviters: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          referrals: number | null
          user_id: string | null
          username: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "public_profiles_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      cancel_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      community_thread_previews: {
        Args: { _community_id: string }
        Returns: {
          created_at: string
          id: string
          title: string
        }[]
      }
      get_unread_message_count: { Args: { _user_id: string }; Returns: number }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_conversation_read: {
        Args: { _conversation_id: string; _reader_id: string }
        Returns: undefined
      }
      record_site_visit: { Args: { p_session_key: string }; Returns: number }
      record_video_heartbeat: {
        Args: {
          p_current_second: number
          p_duration: number
          p_post_id: string
          p_session_key: string
          p_watched_delta: number
        }
        Returns: undefined
      }
      record_video_playback_view: {
        Args: { p_post_id: string; p_session_key: string }
        Returns: boolean
      }
      slugify: { Args: { input: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
