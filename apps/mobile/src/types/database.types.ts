export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.17';
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      achievements: {
        Row: {
          badge_id: string | null;
          coin_reward: number;
          created_at: string;
          description: string | null;
          gem_reward: number;
          id: string;
          name: string;
          requirement_type: string;
          requirement_value: number;
          title_item_id: string | null;
          xp_reward: number;
        };
        Insert: {
          badge_id?: string | null;
          coin_reward?: number;
          created_at?: string;
          description?: string | null;
          gem_reward?: number;
          id?: string;
          name: string;
          requirement_type: string;
          requirement_value: number;
          title_item_id?: string | null;
          xp_reward?: number;
        };
        Update: {
          badge_id?: string | null;
          coin_reward?: number;
          created_at?: string;
          description?: string | null;
          gem_reward?: number;
          id?: string;
          name?: string;
          requirement_type?: string;
          requirement_value?: number;
          title_item_id?: string | null;
          xp_reward?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'achievements_badge_id_fkey';
            columns: ['badge_id'];
            isOneToOne: false;
            referencedRelation: 'badges';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'achievements_title_item_id_fkey';
            columns: ['title_item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['id'];
          },
        ];
      };
      avatar_configs: {
        Row: {
          accessory_id: string | null;
          animation_id: string | null;
          armor_id: string | null;
          aura_id: string | null;
          background_id: string | null;
          base_model: string;
          boots_id: string | null;
          created_at: string;
          eye_color: string | null;
          eyes_id: string | null;
          face_id: string | null;
          frame_id: string | null;
          gloves_id: string | null;
          hair_color: string | null;
          hair_id: string | null;
          helmet_id: string | null;
          id: string;
          outfit_id: string | null;
          ring_id: string | null;
          title_id: string | null;
          updated_at: string;
          weapon_id: string | null;
        };
        Insert: {
          accessory_id?: string | null;
          animation_id?: string | null;
          armor_id?: string | null;
          aura_id?: string | null;
          background_id?: string | null;
          base_model?: string;
          boots_id?: string | null;
          created_at?: string;
          eye_color?: string | null;
          eyes_id?: string | null;
          face_id?: string | null;
          frame_id?: string | null;
          gloves_id?: string | null;
          hair_color?: string | null;
          hair_id?: string | null;
          helmet_id?: string | null;
          id: string;
          outfit_id?: string | null;
          ring_id?: string | null;
          title_id?: string | null;
          updated_at?: string;
          weapon_id?: string | null;
        };
        Update: {
          accessory_id?: string | null;
          animation_id?: string | null;
          armor_id?: string | null;
          aura_id?: string | null;
          background_id?: string | null;
          base_model?: string;
          boots_id?: string | null;
          created_at?: string;
          eye_color?: string | null;
          eyes_id?: string | null;
          face_id?: string | null;
          frame_id?: string | null;
          gloves_id?: string | null;
          hair_color?: string | null;
          hair_id?: string | null;
          helmet_id?: string | null;
          id?: string;
          outfit_id?: string | null;
          ring_id?: string | null;
          title_id?: string | null;
          updated_at?: string;
          weapon_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'avatar_configs_animation_id_fkey';
            columns: ['animation_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avatar_configs_armor_id_fkey';
            columns: ['armor_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avatar_configs_background_id_fkey';
            columns: ['background_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avatar_configs_boots_id_fkey';
            columns: ['boots_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avatar_configs_face_id_fkey';
            columns: ['face_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avatar_configs_frame_id_fkey';
            columns: ['frame_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avatar_configs_gloves_id_fkey';
            columns: ['gloves_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avatar_configs_helmet_id_fkey';
            columns: ['helmet_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avatar_configs_ring_id_fkey';
            columns: ['ring_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avatar_configs_title_id_fkey';
            columns: ['title_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avatar_configs_weapon_id_fkey';
            columns: ['weapon_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
        ];
      };
      avatar_evolution_levels: {
        Row: {
          created_at: string;
          level: number;
          stage_name: string;
          theme_color: string;
        };
        Insert: {
          created_at?: string;
          level: number;
          stage_name: string;
          theme_color: string;
        };
        Update: {
          created_at?: string;
          level?: number;
          stage_name?: string;
          theme_color?: string;
        };
        Relationships: [];
      };
      avatar_unlocks: {
        Row: {
          category: string;
          created_at: string;
          description: string | null;
          id: string;
          metadata: Json | null;
          name: string;
          price_coins: number | null;
          price_gems: number | null;
          rarity: string | null;
          required_level: number | null;
          unlock_method: string | null;
        };
        Insert: {
          category: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          metadata?: Json | null;
          name: string;
          price_coins?: number | null;
          price_gems?: number | null;
          rarity?: string | null;
          required_level?: number | null;
          unlock_method?: string | null;
        };
        Update: {
          category?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          metadata?: Json | null;
          name?: string;
          price_coins?: number | null;
          price_gems?: number | null;
          rarity?: string | null;
          required_level?: number | null;
          unlock_method?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'avatar_unlocks_required_level_fkey';
            columns: ['required_level'];
            isOneToOne: false;
            referencedRelation: 'avatar_evolution_levels';
            referencedColumns: ['level'];
          },
        ];
      };
      badges: {
        Row: {
          animation_metadata: Json | null;
          created_at: string;
          description: string | null;
          icon: string | null;
          id: string;
          name: string;
          rarity: string;
        };
        Insert: {
          animation_metadata?: Json | null;
          created_at?: string;
          description?: string | null;
          icon?: string | null;
          id?: string;
          name: string;
          rarity: string;
        };
        Update: {
          animation_metadata?: Json | null;
          created_at?: string;
          description?: string | null;
          icon?: string | null;
          id?: string;
          name?: string;
          rarity?: string;
        };
        Relationships: [];
      };
      boss_contributions: {
        Row: {
          activity_type: string;
          amount: number;
          boss_id: string;
          created_at: string;
          damage_dealt: number;
          id: string;
          idempotency_key: string;
          objective_id: string;
          status: string;
          user_id: string;
        };
        Insert: {
          activity_type: string;
          amount: number;
          boss_id: string;
          created_at?: string;
          damage_dealt: number;
          id?: string;
          idempotency_key: string;
          objective_id: string;
          status?: string;
          user_id: string;
        };
        Update: {
          activity_type?: string;
          amount?: number;
          boss_id?: string;
          created_at?: string;
          damage_dealt?: number;
          id?: string;
          idempotency_key?: string;
          objective_id?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'boss_contributions_boss_id_fkey';
            columns: ['boss_id'];
            isOneToOne: false;
            referencedRelation: 'bosses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'boss_contributions_objective_id_fkey';
            columns: ['objective_id'];
            isOneToOne: false;
            referencedRelation: 'boss_objectives';
            referencedColumns: ['id'];
          },
        ];
      };
      boss_objectives: {
        Row: {
          activity_type: string;
          base_damage: number;
          boss_id: string;
          created_at: string;
          id: string;
        };
        Insert: {
          activity_type: string;
          base_damage: number;
          boss_id: string;
          created_at?: string;
          id?: string;
        };
        Update: {
          activity_type?: string;
          base_damage?: number;
          boss_id?: string;
          created_at?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'boss_objectives_boss_id_fkey';
            columns: ['boss_id'];
            isOneToOne: false;
            referencedRelation: 'bosses';
            referencedColumns: ['id'];
          },
        ];
      };
      boss_participants: {
        Row: {
          boss_id: string;
          id: string;
          joined_at: string;
          total_damage: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          boss_id: string;
          id?: string;
          joined_at?: string;
          total_damage?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          boss_id?: string;
          id?: string;
          joined_at?: string;
          total_damage?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'boss_participants_boss_id_fkey';
            columns: ['boss_id'];
            isOneToOne: false;
            referencedRelation: 'bosses';
            referencedColumns: ['id'];
          },
        ];
      };
      boss_phases: {
        Row: {
          boss_id: string;
          created_at: string;
          damage_multiplier: number;
          hp_threshold_pct: number;
          id: string;
          message: string | null;
          phase_name: string;
          visual_state: string | null;
        };
        Insert: {
          boss_id: string;
          created_at?: string;
          damage_multiplier?: number;
          hp_threshold_pct: number;
          id?: string;
          message?: string | null;
          phase_name: string;
          visual_state?: string | null;
        };
        Update: {
          boss_id?: string;
          created_at?: string;
          damage_multiplier?: number;
          hp_threshold_pct?: number;
          id?: string;
          message?: string | null;
          phase_name?: string;
          visual_state?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'boss_phases_boss_id_fkey';
            columns: ['boss_id'];
            isOneToOne: false;
            referencedRelation: 'bosses';
            referencedColumns: ['id'];
          },
        ];
      };
      boss_reward_claims: {
        Row: {
          claimed_at: string;
          id: string;
          rule_id: string;
          user_id: string;
        };
        Insert: {
          claimed_at?: string;
          id?: string;
          rule_id: string;
          user_id: string;
        };
        Update: {
          claimed_at?: string;
          id?: string;
          rule_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'boss_reward_claims_rule_id_fkey';
            columns: ['rule_id'];
            isOneToOne: false;
            referencedRelation: 'boss_reward_rules';
            referencedColumns: ['id'];
          },
        ];
      };
      boss_reward_rules: {
        Row: {
          boss_id: string;
          condition_type: string;
          condition_value: string | null;
          created_at: string;
          id: string;
          quantity: number;
          reward_id: string | null;
          reward_type: string;
        };
        Insert: {
          boss_id: string;
          condition_type: string;
          condition_value?: string | null;
          created_at?: string;
          id?: string;
          quantity: number;
          reward_id?: string | null;
          reward_type: string;
        };
        Update: {
          boss_id?: string;
          condition_type?: string;
          condition_value?: string | null;
          created_at?: string;
          id?: string;
          quantity?: number;
          reward_id?: string | null;
          reward_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'boss_reward_rules_boss_id_fkey';
            columns: ['boss_id'];
            isOneToOne: false;
            referencedRelation: 'bosses';
            referencedColumns: ['id'];
          },
        ];
      };
      bosses: {
        Row: {
          artwork_url: string | null;
          boss_type: string;
          created_at: string;
          current_hp: number;
          difficulty: string;
          end_time: string;
          id: string;
          lore: string | null;
          min_level: number;
          name: string;
          rarity: string;
          recommended_level: number;
          start_time: string;
          status: string;
          title: string | null;
          total_hp: number;
          updated_at: string;
        };
        Insert: {
          artwork_url?: string | null;
          boss_type: string;
          created_at?: string;
          current_hp: number;
          difficulty: string;
          end_time: string;
          id?: string;
          lore?: string | null;
          min_level?: number;
          name: string;
          rarity: string;
          recommended_level?: number;
          start_time: string;
          status?: string;
          title?: string | null;
          total_hp: number;
          updated_at?: string;
        };
        Update: {
          artwork_url?: string | null;
          boss_type?: string;
          created_at?: string;
          current_hp?: number;
          difficulty?: string;
          end_time?: string;
          id?: string;
          lore?: string | null;
          min_level?: number;
          name?: string;
          rarity?: string;
          recommended_level?: number;
          start_time?: string;
          status?: string;
          title?: string | null;
          total_hp?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      challenge_mission_catalog: {
        Row: {
          category: string;
          category_label: string;
          coin_reward: number;
          created_at: string;
          day_number: number;
          description: string;
          id: string;
          is_checkpoint: boolean;
          sort_order: number;
          tier: string;
          title: string;
          xp_reward: number;
        };
        Insert: {
          category: string;
          category_label: string;
          coin_reward?: number;
          created_at?: string;
          day_number: number;
          description: string;
          id?: string;
          is_checkpoint?: boolean;
          sort_order?: number;
          tier: string;
          title: string;
          xp_reward: number;
        };
        Update: {
          category?: string;
          category_label?: string;
          coin_reward?: number;
          created_at?: string;
          day_number?: number;
          description?: string;
          id?: string;
          is_checkpoint?: boolean;
          sort_order?: number;
          tier?: string;
          title?: string;
          xp_reward?: number;
        };
        Relationships: [];
      };
      currency_ledger: {
        Row: {
          amount: number;
          balance_after: number;
          created_at: string;
          currency_type: string;
          description: string | null;
          id: string;
          idempotency_key: string;
          metadata: Json | null;
          source: string;
          source_id: string | null;
          user_id: string;
        };
        Insert: {
          amount: number;
          balance_after: number;
          created_at?: string;
          currency_type: string;
          description?: string | null;
          id?: string;
          idempotency_key: string;
          metadata?: Json | null;
          source: string;
          source_id?: string | null;
          user_id: string;
        };
        Update: {
          amount?: number;
          balance_after?: number;
          created_at?: string;
          currency_type?: string;
          description?: string | null;
          id?: string;
          idempotency_key?: string;
          metadata?: Json | null;
          source?: string;
          source_id?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      faqs: {
        Row: {
          answer: string;
          category: string;
          created_at: string;
          id: string;
          is_published: boolean;
          question: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          answer: string;
          category: string;
          created_at?: string;
          id?: string;
          is_published?: boolean;
          question: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          answer?: string;
          category?: string;
          created_at?: string;
          id?: string;
          is_published?: boolean;
          question?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      feed_posts: {
        Row: {
          comments_count: number;
          content: string | null;
          created_at: string;
          id: string;
          image_url: string | null;
          likes_count: number;
          tag: string | null;
          type: Database['public']['Enums']['post_type'];
          updated_at: string;
          user_id: string;
          xp_earned: number | null;
        };
        Insert: {
          comments_count?: number;
          content?: string | null;
          created_at?: string;
          id?: string;
          image_url?: string | null;
          likes_count?: number;
          tag?: string | null;
          type?: Database['public']['Enums']['post_type'];
          updated_at?: string;
          user_id: string;
          xp_earned?: number | null;
        };
        Update: {
          comments_count?: number;
          content?: string | null;
          created_at?: string;
          id?: string;
          image_url?: string | null;
          likes_count?: number;
          tag?: string | null;
          type?: Database['public']['Enums']['post_type'];
          updated_at?: string;
          user_id?: string;
          xp_earned?: number | null;
        };
        Relationships: [];
      };
      first_use_guides: {
        Row: {
          completed_at: string;
          guide_id: string;
          user_id: string;
        };
        Insert: {
          completed_at?: string;
          guide_id: string;
          user_id: string;
        };
        Update: {
          completed_at?: string;
          guide_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      follows: {
        Row: {
          created_at: string;
          follower_id: string;
          following_id: string;
          id: string;
        };
        Insert: {
          created_at?: string;
          follower_id: string;
          following_id: string;
          id?: string;
        };
        Update: {
          created_at?: string;
          follower_id?: string;
          following_id?: string;
          id?: string;
        };
        Relationships: [];
      };
      friendships: {
        Row: {
          created_at: string;
          friend_id: string;
          id: string;
          status: Database['public']['Enums']['friendship_status'];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          friend_id: string;
          id?: string;
          status?: Database['public']['Enums']['friendship_status'];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          friend_id?: string;
          id?: string;
          status?: Database['public']['Enums']['friendship_status'];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      inventory_items: {
        Row: {
          category: string;
          coin_price: number;
          created_at: string;
          description: string;
          gem_price: number;
          id: string;
          image_path: string | null;
          lore: string;
          name: string;
          rarity: string;
          required_level: number;
          required_rank: string | null;
          unlock_method: string;
        };
        Insert: {
          category: string;
          coin_price?: number;
          created_at?: string;
          description: string;
          gem_price?: number;
          id?: string;
          image_path?: string | null;
          lore?: string;
          name: string;
          rarity: string;
          required_level?: number;
          required_rank?: string | null;
          unlock_method: string;
        };
        Update: {
          category?: string;
          coin_price?: number;
          created_at?: string;
          description?: string;
          gem_price?: number;
          id?: string;
          image_path?: string | null;
          lore?: string;
          name?: string;
          rarity?: string;
          required_level?: number;
          required_rank?: string | null;
          unlock_method?: string;
        };
        Relationships: [];
      };
      legal_acceptances: {
        Row: {
          accepted_at: string;
          document_version: string;
          id: string;
          legal_document_id: string;
          user_id: string;
        };
        Insert: {
          accepted_at?: string;
          document_version: string;
          id?: string;
          legal_document_id: string;
          user_id: string;
        };
        Update: {
          accepted_at?: string;
          document_version?: string;
          id?: string;
          legal_document_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'legal_acceptances_legal_document_id_fkey';
            columns: ['legal_document_id'];
            isOneToOne: false;
            referencedRelation: 'legal_documents';
            referencedColumns: ['id'];
          },
        ];
      };
      legal_documents: {
        Row: {
          content: string | null;
          created_at: string;
          document_type: string;
          effective_at: string;
          id: string;
          is_active: boolean;
          title: string;
          updated_at: string;
          version: string;
        };
        Insert: {
          content?: string | null;
          created_at?: string;
          document_type: string;
          effective_at?: string;
          id?: string;
          is_active?: boolean;
          title: string;
          updated_at?: string;
          version: string;
        };
        Update: {
          content?: string | null;
          created_at?: string;
          document_type?: string;
          effective_at?: string;
          id?: string;
          is_active?: boolean;
          title?: string;
          updated_at?: string;
          version?: string;
        };
        Relationships: [];
      };
      mission_proofs: {
        Row: {
          created_at: string;
          id: string;
          mission_id: string;
          proof_text: string | null;
          proof_type: string;
          proof_url: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          mission_id: string;
          proof_text?: string | null;
          proof_type: string;
          proof_url?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          mission_id?: string;
          proof_text?: string | null;
          proof_type?: string;
          proof_url?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mission_proofs_mission_id_fkey';
            columns: ['mission_id'];
            isOneToOne: false;
            referencedRelation: 'user_missions';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_preferences: {
        Row: {
          boss_ending: boolean | null;
          boss_enraged: boolean | null;
          daily_briefing: boolean | null;
          daily_chest: boolean | null;
          dnd_enabled: boolean | null;
          quiet_hours_end: string | null;
          quiet_hours_start: string | null;
          rival_updates: boolean | null;
          social_interactions: boolean | null;
          streak_risk: boolean | null;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          boss_ending?: boolean | null;
          boss_enraged?: boolean | null;
          daily_briefing?: boolean | null;
          daily_chest?: boolean | null;
          dnd_enabled?: boolean | null;
          quiet_hours_end?: string | null;
          quiet_hours_start?: string | null;
          rival_updates?: boolean | null;
          social_interactions?: boolean | null;
          streak_risk?: boolean | null;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          boss_ending?: boolean | null;
          boss_enraged?: boolean | null;
          daily_briefing?: boolean | null;
          daily_chest?: boolean | null;
          dnd_enabled?: boolean | null;
          quiet_hours_end?: string | null;
          quiet_hours_start?: string | null;
          rival_updates?: boolean | null;
          social_interactions?: boolean | null;
          streak_risk?: boolean | null;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          actor_id: string;
          created_at: string;
          id: string;
          is_read: boolean;
          reference_id: string | null;
          type: Database['public']['Enums']['notification_type'];
          user_id: string;
        };
        Insert: {
          actor_id: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          reference_id?: string | null;
          type: Database['public']['Enums']['notification_type'];
          user_id: string;
        };
        Update: {
          actor_id?: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          reference_id?: string | null;
          type?: Database['public']['Enums']['notification_type'];
          user_id?: string;
        };
        Relationships: [];
      };
      personal_records: {
        Row: {
          activity_type: string;
          created_at: string | null;
          id: string;
          metadata: Json | null;
          record_value: number;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          activity_type: string;
          created_at?: string | null;
          id?: string;
          metadata?: Json | null;
          record_value: number;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          activity_type?: string;
          created_at?: string | null;
          id?: string;
          metadata?: Json | null;
          record_value?: number;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      post_comments: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          parent_id: string | null;
          post_id: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          parent_id?: string | null;
          post_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          parent_id?: string | null;
          post_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'post_comments_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'post_comments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_comments_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'feed_posts';
            referencedColumns: ['id'];
          },
        ];
      };
      post_reactions: {
        Row: {
          created_at: string;
          id: string;
          post_id: string;
          reaction: Database['public']['Enums']['reaction_type'];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          post_id: string;
          reaction?: Database['public']['Enums']['reaction_type'];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          post_id?: string;
          reaction?: Database['public']['Enums']['reaction_type'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'post_reactions_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'feed_posts';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          available_daily_time: number;
          avatar_url: string | null;
          bio: string | null;
          country: string | null;
          created_at: string;
          current_weight_kg: number | null;
          display_name: string | null;
          experience_level: string | null;
          fitness_experience: string;
          fitness_goal: string;
          goal_weight_kg: number | null;
          id: string;
          onboarding_completed_at: string | null;
          onboarding_status: string | null;
          premium_status: string | null;
          primary_goal_category: string | null;
          selected_goals: string[] | null;
          timezone: string | null;
          training_location: string;
          updated_at: string;
          username: string;
          hide_profile_from_friends: boolean;
        };
        Insert: {
          available_daily_time?: number;
          avatar_url?: string | null;
          bio?: string | null;
          country?: string | null;
          created_at?: string;
          current_weight_kg?: number | null;
          display_name?: string | null;
          experience_level?: string | null;
          fitness_experience?: string;
          fitness_goal?: string;
          goal_weight_kg?: number | null;
          id: string;
          onboarding_completed_at?: string | null;
          onboarding_status?: string | null;
          premium_status?: string | null;
          primary_goal_category?: string | null;
          selected_goals?: string[] | null;
          timezone?: string | null;
          training_location?: string;
          updated_at?: string;
          username: string;
          hide_profile_from_friends?: boolean;
        };
        Update: {
          available_daily_time?: number;
          avatar_url?: string | null;
          bio?: string | null;
          country?: string | null;
          created_at?: string;
          current_weight_kg?: number | null;
          display_name?: string | null;
          experience_level?: string | null;
          fitness_experience?: string;
          fitness_goal?: string;
          goal_weight_kg?: number | null;
          id?: string;
          onboarding_completed_at?: string | null;
          onboarding_status?: string | null;
          premium_status?: string | null;
          primary_goal_category?: string | null;
          selected_goals?: string[] | null;
          timezone?: string | null;
          training_location?: string;
          updated_at?: string;
          username?: string;
          hide_profile_from_friends?: boolean;
        };
        Relationships: [];
      };
      progression_levels: {
        Row: {
          level: number;
          required_total_xp: number;
        };
        Insert: {
          level: number;
          required_total_xp: number;
        };
        Update: {
          level?: number;
          required_total_xp?: number;
        };
        Relationships: [];
      };
      purchase_history: {
        Row: {
          amount_paid: number;
          currency_used: string;
          id: string;
          item_id: string;
          purchased_at: string;
          user_id: string;
        };
        Insert: {
          amount_paid: number;
          currency_used: string;
          id?: string;
          item_id: string;
          purchased_at?: string;
          user_id: string;
        };
        Update: {
          amount_paid?: number;
          currency_used?: string;
          id?: string;
          item_id?: string;
          purchased_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'purchase_history_item_id_fkey';
            columns: ['item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['id'];
          },
        ];
      };
      push_tokens: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          platform: string | null;
          token: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          platform?: string | null;
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          platform?: string | null;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      rank_tiers: {
        Row: {
          min_percentile: number;
          tier_name: string;
        };
        Insert: {
          min_percentile: number;
          tier_name: string;
        };
        Update: {
          min_percentile?: number;
          tier_name?: string;
        };
        Relationships: [];
      };
      rewards_history: {
        Row: {
          achievement_id: string | null;
          badge_id: string | null;
          coins: number;
          created_at: string;
          daily_date: string | null;
          description: string | null;
          gems: number;
          id: string;
          metadata: Json | null;
          occurrence_key: string | null;
          requested_xp: number | null;
          reward_type: string;
          source: string;
          source_id: string | null;
          user_id: string;
          xp: number;
        };
        Insert: {
          achievement_id?: string | null;
          badge_id?: string | null;
          coins?: number;
          created_at?: string;
          daily_date?: string | null;
          description?: string | null;
          gems?: number;
          id?: string;
          metadata?: Json | null;
          occurrence_key?: string | null;
          requested_xp?: number | null;
          reward_type: string;
          source: string;
          source_id?: string | null;
          user_id: string;
          xp?: number;
        };
        Update: {
          achievement_id?: string | null;
          badge_id?: string | null;
          coins?: number;
          created_at?: string;
          daily_date?: string | null;
          description?: string | null;
          gems?: number;
          id?: string;
          metadata?: Json | null;
          occurrence_key?: string | null;
          requested_xp?: number | null;
          reward_type?: string;
          source?: string;
          source_id?: string | null;
          user_id?: string;
          xp?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'rewards_history_achievement_id_fkey';
            columns: ['achievement_id'];
            isOneToOne: false;
            referencedRelation: 'achievements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rewards_history_badge_id_fkey';
            columns: ['badge_id'];
            isOneToOne: false;
            referencedRelation: 'badges';
            referencedColumns: ['id'];
          },
        ];
      };
      rivals: {
        Row: {
          created_at: string | null;
          id: string;
          is_muted: boolean | null;
          is_pinned: boolean | null;
          rival_user_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string | null;
          id?: string;
          is_muted?: boolean | null;
          is_pinned?: boolean | null;
          rival_user_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          is_muted?: boolean | null;
          is_pinned?: boolean | null;
          rival_user_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      shop_items: {
        Row: {
          created_at: string;
          id: string;
          is_coming_soon: boolean;
          is_featured: boolean;
          item_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_coming_soon?: boolean;
          is_featured?: boolean;
          item_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_coming_soon?: boolean;
          is_featured?: boolean;
          item_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'shop_items_item_id_fkey';
            columns: ['item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['id'];
          },
        ];
      };
      skill_categories: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          name: string;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      skills: {
        Row: {
          category_id: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          is_system: boolean;
          name: string;
        };
        Insert: {
          category_id: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          is_system?: boolean;
          name: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          is_system?: boolean;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'skills_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'skill_categories';
            referencedColumns: ['id'];
          },
        ];
      };
      support_messages: {
        Row: {
          created_at: string;
          id: string;
          message: string;
          sender_id: string | null;
          ticket_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          message: string;
          sender_id?: string | null;
          ticket_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          message?: string;
          sender_id?: string | null;
          ticket_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_messages_ticket_id_fkey';
            columns: ['ticket_id'];
            isOneToOne: false;
            referencedRelation: 'support_tickets';
            referencedColumns: ['id'];
          },
        ];
      };
      support_tickets: {
        Row: {
          category: string;
          closed_at: string | null;
          created_at: string;
          id: string;
          priority: string;
          status: string;
          subject: string;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          category: string;
          closed_at?: string | null;
          created_at?: string;
          id?: string;
          priority?: string;
          status?: string;
          subject: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          category?: string;
          closed_at?: string | null;
          created_at?: string;
          id?: string;
          priority?: string;
          status?: string;
          subject?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      system_moments_queue: {
        Row: {
          created_at: string | null;
          id: string;
          is_viewed: boolean | null;
          moment_type: string;
          payload: Json | null;
          priority: number | null;
          user_id: string;
        };
        Insert: {
          created_at?: string | null;
          id?: string;
          is_viewed?: boolean | null;
          moment_type: string;
          payload?: Json | null;
          priority?: number | null;
          user_id: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          is_viewed?: boolean | null;
          moment_type?: string;
          payload?: Json | null;
          priority?: number | null;
          user_id?: string;
        };
        Relationships: [];
      };
      system_user_state: {
        Row: {
          comeback_tier: string | null;
          created_at: string | null;
          daily_chest_status: string | null;
          daily_progress_score: number | null;
          last_login_date: string | null;
          last_progress_date: string | null;
          streak_shield_active: boolean | null;
          timezone_offset_minutes: number | null;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          comeback_tier?: string | null;
          created_at?: string | null;
          daily_chest_status?: string | null;
          daily_progress_score?: number | null;
          last_login_date?: string | null;
          last_progress_date?: string | null;
          streak_shield_active?: boolean | null;
          timezone_offset_minutes?: number | null;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          comeback_tier?: string | null;
          created_at?: string | null;
          daily_chest_status?: string | null;
          daily_progress_score?: number | null;
          last_login_date?: string | null;
          last_progress_date?: string | null;
          streak_shield_active?: boolean | null;
          timezone_offset_minutes?: number | null;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      user_achievements: {
        Row: {
          achievement_id: string;
          id: string;
          unlocked_at: string;
          user_id: string;
        };
        Insert: {
          achievement_id: string;
          id?: string;
          unlocked_at?: string;
          user_id: string;
        };
        Update: {
          achievement_id?: string;
          id?: string;
          unlocked_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_achievements_achievement_id_fkey';
            columns: ['achievement_id'];
            isOneToOne: false;
            referencedRelation: 'achievements';
            referencedColumns: ['id'];
          },
        ];
      };
      user_avatar_unlocks: {
        Row: {
          unlock_id: string;
          unlocked_at: string;
          user_id: string;
        };
        Insert: {
          unlock_id: string;
          unlocked_at?: string;
          user_id: string;
        };
        Update: {
          unlock_id?: string;
          unlocked_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_avatar_unlocks_unlock_id_fkey';
            columns: ['unlock_id'];
            isOneToOne: false;
            referencedRelation: 'avatar_unlocks';
            referencedColumns: ['id'];
          },
        ];
      };
      user_badges: {
        Row: {
          badge_id: string;
          id: string;
          unlocked_at: string;
          user_id: string;
        };
        Insert: {
          badge_id: string;
          id?: string;
          unlocked_at?: string;
          user_id: string;
        };
        Update: {
          badge_id?: string;
          id?: string;
          unlocked_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_badges_badge_id_fkey';
            columns: ['badge_id'];
            isOneToOne: false;
            referencedRelation: 'badges';
            referencedColumns: ['id'];
          },
        ];
      };
      user_blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
          id: string;
        };
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
          id?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
          id?: string;
        };
        Relationships: [];
      };
      user_challenge_state: {
        Row: {
          created_at: string;
          current_cycle: number;
          current_day: number;
          current_day_started_at: string;
          cycle_completed_at: string | null;
          cycle_started_at: string;
          day_status: string;
          last_completed_at: string | null;
          metadata: Json;
          tier: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          current_cycle?: number;
          current_day?: number;
          current_day_started_at?: string;
          cycle_completed_at?: string | null;
          cycle_started_at?: string;
          day_status?: string;
          last_completed_at?: string | null;
          metadata?: Json;
          tier: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          current_cycle?: number;
          current_day?: number;
          current_day_started_at?: string;
          cycle_completed_at?: string | null;
          cycle_started_at?: string;
          day_status?: string;
          last_completed_at?: string | null;
          metadata?: Json;
          tier?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_challenge_state_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_inventory: {
        Row: {
          acquired_at: string;
          item_id: string;
          user_id: string;
        };
        Insert: {
          acquired_at?: string;
          item_id: string;
          user_id: string;
        };
        Update: {
          acquired_at?: string;
          item_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_inventory_item_id_fkey';
            columns: ['item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['id'];
          },
        ];
      };
      user_journey_days: {
        Row: {
          boss_id: string | null;
          chapter_number: number | null;
          completed_at: string | null;
          created_at: string;
          day_number: number;
          day_type: string | null;
          id: string;
          journey_id: string;
          mission_ids: string[] | null;
          objective: string | null;
          status: string;
          story_text: string | null;
        };
        Insert: {
          boss_id?: string | null;
          chapter_number?: number | null;
          completed_at?: string | null;
          created_at?: string;
          day_number: number;
          day_type?: string | null;
          id?: string;
          journey_id: string;
          mission_ids?: string[] | null;
          objective?: string | null;
          status?: string;
          story_text?: string | null;
        };
        Update: {
          boss_id?: string | null;
          chapter_number?: number | null;
          completed_at?: string | null;
          created_at?: string;
          day_number?: number;
          day_type?: string | null;
          id?: string;
          journey_id?: string;
          mission_ids?: string[] | null;
          objective?: string | null;
          status?: string;
          story_text?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'user_journey_days_journey_id_fkey';
            columns: ['journey_id'];
            isOneToOne: false;
            referencedRelation: 'user_journeys';
            referencedColumns: ['id'];
          },
        ];
      };
      user_journeys: {
        Row: {
          class_path: string | null;
          created_at: string;
          current_day: number;
          duration_days: number;
          goal: string;
          id: string;
          journey_type: string | null;
          start_date: string | null;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          class_path?: string | null;
          created_at?: string;
          current_day?: number;
          duration_days: number;
          goal: string;
          id?: string;
          journey_type?: string | null;
          start_date?: string | null;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          class_path?: string | null;
          created_at?: string;
          current_day?: number;
          duration_days?: number;
          goal?: string;
          id?: string;
          journey_type?: string | null;
          start_date?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_journeys_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_milestone_rewards: {
        Row: {
          claimed_at: string | null;
          created_at: string;
          id: string;
          item_id: string;
          milestone_level: number;
          status: string;
          unlocked_at: string;
          user_id: string;
        };
        Insert: {
          claimed_at?: string | null;
          created_at?: string;
          id?: string;
          item_id: string;
          milestone_level: number;
          status?: string;
          unlocked_at?: string;
          user_id: string;
        };
        Update: {
          claimed_at?: string | null;
          created_at?: string;
          id?: string;
          item_id?: string;
          milestone_level?: number;
          status?: string;
          unlocked_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_milestone_rewards_item_id_fkey';
            columns: ['item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['id'];
          },
        ];
      };
      user_mission_completions: {
        Row: {
          completed_at: string;
          created_at: string;
          id: string;
          local_date: string;
          mission_id: string;
          user_id: string;
          xp_awarded: number;
        };
        Insert: {
          completed_at?: string;
          created_at?: string;
          id?: string;
          local_date: string;
          mission_id: string;
          user_id: string;
          xp_awarded?: number;
        };
        Update: {
          completed_at?: string;
          created_at?: string;
          id?: string;
          local_date?: string;
          mission_id?: string;
          user_id?: string;
          xp_awarded?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'user_mission_completions_mission_id_fkey';
            columns: ['mission_id'];
            isOneToOne: false;
            referencedRelation: 'user_missions';
            referencedColumns: ['id'];
          },
        ];
      };
      user_missions: {
        Row: {
          category: string;
          coin_reward: number;
          created_at: string;
          current_progress: number;
          description: string | null;
          difficulty: string;
          expires_at: string;
          id: string;
          is_claimed: boolean;
          is_completed: boolean;
          metadata: Json | null;
          mission_type: string;
          rarity: string;
          required_count: number;
          title: string;
          updated_at: string;
          user_id: string;
          xp_reward: number;
        };
        Insert: {
          category: string;
          coin_reward?: number;
          created_at?: string;
          current_progress?: number;
          description?: string | null;
          difficulty: string;
          expires_at: string;
          id?: string;
          is_claimed?: boolean;
          is_completed?: boolean;
          metadata?: Json | null;
          mission_type: string;
          rarity: string;
          required_count?: number;
          title: string;
          updated_at?: string;
          user_id: string;
          xp_reward?: number;
        };
        Update: {
          category?: string;
          coin_reward?: number;
          created_at?: string;
          current_progress?: number;
          description?: string | null;
          difficulty?: string;
          expires_at?: string;
          id?: string;
          is_claimed?: boolean;
          is_completed?: boolean;
          metadata?: Json | null;
          mission_type?: string;
          rarity?: string;
          required_count?: number;
          title?: string;
          updated_at?: string;
          user_id?: string;
          xp_reward?: number;
        };
        Relationships: [];
      };
      user_progression: {
        Row: {
          coins: number;
          created_at: string;
          current_level: number;
          diamonds: number;
          gems: number;
          id: string;
          total_xp: number;
          updated_at: string;
        };
        Insert: {
          coins?: number;
          created_at?: string;
          current_level?: number;
          diamonds?: number;
          gems?: number;
          id: string;
          total_xp?: number;
          updated_at?: string;
        };
        Update: {
          coins?: number;
          created_at?: string;
          current_level?: number;
          diamonds?: number;
          gems?: number;
          id?: string;
          total_xp?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_reports: {
        Row: {
          created_at: string;
          details: string | null;
          id: string;
          reason: Database['public']['Enums']['report_reason'];
          reported_post_id: string | null;
          reported_user_id: string | null;
          reporter_id: string;
          status: string;
        };
        Insert: {
          created_at?: string;
          details?: string | null;
          id?: string;
          reason: Database['public']['Enums']['report_reason'];
          reported_post_id?: string | null;
          reported_user_id?: string | null;
          reporter_id: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          details?: string | null;
          id?: string;
          reason?: Database['public']['Enums']['report_reason'];
          reported_post_id?: string | null;
          reported_user_id?: string | null;
          reporter_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_reports_reported_post_id_fkey';
            columns: ['reported_post_id'];
            isOneToOne: false;
            referencedRelation: 'feed_posts';
            referencedColumns: ['id'];
          },
        ];
      };
      user_settings: {
        Row: {
          id: string;
          notification_channels: Json | null;
          privacy_level: string | null;
          theme_preference: string | null;
          updated_at: string;
        };
        Insert: {
          id: string;
          notification_channels?: Json | null;
          privacy_level?: string | null;
          theme_preference?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          notification_channels?: Json | null;
          privacy_level?: string | null;
          theme_preference?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_skills: {
        Row: {
          current_level: number;
          current_xp: number;
          id: string;
          last_activity_at: string;
          skill_id: string;
          started_at: string;
          user_id: string;
        };
        Insert: {
          current_level?: number;
          current_xp?: number;
          id?: string;
          last_activity_at?: string;
          skill_id: string;
          started_at?: string;
          user_id: string;
        };
        Update: {
          current_level?: number;
          current_xp?: number;
          id?: string;
          last_activity_at?: string;
          skill_id?: string;
          started_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_skills_skill_id_fkey';
            columns: ['skill_id'];
            isOneToOne: false;
            referencedRelation: 'skills';
            referencedColumns: ['id'];
          },
        ];
      };
      user_stats: {
        Row: {
          available_recoveries: number;
          created_at: string;
          current_streak: number;
          last_activity_date: string | null;
          last_mission_date: string | null;
          longest_streak: number;
          streak_status: string;
          total_cardio_sessions: number;
          total_coins_earned: number;
          total_gems_earned: number;
          total_pushups: number;
          total_running_distance: number;
          total_situps: number;
          total_sleep_days: number;
          total_squats: number;
          total_stretch_sessions: number;
          total_water_intake: number;
          total_workouts: number;
          total_xp_earned: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          available_recoveries?: number;
          created_at?: string;
          current_streak?: number;
          last_activity_date?: string | null;
          last_mission_date?: string | null;
          longest_streak?: number;
          streak_status?: string;
          total_cardio_sessions?: number;
          total_coins_earned?: number;
          total_gems_earned?: number;
          total_pushups?: number;
          total_running_distance?: number;
          total_situps?: number;
          total_sleep_days?: number;
          total_squats?: number;
          total_stretch_sessions?: number;
          total_water_intake?: number;
          total_workouts?: number;
          total_xp_earned?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          available_recoveries?: number;
          created_at?: string;
          current_streak?: number;
          last_activity_date?: string | null;
          last_mission_date?: string | null;
          longest_streak?: number;
          streak_status?: string;
          total_cardio_sessions?: number;
          total_coins_earned?: number;
          total_gems_earned?: number;
          total_pushups?: number;
          total_running_distance?: number;
          total_situps?: number;
          total_sleep_days?: number;
          total_squats?: number;
          total_stretch_sessions?: number;
          total_water_intake?: number;
          total_workouts?: number;
          total_xp_earned?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      global_leaderboard: {
        Row: {
          avatar_url: string | null;
          current_level: number | null;
          position: number | null;
          rank_code: string | null;
          rank_name: string | null;
          total_xp: number | null;
          updated_at: string | null;
          user_id: string | null;
          username: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      add_daily_progress: {
        Args: { p_points: number; p_user_id: string };
        Returns: Json;
      };
      award_level_and_rank_currencies: {
        Args: { p_new_level: number; p_old_level: number; p_user_id: string };
        Returns: Json;
      };
      backfill_currency_rewards: {
        Args: never;
        Returns: {
          coins_backfilled: number;
          diamonds_backfilled: number;
          users_checked: number;
        }[];
      };
      change_challenge_tier: {
        Args: { p_new_tier: string; p_user_id: string };
        Returns: Json;
      };
      claim_daily_chest: { Args: { p_user_id: string }; Returns: Json };
      claim_milestone_reward: {
        Args: { p_milestone_level: number };
        Returns: Json;
      };
      claim_rank_reward: {
        Args: { p_rank_code: string; p_user_id: string };
        Returns: Json;
      };
      close_support_ticket: { Args: { p_ticket_id: string }; Returns: Json };
      complete_mission: {
        Args: {
          p_mission_id: string;
          p_proof_text?: string;
          p_proof_type?: string;
          p_proof_url?: string;
          p_user_id: string;
        };
        Returns: Json;
      };
      complete_onboarding:
        | {
            Args: {
              p_available_daily_time: number;
              p_display_name: string;
              p_fitness_experience: string;
              p_fitness_goal: string;
              p_gender: string;
              p_skill_ids: string[];
              p_training_location: string;
              p_username: string;
            };
            Returns: Json;
          }
        | {
            Args: {
              p_available_daily_time: number;
              p_display_name: string;
              p_fitness_experience: string;
              p_fitness_goal: string;
              p_gender: string;
              p_selected_goals?: string[];
              p_skill_ids: string[];
              p_training_location: string;
              p_username: string;
            };
            Returns: Json;
          };
      complete_task_for_date: {
        Args: { p_local_date?: string; p_task_id: string };
        Returns: Json;
      };
      create_support_ticket: {
        Args: {
          p_category: string;
          p_message: string;
          p_priority: string;
          p_subject: string;
        };
        Returns: Json;
      };
      dev_reset_onboarding: { Args: { p_user_id: string }; Returns: undefined };
      equip_item: {
        Args: { p_item_id: string; p_slot: string; p_user_id: string };
        Returns: undefined;
      };
      evaluate_achievements: {
        Args: { p_user_id: string };
        Returns: {
          badge_id: string;
          coin_reward: number;
          created_at: string;
          description: string;
          gem_reward: number;
          id: string;
          name: string;
          requirement_type: string;
          requirement_value: number;
          title_item_id: string;
          xp_reward: number;
        }[];
      };
      evaluate_level_milestones: {
        Args: { p_user_id: string };
        Returns: {
          claimed_at: string;
          item_category: string;
          item_description: string;
          item_id: string;
          item_name: string;
          milestone_level: number;
          status: string;
          unlocked_at: string;
        }[];
      };
      forfeit_streak_recovery: { Args: { p_user_id: string }; Returns: Json };
      generate_daily_missions: {
        Args: { p_experience_level?: string; p_user_id: string };
        Returns: Json;
      };
      get_blocked_users: { Args: { p_user_id: string }; Returns: string[] };
      get_or_create_user_challenge_state: {
        Args: { p_desired_tier?: string; p_user_id: string };
        Returns: Json;
      };
      get_user_global_rank: { Args: { p_user_id: string }; Returns: Json };
      grant_inventory_item: {
        Args: { p_item_id: string; p_user_id: string };
        Returns: undefined;
      };
      grant_xp: {
        Args: {
          p_amount: number;
          p_coins?: number;
          p_description?: string;
          p_gems?: number;
          p_occurrence_key?: string;
          p_reward_type?: string;
          p_source?: string;
          p_source_id?: string;
          p_user_id: string;
        };
        Returns: Json;
      };
      mark_guide_completed: { Args: { p_guide_id: string }; Returns: undefined };
      purchase_shop_item: {
        Args: { p_item_id: string; p_user_id: string };
        Returns: Json;
      };
      reconcile_currency_rewards: {
        Args: never;
        Returns: {
          coins_adjusted: number;
          new_coins: number;
          old_coins: number;
          status: string;
          user_id: string;
          username: string;
        }[];
      };
      reconcile_formula_coin_balances: {
        Args: never;
        Returns: {
          adjustment_amount: number;
          current_level: number;
          final_coins: number;
          level_coins_total: number;
          old_coins: number;
          rank_coins_total: number;
          status: string;
          target_coins: number;
          unlocked_ranks: string[];
          user_id: string;
          username: string;
        }[];
      };
      record_daily_activity: { Args: { p_user_id: string }; Returns: Json };
      recover_streak: { Args: { p_user_id: string }; Returns: Json };
      spend_currency: {
        Args: {
          p_amount: number;
          p_currency: string;
          p_reason: string;
          p_reference_id?: string;
          p_user_id: string;
        };
        Returns: Json;
      };
      submit_boss_contribution: {
        Args: {
          p_amount: number;
          p_boss_id: string;
          p_idempotency_key: string;
          p_objective_id: string;
          p_user_id: string;
        };
        Returns: Json;
      };
      test_ping: { Args: never; Returns: string };
      unequip_item: {
        Args: { p_slot: string; p_user_id: string };
        Returns: undefined;
      };
      update_mission_metadata: {
        Args: {
          p_current_progress?: number;
          p_metadata: Json;
          p_mission_id: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      friendship_status: 'pending' | 'accepted' | 'blocked';
      notification_type:
        | 'friend_request'
        | 'friend_accepted'
        | 'new_follower'
        | 'post_like'
        | 'post_comment'
        | 'comment_reply'
        | 'achievement'
        | 'level_up'
        | 'mission_complete'
        | 'reward'
        | 'boss_event'
        | 'system';
      post_type: 'standard_post' | 'level_up' | 'workout' | 'boss' | 'achievement';
      reaction_type: 'fire' | 'power' | 'respect' | 'lightning' | 'heart';
      report_reason: 'spam' | 'inappropriate' | 'harassment' | 'other';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      friendship_status: ['pending', 'accepted', 'blocked'],
      notification_type: [
        'friend_request',
        'friend_accepted',
        'new_follower',
        'post_like',
        'post_comment',
        'comment_reply',
        'achievement',
        'level_up',
        'mission_complete',
        'reward',
        'boss_event',
        'system',
      ],
      post_type: ['standard_post', 'level_up', 'workout', 'boss', 'achievement'],
      reaction_type: ['fire', 'power', 'respect', 'lightning', 'heart'],
      report_reason: ['spam', 'inappropriate', 'harassment', 'other'],
    },
  },
} as const;
