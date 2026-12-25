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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      ai_usage: {
        Row: {
          avatars_used: number
          created_at: string
          credits_used: number
          id: string
          month: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatars_used?: number
          created_at?: string
          credits_used?: number
          id?: string
          month: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatars_used?: number
          created_at?: string
          credits_used?: number
          id?: string
          month?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      article_likes: {
        Row: {
          article_id: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          article_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          article_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_likes_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      articles: {
        Row: {
          bg_color: string | null
          content: string
          cover_url: string | null
          created_at: string
          id: string
          meta_description: string | null
          published_at: string | null
          read_time_minutes: number | null
          status: string
          summary: Json | null
          tags: string[] | null
          text_color: string | null
          theme: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          bg_color?: string | null
          content?: string
          cover_url?: string | null
          created_at?: string
          id?: string
          meta_description?: string | null
          published_at?: string | null
          read_time_minutes?: number | null
          status?: string
          summary?: Json | null
          tags?: string[] | null
          text_color?: string | null
          theme?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bg_color?: string | null
          content?: string
          cover_url?: string | null
          created_at?: string
          id?: string
          meta_description?: string | null
          published_at?: string | null
          read_time_minutes?: number | null
          status?: string
          summary?: Json | null
          tags?: string[] | null
          text_color?: string | null
          theme?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      auto_post_topics: {
        Row: {
          community_id: string
          created_at: string
          id: string
          image_query: string
          is_active: boolean
          last_posted_at: string | null
          search_query: string
        }
        Insert: {
          community_id: string
          created_at?: string
          id?: string
          image_query: string
          is_active?: boolean
          last_posted_at?: string | null
          search_query: string
        }
        Update: {
          community_id?: string
          created_at?: string
          id?: string
          image_query?: string
          is_active?: boolean
          last_posted_at?: string | null
          search_query?: string
        }
        Relationships: [
          {
            foreignKeyName: "auto_post_topics_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: true
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      badge_metadata: {
        Row: {
          badge_type: string
          color_class: string
          description: string
          display_name: string
          icon: string
          rarity: string | null
        }
        Insert: {
          badge_type: string
          color_class: string
          description: string
          display_name: string
          icon: string
          rarity?: string | null
        }
        Update: {
          badge_type?: string
          color_class?: string
          description?: string
          display_name?: string
          icon?: string
          rarity?: string | null
        }
        Relationships: []
      }
      blocked_users: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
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
      blog_ai_runs: {
        Row: {
          article_id: string | null
          completed_at: string | null
          error: string | null
          gateway_run_id: string | null
          id: string
          quality_issues: string[]
          quality_score: number | null
          started_at: string
          status: string
          topic_id: string | null
          trigger_type: string
        }
        Insert: {
          article_id?: string | null
          completed_at?: string | null
          error?: string | null
          gateway_run_id?: string | null
          id?: string
          quality_issues?: string[]
          quality_score?: number | null
          started_at?: string
          status?: string
          topic_id?: string | null
          trigger_type: string
        }
        Update: {
          article_id?: string | null
          completed_at?: string | null
          error?: string | null
          gateway_run_id?: string | null
          id?: string
          quality_issues?: string[]
          quality_score?: number | null
          started_at?: string
          status?: string
          topic_id?: string | null
          trigger_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_ai_runs_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_ai_runs_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "blog_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_ai_state: {
        Row: {
          current_month: string
          id: boolean
          last_error: string | null
          last_run_at: string | null
          last_scheduled_on: string | null
          last_success_at: string | null
          lock_expires_at: string | null
          lock_token: string | null
          monthly_limit: number
          pause_reason: string | null
          pause_type: string | null
          paused: boolean
          published_this_month: number
          scheduler_token: string
          updated_at: string
        }
        Insert: {
          current_month?: string
          id?: boolean
          last_error?: string | null
          last_run_at?: string | null
          last_scheduled_on?: string | null
          last_success_at?: string | null
          lock_expires_at?: string | null
          lock_token?: string | null
          monthly_limit?: number
          pause_reason?: string | null
          pause_type?: string | null
          paused?: boolean
          published_this_month?: number
          scheduler_token?: string
          updated_at?: string
        }
        Update: {
          current_month?: string
          id?: boolean
          last_error?: string | null
          last_run_at?: string | null
          last_scheduled_on?: string | null
          last_success_at?: string | null
          lock_expires_at?: string | null
          lock_token?: string | null
          monthly_limit?: number
          pause_reason?: string | null
          pause_type?: string | null
          paused?: boolean
          published_this_month?: number
          scheduler_token?: string
          updated_at?: string
        }
        Relationships: []
      }
      blog_topics: {
        Row: {
          angle: string
          article_id: string | null
          attempts: number
          completed_at: string | null
          created_at: string
          created_by: string | null
          error: string | null
          id: string
          niche: string
          priority: number
          quality_issues: string[]
          quality_score: number | null
          source: string
          started_at: string | null
          status: string
          tags: string[]
          target_keyword: string
          topic: string
          updated_at: string
        }
        Insert: {
          angle?: string
          article_id?: string | null
          attempts?: number
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          niche: string
          priority?: number
          quality_issues?: string[]
          quality_score?: number | null
          source?: string
          started_at?: string | null
          status?: string
          tags?: string[]
          target_keyword: string
          topic: string
          updated_at?: string
        }
        Update: {
          angle?: string
          article_id?: string | null
          attempts?: number
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          niche?: string
          priority?: number
          quality_issues?: string[]
          quality_score?: number | null
          source?: string
          started_at?: string | null
          status?: string
          tags?: string[]
          target_keyword?: string
          topic?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_topics_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      boosts: {
        Row: {
          amount: number
          created_at: string | null
          duration_hours: number
          expires_at: string
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string | null
          duration_hours: number
          expires_at: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          duration_hours?: number
          expires_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "boosts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boosts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_poll_votes: {
        Row: {
          created_at: string
          id: string
          option_index: number
          poll_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          option_index: number
          poll_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          option_index?: number
          poll_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "chat_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_polls: {
        Row: {
          allow_multi: boolean
          conversation_id: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          message_id: string
          options: Json
          question: string
        }
        Insert: {
          allow_multi?: boolean
          conversation_id: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          message_id: string
          options: Json
          question: string
        }
        Update: {
          allow_multi?: boolean
          conversation_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          message_id?: string
          options?: Json
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_polls_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_polls_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_requests: {
        Row: {
          created_at: string
          id: string
          message: string
          recipient_id: string
          sender_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          recipient_id: string
          sender_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          recipient_id?: string
          sender_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      chat_streaks: {
        Row: {
          created_at: string
          current_streak: number
          id: string
          last_message_date: string
          longest_streak: number
          updated_at: string
          user_id_1: string
          user_id_2: string
        }
        Insert: {
          created_at?: string
          current_streak?: number
          id?: string
          last_message_date?: string
          longest_streak?: number
          updated_at?: string
          user_id_1: string
          user_id_2: string
        }
        Update: {
          created_at?: string
          current_streak?: number
          id?: string
          last_message_date?: string
          longest_streak?: number
          updated_at?: string
          user_id_1?: string
          user_id_2?: string
        }
        Relationships: []
      }
      coin_pack_definitions: {
        Row: {
          badge_label: string | null
          base_coins: number
          bonus_coins: number
          created_at: string
          display_name: string
          display_order: number
          id: string
          inr_price: number
          is_active: boolean
          is_best_value: boolean
          is_featured: boolean
          slug: string
          usd_cents: number
        }
        Insert: {
          badge_label?: string | null
          base_coins: number
          bonus_coins?: number
          created_at?: string
          display_name: string
          display_order?: number
          id?: string
          inr_price: number
          is_active?: boolean
          is_best_value?: boolean
          is_featured?: boolean
          slug: string
          usd_cents: number
        }
        Update: {
          badge_label?: string | null
          base_coins?: number
          bonus_coins?: number
          created_at?: string
          display_name?: string
          display_order?: number
          id?: string
          inr_price?: number
          is_active?: boolean
          is_best_value?: boolean
          is_featured?: boolean
          slug?: string
          usd_cents?: number
        }
        Relationships: []
      }
      comment_hashtags: {
        Row: {
          comment_id: string
          hashtag_id: string
        }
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
          flagged: boolean
          flagged_at: string | null
          flagged_reason: string | null
          id: string
          media_type: string | null
          media_url: string | null
          parent_id: string | null
          post_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          flagged?: boolean
          flagged_at?: string | null
          flagged_reason?: string | null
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
          flagged?: boolean
          flagged_at?: string | null
          flagged_reason?: string | null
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
          banned_at: string | null
          banned_reason: string | null
          cover_url: string | null
          created_at: string
          created_by: string
          currency: string
          description: string | null
          fee_duration: string
          id: string
          is_banned: boolean | null
          is_official: boolean | null
          is_paid: boolean
          join_fee: number | null
          member_count: number
          name: string
          price_monthly: number | null
          price_monthly_usd_cents: number | null
          rules: Json | null
          updated_at: string
          visibility: string
        }
        Insert: {
          avatar_url?: string | null
          banned_at?: string | null
          banned_reason?: string | null
          cover_url?: string | null
          created_at?: string
          created_by: string
          currency?: string
          description?: string | null
          fee_duration?: string
          id?: string
          is_banned?: boolean | null
          is_official?: boolean | null
          is_paid?: boolean
          join_fee?: number | null
          member_count?: number
          name: string
          price_monthly?: number | null
          price_monthly_usd_cents?: number | null
          rules?: Json | null
          updated_at?: string
          visibility?: string
        }
        Update: {
          avatar_url?: string | null
          banned_at?: string | null
          banned_reason?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          description?: string | null
          fee_duration?: string
          id?: string
          is_banned?: boolean | null
          is_official?: boolean | null
          is_paid?: boolean
          join_fee?: number | null
          member_count?: number
          name?: string
          price_monthly?: number | null
          price_monthly_usd_cents?: number | null
          rules?: Json | null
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
          audio_duration: number | null
          community_id: string
          content: string | null
          created_at: string
          edited_at: string | null
          gift_amount: number | null
          gift_type: string | null
          id: string
          media_url: string | null
          message_type: string
          metadata: Json | null
          sender_id: string
        }
        Insert: {
          audio_duration?: number | null
          community_id: string
          content?: string | null
          created_at?: string
          edited_at?: string | null
          gift_amount?: number | null
          gift_type?: string | null
          id?: string
          media_url?: string | null
          message_type?: string
          metadata?: Json | null
          sender_id: string
        }
        Update: {
          audio_duration?: number | null
          community_id?: string
          content?: string | null
          created_at?: string
          edited_at?: string | null
          gift_amount?: number | null
          gift_type?: string | null
          id?: string
          media_url?: string | null
          message_type?: string
          metadata?: Json | null
          sender_id?: string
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
      community_invites: {
        Row: {
          code: string
          community_id: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          max_uses: number | null
          uses: number
        }
        Insert: {
          code: string
          community_id: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          uses?: number
        }
        Update: {
          code?: string
          community_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          uses?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_invites_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_members: {
        Row: {
          community_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        Insert: {
          community_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          community_id?: string
          id?: string
          joined_at?: string
          role?: string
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
      community_rules_acceptance: {
        Row: {
          accepted_at: string
          community_id: string
          id: string
          rules_version: string | null
          user_id: string
        }
        Insert: {
          accepted_at?: string
          community_id: string
          id?: string
          rules_version?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          community_id?: string
          id?: string
          rules_version?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_rules_acceptance_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      community_subscriptions: {
        Row: {
          amount_paid: number
          community_id: string
          created_at: string
          expires_at: string
          id: string
          payment_id: string | null
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_paid: number
          community_id: string
          created_at?: string
          expires_at: string
          id?: string
          payment_id?: string | null
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_paid?: number
          community_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          payment_id?: string | null
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_subscriptions_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      community_tag_assignments: {
        Row: {
          community_id: string
          id: string
          tag_id: string
        }
        Insert: {
          community_id: string
          id?: string
          tag_id: string
        }
        Update: {
          community_id?: string
          id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_tag_assignments_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_tag_assignments_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "community_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      community_tags: {
        Row: {
          color: string | null
          display_order: number | null
          icon: string | null
          id: string
          name: string
        }
        Insert: {
          color?: string | null
          display_order?: number | null
          icon?: string | null
          id?: string
          name: string
        }
        Update: {
          color?: string | null
          display_order?: number | null
          icon?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      content_hashes: {
        Row: {
          category: string
          confidence: number | null
          hash: string
          is_nsfw: boolean
          scanned_at: string
        }
        Insert: {
          category?: string
          confidence?: number | null
          hash: string
          is_nsfw?: boolean
          scanned_at?: string
        }
        Update: {
          category?: string
          confidence?: number | null
          hash?: string
          is_nsfw?: boolean
          scanned_at?: string
        }
        Relationships: []
      }
      content_reports: {
        Row: {
          article_id: string | null
          comment_id: string | null
          community_id: string | null
          created_at: string
          details: string | null
          id: string
          post_id: string | null
          reason: string
          reporter_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          stream_id: string | null
          target_user_id: string | null
        }
        Insert: {
          article_id?: string | null
          comment_id?: string | null
          community_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          post_id?: string | null
          reason: string
          reporter_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          stream_id?: string | null
          target_user_id?: string | null
        }
        Update: {
          article_id?: string | null
          comment_id?: string | null
          community_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          post_id?: string | null
          reason?: string
          reporter_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          stream_id?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          is_muted: boolean | null
          joined_at: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          is_muted?: boolean | null
          joined_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          is_muted?: boolean | null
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
        ]
      }
      conversations: {
        Row: {
          created_at: string
          disappearing_messages_enabled: boolean | null
          id: string
          last_message_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          disappearing_messages_enabled?: boolean | null
          id?: string
          last_message_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          disappearing_messages_enabled?: boolean | null
          id?: string
          last_message_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      creator_cpm_rates: {
        Row: {
          category: string
          duration_type: string
          id: string
          rate_per_1k: number
          updated_at: string
        }
        Insert: {
          category: string
          duration_type?: string
          id?: string
          rate_per_1k?: number
          updated_at?: string
        }
        Update: {
          category?: string
          duration_type?: string
          id?: string
          rate_per_1k?: number
          updated_at?: string
        }
        Relationships: []
      }
      creator_earnings: {
        Row: {
          created_at: string
          creator_id: string
          currency: string
          gross_amount: number
          id: string
          net_amount: number
          payer_id: string
          platform_fee: number
          source_id: string | null
          source_type: string
          status: string
        }
        Insert: {
          created_at?: string
          creator_id: string
          currency?: string
          gross_amount: number
          id?: string
          net_amount: number
          payer_id: string
          platform_fee: number
          source_id?: string | null
          source_type: string
          status?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          currency?: string
          gross_amount?: number
          id?: string
          net_amount?: number
          payer_id?: string
          platform_fee?: number
          source_id?: string | null
          source_type?: string
          status?: string
        }
        Relationships: []
      }
      creator_payout_accounts: {
        Row: {
          charges_enabled: boolean
          country: string | null
          created_at: string
          creator_id: string
          environment: string
          id: string
          payouts_enabled: boolean
          stripe_connect_account_id: string | null
          updated_at: string
        }
        Insert: {
          charges_enabled?: boolean
          country?: string | null
          created_at?: string
          creator_id: string
          environment?: string
          id?: string
          payouts_enabled?: boolean
          stripe_connect_account_id?: string | null
          updated_at?: string
        }
        Update: {
          charges_enabled?: boolean
          country?: string | null
          created_at?: string
          creator_id?: string
          environment?: string
          id?: string
          payouts_enabled?: boolean
          stripe_connect_account_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_payout_accounts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_payout_accounts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_payout_accounts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_payout_accounts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_payout_accounts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_payout_accounts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_payout_accounts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_payout_accounts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_payout_accounts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_payouts: {
        Row: {
          amount: number
          completed_at: string | null
          creator_id: string
          id: string
          initiated_at: string
          payout_details: Json
          payout_method: string
          status: string
        }
        Insert: {
          amount: number
          completed_at?: string | null
          creator_id: string
          id?: string
          initiated_at?: string
          payout_details?: Json
          payout_method: string
          status?: string
        }
        Update: {
          amount?: number
          completed_at?: string | null
          creator_id?: string
          id?: string
          initiated_at?: string
          payout_details?: Json
          payout_method?: string
          status?: string
        }
        Relationships: []
      }
      creator_products: {
        Row: {
          category: string
          cover_image_url: string | null
          created_at: string
          creator_id: string
          currency: string
          description: string | null
          download_count: number
          file_name: string | null
          file_size_bytes: number | null
          file_url: string
          id: string
          is_active: boolean
          price: number
          title: string
          updated_at: string
        }
        Insert: {
          category?: string
          cover_image_url?: string | null
          created_at?: string
          creator_id: string
          currency?: string
          description?: string | null
          download_count?: number
          file_name?: string | null
          file_size_bytes?: number | null
          file_url: string
          id?: string
          is_active?: boolean
          price?: number
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string
          currency?: string
          description?: string | null
          download_count?: number
          file_name?: string | null
          file_size_bytes?: number | null
          file_url?: string
          id?: string
          is_active?: boolean
          price?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_subscription_plans: {
        Row: {
          created_at: string
          creator_id: string
          description: string | null
          environment: string
          id: string
          is_active: boolean
          name: string
          price_usd_cents: number
          stripe_price_id: string | null
          stripe_product_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          creator_id: string
          description?: string | null
          environment?: string
          id?: string
          is_active?: boolean
          name: string
          price_usd_cents: number
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          description?: string | null
          environment?: string
          id?: string
          is_active?: boolean
          name?: string
          price_usd_cents?: number
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_subscription_plans_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscription_plans_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscription_plans_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscription_plans_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscription_plans_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscription_plans_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscription_plans_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscription_plans_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_subscription_plans_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_subscriptions: {
        Row: {
          created_at: string
          creator_id: string
          current_period_end: string | null
          environment: string
          fan_id: string
          id: string
          plan_id: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          creator_id: string
          current_period_end?: string | null
          environment?: string
          fan_id: string
          id?: string
          plan_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          current_period_end?: string | null
          environment?: string
          fan_id?: string
          id?: string
          plan_id?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_subscriptions_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_subscriptions_fan_id_fkey"
            columns: ["fan_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_fan_id_fkey"
            columns: ["fan_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_fan_id_fkey"
            columns: ["fan_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_fan_id_fkey"
            columns: ["fan_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_fan_id_fkey"
            columns: ["fan_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_fan_id_fkey"
            columns: ["fan_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_fan_id_fkey"
            columns: ["fan_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_subscriptions_fan_id_fkey"
            columns: ["fan_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_subscriptions_fan_id_fkey"
            columns: ["fan_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "creator_subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_view_earnings: {
        Row: {
          category: string
          created_at: string
          creator_id: string
          duration_type: string
          earned_amount: number
          id: string
          period_end: string
          period_start: string
          rate_applied: number
          status: string
          total_views: number
        }
        Insert: {
          category?: string
          created_at?: string
          creator_id: string
          duration_type?: string
          earned_amount?: number
          id?: string
          period_end: string
          period_start: string
          rate_applied?: number
          status?: string
          total_views?: number
        }
        Update: {
          category?: string
          created_at?: string
          creator_id?: string
          duration_type?: string
          earned_amount?: number
          id?: string
          period_end?: string
          period_start?: string
          rate_applied?: number
          status?: string
          total_views?: number
        }
        Relationships: []
      }
      daily_questions: {
        Row: {
          active_date: string | null
          category: string | null
          created_at: string
          id: string
          question_text: string
        }
        Insert: {
          active_date?: string | null
          category?: string | null
          created_at?: string
          id?: string
          question_text: string
        }
        Update: {
          active_date?: string | null
          category?: string | null
          created_at?: string
          id?: string
          question_text?: string
        }
        Relationships: []
      }
      deleted_messages: {
        Row: {
          created_at: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deleted_messages_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      donations: {
        Row: {
          amount: number
          created_at: string | null
          donor_id: string
          id: string
          message: string | null
          post_id: string
          recipient_id: string
        }
        Insert: {
          amount: number
          created_at?: string | null
          donor_id: string
          id?: string
          message?: string | null
          post_id: string
          recipient_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          donor_id?: string
          id?: string
          message?: string | null
          post_id?: string
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "donations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      economy_versions: {
        Row: {
          coin_packs_snapshot: Json
          created_at: string
          created_by: string | null
          effective_from: string
          gift_tiers_snapshot: Json
          id: number
          is_current: boolean
          notes: string | null
          withdrawal_tiers_snapshot: Json
        }
        Insert: {
          coin_packs_snapshot?: Json
          created_at?: string
          created_by?: string | null
          effective_from?: string
          gift_tiers_snapshot?: Json
          id?: number
          is_current?: boolean
          notes?: string | null
          withdrawal_tiers_snapshot?: Json
        }
        Update: {
          coin_packs_snapshot?: Json
          created_at?: string
          created_by?: string | null
          effective_from?: string
          gift_tiers_snapshot?: Json
          id?: number
          is_current?: boolean
          notes?: string | null
          withdrawal_tiers_snapshot?: Json
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
      gift_tier_rules: {
        Row: {
          category_override: string | null
          created_at: string
          creator_tier_multiplier: number
          event_multiplier: number
          expires_at: string | null
          id: string
          label: string
          max_coins: number | null
          min_coins: number
          platform_cut_pct: number
        }
        Insert: {
          category_override?: string | null
          created_at?: string
          creator_tier_multiplier?: number
          event_multiplier?: number
          expires_at?: string | null
          id?: string
          label: string
          max_coins?: number | null
          min_coins: number
          platform_cut_pct: number
        }
        Update: {
          category_override?: string | null
          created_at?: string
          creator_tier_multiplier?: number
          event_multiplier?: number
          expires_at?: string | null
          id?: string
          label?: string
          max_coins?: number | null
          min_coins?: number
          platform_cut_pct?: number
        }
        Relationships: []
      }
      hashtags: {
        Row: {
          created_at: string
          id: string
          tag: string
          usage_count: number
        }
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
      itch_categories: {
        Row: {
          color: string
          display_order: number | null
          icon: string
          id: string
          label: string
        }
        Insert: {
          color: string
          display_order?: number | null
          icon: string
          id: string
          label: string
        }
        Update: {
          color?: string
          display_order?: number | null
          icon?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
      itch_fix_votes: {
        Row: {
          created_at: string | null
          fix_id: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          fix_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          fix_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "itch_fix_votes_fix_id_fkey"
            columns: ["fix_id"]
            isOneToOne: false
            referencedRelation: "itch_fixes"
            referencedColumns: ["id"]
          },
        ]
      }
      itch_fixes: {
        Row: {
          content: string
          created_at: string | null
          helpful_count: number | null
          id: string
          is_accepted: boolean | null
          is_helpful: boolean | null
          itch_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string | null
          helpful_count?: number | null
          id?: string
          is_accepted?: boolean | null
          is_helpful?: boolean | null
          itch_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          helpful_count?: number | null
          id?: string
          is_accepted?: boolean | null
          is_helpful?: boolean | null
          itch_id?: string
          updated_at?: string | null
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
        ]
      }
      itch_user_stats: {
        Row: {
          accepted_fixes: number | null
          fixes_given: number | null
          helpful_marks_received: number | null
          problems_posted: number | null
          reputation_score: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          accepted_fixes?: number | null
          fixes_given?: number | null
          helpful_marks_received?: number | null
          problems_posted?: number | null
          reputation_score?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          accepted_fixes?: number | null
          fixes_given?: number | null
          helpful_marks_received?: number | null
          problems_posted?: number | null
          reputation_score?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      itches: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          featured_at: string | null
          id: string
          is_anonymous: boolean | null
          is_featured: boolean | null
          status: string | null
          title: string
          updated_at: string | null
          user_id: string
          view_count: number | null
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          featured_at?: string | null
          id?: string
          is_anonymous?: boolean | null
          is_featured?: boolean | null
          status?: string | null
          title: string
          updated_at?: string | null
          user_id: string
          view_count?: number | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          featured_at?: string | null
          id?: string
          is_anonymous?: boolean | null
          is_featured?: boolean | null
          status?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
          view_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "itches_category_fkey"
            columns: ["category"]
            isOneToOne: false
            referencedRelation: "itch_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_entries: {
        Row: {
          attachments: Json
          content: string
          created_at: string
          entry_date: string
          id: string
          is_bookmarked: boolean
          is_published: boolean
          published_post_id: string | null
          tags: string[]
          title: string | null
          updated_at: string
          user_id: string
          word_count: number
        }
        Insert: {
          attachments?: Json
          content?: string
          created_at?: string
          entry_date?: string
          id?: string
          is_bookmarked?: boolean
          is_published?: boolean
          published_post_id?: string | null
          tags?: string[]
          title?: string | null
          updated_at?: string
          user_id: string
          word_count?: number
        }
        Update: {
          attachments?: Json
          content?: string
          created_at?: string
          entry_date?: string
          id?: string
          is_bookmarked?: boolean
          is_published?: boolean
          published_post_id?: string | null
          tags?: string[]
          title?: string | null
          updated_at?: string
          user_id?: string
          word_count?: number
        }
        Relationships: []
      }
      likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
      live_gifts: {
        Row: {
          amount: number
          created_at: string
          gift_type: string
          id: string
          message: string | null
          recipient_id: string
          sender_id: string
          stream_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          gift_type: string
          id?: string
          message?: string | null
          recipient_id: string
          sender_id: string
          stream_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          gift_type?: string
          id?: string
          message?: string | null
          recipient_id?: string
          sender_id?: string
          stream_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_gifts_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "live_streams"
            referencedColumns: ["id"]
          },
        ]
      }
      live_streams: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          ended_at: string | null
          flagged_reason: string | null
          goal_current: number | null
          goal_gift: string | null
          goal_target: number | null
          goal_text: string | null
          id: string
          is_active: boolean
          last_heartbeat: string | null
          room_id: string | null
          started_at: string
          tags: string[] | null
          thumbnail_url: string | null
          title: string
          total_views: number
          user_id: string
          viewer_count: number
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          ended_at?: string | null
          flagged_reason?: string | null
          goal_current?: number | null
          goal_gift?: string | null
          goal_target?: number | null
          goal_text?: string | null
          id?: string
          is_active?: boolean
          last_heartbeat?: string | null
          room_id?: string | null
          started_at?: string
          tags?: string[] | null
          thumbnail_url?: string | null
          title: string
          total_views?: number
          user_id: string
          viewer_count?: number
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          ended_at?: string | null
          flagged_reason?: string | null
          goal_current?: number | null
          goal_gift?: string | null
          goal_target?: number | null
          goal_text?: string | null
          id?: string
          is_active?: boolean
          last_heartbeat?: string | null
          room_id?: string | null
          started_at?: string
          tags?: string[] | null
          thumbnail_url?: string | null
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_streams_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioned_id_fkey"
            columns: ["mentioned_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mentions_mentioner_id_fkey"
            columns: ["mentioner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
        ]
      }
      message_unlocks: {
        Row: {
          gift_amount: number
          id: string
          message_id: string
          unlocked_at: string
          user_id: string
        }
        Insert: {
          gift_amount: number
          id?: string
          message_id: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          gift_amount?: number
          id?: string
          message_id?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_unlocks_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          audio_duration: number | null
          content: string | null
          conversation_id: string
          created_at: string
          gift_amount: number | null
          gift_type: string | null
          id: string
          is_locked: boolean
          is_read: boolean | null
          media_url: string | null
          message_type: string
          metadata: Json | null
          preview_text: string | null
          read_at: string | null
          sender_id: string
          unlock_price: number | null
        }
        Insert: {
          audio_duration?: number | null
          content?: string | null
          conversation_id: string
          created_at?: string
          gift_amount?: number | null
          gift_type?: string | null
          id?: string
          is_locked?: boolean
          is_read?: boolean | null
          media_url?: string | null
          message_type?: string
          metadata?: Json | null
          preview_text?: string | null
          read_at?: string | null
          sender_id: string
          unlock_price?: number | null
        }
        Update: {
          audio_duration?: number | null
          content?: string | null
          conversation_id?: string
          created_at?: string
          gift_amount?: number | null
          gift_type?: string | null
          id?: string
          is_locked?: boolean
          is_read?: boolean | null
          media_url?: string | null
          message_type?: string
          metadata?: Json | null
          preview_text?: string | null
          read_at?: string | null
          sender_id?: string
          unlock_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_templates: {
        Row: {
          context: string
          created_at: string
          id: string
          kind: string
          template: string
          tier: string
        }
        Insert: {
          context: string
          created_at?: string
          id?: string
          kind: string
          template: string
          tier: string
        }
        Update: {
          context?: string
          created_at?: string
          id?: string
          kind?: string
          template?: string
          tier?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string | null
          id: string
          link: string | null
          message: string
          read: boolean | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          link?: string | null
          message: string
          read?: boolean | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          link?: string | null
          message?: string
          read?: boolean | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          gateway: string
          id: string
          payment_type: string
          payu_response: Json | null
          product_info: string | null
          recipient_id: string | null
          reconciled_at: string | null
          reference_id: string | null
          status: string
          txnid: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          gateway?: string
          id?: string
          payment_type: string
          payu_response?: Json | null
          product_info?: string | null
          recipient_id?: string | null
          reconciled_at?: string | null
          reference_id?: string | null
          status?: string
          txnid: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          gateway?: string
          id?: string
          payment_type?: string
          payu_response?: Json | null
          product_info?: string | null
          recipient_id?: string | null
          reconciled_at?: string | null
          reference_id?: string | null
          status?: string
          txnid?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_economy_rules: {
        Row: {
          buy_cut_pct: number
          diamond_usd_rate: number
          id: number
          max_redeem_diamonds: number
          min_redeem_diamonds: number
          redeem_cut_pct: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          buy_cut_pct?: number
          diamond_usd_rate?: number
          id?: number
          max_redeem_diamonds?: number
          min_redeem_diamonds?: number
          redeem_cut_pct?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          buy_cut_pct?: number
          diamond_usd_rate?: number
          id?: number
          max_redeem_diamonds?: number
          min_redeem_diamonds?: number
          redeem_cut_pct?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      platform_messages: {
        Row: {
          content: string
          created_at: string | null
          id: string
          image_url: string | null
          link: string | null
          title: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          image_url?: string | null
          link?: string | null
          title?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          image_url?: string | null
          link?: string | null
          title?: string | null
        }
        Relationships: []
      }
      platform_rules: {
        Row: {
          created_at: string
          display_order: number
          id: string
          severity: string | null
          text: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          severity?: string | null
          text: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          severity?: string | null
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_treasury: {
        Row: {
          balance_coins: number
          id: string
          lifetime_buy_margin: number
          lifetime_gift_margin: number
          lifetime_inr_minor: number
          lifetime_payouts_inr_minor: number
          lifetime_payouts_usd_minor: number
          lifetime_promo_spend: number
          lifetime_usd_minor: number
          lifetime_withdraw_fees: number
          treasury_user_id: string
          updated_at: string
        }
        Insert: {
          balance_coins?: number
          id?: string
          lifetime_buy_margin?: number
          lifetime_gift_margin?: number
          lifetime_inr_minor?: number
          lifetime_payouts_inr_minor?: number
          lifetime_payouts_usd_minor?: number
          lifetime_promo_spend?: number
          lifetime_usd_minor?: number
          lifetime_withdraw_fees?: number
          treasury_user_id?: string
          updated_at?: string
        }
        Update: {
          balance_coins?: number
          id?: string
          lifetime_buy_margin?: number
          lifetime_gift_margin?: number
          lifetime_inr_minor?: number
          lifetime_payouts_inr_minor?: number
          lifetime_payouts_usd_minor?: number
          lifetime_promo_spend?: number
          lifetime_usd_minor?: number
          lifetime_withdraw_fees?: number
          treasury_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      post_analytics: {
        Row: {
          created_at: string
          hourly_stats: Json | null
          id: string
          impressions: number
          likes_count: number
          post_id: string
          shares_count: number
          unique_viewers: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          hourly_stats?: Json | null
          id?: string
          impressions?: number
          likes_count?: number
          post_id: string
          shares_count?: number
          unique_viewers?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          hourly_stats?: Json | null
          id?: string
          impressions?: number
          likes_count?: number
          post_id?: string
          shares_count?: number
          unique_viewers?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_analytics_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_hashtags: {
        Row: {
          hashtag_id: string
          post_id: string
        }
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
      post_reactions: {
        Row: {
          created_at: string
          id: string
          post_id: string
          reaction_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          reaction_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          reaction_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_unlocks: {
        Row: {
          amount_paid: number
          id: string
          payment_id: string | null
          post_id: string
          unlocked_at: string
          user_id: string
        }
        Insert: {
          amount_paid: number
          id?: string
          payment_id?: string | null
          post_id: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          amount_paid?: number
          id?: string
          payment_id?: string | null
          post_id?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_unlocks_post_id_fkey"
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
        ]
      }
      posts: {
        Row: {
          community_id: string | null
          content: string
          created_at: string
          edited_at: string | null
          flagged: boolean | null
          flagged_at: string | null
          flagged_by: string | null
          flagged_reason: string | null
          id: string
          is_clip: boolean
          is_locked: boolean
          is_poll: boolean | null
          media_type: string | null
          media_urls: string[] | null
          original_post_id: string | null
          playback_resolution: string | null
          poll_options: Json | null
          poll_votes: Json | null
          preview_text: string | null
          share_count: number | null
          show_as_platform: boolean | null
          subscribers_only: boolean
          thumbnail_url: string | null
          title: string | null
          type: string | null
          unlock_price: number | null
          unlock_price_usd_cents: number | null
          updated_at: string
          user_id: string
          video_duration: number | null
          view_count: number
        }
        Insert: {
          community_id?: string | null
          content: string
          created_at?: string
          edited_at?: string | null
          flagged?: boolean | null
          flagged_at?: string | null
          flagged_by?: string | null
          flagged_reason?: string | null
          id?: string
          is_clip?: boolean
          is_locked?: boolean
          is_poll?: boolean | null
          media_type?: string | null
          media_urls?: string[] | null
          original_post_id?: string | null
          playback_resolution?: string | null
          poll_options?: Json | null
          poll_votes?: Json | null
          preview_text?: string | null
          share_count?: number | null
          show_as_platform?: boolean | null
          subscribers_only?: boolean
          thumbnail_url?: string | null
          title?: string | null
          type?: string | null
          unlock_price?: number | null
          unlock_price_usd_cents?: number | null
          updated_at?: string
          user_id: string
          video_duration?: number | null
          view_count?: number
        }
        Update: {
          community_id?: string | null
          content?: string
          created_at?: string
          edited_at?: string | null
          flagged?: boolean | null
          flagged_at?: string | null
          flagged_by?: string | null
          flagged_reason?: string | null
          id?: string
          is_clip?: boolean
          is_locked?: boolean
          is_poll?: boolean | null
          media_type?: string | null
          media_urls?: string[] | null
          original_post_id?: string | null
          playback_resolution?: string | null
          poll_options?: Json | null
          poll_votes?: Json | null
          preview_text?: string | null
          share_count?: number | null
          show_as_platform?: boolean | null
          subscribers_only?: boolean
          thumbnail_url?: string | null
          title?: string | null
          type?: string | null
          unlock_price?: number | null
          unlock_price_usd_cents?: number | null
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
            foreignKeyName: "posts_original_post_id_fkey"
            columns: ["original_post_id"]
            isOneToOne: false
            referencedRelation: "posts"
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
      product_purchases: {
        Row: {
          amount_paid: number
          buyer_id: string
          created_at: string
          creator_id: string
          id: string
          payment_id: string | null
          product_id: string
          status: string
        }
        Insert: {
          amount_paid: number
          buyer_id: string
          created_at?: string
          creator_id: string
          id?: string
          payment_id?: string | null
          product_id: string
          status?: string
        }
        Update: {
          amount_paid?: number
          buyer_id?: string
          created_at?: string
          creator_id?: string
          id?: string
          payment_id?: string | null
          product_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_purchases_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_purchases_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "product_purchases_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_purchases_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_purchases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "creator_products"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_status: {
        Row: {
          activity: Database["public"]["Enums"]["profile_activity"]
          custom_text: string | null
          emoji: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          activity?: Database["public"]["Enums"]["profile_activity"]
          custom_text?: string | null
          emoji?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          activity?: Database["public"]["Enums"]["profile_activity"]
          custom_text?: string | null
          emoji?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          country_code: string | null
          cover_url: string | null
          created_at: string
          date_of_birth: string | null
          deletion_scheduled_at: string | null
          display_name: string
          favorite_color: string | null
          gender: string | null
          id: string
          interests: string[] | null
          is_ghost: boolean
          is_suspended: boolean
          is_verified: boolean
          last_seen: string | null
          location: string | null
          onboarding_completed: boolean
          phone_number: string | null
          posting_banned_until: string | null
          show_age_on_profile: boolean | null
          show_gender_on_profile: boolean | null
          show_social_links: boolean | null
          social_links: Json | null
          suspended_at: string | null
          suspension_reason: string | null
          updated_at: string
          use_gradient: boolean | null
          username: string
          website: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          country_code?: string | null
          cover_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          deletion_scheduled_at?: string | null
          display_name: string
          favorite_color?: string | null
          gender?: string | null
          id: string
          interests?: string[] | null
          is_ghost?: boolean
          is_suspended?: boolean
          is_verified?: boolean
          last_seen?: string | null
          location?: string | null
          onboarding_completed?: boolean
          phone_number?: string | null
          posting_banned_until?: string | null
          show_age_on_profile?: boolean | null
          show_gender_on_profile?: boolean | null
          show_social_links?: boolean | null
          social_links?: Json | null
          suspended_at?: string | null
          suspension_reason?: string | null
          updated_at?: string
          use_gradient?: boolean | null
          username: string
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          country_code?: string | null
          cover_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          deletion_scheduled_at?: string | null
          display_name?: string
          favorite_color?: string | null
          gender?: string | null
          id?: string
          interests?: string[] | null
          is_ghost?: boolean
          is_suspended?: boolean
          is_verified?: boolean
          last_seen?: string | null
          location?: string | null
          onboarding_completed?: boolean
          phone_number?: string | null
          posting_banned_until?: string | null
          show_age_on_profile?: boolean | null
          show_gender_on_profile?: boolean | null
          show_social_links?: boolean | null
          social_links?: Json | null
          suspended_at?: string | null
          suspension_reason?: string | null
          updated_at?: string
          use_gradient?: boolean | null
          username?: string
          website?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string | null
          created_at: string
          endpoint: string
          id: string
          p256dh: string | null
          platform: string
          user_id: string
        }
        Insert: {
          auth?: string | null
          created_at?: string
          endpoint: string
          id?: string
          p256dh?: string | null
          platform?: string
          user_id: string
        }
        Update: {
          auth?: string | null
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string | null
          platform?: string
          user_id?: string
        }
        Relationships: []
      }
      push_vapid_config: {
        Row: {
          created_at: string
          key: string
          value: string
        }
        Insert: {
          created_at?: string
          key: string
          value: string
        }
        Update: {
          created_at?: string
          key?: string
          value?: string
        }
        Relationships: []
      }
      quota_usage: {
        Row: {
          created_at: string
          date: string
          disabled_at: string | null
          firestore_reads: number
          firestore_writes: number
          id: string
          rtdb_bytes_downloaded: number
          rtdb_bytes_uploaded: number
          service_disabled: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          date?: string
          disabled_at?: string | null
          firestore_reads?: number
          firestore_writes?: number
          id?: string
          rtdb_bytes_downloaded?: number
          rtdb_bytes_uploaded?: number
          service_disabled?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          disabled_at?: string | null
          firestore_reads?: number
          firestore_writes?: number
          id?: string
          rtdb_bytes_downloaded?: number
          rtdb_bytes_uploaded?: number
          service_disabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      reconciliation_reports: {
        Row: {
          actual: number
          created_at: string
          delta: number
          expected: number
          id: string
          job: string
          notes: Json
          run_date: string
          status: string
        }
        Insert: {
          actual?: number
          created_at?: string
          delta?: number
          expected?: number
          id?: string
          job: string
          notes?: Json
          run_date?: string
          status?: string
        }
        Update: {
          actual?: number
          created_at?: string
          delta?: number
          expected?: number
          id?: string
          job?: string
          notes?: Json
          run_date?: string
          status?: string
        }
        Relationships: []
      }
      referral_payouts: {
        Row: {
          id: string
          method: string
          notes: string | null
          paid_at: string
          paid_by: string
          reference: string | null
          referrer_id: string
          reward_count: number
          total_amount_paise: number
        }
        Insert: {
          id?: string
          method?: string
          notes?: string | null
          paid_at?: string
          paid_by: string
          reference?: string | null
          referrer_id: string
          reward_count: number
          total_amount_paise: number
        }
        Update: {
          id?: string
          method?: string
          notes?: string | null
          paid_at?: string
          paid_by?: string
          reference?: string | null
          referrer_id?: string
          reward_count?: number
          total_amount_paise?: number
        }
        Relationships: []
      }
      referral_rewards: {
        Row: {
          amount_paise: number
          created_at: string
          id: string
          payout_id: string | null
          qualified_at: string | null
          referred_id: string
          referrer_id: string
          signup_id: string
          status: string
        }
        Insert: {
          amount_paise: number
          created_at?: string
          id?: string
          payout_id?: string | null
          qualified_at?: string | null
          referred_id: string
          referrer_id: string
          signup_id: string
          status?: string
        }
        Update: {
          amount_paise?: number
          created_at?: string
          id?: string
          payout_id?: string | null
          qualified_at?: string | null
          referred_id?: string
          referrer_id?: string
          signup_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_rewards_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "referral_payouts"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_settings: {
        Row: {
          id: boolean
          min_payout_paise: number
          require_qualification: boolean
          reward_amount_paise: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: boolean
          min_payout_paise?: number
          require_qualification?: boolean
          reward_amount_paise?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          min_payout_paise?: number
          require_qualification?: boolean
          reward_amount_paise?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      referral_signups: {
        Row: {
          created_at: string
          id: string
          referral_code: string
          referred_id: string
          referrer_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          referral_code: string
          referred_id: string
          referrer_id: string
        }
        Update: {
          created_at?: string
          id?: string
          referral_code?: string
          referred_id?: string
          referrer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_signups_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_signups_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_signups_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "referral_signups_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_signups_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rule_violation_reports: {
        Row: {
          action_taken: string | null
          comment_id: string | null
          community_id: string | null
          created_at: string
          details: string | null
          id: string
          is_platform_rule: boolean | null
          post_id: string | null
          reported_user_id: string
          reporter_id: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          rule_id: string | null
          rule_severity: string | null
          rule_text: string
          status: string
          updated_at: string
        }
        Insert: {
          action_taken?: string | null
          comment_id?: string | null
          community_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          is_platform_rule?: boolean | null
          post_id?: string | null
          reported_user_id: string
          reporter_id: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          rule_id?: string | null
          rule_severity?: string | null
          rule_text: string
          status?: string
          updated_at?: string
        }
        Update: {
          action_taken?: string | null
          comment_id?: string | null
          community_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          is_platform_rule?: boolean | null
          post_id?: string | null
          reported_user_id?: string
          reporter_id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          rule_id?: string | null
          rule_severity?: string | null
          rule_text?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rule_violation_reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rule_violation_reports_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rule_violation_reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      shares: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          comment?: string | null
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
            referencedRelation: "leaderboard_problem_solvers"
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
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
      shop_items: {
        Row: {
          category: string
          created_at: string
          description: string | null
          display_order: number | null
          id: string
          is_active: boolean
          name: string
          preview_data: Json
          price: number
          rarity: string
        }
        Insert: {
          category: string
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean
          name: string
          preview_data?: Json
          price?: number
          rarity?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean
          name?: string
          preview_data?: Json
          price?: number
          rarity?: string
        }
        Relationships: []
      }
      site_stats: {
        Row: {
          date: string
          id: string
          posts_count: number | null
          streams_count: number | null
          updated_at: string | null
          visitors: number | null
        }
        Insert: {
          date?: string
          id?: string
          posts_count?: number | null
          streams_count?: number | null
          updated_at?: string | null
          visitors?: number | null
        }
        Update: {
          date?: string
          id?: string
          posts_count?: number | null
          streams_count?: number | null
          updated_at?: string | null
          visitors?: number | null
        }
        Relationships: []
      }
      spending_badge_rules: {
        Row: {
          color_class: string | null
          created_at: string
          emoji: string | null
          id: string
          label: string
          max_coins_purchased: number | null
          min_coins_purchased: number
          slug: string
          sort_order: number
        }
        Insert: {
          color_class?: string | null
          created_at?: string
          emoji?: string | null
          id?: string
          label: string
          max_coins_purchased?: number | null
          min_coins_purchased: number
          slug: string
          sort_order?: number
        }
        Update: {
          color_class?: string | null
          created_at?: string
          emoji?: string | null
          id?: string
          label?: string
          max_coins_purchased?: number | null
          min_coins_purchased?: number
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      sticker_packs: {
        Row: {
          cover_url: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_animated: boolean
          is_premium: boolean
          name: string
          price_coins: number
          slug: string
          sort: number
        }
        Insert: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_animated?: boolean
          is_premium?: boolean
          name: string
          price_coins?: number
          slug: string
          sort?: number
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_animated?: boolean
          is_premium?: boolean
          name?: string
          price_coins?: number
          slug?: string
          sort?: number
        }
        Relationships: []
      }
      stickers: {
        Row: {
          asset_url: string
          created_at: string
          id: string
          label: string | null
          pack_id: string
          sort: number
        }
        Insert: {
          asset_url: string
          created_at?: string
          id?: string
          label?: string | null
          pack_id: string
          sort?: number
        }
        Update: {
          asset_url?: string
          created_at?: string
          id?: string
          label?: string | null
          pack_id?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "stickers_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "sticker_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_quota_tracking: {
        Row: {
          created_at: string
          ended_at: string | null
          firestore_operations: number
          id: string
          rtdb_bytes: number
          started_at: string
          stream_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          ended_at?: string | null
          firestore_operations?: number
          id?: string
          rtdb_bytes?: number
          started_at?: string
          stream_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          firestore_operations?: number
          id?: string
          rtdb_bytes?: number
          started_at?: string
          stream_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stream_quota_tracking_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "live_streams"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_views: {
        Row: {
          id: string
          stream_id: string
          viewed_at: string
          viewer_id: string
          watch_duration_seconds: number | null
        }
        Insert: {
          id?: string
          stream_id: string
          viewed_at?: string
          viewer_id: string
          watch_duration_seconds?: number | null
        }
        Update: {
          id?: string
          stream_id?: string
          viewed_at?: string
          viewer_id?: string
          watch_duration_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stream_views_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "live_streams"
            referencedColumns: ["id"]
          },
        ]
      }
      system_accounts: {
        Row: {
          account_type: string
          created_at: string
          display_name: string
          id: string
          is_active: boolean
          is_system_account: boolean
          slug: string
          updated_at: string
        }
        Insert: {
          account_type: string
          created_at?: string
          display_name: string
          id: string
          is_active?: boolean
          is_system_account?: boolean
          slug: string
          updated_at?: string
        }
        Update: {
          account_type?: string
          created_at?: string
          display_name?: string
          id?: string
          is_active?: boolean
          is_system_account?: boolean
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      tips: {
        Row: {
          amount: number
          created_at: string
          id: string
          message: string | null
          payment_id: string | null
          post_id: string
          recipient_id: string
          sender_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          message?: string | null
          payment_id?: string | null
          post_id: string
          recipient_id: string
          sender_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          message?: string | null
          payment_id?: string | null
          post_id?: string
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tips_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          created_at: string
          fee: number | null
          final_amount: number | null
          id: string
          related_user_id: string | null
          related_user_name: string | null
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          fee?: number | null
          final_amount?: number | null
          id?: string
          related_user_id?: string | null
          related_user_name?: string | null
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          fee?: number | null
          final_amount?: number | null
          id?: string
          related_user_id?: string | null
          related_user_name?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_related_user_id_fkey"
            columns: ["related_user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      typing_status: {
        Row: {
          conversation_id: string
          id: string
          is_typing: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          id?: string
          is_typing?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          is_typing?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "typing_status_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_activity: {
        Row: {
          last_seen_at: string
          updated_at: string
          user_id: string
        }
        Insert: {
          last_seen_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          last_seen_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          badge_type: string
          earned_at: string
          id: string
          user_id: string
        }
        Insert: {
          badge_type: string
          earned_at?: string
          id?: string
          user_id: string
        }
        Update: {
          badge_type?: string
          earned_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_daily_usage: {
        Row: {
          communities_joined: number
          created_at: string
          date: string
          id: string
          posts_count: number
          reset_at: string
          updated_at: string
          user_id: string
          videos_count: number | null
        }
        Insert: {
          communities_joined?: number
          created_at?: string
          date?: string
          id?: string
          posts_count?: number
          reset_at?: string
          updated_at?: string
          user_id: string
          videos_count?: number | null
        }
        Update: {
          communities_joined?: number
          created_at?: string
          date?: string
          id?: string
          posts_count?: number
          reset_at?: string
          updated_at?: string
          user_id?: string
          videos_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "user_daily_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_daily_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_daily_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_daily_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_daily_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_daily_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_daily_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_daily_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_daily_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_equipped_items: {
        Row: {
          category: string
          equipped_at: string
          item_id: string
          user_id: string
        }
        Insert: {
          category: string
          equipped_at?: string
          item_id: string
          user_id: string
        }
        Update: {
          category?: string
          equipped_at?: string
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_equipped_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shop_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_equipped_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_equipped_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_equipped_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_equipped_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_equipped_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_equipped_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_equipped_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_equipped_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_equipped_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_feedback: {
        Row: {
          disliked: string | null
          id: string
          liked: string | null
          rating: number | null
          submitted_at: string
          suggestions: string | null
          user_id: string | null
          user_type: string
          why_chose: string | null
        }
        Insert: {
          disliked?: string | null
          id?: string
          liked?: string | null
          rating?: number | null
          submitted_at?: string
          suggestions?: string | null
          user_id?: string | null
          user_type?: string
          why_chose?: string | null
        }
        Update: {
          disliked?: string | null
          id?: string
          liked?: string | null
          rating?: number | null
          submitted_at?: string
          suggestions?: string | null
          user_id?: string | null
          user_type?: string
          why_chose?: string | null
        }
        Relationships: []
      }
      user_finances: {
        Row: {
          coins: number
          created_at: string
          diamonds: number
          id: string
          likes_received: number
          posts_created: number
          total_earned: number
          updated_at: string
          user_id: string
        }
        Insert: {
          coins?: number
          created_at?: string
          diamonds?: number
          id?: string
          likes_received?: number
          posts_created?: number
          total_earned?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          coins?: number
          created_at?: string
          diamonds?: number
          id?: string
          likes_received?: number
          posts_created?: number
          total_earned?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_onboarding: {
        Row: {
          completed_at: string | null
          created_at: string | null
          first_post_made: boolean | null
          friend_invited: boolean | null
          itch_participated: boolean | null
          posts_liked: number | null
          profile_completed: boolean | null
          user_id: string
          users_followed: number | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          first_post_made?: boolean | null
          friend_invited?: boolean | null
          itch_participated?: boolean | null
          posts_liked?: number | null
          profile_completed?: boolean | null
          user_id: string
          users_followed?: number | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          first_post_made?: boolean | null
          friend_invited?: boolean | null
          itch_participated?: boolean | null
          posts_liked?: number | null
          profile_completed?: boolean | null
          user_id?: string
          users_followed?: number | null
        }
        Relationships: []
      }
      user_referrals: {
        Row: {
          created_at: string
          id: string
          referral_code: string
          total_referrals: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          referral_code: string
          total_referrals?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          referral_code?: string
          total_referrals?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_referrals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_referrals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_referrals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_referrals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_referrals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_referrals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_referrals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_referrals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_referrals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          comment_notifications: boolean
          created_at: string
          digest_email_enabled: boolean
          discoverable: boolean
          dm_notifications: boolean
          dm_permission: string
          email_notifications: boolean
          follow_notifications: boolean
          id: string
          live_notifications: boolean
          marketing_emails: boolean
          mention_notifications: boolean
          mention_permission: string
          muted_keywords: string[]
          private_profile: boolean
          push_notifications: boolean
          reaction_notifications: boolean
          read_receipts_enabled: boolean
          searchable: boolean
          show_last_seen: boolean
          show_online_status: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          comment_notifications?: boolean
          created_at?: string
          digest_email_enabled?: boolean
          discoverable?: boolean
          dm_notifications?: boolean
          dm_permission?: string
          email_notifications?: boolean
          follow_notifications?: boolean
          id?: string
          live_notifications?: boolean
          marketing_emails?: boolean
          mention_notifications?: boolean
          mention_permission?: string
          muted_keywords?: string[]
          private_profile?: boolean
          push_notifications?: boolean
          reaction_notifications?: boolean
          read_receipts_enabled?: boolean
          searchable?: boolean
          show_last_seen?: boolean
          show_online_status?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          comment_notifications?: boolean
          created_at?: string
          digest_email_enabled?: boolean
          discoverable?: boolean
          dm_notifications?: boolean
          dm_permission?: string
          email_notifications?: boolean
          follow_notifications?: boolean
          id?: string
          live_notifications?: boolean
          marketing_emails?: boolean
          mention_notifications?: boolean
          mention_permission?: string
          muted_keywords?: string[]
          private_profile?: boolean
          push_notifications?: boolean
          reaction_notifications?: boolean
          read_receipts_enabled?: boolean
          searchable?: boolean
          show_last_seen?: boolean
          show_online_status?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_shop_purchases: {
        Row: {
          id: string
          item_id: string
          purchased_at: string
          user_id: string
        }
        Insert: {
          id?: string
          item_id: string
          purchased_at?: string
          user_id: string
        }
        Update: {
          id?: string
          item_id?: string
          purchased_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_shop_purchases_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shop_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_shop_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_active_weekly"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_shop_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_most_loved"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_shop_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_problem_solvers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_shop_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_rising_stars"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_shop_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_engagers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_shop_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_inviters"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_shop_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "leaderboard_top_streamers"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_shop_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_shop_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_spending_badges: {
        Row: {
          badge_slug: string
          lifetime_coins_purchased: number
          updated_at: string
          user_id: string
        }
        Insert: {
          badge_slug?: string
          lifetime_coins_purchased?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          badge_slug?: string
          lifetime_coins_purchased?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_streaks: {
        Row: {
          current_streak: number | null
          last_active_date: string | null
          longest_streak: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          current_streak?: number | null
          last_active_date?: string | null
          longest_streak?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          current_streak?: number | null
          last_active_date?: string | null
          longest_streak?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_strikes: {
        Row: {
          created_at: string
          id: string
          post_id: string | null
          reason: string
          strike_number: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id?: string | null
          reason?: string
          strike_number: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string | null
          reason?: string
          strike_number?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_strikes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_subscriptions: {
        Row: {
          amount_monthly: number
          billing_currency: string | null
          cancel_at_period_end: boolean | null
          created_at: string
          current_period_end: string | null
          environment: string
          expires_at: string | null
          id: string
          plan_type: string
          price_lookup_key: string | null
          provider: string | null
          provider_subscription_id: string | null
          started_at: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_monthly?: number
          billing_currency?: string | null
          cancel_at_period_end?: boolean | null
          created_at?: string
          current_period_end?: string | null
          environment?: string
          expires_at?: string | null
          id?: string
          plan_type?: string
          price_lookup_key?: string | null
          provider?: string | null
          provider_subscription_id?: string | null
          started_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_monthly?: number
          billing_currency?: string | null
          cancel_at_period_end?: boolean | null
          created_at?: string
          current_period_end?: string | null
          environment?: string
          expires_at?: string | null
          id?: string
          plan_type?: string
          price_lookup_key?: string | null
          provider?: string | null
          provider_subscription_id?: string | null
          started_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          balance_after: number | null
          coin_to_fiat_rate: number | null
          created_at: string
          direction: string
          economy_snapshot_version: number | null
          fiat_amount_minor: number | null
          fiat_currency: string | null
          id: string
          idempotency_key: string
          metadata: Json
          reason: string
          ref_id: string | null
          ref_type: string | null
          user_id: string
        }
        Insert: {
          amount: number
          balance_after?: number | null
          coin_to_fiat_rate?: number | null
          created_at?: string
          direction: string
          economy_snapshot_version?: number | null
          fiat_amount_minor?: number | null
          fiat_currency?: string | null
          id?: string
          idempotency_key: string
          metadata?: Json
          reason: string
          ref_id?: string | null
          ref_type?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number | null
          coin_to_fiat_rate?: number | null
          created_at?: string
          direction?: string
          economy_snapshot_version?: number | null
          fiat_amount_minor?: number | null
          fiat_currency?: string | null
          id?: string
          idempotency_key?: string
          metadata?: Json
          reason?: string
          ref_id?: string | null
          ref_type?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_economy_snapshot_version_fkey"
            columns: ["economy_snapshot_version"]
            isOneToOne: false
            referencedRelation: "economy_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      withdrawal_tier_rules: {
        Row: {
          created_at: string
          fee_pct: number
          id: string
          label: string
          max_usd: number | null
          min_usd: number
        }
        Insert: {
          created_at?: string
          fee_pct: number
          id?: string
          label: string
          max_usd?: number | null
          min_usd: number
        }
        Update: {
          created_at?: string
          fee_pct?: number
          id?: string
          label?: string
          max_usd?: number | null
          min_usd?: number
        }
        Relationships: []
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
          weekly_comments: number | null
          weekly_likes_given: number | null
          weekly_posts: number | null
        }
        Relationships: []
      }
      leaderboard_most_loved: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          total_likes: number | null
          user_id: string | null
          username: string | null
        }
        Relationships: []
      }
      leaderboard_problem_solvers: {
        Row: {
          accepted_fixes: number | null
          avatar_url: string | null
          display_name: string | null
          fixes_given: number | null
          reputation_score: number | null
          user_id: string | null
          username: string | null
        }
        Relationships: []
      }
      leaderboard_rising_stars: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          new_followers: number | null
          total_followers: number | null
          user_id: string | null
          username: string | null
        }
        Relationships: []
      }
      leaderboard_top_engagers: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          total_comments: number | null
          user_id: string | null
          username: string | null
        }
        Relationships: []
      }
      leaderboard_top_inviters: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          referrals: number | null
          user_id: string | null
          username: string | null
        }
        Relationships: []
      }
      leaderboard_top_streamers: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          stream_count: number | null
          user_id: string | null
          username: string | null
        }
        Relationships: []
      }
      public_profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          date_of_birth: string | null
          display_name: string | null
          gender: string | null
          id: string | null
          is_verified: boolean | null
          show_age_on_profile: boolean | null
          show_gender_on_profile: boolean | null
          show_social_links: boolean | null
          social_links: Json | null
          updated_at: string | null
          username: string | null
          website: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          display_name?: string | null
          gender?: string | null
          id?: string | null
          is_verified?: boolean | null
          show_age_on_profile?: boolean | null
          show_gender_on_profile?: boolean | null
          show_social_links?: boolean | null
          social_links?: Json | null
          updated_at?: string | null
          username?: string | null
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          display_name?: string | null
          gender?: string | null
          id?: string | null
          is_verified?: boolean | null
          show_age_on_profile?: boolean | null
          show_gender_on_profile?: boolean | null
          show_social_links?: boolean | null
          social_links?: Json | null
          updated_at?: string | null
          username?: string | null
          website?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_chat_request: { Args: { request_id: string }; Returns: string }
      acquire_blog_ai_run: { Args: { _scheduled?: boolean }; Returns: Json }
      admin_save_economy_rules: { Args: { p_rules: Json }; Returns: undefined }
      admin_save_gift_tiers: { Args: { p_tiers: Json }; Returns: undefined }
      apply_buy_margin: {
        Args: { p_idempotency_key: string; p_pack_slug: string; p_user: string }
        Returns: Json
      }
      calculate_withdrawal_fee: {
        Args: { p_diamond_amount: number; p_inr_per_usd?: number }
        Returns: Json
      }
      can_view_post: {
        Args: { _post_id: string; _user_id: string }
        Returns: boolean
      }
      cancel_account_deletion: { Args: never; Returns: undefined }
      check_and_assign_badges: {
        Args: { target_user_id: string }
        Returns: undefined
      }
      cleanup_disappearing_messages: { Args: never; Returns: undefined }
      cleanup_stale_ai_community_posts: { Args: never; Returns: Json }
      compute_platform_fee: {
        Args: { p_amount: number; p_source: string }
        Returns: number
      }
      consume_ai_credits: {
        Args: { _credits: number; _limit: number; _user_id: string }
        Returns: boolean
      }
      consume_avatar_credit: {
        Args: { _limit: number; _user_id: string }
        Returns: boolean
      }
      create_conversation_with_participants: {
        Args: { other_user_id: string }
        Returns: string
      }
      credit_treasury:
        | {
            Args: {
              p_amount: number
              p_idempotency_key: string
              p_kind: string
              p_metadata?: Json
              p_ref_id: string
              p_ref_type: string
            }
            Returns: undefined
          }
        | {
            Args: {
              p_amount: number
              p_coin_to_fiat_rate?: number
              p_fiat_amount_minor?: number
              p_fiat_currency?: string
              p_idempotency_key: string
              p_kind: string
              p_metadata?: Json
              p_ref_id: string
              p_ref_type: string
            }
            Returns: undefined
          }
      current_economy_version: { Args: never; Returns: number }
      finish_blog_ai_run: {
        Args: { _error?: string; _published: boolean; _token: string }
        Returns: boolean
      }
      get_creator_lifetime_rewards: {
        Args: { _creator_id: string }
        Returns: number
      }
      get_daily_post_count: { Args: { p_user_id: string }; Returns: number }
      get_daily_signups: { Args: never; Returns: number }
      get_earnings_summary: { Args: never; Returns: Json }
      get_my_deletion_status: {
        Args: never
        Returns: {
          deletion_scheduled_at: string
          is_pending_deletion: boolean
        }[]
      }
      get_my_private_profile: {
        Args: never
        Returns: {
          date_of_birth: string
          gender: string
          location: string
          phone_number: string
        }[]
      }
      get_public_economy_rates: { Args: never; Returns: Json }
      get_public_profile_display: {
        Args: { _profile_id: string }
        Returns: {
          age: number
          gender: string
          location: string
        }[]
      }
      get_referral_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          avatar_url: string
          display_name: string
          referrer_id: string
          total_earned_paise: number
          total_paid_paise: number
          total_pending_paise: number
          total_referrals: number
          username: string
        }[]
      }
      get_site_stats: {
        Args: never
        Returns: {
          total_posts: number
          total_streams: number
          total_visitors: number
        }[]
      }
      get_system_account: { Args: { p_slug: string }; Returns: string }
      get_treasury_summary: { Args: never; Returns: Json }
      get_trending_hashtags: {
        Args: { time_window_hours?: number }
        Returns: {
          engagement_score: number
          hashtag_id: string
          post_count: number
          tag: string
          total_comments: number
          total_likes: number
          total_shares: number
          total_views: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_daily_post_count: {
        Args: { p_user_id: string }
        Returns: number
      }
      increment_daily_video_count: {
        Args: { p_user_id: string }
        Returns: number
      }
      is_ghost_user: { Args: { _user_id: string }; Returns: boolean }
      is_own_profile: { Args: { profile_user_id: string }; Returns: boolean }
      mark_rewards_paid: {
        Args: {
          _method: string
          _notes: string
          _reference: string
          _referrer_id: string
          _reward_ids: string[]
        }
        Returns: string
      }
      mint_to_account: {
        Args: {
          p_amount: number
          p_idempotency_key?: string
          p_metadata?: Json
          p_reason: string
          p_ref_id?: string
          p_ref_type?: string
          p_slug: string
        }
        Returns: string
      }
      pick_notification_template: {
        Args: { p_context: string; p_kind: string; p_tier: string }
        Returns: string
      }
      process_gift_transfer: {
        Args: {
          p_amount: number
          p_gift_type?: string
          p_idempotency_key: string
          p_message?: string
          p_post_id?: string
          p_recipient: string
          p_recipient_name?: string
          p_sender: string
          p_source: string
          p_stream_id?: string
        }
        Returns: Json
      }
      process_withdrawal: {
        Args: {
          p_creator: string
          p_diamond_amount: number
          p_idempotency_key: string
          p_payout_details: Json
          p_payout_method: string
        }
        Returns: Json
      }
      recompute_spending_badge: { Args: { p_user: string }; Returns: undefined }
      record_site_visit: { Args: never; Returns: undefined }
      run_treasury_reconciliation: { Args: never; Returns: Json }
      schedule_account_deletion: { Args: never; Returns: string }
      transfer_between_accounts: {
        Args: {
          p_amount: number
          p_from_slug: string
          p_idempotency_key: string
          p_metadata?: Json
          p_reason: string
          p_to_slug: string
        }
        Returns: Json
      }
      update_user_streak: { Args: { p_user_id: string }; Returns: undefined }
      user_is_conversation_participant: {
        Args: { conv_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      profile_activity:
        | "listening"
        | "gaming"
        | "reading"
        | "traveling"
        | "chilling"
        | "working"
        | "watching"
        | "cooking"
        | "custom"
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
    Enums: {
      app_role: ["admin", "moderator", "user"],
      profile_activity: [
        "listening",
        "gaming",
        "reading",
        "traveling",
        "chilling",
        "working",
        "watching",
        "cooking",
        "custom",
      ],
    },
  },
} as const
