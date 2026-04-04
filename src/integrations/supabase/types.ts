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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      assignment_distribution_state: {
        Row: {
          entity_type: string
          last_assigned_branch_index: number
          updated_at: string
        }
        Insert: {
          entity_type: string
          last_assigned_branch_index?: number
          updated_at?: string
        }
        Update: {
          entity_type?: string
          last_assigned_branch_index?: number
          updated_at?: string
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
          order_number: string
          order_total: number
          packing_charge: number | null
          payment_method: string | null
          store_address: string | null
          store_id: string
          store_name: string
          store_phone: string | null
          store_slug: string
          subtotal: number | null
        }
        Insert: {
          created_at?: string
          customer_name: string
          customer_phone: string
          discount_amount?: number | null
          gst_amount?: number | null
          id?: string
          items?: Json | null
          logo_url?: string | null
          order_number: string
          order_total: number
          packing_charge?: number | null
          payment_method?: string | null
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
          order_number?: string
          order_total?: number
          packing_charge?: number | null
          payment_method?: string | null
          store_address?: string | null
          store_id?: string
          store_name?: string
          store_phone?: string | null
          store_slug?: string
          subtotal?: number | null
        }
        Relationships: []
      }
      branch_executives: {
        Row: {
          access_code: string
          access_password: string
          branch_id: string | null
          created_at: string
          id: string
          is_enabled: boolean
          name: string
          parent_manager_access_id: string | null
          updated_at: string
        }
        Insert: {
          access_code: string
          access_password: string
          branch_id?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          name: string
          parent_manager_access_id?: string | null
          updated_at?: string
        }
        Update: {
          access_code?: string
          access_password?: string
          branch_id?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          name?: string
          parent_manager_access_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branch_executives_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "branch_executives_parent_manager_access_id_fkey"
            columns: ["parent_manager_access_id"]
            isOneToOne: false
            referencedRelation: "manager_external_accesses"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          access_code: string
          created_at: string
          description: string | null
          external_access_enabled: boolean
          external_access_password: string | null
          id: string
          manager_name: string | null
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          access_code: string
          created_at?: string
          description?: string | null
          external_access_enabled?: boolean
          external_access_password?: string | null
          id?: string
          manager_name?: string | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          access_code?: string
          created_at?: string
          description?: string | null
          external_access_enabled?: boolean
          external_access_password?: string | null
          id?: string
          manager_name?: string | null
          name?: string
          slug?: string
          updated_at?: string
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
      connected_products: {
        Row: {
          api_key: string
          brand_color: string | null
          created_at: string
          dashboard_url: string | null
          description: string | null
          headadmin_supabase_url: string | null
          id: string
          is_active: boolean
          last_sync_at: string | null
          product_name: string
          product_slug: string
          total_analytics_synced: number
          total_leads_synced: number
          total_plans_synced: number
          total_promo_codes_synced: number
          total_store_directory_synced: number
          total_stores_synced: number
          total_subscriptions_synced: number
          total_tickets_synced: number
          total_transactions_synced: number
          updated_at: string
          webhook_url: string | null
        }
        Insert: {
          api_key: string
          brand_color?: string | null
          created_at?: string
          dashboard_url?: string | null
          description?: string | null
          headadmin_supabase_url?: string | null
          id?: string
          is_active?: boolean
          last_sync_at?: string | null
          product_name: string
          product_slug: string
          total_analytics_synced?: number
          total_leads_synced?: number
          total_plans_synced?: number
          total_promo_codes_synced?: number
          total_store_directory_synced?: number
          total_stores_synced?: number
          total_subscriptions_synced?: number
          total_tickets_synced?: number
          total_transactions_synced?: number
          updated_at?: string
          webhook_url?: string | null
        }
        Update: {
          api_key?: string
          brand_color?: string | null
          created_at?: string
          dashboard_url?: string | null
          description?: string | null
          headadmin_supabase_url?: string | null
          id?: string
          is_active?: boolean
          last_sync_at?: string | null
          product_name?: string
          product_slug?: string
          total_analytics_synced?: number
          total_leads_synced?: number
          total_plans_synced?: number
          total_promo_codes_synced?: number
          total_store_directory_synced?: number
          total_stores_synced?: number
          total_subscriptions_synced?: number
          total_tickets_synced?: number
          total_transactions_synced?: number
          updated_at?: string
          webhook_url?: string | null
        }
        Relationships: []
      }
      contact_queries: {
        Row: {
          assigned_executive_id: string | null
          assigned_manager_access_id: string | null
          branch_id: string | null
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
        Insert: {
          assigned_executive_id?: string | null
          assigned_manager_access_id?: string | null
          branch_id?: string | null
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
          assigned_executive_id?: string | null
          assigned_manager_access_id?: string | null
          branch_id?: string | null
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
        Relationships: [
          {
            foreignKeyName: "contact_queries_assigned_executive_id_fkey"
            columns: ["assigned_executive_id"]
            isOneToOne: false
            referencedRelation: "branch_executives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_queries_assigned_manager_access_id_fkey"
            columns: ["assigned_manager_access_id"]
            isOneToOne: false
            referencedRelation: "manager_external_accesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_queries_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_query_comments: {
        Row: {
          comment_text: string
          created_at: string
          id: string
          query_id: string
        }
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
        }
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
      executive_assignment_distribution_state: {
        Row: {
          last_assigned_executive_index: number
          manager_access_id: string
          updated_at: string
        }
        Insert: {
          last_assigned_executive_index?: number
          manager_access_id: string
          updated_at?: string
        }
        Update: {
          last_assigned_executive_index?: number
          manager_access_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "executive_assignment_distribution_state_manager_access_id_fkey"
            columns: ["manager_access_id"]
            isOneToOne: true
            referencedRelation: "manager_external_accesses"
            referencedColumns: ["id"]
          },
        ]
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
      head_admin_settings: {
        Row: {
          access_code: string
          admin_name: string | null
          created_at: string
          id: string
          password: string
          updated_at: string
        }
        Insert: {
          access_code?: string
          admin_name?: string | null
          created_at?: string
          id?: string
          password?: string
          updated_at?: string
        }
        Update: {
          access_code?: string
          admin_name?: string | null
          created_at?: string
          id?: string
          password?: string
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
      manager_assignment_distribution_state: {
        Row: {
          branch_id: string
          last_assigned_manager_index: number
          updated_at: string
        }
        Insert: {
          branch_id: string
          last_assigned_manager_index?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string
          last_assigned_manager_index?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manager_assignment_distribution_state_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: true
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      manager_external_accesses: {
        Row: {
          access_code: string
          access_password: string
          branch_id: string | null
          created_at: string
          id: string
          is_enabled: boolean
          name: string
          updated_at: string
        }
        Insert: {
          access_code: string
          access_password: string
          branch_id?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          access_code?: string
          access_password?: string
          branch_id?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manager_external_accesses_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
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
          id: string
          image_url: string | null
          is_available: boolean | null
          is_bestseller: boolean | null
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
        Insert: {
          category_id: string
          cost_price?: number | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          is_bestseller?: boolean | null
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
          id?: string
          image_url?: string | null
          is_available?: boolean | null
          is_bestseller?: boolean | null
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
      occasion_menu_items: {
        Row: {
          created_at: string
          display_order: number | null
          id: string
          menu_item_id: string
          occasion_menu_id: string
        }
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
          online_platform: string | null
          order_number: string
          order_type: string
          payment_method: string | null
          payment_status: string | null
          special_instructions: string | null
          status: string | null
          store_id: string
          subtotal: number
          table_id: string | null
          tax_amount: number | null
          total_amount: number
          updated_at: string
        }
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
          online_platform?: string | null
          order_number: string
          order_type?: string
          payment_method?: string | null
          payment_status?: string | null
          special_instructions?: string | null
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
          online_platform?: string | null
          order_number?: string
          order_type?: string
          payment_method?: string | null
          payment_status?: string | null
          special_instructions?: string | null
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
      product_sync_logs: {
        Row: {
          created_at: string
          direction: string
          error_message: string | null
          id: string
          product_id: string
          records_count: number
          status: string
          sync_type: string
        }
        Insert: {
          created_at?: string
          direction?: string
          error_message?: string | null
          id?: string
          product_id: string
          records_count?: number
          status?: string
          sync_type: string
        }
        Update: {
          created_at?: string
          direction?: string
          error_message?: string | null
          id?: string
          product_id?: string
          records_count?: number
          status?: string
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_sync_logs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_sync_logs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products_safe"
            referencedColumns: ["id"]
          },
        ]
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
      store_admin_otp: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          otp_code: string
          store_id: string | null
          verified: boolean
        }
        Insert: {
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          otp_code: string
          store_id?: string | null
          verified?: boolean
        }
        Update: {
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
      store_assignment_distribution_state: {
        Row: {
          last_assigned_branch_index: number
          state_key: string
          updated_at: string
        }
        Insert: {
          last_assigned_branch_index?: number
          state_key?: string
          updated_at?: string
        }
        Update: {
          last_assigned_branch_index?: number
          state_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_counters: {
        Row: {
          cashier_name: string | null
          counter_name: string
          created_at: string
          id: string
          is_active: boolean | null
          password: string | null
          store_id: string
          updated_at: string
        }
        Insert: {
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
      store_subscriptions: {
        Row: {
          amount: number
          created_at: string
          end_date: string | null
          id: string
          payment_status: string
          plan_type: string
          start_date: string
          store_id: string
          updated_at: string
          upi_transaction_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          end_date?: string | null
          id?: string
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
          accounting_enabled: boolean | null
          accounting_link_password: string | null
          address: string | null
          admin_face_data: string | null
          admin_password: string | null
          assigned_manager_access_id: string | null
          branch_id: string | null
          business_whatsapp_number: string | null
          cash_counters_enabled: boolean | null
          contact_number: string | null
          created_at: string
          created_by_executive_id: string | null
          created_by_manager_access_id: string | null
          created_via: string
          currency: string | null
          default_bill_format: string | null
          email: string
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
        Insert: {
          access_code: string
          accounting_enabled?: boolean | null
          accounting_link_password?: string | null
          address?: string | null
          admin_face_data?: string | null
          admin_password?: string | null
          assigned_manager_access_id?: string | null
          branch_id?: string | null
          business_whatsapp_number?: string | null
          cash_counters_enabled?: boolean | null
          contact_number?: string | null
          created_at?: string
          created_by_executive_id?: string | null
          created_by_manager_access_id?: string | null
          created_via?: string
          currency?: string | null
          default_bill_format?: string | null
          email: string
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
          accounting_enabled?: boolean | null
          accounting_link_password?: string | null
          address?: string | null
          admin_face_data?: string | null
          admin_password?: string | null
          assigned_manager_access_id?: string | null
          branch_id?: string | null
          business_whatsapp_number?: string | null
          cash_counters_enabled?: boolean | null
          contact_number?: string | null
          created_at?: string
          created_by_executive_id?: string | null
          created_by_manager_access_id?: string | null
          created_via?: string
          currency?: string | null
          default_bill_format?: string | null
          email?: string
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
        Relationships: [
          {
            foreignKeyName: "stores_assigned_manager_access_id_fkey"
            columns: ["assigned_manager_access_id"]
            isOneToOne: false
            referencedRelation: "manager_external_accesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_created_by_executive_id_fkey"
            columns: ["created_by_executive_id"]
            isOneToOne: false
            referencedRelation: "branch_executives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_created_by_manager_access_id_fkey"
            columns: ["created_by_manager_access_id"]
            isOneToOne: false
            referencedRelation: "manager_external_accesses"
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
      super_admin_otp: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          otp_code: string
          verified: boolean
        }
        Insert: {
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          otp_code: string
          verified?: boolean
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          otp_code?: string
          verified?: boolean
        }
        Relationships: []
      }
      super_admin_settings: {
        Row: {
          access_code: string
          admin1_face_data: string | null
          admin1_name: string | null
          admin2_face_data: string | null
          admin2_name: string | null
          created_at: string
          id: string
          password: string
          registration_fee: number
          ticket_link_enabled: boolean | null
          ticket_link_password: string | null
          updated_at: string
        }
        Insert: {
          access_code?: string
          admin1_face_data?: string | null
          admin1_name?: string | null
          admin2_face_data?: string | null
          admin2_name?: string | null
          created_at?: string
          id?: string
          password?: string
          registration_fee?: number
          ticket_link_enabled?: boolean | null
          ticket_link_password?: string | null
          updated_at?: string
        }
        Update: {
          access_code?: string
          admin1_face_data?: string | null
          admin1_name?: string | null
          admin2_face_data?: string | null
          admin2_name?: string | null
          created_at?: string
          id?: string
          password?: string
          registration_fee?: number
          ticket_link_enabled?: boolean | null
          ticket_link_password?: string | null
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
            foreignKeyName: "support_tickets_assigned_executive_id_fkey"
            columns: ["assigned_executive_id"]
            isOneToOne: false
            referencedRelation: "branch_executives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_assigned_manager_access_id_fkey"
            columns: ["assigned_manager_access_id"]
            isOneToOne: false
            referencedRelation: "manager_external_accesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_last_replied_by_manager_access_id_fkey"
            columns: ["last_replied_by_manager_access_id"]
            isOneToOne: false
            referencedRelation: "manager_external_accesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_resolved_by_manager_access_id_fkey"
            columns: ["resolved_by_manager_access_id"]
            isOneToOne: false
            referencedRelation: "manager_external_accesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      synced_analytics: {
        Row: {
          created_at: string | null
          external_store_id: string | null
          id: string
          metric_date: string | null
          metric_type: string
          metric_value: number | null
          product_id: string
          product_slug: string
          store_name: string | null
          synced_at: string | null
        }
        Insert: {
          created_at?: string | null
          external_store_id?: string | null
          id?: string
          metric_date?: string | null
          metric_type: string
          metric_value?: number | null
          product_id: string
          product_slug: string
          store_name?: string | null
          synced_at?: string | null
        }
        Update: {
          created_at?: string | null
          external_store_id?: string | null
          id?: string
          metric_date?: string | null
          metric_type?: string
          metric_value?: number | null
          product_id?: string
          product_slug?: string
          store_name?: string | null
          synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "synced_analytics_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_analytics_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      synced_leads: {
        Row: {
          assigned_executive_id: string | null
          assigned_manager_access_id: string | null
          branch_id: string | null
          business_name: string | null
          city: string | null
          created_at: string | null
          created_by_id: string | null
          created_by_level: string | null
          created_from_hierarchy: boolean | null
          email: string | null
          external_lead_id: string
          id: string
          interest_percentage: number | null
          lead_stage: string | null
          lifecycle_state: string | null
          message: string | null
          name: string | null
          phone: string | null
          product_id: string
          product_slug: string
          status: string | null
          synced_at: string | null
          updated_at: string | null
        }
        Insert: {
          assigned_executive_id?: string | null
          assigned_manager_access_id?: string | null
          branch_id?: string | null
          business_name?: string | null
          city?: string | null
          created_at?: string | null
          created_by_id?: string | null
          created_by_level?: string | null
          created_from_hierarchy?: boolean | null
          email?: string | null
          external_lead_id: string
          id?: string
          interest_percentage?: number | null
          lead_stage?: string | null
          lifecycle_state?: string | null
          message?: string | null
          name?: string | null
          phone?: string | null
          product_id: string
          product_slug: string
          status?: string | null
          synced_at?: string | null
          updated_at?: string | null
        }
        Update: {
          assigned_executive_id?: string | null
          assigned_manager_access_id?: string | null
          branch_id?: string | null
          business_name?: string | null
          city?: string | null
          created_at?: string | null
          created_by_id?: string | null
          created_by_level?: string | null
          created_from_hierarchy?: boolean | null
          email?: string | null
          external_lead_id?: string
          id?: string
          interest_percentage?: number | null
          lead_stage?: string | null
          lifecycle_state?: string | null
          message?: string | null
          name?: string | null
          phone?: string | null
          product_id?: string
          product_slug?: string
          status?: string | null
          synced_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "synced_leads_assigned_executive_id_fkey"
            columns: ["assigned_executive_id"]
            isOneToOne: false
            referencedRelation: "branch_executives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_leads_assigned_manager_access_id_fkey"
            columns: ["assigned_manager_access_id"]
            isOneToOne: false
            referencedRelation: "manager_external_accesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_leads_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_leads_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_leads_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      synced_stores: {
        Row: {
          address: string | null
          city: string | null
          contact_number: string | null
          created_at: string | null
          created_by_id: string | null
          created_by_level: string | null
          created_from_hierarchy: boolean | null
          email: string | null
          external_store_id: string
          id: string
          name: string
          owner_name: string | null
          plan_type: string | null
          product_id: string
          product_slug: string
          status: string | null
          store_code: string | null
          synced_at: string | null
          updated_at: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          contact_number?: string | null
          created_at?: string | null
          created_by_id?: string | null
          created_by_level?: string | null
          created_from_hierarchy?: boolean | null
          email?: string | null
          external_store_id: string
          id?: string
          name: string
          owner_name?: string | null
          plan_type?: string | null
          product_id: string
          product_slug: string
          status?: string | null
          store_code?: string | null
          synced_at?: string | null
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          contact_number?: string | null
          created_at?: string | null
          created_by_id?: string | null
          created_by_level?: string | null
          created_from_hierarchy?: boolean | null
          email?: string | null
          external_store_id?: string
          id?: string
          name?: string
          owner_name?: string | null
          plan_type?: string | null
          product_id?: string
          product_slug?: string
          status?: string | null
          store_code?: string | null
          synced_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "synced_stores_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_stores_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      synced_subscriptions: {
        Row: {
          amount: number | null
          created_at: string | null
          end_date: string | null
          external_store_id: string | null
          external_subscription_id: string
          id: string
          payment_status: string | null
          plan_type: string | null
          product_id: string
          product_slug: string
          start_date: string | null
          store_name: string | null
          synced_at: string | null
        }
        Insert: {
          amount?: number | null
          created_at?: string | null
          end_date?: string | null
          external_store_id?: string | null
          external_subscription_id: string
          id?: string
          payment_status?: string | null
          plan_type?: string | null
          product_id: string
          product_slug: string
          start_date?: string | null
          store_name?: string | null
          synced_at?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string | null
          end_date?: string | null
          external_store_id?: string | null
          external_subscription_id?: string
          id?: string
          payment_status?: string | null
          plan_type?: string | null
          product_id?: string
          product_slug?: string
          start_date?: string | null
          store_name?: string | null
          synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "synced_subscriptions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_subscriptions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      synced_tickets: {
        Row: {
          assigned_executive_id: string | null
          assigned_manager_access_id: string | null
          branch_id: string | null
          created_at: string | null
          created_by_id: string | null
          created_by_level: string | null
          created_from_hierarchy: boolean | null
          description: string | null
          external_store_id: string | null
          external_ticket_id: string
          id: string
          priority: string | null
          product_id: string
          product_slug: string
          status: string | null
          store_name: string | null
          subject: string | null
          synced_at: string | null
          updated_at: string | null
        }
        Insert: {
          assigned_executive_id?: string | null
          assigned_manager_access_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          created_by_id?: string | null
          created_by_level?: string | null
          created_from_hierarchy?: boolean | null
          description?: string | null
          external_store_id?: string | null
          external_ticket_id: string
          id?: string
          priority?: string | null
          product_id: string
          product_slug: string
          status?: string | null
          store_name?: string | null
          subject?: string | null
          synced_at?: string | null
          updated_at?: string | null
        }
        Update: {
          assigned_executive_id?: string | null
          assigned_manager_access_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          created_by_id?: string | null
          created_by_level?: string | null
          created_from_hierarchy?: boolean | null
          description?: string | null
          external_store_id?: string | null
          external_ticket_id?: string
          id?: string
          priority?: string | null
          product_id?: string
          product_slug?: string
          status?: string | null
          store_name?: string | null
          subject?: string | null
          synced_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "synced_tickets_assigned_executive_id_fkey"
            columns: ["assigned_executive_id"]
            isOneToOne: false
            referencedRelation: "branch_executives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_tickets_assigned_manager_access_id_fkey"
            columns: ["assigned_manager_access_id"]
            isOneToOne: false
            referencedRelation: "manager_external_accesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_tickets_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_tickets_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_tickets_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      synced_transactions: {
        Row: {
          amount: number | null
          created_at: string | null
          external_store_id: string | null
          external_transaction_id: string
          id: string
          payment_method: string | null
          payment_status: string | null
          product_id: string
          product_slug: string
          store_name: string | null
          synced_at: string | null
          transaction_date: string | null
          transaction_type: string | null
        }
        Insert: {
          amount?: number | null
          created_at?: string | null
          external_store_id?: string | null
          external_transaction_id: string
          id?: string
          payment_method?: string | null
          payment_status?: string | null
          product_id: string
          product_slug: string
          store_name?: string | null
          synced_at?: string | null
          transaction_date?: string | null
          transaction_type?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string | null
          external_store_id?: string | null
          external_transaction_id?: string
          id?: string
          payment_method?: string | null
          payment_status?: string | null
          product_id?: string
          product_slug?: string
          store_name?: string | null
          synced_at?: string | null
          transaction_date?: string | null
          transaction_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "synced_transactions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "synced_transactions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "connected_products_safe"
            referencedColumns: ["id"]
          },
        ]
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
            foreignKeyName: "ticket_replies_manager_access_id_fkey"
            columns: ["manager_access_id"]
            isOneToOne: false
            referencedRelation: "manager_external_accesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_replies_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      connected_products_safe: {
        Row: {
          created_at: string | null
          dashboard_url: string | null
          description: string | null
          id: string | null
          is_active: boolean | null
          last_sync_at: string | null
          product_name: string | null
          product_slug: string | null
          total_analytics_synced: number | null
          total_leads_synced: number | null
          total_plans_synced: number | null
          total_promo_codes_synced: number | null
          total_store_directory_synced: number | null
          total_stores_synced: number | null
          total_subscriptions_synced: number | null
          total_tickets_synced: number | null
          total_transactions_synced: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          dashboard_url?: string | null
          description?: string | null
          id?: string | null
          is_active?: boolean | null
          last_sync_at?: string | null
          product_name?: string | null
          product_slug?: string | null
          total_analytics_synced?: number | null
          total_leads_synced?: number | null
          total_plans_synced?: number | null
          total_promo_codes_synced?: number | null
          total_store_directory_synced?: number | null
          total_stores_synced?: number | null
          total_subscriptions_synced?: number | null
          total_tickets_synced?: number | null
          total_transactions_synced?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          dashboard_url?: string | null
          description?: string | null
          id?: string | null
          is_active?: boolean | null
          last_sync_at?: string | null
          product_name?: string | null
          product_slug?: string | null
          total_analytics_synced?: number | null
          total_leads_synced?: number | null
          total_plans_synced?: number | null
          total_promo_codes_synced?: number | null
          total_store_directory_synced?: number | null
          total_stores_synced?: number | null
          total_subscriptions_synced?: number | null
          total_tickets_synced?: number | null
          total_transactions_synced?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      super_admin_settings_safe: {
        Row: {
          access_code: string | null
          admin1_face_data: string | null
          admin1_name: string | null
          admin2_face_data: string | null
          admin2_name: string | null
          created_at: string | null
          id: string | null
          registration_fee: number | null
          ticket_link_enabled: boolean | null
          ticket_link_password: string | null
          updated_at: string | null
        }
        Insert: {
          access_code?: string | null
          admin1_face_data?: string | null
          admin1_name?: string | null
          admin2_face_data?: string | null
          admin2_name?: string | null
          created_at?: string | null
          id?: string | null
          registration_fee?: number | null
          ticket_link_enabled?: boolean | null
          ticket_link_password?: string | null
          updated_at?: string | null
        }
        Update: {
          access_code?: string | null
          admin1_face_data?: string | null
          admin1_name?: string | null
          admin2_face_data?: string | null
          admin2_name?: string | null
          created_at?: string | null
          id?: string | null
          registration_fee?: number | null
          ticket_link_enabled?: boolean | null
          ticket_link_password?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      distribute_branch_manager_stores: {
        Args: { _branch_id: string }
        Returns: undefined
      }
      distribute_branch_manager_workload: {
        Args: { _branch_id: string; _entity_type: string }
        Returns: undefined
      }
      distribute_branch_workload: {
        Args: { _entity_type: string }
        Returns: undefined
      }
      distribute_manager_executive_workload: {
        Args: { _entity_type: string; _manager_access_id: string }
        Returns: undefined
      }
      distribute_store_workload: { Args: never; Returns: undefined }
      generate_bisionn_access_code: {
        Args: { _branch_code: string; _role_code: string }
        Returns: string
      }
      generate_store_access_code: {
        Args: { _store_name: string }
        Returns: string
      }
      get_bisionn_branch_code: {
        Args: { _branch_name: string; _fallback?: string }
        Returns: string
      }
      resolve_bisionn_branch_code: {
        Args: { _branch_id: string; _fallback?: string }
        Returns: string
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
