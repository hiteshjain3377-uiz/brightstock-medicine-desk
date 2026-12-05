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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      addon_plans: {
        Row: {
          addon_key: string
          created_at: string
          description: string | null
          display_order: number
          duration_months: number
          id: string
          is_active: boolean
          name: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addon_key: string
          created_at?: string
          description?: string | null
          display_order?: number
          duration_months: number
          id?: string
          is_active?: boolean
          name: string
          price?: number
          updated_at?: string
        }
        Update: {
          addon_key?: string
          created_at?: string
          description?: string | null
          display_order?: number
          duration_months?: number
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      barcode_catalog: {
        Row: {
          barcode: string
          created_at: string
          item_name: string
        }
        ComputedFields: never
        Insert: {
          barcode: string
          created_at?: string
          item_name: string
        }
        Update: {
          barcode?: string
          created_at?: string
          item_name?: string
        }
        Relationships: []
      }
      bill_records: {
        Row: {
          created_at: string
          customer_name: string
          customer_phone: string
          discount_amount: number | null
          gst_amount: number | null
          id: string
          items: Json | null
          logo_url: string | null
          membership_discount: number | null
          membership_label: string | null
          membership_percent: number | null
          milestone_discount: number | null
          milestone_percent: number | null
          order_number: string
          order_total: number
          order_type: string | null
          packing_charge: number | null
          payment_method: string | null
          promo_code: string | null
          promo_discount: number | null
          stamp_reward_discount: number | null
          stamp_reward_label: string | null
          store_address: string | null
          store_id: string
          store_name: string
          store_phone: string | null
          store_slug: string
          subtotal: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name: string
          customer_phone: string
          discount_amount?: number | null
          gst_amount?: number | null
          id?: string
          items?: Json | null
          logo_url?: string | null
          membership_discount?: number | null
          membership_label?: string | null
          membership_percent?: number | null
          milestone_discount?: number | null
          milestone_percent?: number | null
          order_number: string
          order_total: number
          order_type?: string | null
          packing_charge?: number | null
          payment_method?: string | null
          promo_code?: string | null
          promo_discount?: number | null
          stamp_reward_discount?: number | null
          stamp_reward_label?: string | null
          store_address?: string | null
          store_id: string
          store_name: string
          store_phone?: string | null
          store_slug: string
          subtotal?: number | null
        }
        Update: {
          created_at?: string
          customer_name?: string
          customer_phone?: string
          discount_amount?: number | null
          gst_amount?: number | null
          id?: string
          items?: Json | null
          logo_url?: string | null
          membership_discount?: number | null
          membership_label?: string | null
          membership_percent?: number | null
          milestone_discount?: number | null
          milestone_percent?: number | null
          order_number?: string
          order_total?: number
          order_type?: string | null
          packing_charge?: number | null
          payment_method?: string | null
          promo_code?: string | null
          promo_discount?: number | null
          stamp_reward_discount?: number | null
          stamp_reward_label?: string | null
          store_address?: string | null
          store_id?: string
          store_name?: string
          store_phone?: string | null
          store_slug?: string
          subtotal?: number | null
        }
        Relationships: []
      }
      cafe_tables: {
        Row: {
          capacity: number | null
          created_at: string
          id: string
          position_x: number | null
          position_y: number | null
          section: string | null
          shape: string | null
          status: string | null
          store_id: string
          table_number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          created_at?: string
          id?: string
          position_x?: number | null
          position_y?: number | null
          section?: string | null
          shape?: string | null
          status?: string | null
          store_id: string
          table_number: string
          updated_at?: string
        }
        Update: {
          capacity?: number | null
          created_at?: string
          id?: string
          position_x?: number | null
          position_y?: number | null
          section?: string | null
          shape?: string | null
          status?: string | null
          store_id?: string
          table_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cafe_tables_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_register: {
        Row: {
          actual_cash: number | null
          card_sales: number | null
          cash_in: number | null
          cash_out: number | null
          cash_sales: number | null
          cashier_name: string | null
          closed_at: string | null
          closing_balance: number | null
          counter_name: string
          created_at: string
          date: string
          difference: number | null
          id: string
          notes: string | null
          online_sales: number | null
          opening_balance: number
          store_id: string
          updated_at: string
          upi_sales: number | null
        }
        ComputedFields: never
        Insert: {
          actual_cash?: number | null
          card_sales?: number | null
          cash_in?: number | null
          cash_out?: number | null
          cash_sales?: number | null
          cashier_name?: string | null
          closed_at?: string | null
          closing_balance?: number | null
          counter_name?: string
          created_at?: string
          date?: string
          difference?: number | null
          id?: string
          notes?: string | null
          online_sales?: number | null
          opening_balance?: number
          store_id: string
          updated_at?: string
          upi_sales?: number | null
        }
        Update: {
          actual_cash?: number | null
          card_sales?: number | null
          cash_in?: number | null
          cash_out?: number | null
          cash_sales?: number | null
          cashier_name?: string | null
          closed_at?: string | null
          closing_balance?: number | null
          counter_name?: string
          created_at?: string
          date?: string
          difference?: number | null
          id?: string
          notes?: string | null
          online_sales?: number | null
          opening_balance?: number
          store_id?: string
          updated_at?: string
          upi_sales?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cash_register_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      combo_items: {
        Row: {
          combo_id: string
          created_at: string
          id: string
          menu_item_id: string
          quantity: number | null
        }
        ComputedFields: never
        Insert: {
          combo_id: string
          created_at?: string
          id?: string
          menu_item_id: string
          quantity?: number | null
        }
        Update: {
          combo_id?: string
          created_at?: string
          id?: string
          menu_item_id?: string
          quantity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "combo_items_combo_id_fkey"
            columns: ["combo_id"]
            isOneToOne: false
            referencedRelation: "combos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "combo_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      combos: {
        Row: {
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean | null
          name: string
          original_price: number | null
          price: number
          store_id: string
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name: string
          original_price?: number | null
          price: number
          store_id: string
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name?: string
          original_price?: number | null
          price?: number
          store_id?: string
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "combos_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_queries: {
        Row: {
          business_name: string
          city: string
          closed_outcome: string | null
          created_at: string
          email: string
          first_contacted_at: string | null
          id: string
          interest_percentage: number
          interest_updated_at: string | null
          last_comment_preview: string | null
          lead_stage: string
          lifecycle_state: string
          message: string | null
          name: string
          phone_number: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_name: string
          city: string
          closed_outcome?: string | null
          created_at?: string
          email: string
          first_contacted_at?: string | null
          id?: string
          interest_percentage?: number
          interest_updated_at?: string | null
          last_comment_preview?: string | null
          lead_stage?: string
          lifecycle_state?: string
          message?: string | null
          name: string
          phone_number: string
          status?: string
          updated_at?: string
        }
        Update: {
          business_name?: string
          city?: string
          closed_outcome?: string | null
          created_at?: string
          email?: string
          first_contacted_at?: string | null
          id?: string
          interest_percentage?: number
          interest_updated_at?: string | null
          last_comment_preview?: string | null
          lead_stage?: string
          lifecycle_state?: string
          message?: string | null
          name?: string
          phone_number?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      contact_query_comments: {
        Row: {
          comment_text: string
          created_at: string
          id: string
          query_id: string
        }
        ComputedFields: never
        Insert: {
          comment_text: string
          created_at?: string
          id?: string
          query_id: string
        }
        Update: {
          comment_text?: string
          created_at?: string
          id?: string
          query_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_query_comments_query_id_fkey"
            columns: ["query_id"]
            isOneToOne: false
            referencedRelation: "contact_queries"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_memberships: {
        Row: {
          amount_paid: number
          birth_date: string | null
          created_at: string
          customer_name: string | null
          customer_phone: string
          end_date: string | null
          id: string
          payment_status: string
          start_date: string
          store_id: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          birth_date?: string | null
          created_at?: string
          customer_name?: string | null
          customer_phone: string
          end_date?: string | null
          id?: string
          payment_status?: string
          start_date?: string
          store_id: string
          tier: string
          updated_at?: string
        }
        Update: {
          amount_paid?: number
          birth_date?: string | null
          created_at?: string
          customer_name?: string | null
          customer_phone?: string
          end_date?: string | null
          id?: string
          payment_status?: string
          start_date?: string
          store_id?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      customer_stamps: {
        Row: {
          created_at: string
          customer_name: string | null
          customer_phone: string
          id: string
          last_redeemed_at: string | null
          last_stamp_at: string | null
          stamps: number
          store_id: string
          total_earned: number
          total_redeemed: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name?: string | null
          customer_phone: string
          id?: string
          last_redeemed_at?: string | null
          last_stamp_at?: string | null
          stamps?: number
          store_id: string
          total_earned?: number
          total_redeemed?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_name?: string | null
          customer_phone?: string
          id?: string
          last_redeemed_at?: string | null
          last_stamp_at?: string | null
          stamps?: number
          store_id?: string
          total_earned?: number
          total_redeemed?: number
          updated_at?: string
        }
        Relationships: []
      }
      customer_wallet_transactions: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          note: string | null
          order_id: string | null
          payment_method: string | null
          store_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          note?: string | null
          order_id?: string | null
          payment_method?: string | null
          store_id: string
          type: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          note?: string | null
          order_id?: string | null
          payment_method?: string | null
          store_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_wallet_transactions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          created_at: string
          email: string | null
          id: string
          is_vip: boolean | null
          loyalty_points: number | null
          name: string
          notes: string | null
          phone: string | null
          store_id: string
          total_orders: number | null
          total_spent: number | null
          updated_at: string
          wallet_balance: number
          wallet_link: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_vip?: boolean | null
          loyalty_points?: number | null
          name: string
          notes?: string | null
          phone?: string | null
          store_id: string
          total_orders?: number | null
          total_spent?: number | null
          updated_at?: string
          wallet_balance?: number
          wallet_link?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_vip?: boolean | null
          loyalty_points?: number | null
          name?: string
          notes?: string | null
          phone?: string | null
          store_id?: string
          total_orders?: number | null
          total_spent?: number | null
          updated_at?: string
          wallet_balance?: number
          wallet_link?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_milestones: {
        Row: {
          created_at: string
          discount_percentage: number
          id: string
          store_id: string
          threshold: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_percentage: number
          id?: string
          store_id: string
          threshold: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          discount_percentage?: number
          id?: string
          store_id?: string
          threshold?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discount_milestones_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string
          expense_date: string
          gst_rate: number
          has_gst_bill: boolean
          id: string
          payment_method: string | null
          receipt_url: string | null
          store_id: string
          vendor_name: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string
          description: string
          expense_date?: string
          gst_rate?: number
          has_gst_bill?: boolean
          id?: string
          payment_method?: string | null
          receipt_url?: string | null
          store_id: string
          vendor_name?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string
          expense_date?: string
          gst_rate?: number
          has_gst_bill?: boolean
          id?: string
          payment_method?: string | null
          receipt_url?: string | null
          store_id?: string
          vendor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      food_aggregators: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          store_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "food_aggregators_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      head_admin_settings: {
        Row: {
          access_code: string
          admin_name: string | null
          created_at: string
          id: string
          password: string
          registration_fee: number
          subscription_gst_percent: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_code?: string
          admin_name?: string | null
          created_at?: string
          id?: string
          password?: string
          registration_fee?: number
          subscription_gst_percent?: number
          updated_at?: string
        }
        Update: {
          access_code?: string
          admin_name?: string | null
          created_at?: string
          id?: string
          password?: string
          registration_fee?: number
          subscription_gst_percent?: number
          updated_at?: string
        }
        Relationships: []
      }
      hero_banners: {
        Row: {
          created_at: string
          display_order: number
          id: string
          image_url: string
          is_active: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          image_url: string
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          image_url?: string
          is_active?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      installed_addons: {
        Row: {
          addon_base_url: string
          addon_name: string
          addon_slug: string
          api_key_encrypted: string
          api_key_hash: string
          api_key_prefix: string
          connection_label: string | null
          created_at: string
          granted_permissions: string[]
          id: string
          inbound_key_hash: string | null
          inbound_key_prefix: string | null
          inbound_last_used_at: string | null
          inbound_permissions: string[]
          last_error: string | null
          last_pushed_at: string | null
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addon_base_url: string
          addon_name: string
          addon_slug: string
          api_key_encrypted: string
          api_key_hash: string
          api_key_prefix: string
          connection_label?: string | null
          created_at?: string
          granted_permissions?: string[]
          id?: string
          inbound_key_hash?: string | null
          inbound_key_prefix?: string | null
          inbound_last_used_at?: string | null
          inbound_permissions?: string[]
          last_error?: string | null
          last_pushed_at?: string | null
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          addon_base_url?: string
          addon_name?: string
          addon_slug?: string
          api_key_encrypted?: string
          api_key_hash?: string
          api_key_prefix?: string
          connection_label?: string | null
          created_at?: string
          granted_permissions?: string[]
          id?: string
          inbound_key_hash?: string | null
          inbound_key_prefix?: string | null
          inbound_last_used_at?: string | null
          inbound_permissions?: string[]
          last_error?: string | null
          last_pushed_at?: string | null
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      item_modifiers: {
        Row: {
          created_at: string
          id: string
          is_available: boolean | null
          menu_item_id: string
          modifier_type: string | null
          name: string
          price: number
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_available?: boolean | null
          menu_item_id: string
          modifier_type?: string | null
          name: string
          price?: number
          store_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_available?: boolean | null
          menu_item_id?: string
          modifier_type?: string | null
          name?: string
          price?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_modifiers_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_modifiers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      item_variants: {
        Row: {
          created_at: string
          display_order: number | null
          id: string
          is_available: boolean | null
          menu_item_id: string
          name: string
          price: number
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number | null
          id?: string
          is_available?: boolean | null
          menu_item_id: string
          name: string
          price?: number
          store_id: string
        }
        Update: {
          created_at?: string
          display_order?: number | null
          id?: string
          is_available?: boolean | null
          menu_item_id?: string
          name?: string
          price?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_variants_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_variants_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      linked_stores: {
        Row: {
          id: string
          linked_at: string
          linked_store_id: string
          primary_store_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          linked_at?: string
          linked_store_id: string
          primary_store_id: string
        }
        Update: {
          id?: string
          linked_at?: string
          linked_store_id?: string
          primary_store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "linked_stores_linked_store_id_fkey"
            columns: ["linked_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "linked_stores_primary_store_id_fkey"
            columns: ["primary_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_discounts: {
        Row: {
          created_at: string
          discount_percentage: number
          id: string
          store_id: string
          updated_at: string
          visit_threshold: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_percentage: number
          id?: string
          store_id: string
          updated_at?: string
          visit_threshold: number
        }
        Update: {
          created_at?: string
          discount_percentage?: number
          id?: string
          store_id?: string
          updated_at?: string
          visit_threshold?: number
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_discounts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      medico_cash_register: {
        Row: {
          actual_cash: number | null
          card_sales: number | null
          cash_expenses: number
          cash_in: number | null
          cash_out: number | null
          cash_sales: number | null
          cashier_name: string | null
          closed_at: string | null
          closing_balance: number | null
          counter_name: string
          created_at: string
          date: string
          difference: number | null
          id: string
          notes: string | null
          online_sales: number | null
          opening_balance: number
          store_id: string
          updated_at: string
          upi_sales: number | null
        }
        ComputedFields: never
        Insert: {
          actual_cash?: number | null
          card_sales?: number | null
          cash_expenses?: number
          cash_in?: number | null
          cash_out?: number | null
          cash_sales?: number | null
          cashier_name?: string | null
          closed_at?: string | null
          closing_balance?: number | null
          counter_name?: string
          created_at?: string
          date?: string
          difference?: number | null
          id?: string
          notes?: string | null
          online_sales?: number | null
          opening_balance?: number
          store_id: string
          updated_at?: string
          upi_sales?: number | null
        }
        Update: {
          actual_cash?: number | null
          card_sales?: number | null
          cash_expenses?: number
          cash_in?: number | null
          cash_out?: number | null
          cash_sales?: number | null
          cashier_name?: string | null
          closed_at?: string | null
          closing_balance?: number | null
          counter_name?: string
          created_at?: string
          date?: string
          difference?: number | null
          id?: string
          notes?: string | null
          online_sales?: number | null
          opening_balance?: number
          store_id?: string
          updated_at?: string
          upi_sales?: number | null
        }
        Relationships: []
      }
      medico_catalog_categories: {
        Row: {
          created_at: string
          description: string | null
          display_order: number | null
          id: string
          image_url: string | null
          is_active: boolean | null
          name: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      medico_catalog_items: {
        Row: {
          allow_loose_sale: boolean
          amount_paid: number | null
          barcode: string | null
          base_unit: string | null
          batch_number: string | null
          category_id: string
          content_size_unit: string | null
          content_size_value: number | null
          cost_price: number | null
          created_at: string
          description: string | null
          display_order: number | null
          expense_id: string | null
          expiry_date: string | null
          gst_rate: number | null
          hsn_code: string | null
          id: string
          image_url: string | null
          is_available: boolean | null
          is_bestseller: boolean | null
          is_veg: boolean
          is_vegetarian: boolean | null
          manufacture_date: string | null
          manufacturer: string | null
          medicine_batches: NonNullable<Json>
          minimum_stock: number | null
          minimum_stock_unit: string | null
          name: string
          pack_options: NonNullable<Json>
          pack_unit: string | null
          packs_per_box: number | null
          payment_mode: string | null
          payment_notes: string | null
          payment_reference: string | null
          payment_status: string | null
          preparation_time: number | null
          price: number
          purchase_total: number | null
          purchase_unit: string | null
          rack_location: string | null
          receipt_date: string | null
          receipt_number: string | null
          recommended_pairing: string[] | null
          sku: string | null
          stock: number | null
          store_id: string
          tax_mode: string | null
          tax_percentage: number | null
          units_per_pack: number
          updated_at: string
          vendor_name: string | null
          vendor_type: string | null
        }
        ComputedFields: never
        Insert: {
          allow_loose_sale?: boolean
          amount_paid?: number | null
          barcode?: string | null
          base_unit?: string | null
          batch_number?: string | null
          category_id: string
          content_size_unit?: string | null
          content_size_value?: number | null
          cost_price?: number | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          expense_id?: string | null
          expiry_date?: string | null
          gst_rate?: number | null
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          is_bestseller?: boolean | null
          is_veg?: boolean
          is_vegetarian?: boolean | null
          manufacture_date?: string | null
          manufacturer?: string | null
          medicine_batches?: NonNullable<Json>
          minimum_stock?: number | null
          minimum_stock_unit?: string | null
          name: string
          pack_options?: NonNullable<Json>
          pack_unit?: string | null
          packs_per_box?: number | null
          payment_mode?: string | null
          payment_notes?: string | null
          payment_reference?: string | null
          payment_status?: string | null
          preparation_time?: number | null
          price?: number
          purchase_total?: number | null
          purchase_unit?: string | null
          rack_location?: string | null
          receipt_date?: string | null
          receipt_number?: string | null
          recommended_pairing?: string[] | null
          sku?: string | null
          stock?: number | null
          store_id: string
          tax_mode?: string | null
          tax_percentage?: number | null
          units_per_pack?: number
          updated_at?: string
          vendor_name?: string | null
          vendor_type?: string | null
        }
        Update: {
          allow_loose_sale?: boolean
          amount_paid?: number | null
          barcode?: string | null
          base_unit?: string | null
          batch_number?: string | null
          category_id?: string
          content_size_unit?: string | null
          content_size_value?: number | null
          cost_price?: number | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          expense_id?: string | null
          expiry_date?: string | null
          gst_rate?: number | null
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          is_bestseller?: boolean | null
          is_veg?: boolean
          is_vegetarian?: boolean | null
          manufacture_date?: string | null
          manufacturer?: string | null
          medicine_batches?: NonNullable<Json>
          minimum_stock?: number | null
          minimum_stock_unit?: string | null
          name?: string
          pack_options?: NonNullable<Json>
          pack_unit?: string | null
          packs_per_box?: number | null
          payment_mode?: string | null
          payment_notes?: string | null
          payment_reference?: string | null
          payment_status?: string | null
          preparation_time?: number | null
          price?: number
          purchase_total?: number | null
          purchase_unit?: string | null
          rack_location?: string | null
          receipt_date?: string | null
          receipt_number?: string | null
          recommended_pairing?: string[] | null
          sku?: string | null
          stock?: number | null
          store_id?: string
          tax_mode?: string | null
          tax_percentage?: number | null
          units_per_pack?: number
          updated_at?: string
          vendor_name?: string | null
          vendor_type?: string | null
        }
        Relationships: []
      }
      medico_customer_dues: {
        Row: {
          balance: number
          created_at: string
          customer_name: string | null
          customer_phone: string
          id: string
          last_cleared_at: string | null
          last_due_at: string | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          customer_name?: string | null
          customer_phone: string
          id?: string
          last_cleared_at?: string | null
          last_due_at?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          balance?: number
          created_at?: string
          customer_name?: string | null
          customer_phone?: string
          id?: string
          last_cleared_at?: string | null
          last_due_at?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      medico_customer_memberships: {
        Row: {
          amount_paid: number
          birth_date: string | null
          created_at: string
          customer_name: string | null
          customer_phone: string
          end_date: string | null
          id: string
          payment_status: string
          start_date: string
          store_id: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          birth_date?: string | null
          created_at?: string
          customer_name?: string | null
          customer_phone: string
          end_date?: string | null
          id?: string
          payment_status?: string
          start_date?: string
          store_id: string
          tier: string
          updated_at?: string
        }
        Update: {
          amount_paid?: number
          birth_date?: string | null
          created_at?: string
          customer_name?: string | null
          customer_phone?: string
          end_date?: string | null
          id?: string
          payment_status?: string
          start_date?: string
          store_id?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      medico_customer_wallet_transactions: {
        Row: {
          amount: number
          balance_after: number
          counter_name: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          customer_name: string | null
          customer_phone: string | null
          id: string
          note: string | null
          order_id: string | null
          order_number: string | null
          payment_method: string | null
          store_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          counter_name?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          note?: string | null
          order_id?: string | null
          order_number?: string | null
          payment_method?: string | null
          store_id: string
          type: string
        }
        Update: {
          amount?: number
          balance_after?: number
          counter_name?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          note?: string | null
          order_id?: string | null
          order_number?: string | null
          payment_method?: string | null
          store_id?: string
          type?: string
        }
        Relationships: []
      }
      medico_discount_milestones: {
        Row: {
          created_at: string
          discount_percentage: number
          id: string
          store_id: string
          threshold: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_percentage: number
          id?: string
          store_id: string
          threshold: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          discount_percentage?: number
          id?: string
          store_id?: string
          threshold?: number
          updated_at?: string
        }
        Relationships: []
      }
      medico_dues_audit_log: {
        Row: {
          action: string
          actor_counter: string | null
          amount_paid: number
          bill_total: number
          created_at: string
          customer_name: string | null
          customer_phone: string
          id: string
          new_due_amount: number
          order_id: string | null
          order_number: string | null
          payment_breakdown: Json | null
          previous_due_balance: number
          previous_dues_cleared: number
          remaining_dues_after: number
          store_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_counter?: string | null
          amount_paid?: number
          bill_total?: number
          created_at?: string
          customer_name?: string | null
          customer_phone: string
          id?: string
          new_due_amount?: number
          order_id?: string | null
          order_number?: string | null
          payment_breakdown?: Json | null
          previous_due_balance?: number
          previous_dues_cleared?: number
          remaining_dues_after?: number
          store_id: string
        }
        Update: {
          action?: string
          actor_counter?: string | null
          amount_paid?: number
          bill_total?: number
          created_at?: string
          customer_name?: string | null
          customer_phone?: string
          id?: string
          new_due_amount?: number
          order_id?: string | null
          order_number?: string | null
          payment_breakdown?: Json | null
          previous_due_balance?: number
          previous_dues_cleared?: number
          remaining_dues_after?: number
          store_id?: string
        }
        Relationships: []
      }
      medico_hero_banners: {
        Row: {
          created_at: string
          display_order: number
          id: string
          image_url: string
          is_active: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          image_url: string
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          image_url?: string
          is_active?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      medico_homepage_sections: {
        Row: {
          created_at: string
          display_order: number
          id: string
          is_visible: boolean
          section_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          is_visible?: boolean
          section_key: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          is_visible?: boolean
          section_key?: string
        }
        Relationships: []
      }
      medico_item_modifiers: {
        Row: {
          catalog_item_id: string
          created_at: string
          id: string
          is_available: boolean | null
          modifier_type: string | null
          name: string
          price: number
          store_id: string
        }
        ComputedFields: never
        Insert: {
          catalog_item_id: string
          created_at?: string
          id?: string
          is_available?: boolean | null
          modifier_type?: string | null
          name: string
          price?: number
          store_id: string
        }
        Update: {
          catalog_item_id?: string
          created_at?: string
          id?: string
          is_available?: boolean | null
          modifier_type?: string | null
          name?: string
          price?: number
          store_id?: string
        }
        Relationships: []
      }
      medico_item_variants: {
        Row: {
          catalog_item_id: string
          created_at: string
          display_order: number | null
          expiry_date: string | null
          id: string
          is_available: boolean | null
          manufacture_date: string | null
          name: string
          price: number
          store_id: string
          use_item_dates: boolean
        }
        ComputedFields: never
        Insert: {
          catalog_item_id: string
          created_at?: string
          display_order?: number | null
          expiry_date?: string | null
          id?: string
          is_available?: boolean | null
          manufacture_date?: string | null
          name: string
          price?: number
          store_id: string
          use_item_dates?: boolean
        }
        Update: {
          catalog_item_id?: string
          created_at?: string
          display_order?: number | null
          expiry_date?: string | null
          id?: string
          is_available?: boolean | null
          manufacture_date?: string | null
          name?: string
          price?: number
          store_id?: string
          use_item_dates?: boolean
        }
        Relationships: []
      }
      medico_linked_stores: {
        Row: {
          id: string
          linked_at: string
          linked_store_id: string
          primary_store_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          linked_at?: string
          linked_store_id: string
          primary_store_id: string
        }
        Update: {
          id?: string
          linked_at?: string
          linked_store_id?: string
          primary_store_id?: string
        }
        Relationships: []
      }
      medico_loyalty_discounts: {
        Row: {
          created_at: string
          discount_percentage: number
          id: string
          store_id: string
          updated_at: string
          visit_threshold: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_percentage: number
          id?: string
          store_id: string
          updated_at?: string
          visit_threshold: number
        }
        Update: {
          created_at?: string
          discount_percentage?: number
          id?: string
          store_id?: string
          updated_at?: string
          visit_threshold?: number
        }
        Relationships: []
      }
      medico_membership_plan_minimums: {
        Row: {
          min_order_value: number | null
          store_id: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          min_order_value?: number | null
          store_id: string
          tier: string
          updated_at?: string
        }
        Update: {
          min_order_value?: number | null
          store_id?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      medico_membership_plans: {
        Row: {
          birthday_discount_percentage: number
          birthday_reward: string | null
          created_at: string
          duration_months: number
          id: string
          is_enabled: boolean
          members_only_offer: string | null
          price: number
          special_discount_percentage: number
          store_id: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          birthday_discount_percentage?: number
          birthday_reward?: string | null
          created_at?: string
          duration_months?: number
          id?: string
          is_enabled?: boolean
          members_only_offer?: string | null
          price?: number
          special_discount_percentage?: number
          store_id: string
          tier: string
          updated_at?: string
        }
        Update: {
          birthday_discount_percentage?: number
          birthday_reward?: string | null
          created_at?: string
          duration_months?: number
          id?: string
          is_enabled?: boolean
          members_only_offer?: string | null
          price?: number
          special_discount_percentage?: number
          store_id?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      medico_membership_settings: {
        Row: {
          created_at: string
          id: string
          is_enabled: boolean
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      medico_order_items: {
        Row: {
          batch_allocations: Json | null
          catalog_item_id: string | null
          created_at: string
          id: string
          item_name: string
          kot_printed: boolean | null
          modifiers: Json | null
          order_id: string
          quantity: number
          special_instructions: string | null
          status: string | null
          stock_units: number | null
          total_price: number
          unit_price: number
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          batch_allocations?: Json | null
          catalog_item_id?: string | null
          created_at?: string
          id?: string
          item_name: string
          kot_printed?: boolean | null
          modifiers?: Json | null
          order_id: string
          quantity?: number
          special_instructions?: string | null
          status?: string | null
          stock_units?: number | null
          total_price: number
          unit_price: number
          variant_id?: string | null
        }
        Update: {
          batch_allocations?: Json | null
          catalog_item_id?: string | null
          created_at?: string
          id?: string
          item_name?: string
          kot_printed?: boolean | null
          modifiers?: Json | null
          order_id?: string
          quantity?: number
          special_instructions?: string | null
          status?: string | null
          stock_units?: number | null
          total_price?: number
          unit_price?: number
          variant_id?: string | null
        }
        Relationships: []
      }
      medico_orders: {
        Row: {
          amount_paid: number | null
          batch_commit: boolean
          completed_at: string | null
          counter_name: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          delivery_address: string | null
          discount_amount: number | null
          due_amount: number
          id: string
          is_online_order: boolean | null
          membership_discount: number
          membership_id: string | null
          membership_label: string | null
          membership_percent: number
          membership_tier: string | null
          milestone_discount: number
          milestone_percent: number
          online_platform: string | null
          order_number: string
          order_type: string
          packing_charge: number
          payment_method: string | null
          payment_status: string | null
          previous_dues_cleared: number
          promo_code: string | null
          promo_discount: number
          special_instructions: string | null
          stamp_reward_discount: number
          stamp_reward_label: string | null
          status: string | null
          store_id: string
          subtotal: number
          table_id: string | null
          tax_amount: number | null
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number | null
          batch_commit?: boolean
          completed_at?: string | null
          counter_name?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          delivery_address?: string | null
          discount_amount?: number | null
          due_amount?: number
          id?: string
          is_online_order?: boolean | null
          membership_discount?: number
          membership_id?: string | null
          membership_label?: string | null
          membership_percent?: number
          membership_tier?: string | null
          milestone_discount?: number
          milestone_percent?: number
          online_platform?: string | null
          order_number: string
          order_type?: string
          packing_charge?: number
          payment_method?: string | null
          payment_status?: string | null
          previous_dues_cleared?: number
          promo_code?: string | null
          promo_discount?: number
          special_instructions?: string | null
          stamp_reward_discount?: number
          stamp_reward_label?: string | null
          status?: string | null
          store_id: string
          subtotal?: number
          table_id?: string | null
          tax_amount?: number | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          amount_paid?: number | null
          batch_commit?: boolean
          completed_at?: string | null
          counter_name?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          delivery_address?: string | null
          discount_amount?: number | null
          due_amount?: number
          id?: string
          is_online_order?: boolean | null
          membership_discount?: number
          membership_id?: string | null
          membership_label?: string | null
          membership_percent?: number
          membership_tier?: string | null
          milestone_discount?: number
          milestone_percent?: number
          online_platform?: string | null
          order_number?: string
          order_type?: string
          packing_charge?: number
          payment_method?: string | null
          payment_status?: string | null
          previous_dues_cleared?: number
          promo_code?: string | null
          promo_discount?: number
          special_instructions?: string | null
          stamp_reward_discount?: number
          stamp_reward_label?: string | null
          status?: string | null
          store_id?: string
          subtotal?: number
          table_id?: string | null
          tax_amount?: number | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      medico_platform_softwares: {
        Row: {
          addon_supabase_anon_key: string | null
          addon_supabase_url: string | null
          created_at: string
          data_permissions: string[]
          default_url: string | null
          description: string | null
          display_order: number
          icon_name: string
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          updated_at: string
          webhook_enabled: boolean
          webhook_endpoint: string | null
        }
        ComputedFields: never
        Insert: {
          addon_supabase_anon_key?: string | null
          addon_supabase_url?: string | null
          created_at?: string
          data_permissions?: string[]
          default_url?: string | null
          description?: string | null
          display_order?: number
          icon_name?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          updated_at?: string
          webhook_enabled?: boolean
          webhook_endpoint?: string | null
        }
        Update: {
          addon_supabase_anon_key?: string | null
          addon_supabase_url?: string | null
          created_at?: string
          data_permissions?: string[]
          default_url?: string | null
          description?: string | null
          display_order?: number
          icon_name?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          updated_at?: string
          webhook_enabled?: boolean
          webhook_endpoint?: string | null
        }
        Relationships: []
      }
      medico_promo_codes: {
        Row: {
          code: string
          created_at: string
          description: string | null
          discount_type: string
          discount_value: number
          id: string
          is_active: boolean | null
          max_discount: number | null
          min_order_value: number | null
          store_id: string
          usage_limit: number | null
          used_count: number | null
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value: number
          id?: string
          is_active?: boolean | null
          max_discount?: number | null
          min_order_value?: number | null
          store_id: string
          usage_limit?: number | null
          used_count?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean | null
          max_discount?: number | null
          min_order_value?: number | null
          store_id?: string
          usage_limit?: number | null
          used_count?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: []
      }
      medico_stamp_settings: {
        Row: {
          created_at: string
          id: string
          is_enabled: boolean
          min_order_value: number
          reward_item_id: string | null
          reward_label: string | null
          reward_max_discount: number | null
          reward_type: string
          reward_value: number
          stamps_required: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          min_order_value?: number
          reward_item_id?: string | null
          reward_label?: string | null
          reward_max_discount?: number | null
          reward_type?: string
          reward_value?: number
          stamps_required?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          min_order_value?: number
          reward_item_id?: string | null
          reward_label?: string | null
          reward_max_discount?: number | null
          reward_type?: string
          reward_value?: number
          stamps_required?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      medico_store_addon_connections: {
        Row: {
          api_key_hash: string | null
          api_key_prefix: string
          connected_at: string
          connection_label: string | null
          created_at: string
          data_permissions: string[]
          id: string
          last_used_at: string | null
          revoked_at: string | null
          software_id: string
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          api_key_hash?: string | null
          api_key_prefix?: string
          connected_at?: string
          connection_label?: string | null
          created_at?: string
          data_permissions?: string[]
          id?: string
          last_used_at?: string | null
          revoked_at?: string | null
          software_id: string
          status?: string
          store_id: string
        }
        Update: {
          api_key_hash?: string | null
          api_key_prefix?: string
          connected_at?: string
          connection_label?: string | null
          created_at?: string
          data_permissions?: string[]
          id?: string
          last_used_at?: string | null
          revoked_at?: string | null
          software_id?: string
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medico_store_addon_connections_software_id_fkey"
            columns: ["software_id"]
            isOneToOne: false
            referencedRelation: "medico_platform_softwares"
            referencedColumns: ["id"]
          },
        ]
      }
      medico_store_counters: {
        Row: {
          can_sell_membership: boolean
          cashier_name: string | null
          counter_name: string
          created_at: string
          id: string
          is_active: boolean | null
          password: string | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          can_sell_membership?: boolean
          cashier_name?: string | null
          counter_name: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          password?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          can_sell_membership?: boolean
          cashier_name?: string | null
          counter_name?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          password?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      medico_store_round_off_settings: {
        Row: {
          enabled: boolean
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          store_id: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      medico_store_softwares: {
        Row: {
          created_at: string
          custom_name: string | null
          custom_url: string | null
          id: string
          is_active: boolean
          platform_software_id: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_name?: string | null
          custom_url?: string | null
          id?: string
          is_active?: boolean
          platform_software_id: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_name?: string | null
          custom_url?: string | null
          id?: string
          is_active?: boolean
          platform_software_id?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "medico_store_softwares_platform_software_id_fkey"
            columns: ["platform_software_id"]
            isOneToOne: false
            referencedRelation: "medico_platform_softwares"
            referencedColumns: ["id"]
          },
        ]
      }
      medico_stores: {
        Row: {
          access_code: string
          address: string | null
          bargain_price_enabled: boolean
          contact_number: string | null
          created_at: string
          currency: string | null
          currency_code: string | null
          currency_symbol: string | null
          default_bill_format: string | null
          drug_license_number: string | null
          email: string
          email_verified: boolean
          email_verified_at: string | null
          geo_fence_radius: number | null
          google_location_url: string | null
          google_review_url: string | null
          gst_number: string | null
          gst_percentage: number | null
          id: string
          kot_bill_print_delay_ms: number | null
          latitude: number | null
          logo_url: string | null
          longitude: number | null
          name: string
          owner_contact_number: string | null
          owner_email: string | null
          owner_name: string
          owner_whatsapp_number: string | null
          second_owner_contact_number: string | null
          second_owner_email: string | null
          second_owner_name: string | null
          second_owner_whatsapp_number: string | null
          slug: string | null
          status: string
          storage_mode: string
          tagline: string | null
          takeaway_packing_charge: number | null
          updated_at: string
          upi_id: string | null
          upi_name: string | null
          wallet_enabled: boolean
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          access_code?: string
          address?: string | null
          bargain_price_enabled?: boolean
          contact_number?: string | null
          created_at?: string
          currency?: string | null
          currency_code?: string | null
          currency_symbol?: string | null
          default_bill_format?: string | null
          drug_license_number?: string | null
          email?: string
          email_verified?: boolean
          email_verified_at?: string | null
          geo_fence_radius?: number | null
          google_location_url?: string | null
          google_review_url?: string | null
          gst_number?: string | null
          gst_percentage?: number | null
          id?: string
          kot_bill_print_delay_ms?: number | null
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          name: string
          owner_contact_number?: string | null
          owner_email?: string | null
          owner_name?: string
          owner_whatsapp_number?: string | null
          second_owner_contact_number?: string | null
          second_owner_email?: string | null
          second_owner_name?: string | null
          second_owner_whatsapp_number?: string | null
          slug?: string | null
          status?: string
          storage_mode?: string
          tagline?: string | null
          takeaway_packing_charge?: number | null
          updated_at?: string
          upi_id?: string | null
          upi_name?: string | null
          wallet_enabled?: boolean
          whatsapp_number?: string | null
        }
        Update: {
          access_code?: string
          address?: string | null
          bargain_price_enabled?: boolean
          contact_number?: string | null
          created_at?: string
          currency?: string | null
          currency_code?: string | null
          currency_symbol?: string | null
          default_bill_format?: string | null
          drug_license_number?: string | null
          email?: string
          email_verified?: boolean
          email_verified_at?: string | null
          geo_fence_radius?: number | null
          google_location_url?: string | null
          google_review_url?: string | null
          gst_number?: string | null
          gst_percentage?: number | null
          id?: string
          kot_bill_print_delay_ms?: number | null
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          name?: string
          owner_contact_number?: string | null
          owner_email?: string | null
          owner_name?: string
          owner_whatsapp_number?: string | null
          second_owner_contact_number?: string | null
          second_owner_email?: string | null
          second_owner_name?: string | null
          second_owner_whatsapp_number?: string | null
          slug?: string | null
          status?: string
          storage_mode?: string
          tagline?: string | null
          takeaway_packing_charge?: number | null
          updated_at?: string
          upi_id?: string | null
          upi_name?: string | null
          wallet_enabled?: boolean
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      medico_testimonials: {
        Row: {
          body: string
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          name: string
          photo_url: string | null
          sub_name: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          photo_url?: string | null
          sub_name?: string
        }
        Update: {
          body?: string
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          photo_url?: string | null
          sub_name?: string
        }
        Relationships: []
      }
      medico_trusted_showcase: {
        Row: {
          created_at: string
          display_order: number
          heading: string
          highlight: string
          id: string
          image_url: string | null
          is_active: boolean
          logo_urls: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          heading?: string
          highlight?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          logo_urls?: string[]
        }
        Update: {
          created_at?: string
          display_order?: number
          heading?: string
          highlight?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          logo_urls?: string[]
        }
        Relationships: []
      }
      membership_plans: {
        Row: {
          birthday_discount_percentage: number
          birthday_reward: string | null
          created_at: string
          duration_months: number
          id: string
          is_enabled: boolean
          members_only_offer: string | null
          price: number
          special_discount_percentage: number
          store_id: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          birthday_discount_percentage?: number
          birthday_reward?: string | null
          created_at?: string
          duration_months?: number
          id?: string
          is_enabled?: boolean
          members_only_offer?: string | null
          price?: number
          special_discount_percentage?: number
          store_id: string
          tier: string
          updated_at?: string
        }
        Update: {
          birthday_discount_percentage?: number
          birthday_reward?: string | null
          created_at?: string
          duration_months?: number
          id?: string
          is_enabled?: boolean
          members_only_offer?: string | null
          price?: number
          special_discount_percentage?: number
          store_id?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      membership_settings: {
        Row: {
          created_at: string
          id: string
          is_enabled: boolean
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      menu_categories: {
        Row: {
          created_at: string
          description: string | null
          display_order: number | null
          id: string
          image_url: string | null
          is_active: boolean | null
          name: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_categories_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          category_id: string
          cost_price: number | null
          created_at: string
          description: string | null
          display_order: number | null
          expense_id: string | null
          id: string
          image_url: string | null
          is_available: boolean | null
          is_bestseller: boolean | null
          is_veg: boolean
          is_vegetarian: boolean | null
          name: string
          preparation_time: number | null
          price: number
          recommended_pairing: string[] | null
          stock: number | null
          store_id: string
          tax_percentage: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          cost_price?: number | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          expense_id?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          is_bestseller?: boolean | null
          is_veg?: boolean
          is_vegetarian?: boolean | null
          name: string
          preparation_time?: number | null
          price?: number
          recommended_pairing?: string[] | null
          stock?: number | null
          store_id: string
          tax_percentage?: number | null
          updated_at?: string
        }
        Update: {
          category_id?: string
          cost_price?: number | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          expense_id?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          is_bestseller?: boolean | null
          is_veg?: boolean
          is_vegetarian?: boolean | null
          name?: string
          preparation_time?: number | null
          price?: number
          recommended_pairing?: string[] | null
          stock?: number | null
          store_id?: string
          tax_percentage?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      menufy_dashboard_banners: {
        Row: {
          created_at: string
          display_order: number
          id: string
          image_url: string
          is_active: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          image_url: string
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          image_url?: string
          is_active?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      menufy_expenses: {
        Row: {
          amount: number
          bill_number: string | null
          category: string | null
          created_at: string
          description: string | null
          expense_date: string
          expense_type: string
          gst_rate: number
          has_gst_bill: boolean
          id: string
          item_id: string | null
          item_name: string | null
          notes: string | null
          occurred_at: string
          payment_method: string | null
          quantity: number
          receipt_url: string | null
          source_software: string
          store_id: string
          total_cost: number
          unit_cost: number
          updated_at: string
          vendor_code: string | null
          vendor_id: string | null
          vendor_name: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          bill_number?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          expense_date?: string
          expense_type?: string
          gst_rate?: number
          has_gst_bill?: boolean
          id?: string
          item_id?: string | null
          item_name?: string | null
          notes?: string | null
          occurred_at?: string
          payment_method?: string | null
          quantity?: number
          receipt_url?: string | null
          source_software?: string
          store_id: string
          total_cost?: number
          unit_cost?: number
          updated_at?: string
          vendor_code?: string | null
          vendor_id?: string | null
          vendor_name?: string | null
        }
        Update: {
          amount?: number
          bill_number?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          expense_date?: string
          expense_type?: string
          gst_rate?: number
          has_gst_bill?: boolean
          id?: string
          item_id?: string | null
          item_name?: string | null
          notes?: string | null
          occurred_at?: string
          payment_method?: string | null
          quantity?: number
          receipt_url?: string | null
          source_software?: string
          store_id?: string
          total_cost?: number
          unit_cost?: number
          updated_at?: string
          vendor_code?: string | null
          vendor_id?: string | null
          vendor_name?: string | null
        }
        Relationships: []
      }
      menufy_pending_store_payments: {
        Row: {
          amount: number
          created_at: string
          created_store_id: string | null
          currency: string
          id: string
          paid_at: string | null
          payment_id: string | null
          razorpay_order_id: string | null
          razorpay_payment_link_id: string | null
          razorpay_payment_link_url: string | null
          razorpay_short_url: string | null
          signup_data: NonNullable<Json>
          status: string
          store_email: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_store_id?: string | null
          currency?: string
          id?: string
          paid_at?: string | null
          payment_id?: string | null
          razorpay_order_id?: string | null
          razorpay_payment_link_id?: string | null
          razorpay_payment_link_url?: string | null
          razorpay_short_url?: string | null
          signup_data: NonNullable<Json>
          status?: string
          store_email: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_store_id?: string | null
          currency?: string
          id?: string
          paid_at?: string | null
          payment_id?: string | null
          razorpay_order_id?: string | null
          razorpay_payment_link_id?: string | null
          razorpay_payment_link_url?: string | null
          razorpay_short_url?: string | null
          signup_data?: NonNullable<Json>
          status?: string
          store_email?: string
          updated_at?: string
        }
        Relationships: []
      }
      occasion_menu_items: {
        Row: {
          created_at: string
          display_order: number | null
          id: string
          menu_item_id: string
          occasion_menu_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number | null
          id?: string
          menu_item_id: string
          occasion_menu_id: string
        }
        Update: {
          created_at?: string
          display_order?: number | null
          id?: string
          menu_item_id?: string
          occasion_menu_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "occasion_menu_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "occasion_menu_items_occasion_menu_id_fkey"
            columns: ["occasion_menu_id"]
            isOneToOne: false
            referencedRelation: "occasion_menus"
            referencedColumns: ["id"]
          },
        ]
      }
      occasion_menus: {
        Row: {
          background_color: string | null
          created_at: string
          description: string | null
          display_order: number | null
          icon: string | null
          id: string
          is_active: boolean | null
          name: string
          store_id: string
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          background_color?: string | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          store_id: string
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          background_color?: string | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          store_id?: string
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "occasion_menus_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          item_name: string
          kot_printed: boolean | null
          menu_item_id: string | null
          modifiers: Json | null
          order_id: string
          quantity: number
          special_instructions: string | null
          status: string | null
          total_price: number
          unit_price: number
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_name: string
          kot_printed?: boolean | null
          menu_item_id?: string | null
          modifiers?: Json | null
          order_id: string
          quantity?: number
          special_instructions?: string | null
          status?: string | null
          total_price: number
          unit_price: number
          variant_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          item_name?: string
          kot_printed?: boolean | null
          menu_item_id?: string | null
          modifiers?: Json | null
          order_id?: string
          quantity?: number
          special_instructions?: string | null
          status?: string | null
          total_price?: number
          unit_price?: number
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "item_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          completed_at: string | null
          counter_name: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          delivery_address: string | null
          discount_amount: number | null
          id: string
          is_online_order: boolean | null
          membership_discount: number
          membership_id: string | null
          membership_label: string | null
          membership_percent: number
          membership_tier: string | null
          milestone_discount: number
          milestone_percent: number
          online_platform: string | null
          order_number: string
          order_type: string
          packing_charge: number
          payment_method: string | null
          payment_status: string | null
          promo_code: string | null
          promo_discount: number
          special_instructions: string | null
          stamp_reward_discount: number
          stamp_reward_label: string | null
          status: string | null
          store_id: string
          subtotal: number
          table_id: string | null
          tax_amount: number | null
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          counter_name?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          delivery_address?: string | null
          discount_amount?: number | null
          id?: string
          is_online_order?: boolean | null
          membership_discount?: number
          membership_id?: string | null
          membership_label?: string | null
          membership_percent?: number
          membership_tier?: string | null
          milestone_discount?: number
          milestone_percent?: number
          online_platform?: string | null
          order_number: string
          order_type?: string
          packing_charge?: number
          payment_method?: string | null
          payment_status?: string | null
          promo_code?: string | null
          promo_discount?: number
          special_instructions?: string | null
          stamp_reward_discount?: number
          stamp_reward_label?: string | null
          status?: string | null
          store_id: string
          subtotal?: number
          table_id?: string | null
          tax_amount?: number | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          counter_name?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          delivery_address?: string | null
          discount_amount?: number | null
          id?: string
          is_online_order?: boolean | null
          membership_discount?: number
          membership_id?: string | null
          membership_label?: string | null
          membership_percent?: number
          membership_tier?: string | null
          milestone_discount?: number
          milestone_percent?: number
          online_platform?: string | null
          order_number?: string
          order_type?: string
          packing_charge?: number
          payment_method?: string | null
          payment_status?: string | null
          promo_code?: string | null
          promo_discount?: number
          special_instructions?: string | null
          stamp_reward_discount?: number
          stamp_reward_label?: string | null
          status?: string | null
          store_id?: string
          subtotal?: number
          table_id?: string | null
          tax_amount?: number | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "cafe_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_softwares: {
        Row: {
          addon_supabase_anon_key: string | null
          addon_supabase_url: string | null
          created_at: string
          data_permissions: string[]
          default_url: string | null
          description: string | null
          display_order: number
          icon_name: string
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          updated_at: string
          webhook_enabled: boolean
          webhook_endpoint: string | null
        }
        ComputedFields: never
        Insert: {
          addon_supabase_anon_key?: string | null
          addon_supabase_url?: string | null
          created_at?: string
          data_permissions?: string[]
          default_url?: string | null
          description?: string | null
          display_order?: number
          icon_name?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          updated_at?: string
          webhook_enabled?: boolean
          webhook_endpoint?: string | null
        }
        Update: {
          addon_supabase_anon_key?: string | null
          addon_supabase_url?: string | null
          created_at?: string
          data_permissions?: string[]
          default_url?: string | null
          description?: string | null
          display_order?: number
          icon_name?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          updated_at?: string
          webhook_enabled?: boolean
          webhook_endpoint?: string | null
        }
        Relationships: []
      }
      promo_codes: {
        Row: {
          code: string
          created_at: string
          description: string | null
          discount_type: string
          discount_value: number
          id: string
          is_active: boolean | null
          max_discount: number | null
          min_order_value: number | null
          store_id: string
          usage_limit: number | null
          used_count: number | null
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value: number
          id?: string
          is_active?: boolean | null
          max_discount?: number | null
          min_order_value?: number | null
          store_id: string
          usage_limit?: number | null
          used_count?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean | null
          max_discount?: number | null
          min_order_value?: number | null
          store_id?: string
          usage_limit?: number | null
          used_count?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promo_codes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_promo_codes: {
        Row: {
          applicable_plan_ids: string[] | null
          applies_to: string
          code: string
          created_at: string
          description: string | null
          discount_type: string
          discount_value: number
          id: string
          is_active: boolean | null
          max_discount: number | null
          min_order_value: number | null
          updated_at: string
          usage_limit: number | null
          used_count: number | null
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          applicable_plan_ids?: string[] | null
          applies_to?: string
          code: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean | null
          max_discount?: number | null
          min_order_value?: number | null
          updated_at?: string
          usage_limit?: number | null
          used_count?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          applicable_plan_ids?: string[] | null
          applies_to?: string
          code?: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean | null
          max_discount?: number | null
          min_order_value?: number | null
          updated_at?: string
          usage_limit?: number | null
          used_count?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: []
      }
      stamp_credit_log: {
        Row: {
          credited_at: string
          customer_phone: string
          id: string
          order_id: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          credited_at?: string
          customer_phone: string
          id?: string
          order_id: string
          store_id: string
        }
        Update: {
          credited_at?: string
          customer_phone?: string
          id?: string
          order_id?: string
          store_id?: string
        }
        Relationships: []
      }
      stamp_reminder_logs: {
        Row: {
          channel: string
          created_at: string
          customer_name: string | null
          customer_phone: string
          id: string
          message_preview: string | null
          sent_at: string
          stamps_at_send: number | null
          stamps_required: number | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          customer_name?: string | null
          customer_phone: string
          id?: string
          message_preview?: string | null
          sent_at?: string
          stamps_at_send?: number | null
          stamps_required?: number | null
          store_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          customer_name?: string | null
          customer_phone?: string
          id?: string
          message_preview?: string | null
          sent_at?: string
          stamps_at_send?: number | null
          stamps_required?: number | null
          store_id?: string
        }
        Relationships: []
      }
      stamp_revert_log: {
        Row: {
          customer_phone: string
          id: string
          order_id: string
          reverted_at: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          customer_phone: string
          id?: string
          order_id: string
          reverted_at?: string
          store_id: string
        }
        Update: {
          customer_phone?: string
          id?: string
          order_id?: string
          reverted_at?: string
          store_id?: string
        }
        Relationships: []
      }
      stamp_settings: {
        Row: {
          created_at: string
          id: string
          is_enabled: boolean
          min_order_value: number
          reward_item_id: string | null
          reward_label: string | null
          reward_max_discount: number | null
          reward_type: string
          reward_value: number
          stamps_required: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          min_order_value?: number
          reward_item_id?: string | null
          reward_label?: string | null
          reward_max_discount?: number | null
          reward_type?: string
          reward_value?: number
          stamps_required?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          min_order_value?: number
          reward_item_id?: string | null
          reward_label?: string | null
          reward_max_discount?: number | null
          reward_type?: string
          reward_value?: number
          stamps_required?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_addon_connections: {
        Row: {
          api_key_hash: string
          api_key_prefix: string
          connected_at: string
          connection_label: string | null
          created_at: string
          data_permissions: string[]
          id: string
          inbound_key_hash: string | null
          inbound_key_prefix: string | null
          inbound_last_used_at: string | null
          inbound_permissions: string[]
          last_used_at: string | null
          revoked_at: string | null
          software_id: string
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key_hash: string
          api_key_prefix: string
          connected_at?: string
          connection_label?: string | null
          created_at?: string
          data_permissions?: string[]
          id?: string
          inbound_key_hash?: string | null
          inbound_key_prefix?: string | null
          inbound_last_used_at?: string | null
          inbound_permissions?: string[]
          last_used_at?: string | null
          revoked_at?: string | null
          software_id: string
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          api_key_hash?: string
          api_key_prefix?: string
          connected_at?: string
          connection_label?: string | null
          created_at?: string
          data_permissions?: string[]
          id?: string
          inbound_key_hash?: string | null
          inbound_key_prefix?: string | null
          inbound_last_used_at?: string | null
          inbound_permissions?: string[]
          last_used_at?: string | null
          revoked_at?: string | null
          software_id?: string
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_addon_subscriptions: {
        Row: {
          addon_key: string
          addon_plan_id: string | null
          amount: number
          created_at: string
          end_date: string | null
          id: string
          payment_status: string
          start_date: string
          store_id: string
          updated_at: string
          upi_transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          addon_key: string
          addon_plan_id?: string | null
          amount?: number
          created_at?: string
          end_date?: string | null
          id?: string
          payment_status?: string
          start_date?: string
          store_id: string
          updated_at?: string
          upi_transaction_id?: string | null
        }
        Update: {
          addon_key?: string
          addon_plan_id?: string | null
          amount?: number
          created_at?: string
          end_date?: string | null
          id?: string
          payment_status?: string
          start_date?: string
          store_id?: string
          updated_at?: string
          upi_transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_addon_subscriptions_addon_plan_id_fkey"
            columns: ["addon_plan_id"]
            isOneToOne: false
            referencedRelation: "addon_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      store_admin_otp: {
        Row: {
          attempts: number
          created_at: string
          email: string
          expires_at: string
          id: string
          otp_code: string
          store_id: string | null
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          otp_code: string
          store_id?: string | null
          verified?: boolean
        }
        Update: {
          attempts?: number
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          otp_code?: string
          store_id?: string | null
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "store_admin_otp_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_counters: {
        Row: {
          can_sell_membership: boolean
          cashier_name: string | null
          counter_name: string
          created_at: string
          id: string
          is_active: boolean | null
          password: string | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          can_sell_membership?: boolean
          cashier_name?: string | null
          counter_name: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          password?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          can_sell_membership?: boolean
          cashier_name?: string | null
          counter_name?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          password?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_counters_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_registration_requests: {
        Row: {
          address: string | null
          admin_notes: string | null
          created_at: string
          created_store_id: string | null
          id: string
          owner_contact_number: string | null
          owner_email: string
          owner_name: string
          owner_phone: string | null
          owner_whatsapp_number: string | null
          payment_status: string
          registration_fee: number
          reviewed_at: string | null
          second_owner_contact_number: string | null
          second_owner_email: string | null
          second_owner_name: string | null
          second_owner_whatsapp_number: string | null
          status: string
          store_contact_number: string | null
          store_email: string | null
          store_name: string
          store_whatsapp_number: string | null
          upi_transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_notes?: string | null
          created_at?: string
          created_store_id?: string | null
          id?: string
          owner_contact_number?: string | null
          owner_email: string
          owner_name: string
          owner_phone?: string | null
          owner_whatsapp_number?: string | null
          payment_status?: string
          registration_fee?: number
          reviewed_at?: string | null
          second_owner_contact_number?: string | null
          second_owner_email?: string | null
          second_owner_name?: string | null
          second_owner_whatsapp_number?: string | null
          status?: string
          store_contact_number?: string | null
          store_email?: string | null
          store_name: string
          store_whatsapp_number?: string | null
          upi_transaction_id?: string | null
        }
        Update: {
          address?: string | null
          admin_notes?: string | null
          created_at?: string
          created_store_id?: string | null
          id?: string
          owner_contact_number?: string | null
          owner_email?: string
          owner_name?: string
          owner_phone?: string | null
          owner_whatsapp_number?: string | null
          payment_status?: string
          registration_fee?: number
          reviewed_at?: string | null
          second_owner_contact_number?: string | null
          second_owner_email?: string | null
          second_owner_name?: string | null
          second_owner_whatsapp_number?: string | null
          status?: string
          store_contact_number?: string | null
          store_email?: string | null
          store_name?: string
          store_whatsapp_number?: string | null
          upi_transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_registration_requests_created_store_id_fkey"
            columns: ["created_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_signup_gate_settings: {
        Row: {
          id: string
          password: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          password?: string
          updated_at?: string
        }
        Update: {
          id?: string
          password?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_softwares: {
        Row: {
          created_at: string
          custom_name: string | null
          custom_url: string | null
          id: string
          is_active: boolean
          platform_software_id: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_name?: string | null
          custom_url?: string | null
          id?: string
          is_active?: boolean
          platform_software_id: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_name?: string | null
          custom_url?: string | null
          id?: string
          is_active?: boolean
          platform_software_id?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_softwares_platform_software_id_fkey"
            columns: ["platform_software_id"]
            isOneToOne: false
            referencedRelation: "platform_softwares"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_softwares_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_subscriptions: {
        Row: {
          amount: number
          created_at: string
          end_date: string | null
          id: string
          install_id: string | null
          payment_status: string
          plan_type: string
          start_date: string
          store_id: string
          updated_at: string
          upi_transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          end_date?: string | null
          id?: string
          install_id?: string | null
          payment_status?: string
          plan_type: string
          start_date?: string
          store_id: string
          updated_at?: string
          upi_transaction_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          end_date?: string | null
          id?: string
          install_id?: string | null
          payment_status?: string
          plan_type?: string
          start_date?: string
          store_id?: string
          updated_at?: string
          upi_transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_subscriptions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          access_code: string
          address: string | null
          admin_face_data: string | null
          admin_password: string | null
          business_day_reset_time: string
          business_whatsapp_number: string | null
          cash_counters_enabled: boolean | null
          contact_number: string | null
          country_code: string | null
          country_name: string | null
          created_at: string
          created_via: string
          currency: string | null
          currency_code: string | null
          currency_symbol: string | null
          customer_link_password: string | null
          default_bill_format: string | null
          email: string
          email_verified: boolean
          email_verified_at: string | null
          geo_fence_radius: number | null
          google_location_url: string | null
          google_review_url: string | null
          gst_percentage: number | null
          id: string
          inventory_link_password: string | null
          kitchen_display_enabled: boolean | null
          kitchen_link_password: string | null
          latitude: number | null
          logo_url: string | null
          longitude: number | null
          menu_access_radius: number | null
          menu_access_type: string | null
          menu_bg_color: string | null
          menu_card_color: string | null
          menu_close_time: string | null
          menu_colors_swapped: boolean | null
          menu_link_password: string | null
          menu_logo_url: string | null
          menu_open_time: string | null
          menu_primary_color: string | null
          menu_text_color: string | null
          menu_theme: string | null
          name: string
          orders_link_password: string | null
          other_platform_api_key: string | null
          other_platform_name: string | null
          owner_contact_number: string | null
          owner_email: string | null
          owner_name: string
          owner_whatsapp_number: string | null
          require_customer_details: boolean | null
          reservation_link_password: string | null
          second_owner_contact_number: string | null
          second_owner_email: string | null
          second_owner_name: string | null
          second_owner_whatsapp_number: string | null
          slug: string | null
          status: string
          storage_mode: string
          swiggy_api_key: string | null
          tagline: string | null
          takeaway_packing_charge: number | null
          updated_at: string
          upi_id: string | null
          upi_name: string | null
          whatsapp_bill_enabled: boolean | null
          whatsapp_number: string | null
          wifi_network_name: string | null
          zomato_api_key: string | null
        }
        ComputedFields: never
        Insert: {
          access_code: string
          address?: string | null
          admin_face_data?: string | null
          admin_password?: string | null
          business_day_reset_time?: string
          business_whatsapp_number?: string | null
          cash_counters_enabled?: boolean | null
          contact_number?: string | null
          country_code?: string | null
          country_name?: string | null
          created_at?: string
          created_via?: string
          currency?: string | null
          currency_code?: string | null
          currency_symbol?: string | null
          customer_link_password?: string | null
          default_bill_format?: string | null
          email: string
          email_verified?: boolean
          email_verified_at?: string | null
          geo_fence_radius?: number | null
          google_location_url?: string | null
          google_review_url?: string | null
          gst_percentage?: number | null
          id?: string
          inventory_link_password?: string | null
          kitchen_display_enabled?: boolean | null
          kitchen_link_password?: string | null
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          menu_access_radius?: number | null
          menu_access_type?: string | null
          menu_bg_color?: string | null
          menu_card_color?: string | null
          menu_close_time?: string | null
          menu_colors_swapped?: boolean | null
          menu_link_password?: string | null
          menu_logo_url?: string | null
          menu_open_time?: string | null
          menu_primary_color?: string | null
          menu_text_color?: string | null
          menu_theme?: string | null
          name: string
          orders_link_password?: string | null
          other_platform_api_key?: string | null
          other_platform_name?: string | null
          owner_contact_number?: string | null
          owner_email?: string | null
          owner_name: string
          owner_whatsapp_number?: string | null
          require_customer_details?: boolean | null
          reservation_link_password?: string | null
          second_owner_contact_number?: string | null
          second_owner_email?: string | null
          second_owner_name?: string | null
          second_owner_whatsapp_number?: string | null
          slug?: string | null
          status?: string
          storage_mode?: string
          swiggy_api_key?: string | null
          tagline?: string | null
          takeaway_packing_charge?: number | null
          updated_at?: string
          upi_id?: string | null
          upi_name?: string | null
          whatsapp_bill_enabled?: boolean | null
          whatsapp_number?: string | null
          wifi_network_name?: string | null
          zomato_api_key?: string | null
        }
        Update: {
          access_code?: string
          address?: string | null
          admin_face_data?: string | null
          admin_password?: string | null
          business_day_reset_time?: string
          business_whatsapp_number?: string | null
          cash_counters_enabled?: boolean | null
          contact_number?: string | null
          country_code?: string | null
          country_name?: string | null
          created_at?: string
          created_via?: string
          currency?: string | null
          currency_code?: string | null
          currency_symbol?: string | null
          customer_link_password?: string | null
          default_bill_format?: string | null
          email?: string
          email_verified?: boolean
          email_verified_at?: string | null
          geo_fence_radius?: number | null
          google_location_url?: string | null
          google_review_url?: string | null
          gst_percentage?: number | null
          id?: string
          inventory_link_password?: string | null
          kitchen_display_enabled?: boolean | null
          kitchen_link_password?: string | null
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          menu_access_radius?: number | null
          menu_access_type?: string | null
          menu_bg_color?: string | null
          menu_card_color?: string | null
          menu_close_time?: string | null
          menu_colors_swapped?: boolean | null
          menu_link_password?: string | null
          menu_logo_url?: string | null
          menu_open_time?: string | null
          menu_primary_color?: string | null
          menu_text_color?: string | null
          menu_theme?: string | null
          name?: string
          orders_link_password?: string | null
          other_platform_api_key?: string | null
          other_platform_name?: string | null
          owner_contact_number?: string | null
          owner_email?: string | null
          owner_name?: string
          owner_whatsapp_number?: string | null
          require_customer_details?: boolean | null
          reservation_link_password?: string | null
          second_owner_contact_number?: string | null
          second_owner_email?: string | null
          second_owner_name?: string | null
          second_owner_whatsapp_number?: string | null
          slug?: string | null
          status?: string
          storage_mode?: string
          swiggy_api_key?: string | null
          tagline?: string | null
          takeaway_packing_charge?: number | null
          updated_at?: string
          upi_id?: string | null
          upi_name?: string | null
          whatsapp_bill_enabled?: boolean | null
          whatsapp_number?: string | null
          wifi_network_name?: string | null
          zomato_api_key?: string | null
        }
        Relationships: []
      }
      subscription_payments: {
        Row: {
          amount: number
          created_at: string
          duration_months: number
          id: string
          plan_key: string
          razorpay_order_id: string
          razorpay_payment_id: string
          razorpay_signature: string
          store_id: string
          subscription_end: string
          subscription_start: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          duration_months: number
          id?: string
          plan_key: string
          razorpay_order_id: string
          razorpay_payment_id: string
          razorpay_signature: string
          store_id: string
          subscription_end: string
          subscription_start: string
        }
        Update: {
          amount?: number
          created_at?: string
          duration_months?: number
          id?: string
          plan_key?: string
          razorpay_order_id?: string
          razorpay_payment_id?: string
          razorpay_signature?: string
          store_id?: string
          subscription_end?: string
          subscription_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "medico_stores"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string
          description: string | null
          duration_months: number
          id: string
          is_active: boolean | null
          name: string
          plan_key: string
          plan_tier: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration_months: number
          id?: string
          is_active?: boolean | null
          name: string
          plan_key: string
          plan_tier?: string
          price?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_months?: number
          id?: string
          is_active?: boolean | null
          name?: string
          plan_key?: string
          plan_tier?: string
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          assigned_executive_id: string | null
          assigned_manager_access_id: string | null
          branch_id: string | null
          created_at: string
          description: string
          id: string
          image_url: string | null
          last_replied_by_manager_access_id: string | null
          priority: string
          resolved_by_manager_access_id: string | null
          status: string
          store_id: string
          store_name: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_executive_id?: string | null
          assigned_manager_access_id?: string | null
          branch_id?: string | null
          created_at?: string
          description: string
          id?: string
          image_url?: string | null
          last_replied_by_manager_access_id?: string | null
          priority?: string
          resolved_by_manager_access_id?: string | null
          status?: string
          store_id: string
          store_name: string
          subject: string
          updated_at?: string
        }
        Update: {
          assigned_executive_id?: string | null
          assigned_manager_access_id?: string | null
          branch_id?: string | null
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          last_replied_by_manager_access_id?: string | null
          priority?: string
          resolved_by_manager_access_id?: string | null
          status?: string
          store_id?: string
          store_name?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      supported_countries: {
        Row: {
          country_code: string
          country_name: string
          created_at: string | null
          currency_code: string
          currency_name: string
          currency_symbol: string
          final_plan_price: number | null
          id: string
          is_active: boolean | null
          price_step_down_percentage: number | null
          price_step_up_percentage: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          country_code: string
          country_name: string
          created_at?: string | null
          currency_code: string
          currency_name: string
          currency_symbol: string
          final_plan_price?: number | null
          id?: string
          is_active?: boolean | null
          price_step_down_percentage?: number | null
          price_step_up_percentage?: number | null
          updated_at?: string | null
        }
        Update: {
          country_code?: string
          country_name?: string
          created_at?: string | null
          currency_code?: string
          currency_name?: string
          currency_symbol?: string
          final_plan_price?: number | null
          id?: string
          is_active?: boolean | null
          price_step_down_percentage?: number | null
          price_step_up_percentage?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      table_reservations: {
        Row: {
          created_at: string
          customer_name: string
          customer_phone: string | null
          duration_minutes: number | null
          id: string
          notes: string | null
          party_size: number
          reservation_date: string
          reservation_time: string
          status: string | null
          store_id: string
          table_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name: string
          customer_phone?: string | null
          duration_minutes?: number | null
          id?: string
          notes?: string | null
          party_size: number
          reservation_date: string
          reservation_time: string
          status?: string | null
          store_id: string
          table_id: string
        }
        Update: {
          created_at?: string
          customer_name?: string
          customer_phone?: string | null
          duration_minutes?: number | null
          id?: string
          notes?: string | null
          party_size?: number
          reservation_date?: string
          reservation_time?: string
          status?: string | null
          store_id?: string
          table_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_reservations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_reservations_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "cafe_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_replies: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          is_admin_reply: boolean
          manager_access_id: string | null
          message: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_admin_reply?: boolean
          manager_access_id?: string | null
          message: string
          ticket_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_admin_reply?: boolean
          manager_access_id?: string | null
          message?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_replies_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_logs: {
        Row: {
          attempt: number
          connection_id: string | null
          created_at: string
          delivered_at: string | null
          endpoint: string
          error: string | null
          event: string
          id: string
          request_payload: Json | null
          response_body: string | null
          response_status: number | null
          software_id: string | null
          store_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          connection_id?: string | null
          created_at?: string
          delivered_at?: string | null
          endpoint: string
          error?: string | null
          event: string
          id?: string
          request_payload?: Json | null
          response_body?: string | null
          response_status?: number | null
          software_id?: string | null
          store_id?: string | null
        }
        Update: {
          attempt?: number
          connection_id?: string | null
          created_at?: string
          delivered_at?: string | null
          endpoint?: string
          error?: string | null
          event?: string
          id?: string
          request_payload?: Json | null
          response_body?: string | null
          response_status?: number | null
          software_id?: string | null
          store_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_wallet_transaction: {
        Args: {
          _amount: number
          _created_by?: string
          _customer_id: string
          _note?: string
          _order_id?: string
          _payment_method?: string
          _type: string
        }
        Returns: Json
      }
      credit_customer_stamp: {
        Args: {
          _customer_name?: string
          _customer_phone: string
          _order_id: string
          _stamps_required?: number
          _store_id: string
        }
        Returns: Json
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      generate_store_access_code: {
        Args: { _store_name: string }
        Returns: string
      }
      lookup_barcode_catalog: { Args: { _barcode: string }; Returns: string }
      medico_get_membership_plan_minimums: {
        Args: { _store_id: string }
        Returns: {
          min_order_value: number
          tier: string
        }[]
      }
      medico_get_store_round_off: {
        Args: { _store_id: string }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      record_subscription_payment: {
        Args: {
          p_amount: number
          p_duration_months: number
          p_plan_key: string
          p_razorpay_order_id: string
          p_razorpay_payment_id: string
          p_razorpay_signature: string
          p_store_id: string
        }
        Returns: string
      }
      revert_customer_stamp:
        | {
            Args: { _customer_phone: string; _store_id: string }
            Returns: Json
          }
        | {
            Args: {
              _customer_phone: string
              _order_id?: string
              _store_id: string
            }
            Returns: Json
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
