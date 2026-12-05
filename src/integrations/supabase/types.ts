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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      account_approvals: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          first_entered_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          first_entered_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          first_entered_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      account_directory: {
        Row: {
          display_name: string | null
          email_hash: string
          email_masked: string
          first_seen_at: string
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          display_name?: string | null
          email_hash: string
          email_masked: string
          first_seen_at?: string
          last_seen_at?: string
          user_id: string
        }
        Update: {
          display_name?: string | null
          email_hash?: string
          email_masked?: string
          first_seen_at?: string
          last_seen_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action_type: string
          admin_user_id: string
          after_json: Json | null
          before_json: Json | null
          created_at: string
          id: string
          reason: string | null
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          admin_user_id: string
          after_json?: Json | null
          before_json?: Json | null
          created_at?: string
          id?: string
          reason?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action_type?: string
          admin_user_id?: string
          after_json?: Json | null
          before_json?: Json | null
          created_at?: string
          id?: string
          reason?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      admin_recovery_codes: {
        Row: {
          code_hash: string
          created_at: string
          id: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          id?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      admin_users: {
        Row: {
          bootstrap: boolean | null
          created_at: string
          note: string | null
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bootstrap?: boolean | null
          created_at?: string
          note?: string | null
          role?: string
          user_id: string
        }
        Update: {
          bootstrap?: boolean | null
          created_at?: string
          note?: string | null
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      app_plans: {
        Row: {
          created_at: string
          enforced: boolean
          max_items: number
          max_members: number
          max_owned_households: number
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enforced?: boolean
          max_items?: number
          max_members: number
          max_owned_households: number
          tier: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enforced?: boolean
          max_items?: number
          max_members?: number
          max_owned_households?: number
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      billing_subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          environment: string
          id: string
          price_id: string | null
          provider: string
          provider_customer_id: string | null
          provider_subscription_id: string
          status: string
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          environment?: string
          id?: string
          price_id?: string | null
          provider: string
          provider_customer_id?: string | null
          provider_subscription_id: string
          status: string
          tier?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          environment?: string
          id?: string
          price_id?: string | null
          provider?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string
          status?: string
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_subscriptions_tier_fkey"
            columns: ["tier"]
            isOneToOne: false
            referencedRelation: "app_plans"
            referencedColumns: ["tier"]
          },
        ]
      }
      cron_tokens: {
        Row: {
          created_at: string
          name: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          token?: string
        }
        Update: {
          created_at?: string
          name?: string
          token?: string
        }
        Relationships: []
      }
      custom_reminders: {
        Row: {
          created_at: string
          day_of_month: number
          id: string
          last_sent_on: string | null
          message: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_month: number
          id?: string
          last_sent_on?: string | null
          message: string
          user_id: string
        }
        Update: {
          created_at?: string
          day_of_month?: number
          id?: string
          last_sent_on?: string | null
          message?: string
          user_id?: string
        }
        Relationships: []
      }
      entitlement_grants: {
        Row: {
          created_at: string
          created_by: string | null
          ends_at: string | null
          id: string
          promo_code: string | null
          reason: string | null
          revoked_at: string | null
          source: string
          starts_at: string
          tier: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          promo_code?: string | null
          reason?: string | null
          revoked_at?: string | null
          source: string
          starts_at?: string
          tier: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          promo_code?: string | null
          reason?: string | null
          revoked_at?: string | null
          source?: string
          starts_at?: string
          tier?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entitlement_grants_promo_code_fkey"
            columns: ["promo_code"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "entitlement_grants_tier_fkey"
            columns: ["tier"]
            isOneToOne: false
            referencedRelation: "app_plans"
            referencedColumns: ["tier"]
          },
        ]
      }
      expiry_acks: {
        Row: {
          acknowledged_at: string
          expires_on: string
          household_id: string
          item_id: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string
          expires_on: string
          household_id: string
          item_id: string
          source?: string
          user_id: string
        }
        Update: {
          acknowledged_at?: string
          expires_on?: string
          household_id?: string
          item_id?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expiry_acks_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expiry_acks_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      expiry_notification_deliveries: {
        Row: {
          created_at: string
          digest_date: string
          household_id: string
          item_count: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          digest_date: string
          household_id: string
          item_count?: number
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          digest_date?: string
          household_id?: string
          item_count?: number
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      expiry_notification_prefs: {
        Row: {
          enabled: boolean
          household_id: string
          notice_days: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          household_id: string
          notice_days?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          household_id?: string
          notice_days?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expiry_notification_prefs_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      expiry_reminders: {
        Row: {
          expires_on: string
          item_id: string
          sent_at: string
          stage: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_on: string
          item_id: string
          sent_at?: string
          stage: string
          status?: string
          user_id: string
        }
        Update: {
          expires_on?: string
          item_id?: string
          sent_at?: string
          stage?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expiry_reminders_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      household_join_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          display_name: string | null
          email: string | null
          household_id: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          display_name?: string | null
          email?: string | null
          household_id: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          display_name?: string | null
          email?: string | null
          household_id?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_join_requests_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      household_members: {
        Row: {
          created_at: string
          display_name: string | null
          household_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          household_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          household_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_members_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          created_by: string
          id: string
          invite_code: string
          join_open: boolean
          name: string
          show_expiry: boolean
          show_locations: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          invite_code?: string
          join_open?: boolean
          name?: string
          show_expiry?: boolean
          show_locations?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          invite_code?: string
          join_open?: boolean
          name?: string
          show_expiry?: boolean
          show_locations?: boolean
        }
        Relationships: []
      }
      inventory_events: {
        Row: {
          created_at: string
          delta: number
          household_id: string
          id: string
          item_id: string | null
          kind: string
          new_quantity: number | null
          note: string | null
          previous_quantity: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta?: number
          household_id: string
          id?: string
          item_id?: string | null
          kind: string
          new_quantity?: number | null
          note?: string | null
          previous_quantity?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          delta?: number
          household_id?: string
          id?: string
          item_id?: string | null
          kind?: string
          new_quantity?: number | null
          note?: string | null
          previous_quantity?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_events_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_events_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          barcode: string | null
          category: string
          created_at: string
          created_by: string | null
          expires_on: string | null
          household_id: string
          id: string
          image_url: string | null
          location: string | null
          min_quantity: number
          name: string
          notes: string | null
          quantity: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          expires_on?: string | null
          household_id: string
          id?: string
          image_url?: string | null
          location?: string | null
          min_quantity?: number
          name: string
          notes?: string | null
          quantity?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          expires_on?: string | null
          household_id?: string
          id?: string
          image_url?: string | null
          location?: string | null
          min_quantity?: number
          name?: string
          notes?: string | null
          quantity?: number
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      limit_requests: {
        Row: {
          created_at: string
          id: string
          kind: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      price_comparison_entries: {
        Row: {
          brand_name: string
          comparison_id: string
          created_at: string
          created_by: string | null
          household_id: string
          id: string
          multipliers: number[]
          note: string | null
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          comparison_id: string
          created_at?: string
          created_by?: string | null
          household_id: string
          id?: string
          multipliers: number[]
          note?: string | null
          price: number
          updated_at?: string
        }
        Update: {
          brand_name?: string
          comparison_id?: string
          created_at?: string
          created_by?: string | null
          household_id?: string
          id?: string
          multipliers?: number[]
          note?: string | null
          price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_comparison_entries_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "price_comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_comparison_entries_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      price_comparisons: {
        Row: {
          created_at: string
          created_by: string | null
          currency_symbol: string
          household_id: string
          id: string
          multiplier_labels: string[]
          name: string
          unit_label: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency_symbol?: string
          household_id: string
          id?: string
          multiplier_labels: string[]
          name: string
          unit_label: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency_symbol?: string
          household_id?: string
          id?: string
          multiplier_labels?: string[]
          name?: string
          unit_label?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_comparisons_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      product_reports: {
        Row: {
          barcode: string
          created_at: string
          id: string
          reported_name: string | null
          reporter_id: string
        }
        ComputedFields: never
        Insert: {
          barcode: string
          created_at?: string
          id?: string
          reported_name?: string | null
          reporter_id: string
        }
        Update: {
          barcode?: string
          created_at?: string
          id?: string
          reported_name?: string | null
          reporter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_reports_barcode_fkey"
            columns: ["barcode"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["barcode"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string
          brand: string | null
          created_by: string | null
          fetched_at: string
          hidden_at: string | null
          image_url: string | null
          name: string | null
          quantity_label: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          barcode: string
          brand?: string | null
          created_by?: string | null
          fetched_at?: string
          hidden_at?: string | null
          image_url?: string | null
          name?: string | null
          quantity_label?: string | null
          source?: string
        }
        Update: {
          barcode?: string
          brand?: string | null
          created_by?: string | null
          fetched_at?: string
          hidden_at?: string | null
          image_url?: string | null
          name?: string | null
          quantity_label?: string | null
          source?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
        }
        Relationships: []
      }
      promo_redemptions: {
        Row: {
          code: string
          created_at: string
          grant_id: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          grant_id?: string | null
          id?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          grant_id?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promo_redemptions_code_fkey"
            columns: ["code"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "promo_redemptions_grant_id_fkey"
            columns: ["grant_id"]
            isOneToOne: false
            referencedRelation: "entitlement_grants"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          campaign_name: string
          code: string
          created_at: string
          created_by: string | null
          duration_days: number
          ends_at: string | null
          max_redemptions: number | null
          per_account_limit: number
          starts_at: string
          status: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_name: string
          code: string
          created_at?: string
          created_by?: string | null
          duration_days?: number
          ends_at?: string | null
          max_redemptions?: number | null
          per_account_limit?: number
          starts_at?: string
          status?: string
          tier: string
          updated_at?: string
        }
        Update: {
          campaign_name?: string
          code?: string
          created_at?: string
          created_by?: string | null
          duration_days?: number
          ends_at?: string | null
          max_redemptions?: number | null
          per_account_limit?: number
          starts_at?: string
          status?: string
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotions_tier_fkey"
            columns: ["tier"]
            isOneToOne: false
            referencedRelation: "app_plans"
            referencedColumns: ["tier"]
          },
        ]
      }
      rate_limit_hits: {
        Row: {
          bucket: string
          created_at: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          id?: never
          user_id: string
        }
        Update: {
          bucket?: string
          created_at?: string
          id?: never
          user_id?: string
        }
        Relationships: []
      }
      scheduler_runs: {
        Row: {
          errors: number
          finished_at: string | null
          id: string
          job_name: string
          messages_sent: number
          note: string | null
          pairs_processed: number
          queries_run: number
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          errors?: number
          finished_at?: string | null
          id?: string
          job_name: string
          messages_sent?: number
          note?: string | null
          pairs_processed?: number
          queries_run?: number
          started_at?: string
          status?: string
        }
        Update: {
          errors?: number
          finished_at?: string | null
          id?: string
          job_name?: string
          messages_sent?: number
          note?: string | null
          pairs_processed?: number
          queries_run?: number
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      shopping_items: {
        Row: {
          bought_at: string | null
          created_at: string
          household_id: string
          id: string
          item_id: string | null
          name: string
          note: string | null
          quantity: number
          requested_by: string | null
          status: string
          stock_applied: number
          tags: string[]
        }
        ComputedFields: never
        Insert: {
          bought_at?: string | null
          created_at?: string
          household_id: string
          id?: string
          item_id?: string | null
          name: string
          note?: string | null
          quantity?: number
          requested_by?: string | null
          status?: string
          stock_applied?: number
          tags?: string[]
        }
        Update: {
          bought_at?: string | null
          created_at?: string
          household_id?: string
          id?: string
          item_id?: string | null
          name?: string
          note?: string | null
          quantity?: number
          requested_by?: string | null
          status?: string
          stock_applied?: number
          tags?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "shopping_items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email_hash: string
          email_masked: string
          id: string
          invited_by: string | null
          last_sent_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email_hash: string
          email_masked: string
          id?: string
          invited_by?: string | null
          last_sent_at?: string
          user_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email_hash?: string
          email_masked?: string
          id?: string
          invited_by?: string | null
          last_sent_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      stock_snapshots: {
        Row: {
          created_at: string
          expires_on: string | null
          household_id: string
          item_id: string
          min_quantity: number
          quantity: number
          snapshot_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_on?: string | null
          household_id: string
          item_id: string
          min_quantity: number
          quantity: number
          snapshot_date: string
        }
        Update: {
          created_at?: string
          expires_on?: string | null
          household_id?: string
          item_id?: string
          min_quantity?: number
          quantity?: number
          snapshot_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_snapshots_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_snapshots_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_admin_links: {
        Row: {
          chat_id: number
          linked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          linked_at?: string
          user_id: string
        }
        Update: {
          chat_id?: number
          linked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      telegram_chat_context: {
        Row: {
          chat_id: number
          household_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          household_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          chat_id?: number
          household_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_chat_context_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_chat_state: {
        Row: {
          awaiting: string
          chat_id: number
          expires_at: string
        }
        ComputedFields: never
        Insert: {
          awaiting: string
          chat_id: number
          expires_at: string
        }
        Update: {
          awaiting?: string
          chat_id?: number
          expires_at?: string
        }
        Relationships: []
      }
      telegram_command_log: {
        Row: {
          command: string
          created_at: string
          id: number
          status: string
        }
        ComputedFields: never
        Insert: {
          command: string
          created_at?: string
          id?: number
          status: string
        }
        Update: {
          command?: string
          created_at?: string
          id?: number
          status?: string
        }
        Relationships: []
      }
      telegram_link_tokens: {
        Row: {
          created_at: string
          expires_at: string
          token_hash: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          token_hash: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          token_hash?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      telegram_links: {
        Row: {
          active: boolean
          chat_id: number
          linked_at: string
          telegram_user_id: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          chat_id: number
          linked_at?: string
          telegram_user_id?: number | null
          user_id: string
        }
        Update: {
          active?: boolean
          chat_id?: number
          linked_at?: string
          telegram_user_id?: number | null
          user_id?: string
        }
        Relationships: []
      }
      telegram_undo: {
        Row: {
          created_at: string
          id: string
          shopping_item_id: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          shopping_item_id: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          shopping_item_id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      telegram_updates: {
        Row: {
          created_at: string
          update_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          update_id: number
        }
        Update: {
          created_at?: string
          update_id?: number
        }
        Relationships: []
      }
      user_onboarding: {
        Row: {
          completed_at: string | null
          current_step: number
          skipped_at: string | null
          started_at: string | null
          tips_seen: string[]
          updated_at: string
          user_id: string
          welcome_status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          current_step?: number
          skipped_at?: string | null
          started_at?: string | null
          tips_seen?: string[]
          updated_at?: string
          user_id: string
          welcome_status?: string
        }
        Update: {
          completed_at?: string | null
          current_step?: number
          skipped_at?: string | null
          started_at?: string | null
          tips_seen?: string[]
          updated_at?: string
          user_id?: string
          welcome_status?: string
        }
        Relationships: []
      }
      user_plans: {
        Row: {
          created_at: string
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          tier?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_plans_tier_fkey"
            columns: ["tier"]
            isOneToOne: false
            referencedRelation: "app_plans"
            referencedColumns: ["tier"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adjust_item_quantity: {
        Args: { _delta: number; _item_id: string }
        Returns: number
      }
      approve_existing_accounts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      create_household: {
        Args: { _name: string }
        Returns: {
          created_at: string
          created_by: string
          id: string
          invite_code: string
          join_open: boolean
          name: string
          show_expiry: boolean
          show_locations: boolean
        }
        SetofOptions: {
          from: "*"
          to: "households"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      decide_join_request: {
        Args: { _decision: string; _request_id: string }
        Returns: string
      }
      effective_tier: { Args: { _user_id: string }; Returns: string }
      household_hidden_item_count: {
        Args: { _household_id: string }
        Returns: number
      }
      household_is_pro: { Args: { _household_id: string }; Returns: boolean }
      household_item_usage: {
        Args: { _household_id: string }
        Returns: {
          consume_count: number
          item_id: string
          last_consumed_at: string
        }[]
      }
      household_pro_status: { Args: { _household_id: string }; Returns: Json }
      my_access: {
        Args: Record<PropertyKey, never>
        Returns: {
          ends_at: string
          source: string
          tier: string
        }[]
      }
      my_entitlements: { Args: Record<PropertyKey, never>; Returns: Json }
      my_join_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          household_id: string
          household_name: string
          id: string
          status: string
        }[]
      }
      plan_for_user: {
        Args: { _user_id: string }
        Returns: {
          created_at: string
          enforced: boolean
          max_items: number
          max_members: number
          max_owned_households: number
          tier: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "app_plans"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_pro_snapshots: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      redeem_promo: { Args: { _code: string }; Returns: Json }
      regenerate_invite_code: {
        Args: { _household_id: string }
        Returns: string
      }
      request_household_join: { Args: { _code: string }; Returns: string }
      set_item_quantity: {
        Args: { _item_id: string; _note?: string; _quantity: number }
        Returns: number
      }
      telegram_prepare_add: {
        Args: { _chat: number; _chat_key: string }
        Returns: Json
      }
      telegram_take_limits: {
        Args: { _buckets: string[]; _subjects: string[] }
        Returns: boolean
      }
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
