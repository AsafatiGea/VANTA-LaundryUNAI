export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          actor_name: string;
          actor_role: string;
          created_at: string;
          customer_user_id: string | null;
          details: string | null;
          entity_id: string | null;
          entity_type: string;
          id: string;
          new_values: Json | null;
          old_values: Json | null;
          ticket_code: string | null;
          ticket_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          actor_name: string;
          actor_role: string;
          created_at?: string;
          customer_user_id?: string | null;
          details?: string | null;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
          new_values?: Json | null;
          old_values?: Json | null;
          ticket_code?: string | null;
          ticket_id?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          actor_name?: string;
          actor_role?: string;
          created_at?: string;
          customer_user_id?: string | null;
          details?: string | null;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
          new_values?: Json | null;
          old_values?: Json | null;
          ticket_code?: string | null;
          ticket_id?: string | null;
        };
        Relationships: [];
      };
      chat_attachments: {
        Row: {
          conversation_id: string;
          created_at: string;
          file_name: string;
          file_size: number | null;
          id: string;
          message_id: string;
          mime_type: string | null;
          storage_path: string;
          uploaded_by: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          created_at?: string;
          file_name: string;
          file_size?: number | null;
          id?: string;
          message_id: string;
          mime_type?: string | null;
          storage_path: string;
          uploaded_by: string;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          file_name?: string;
          file_size?: number | null;
          id?: string;
          message_id?: string;
          mime_type?: string | null;
          storage_path?: string;
          uploaded_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_attachments_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "chat_conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_attachments_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "chat_messages";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_conversation_hides: {
        Row: {
          conversation_id: string;
          hidden_at: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          hidden_at?: string;
          id?: string;
          user_id: string;
        };
        Update: {
          conversation_id?: string;
          hidden_at?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_conversation_hides_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "chat_conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_conversations: {
        Row: {
          created_at: string;
          id: string;
          last_message_at: string;
          status: string;
          subject: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          last_message_at?: string;
          status?: string;
          subject?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_message_at?: string;
          status?: string;
          subject?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      chat_messages: {
        Row: {
          content: string | null;
          conversation_id: string;
          created_at: string;
          id: string;
          is_read: boolean;
          message_type: string;
          read_at: string | null;
          sender_id: string;
          sender_role: string;
        };
        ComputedFields: never;
        Insert: {
          content?: string | null;
          conversation_id: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          message_type?: string;
          read_at?: string | null;
          sender_id: string;
          sender_role: string;
        };
        Update: {
          content?: string | null;
          conversation_id?: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          message_type?: string;
          read_at?: string | null;
          sender_id?: string;
          sender_role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "chat_conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_ratings: {
        Row: {
          comment: string | null;
          created_at: string;
          id: string;
          rating: number;
          ticket_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment?: string | null;
          created_at?: string;
          id?: string;
          rating: number;
          ticket_id: string;
          user_id: string;
        };
        Update: {
          comment?: string | null;
          created_at?: string;
          id?: string;
          rating?: number;
          ticket_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_ratings_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: true;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      feedback: {
        Row: {
          category: string;
          created_at: string;
          id: string;
          message: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          id?: string;
          message: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          id?: string;
          message?: string;
        };
        Relationships: [];
      };
      fulfillment_requests: {
        Row: {
          delivery_address: string | null;
          delivery_notes: string | null;
          delivery_status: string;
          delivery_window_start: string | null;
          received_at: string | null;
          pickup_address: string | null;
          pickup_notes: string | null;
          pickup_status: string;
          pickup_window_start: string | null;
          staff_notes: string | null;
          ticket_id: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          delivery_address?: string | null;
          delivery_notes?: string | null;
          delivery_status?: string;
          delivery_window_start?: string | null;
          received_at?: string | null;
          pickup_address?: string | null;
          pickup_notes?: string | null;
          pickup_status?: string;
          pickup_window_start?: string | null;
          staff_notes?: string | null;
          ticket_id: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          delivery_address?: string | null;
          delivery_notes?: string | null;
          delivery_status?: string;
          delivery_window_start?: string | null;
          received_at?: string | null;
          pickup_address?: string | null;
          pickup_notes?: string | null;
          pickup_status?: string;
          pickup_window_start?: string | null;
          staff_notes?: string | null;
          ticket_id?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "fulfillment_requests_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: true;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      item_catalog: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          item_code: string;
          item_name: string;
          price: number;
          updated_at: string;
          variant: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          id?: string;
          item_code: string;
          item_name: string;
          price: number;
          updated_at?: string;
          variant?: string | null;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          item_code?: string;
          item_name?: string;
          price?: number;
          updated_at?: string;
          variant?: string | null;
        };
        Relationships: [];
      };
      notification_preferences: {
        Row: {
          consent_at: string | null;
          consent_text_version: string | null;
          created_at: string;
          id: string;
          phone: string | null;
          ticket_id: string;
          whatsapp_opt_in: boolean;
          withdrawn_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          consent_at?: string | null;
          consent_text_version?: string | null;
          created_at?: string;
          id?: string;
          phone?: string | null;
          ticket_id: string;
          whatsapp_opt_in?: boolean;
          withdrawn_at?: string | null;
        };
        Update: {
          consent_at?: string | null;
          consent_text_version?: string | null;
          created_at?: string;
          id?: string;
          phone?: string | null;
          ticket_id?: string;
          whatsapp_opt_in?: boolean;
          withdrawn_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "notification_preferences_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          category: string;
          created_at: string;
          description: string;
          id: string;
          is_read: boolean;
          ticket_code: string | null;
          ticket_id: string | null;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          description: string;
          id?: string;
          is_read?: boolean;
          ticket_code?: string | null;
          ticket_id?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          description?: string;
          id?: string;
          is_read?: boolean;
          ticket_code?: string | null;
          ticket_id?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };

      operational_pricing: {
        Row: {
          singleton: boolean;
          pickup_fee: number;
          delivery_fee: number;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          singleton?: boolean;
          pickup_fee?: number;
          delivery_fee?: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          singleton?: boolean;
          pickup_fee?: number;
          delivery_fee?: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };

      order_quotes: {
        Row: {
          amount: number;
          created_at: string;
          created_by: string | null;
          expires_at: string | null;
          id: string;
          note: string | null;
          responded_at: string | null;
          status: string;
          ticket_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          note?: string | null;
          responded_at?: string | null;
          status?: string;
          ticket_id: string;
          version: number;
        };
        Update: {
          amount?: number;
          created_at?: string;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          note?: string | null;
          responded_at?: string | null;
          status?: string;
          ticket_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_quotes_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_methods: {
        Row: {
          account_name: string | null;
          account_number: string | null;
          bank_name: string | null;
          created_at: string;
          created_by: string | null;
          display_name: string;
          id: string;
          instructions: string | null;
          is_active: boolean;
          method_type: string;
          qris_image_path: string | null;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          account_name?: string | null;
          account_number?: string | null;
          bank_name?: string | null;
          created_at?: string;
          created_by?: string | null;
          display_name: string;
          id?: string;
          instructions?: string | null;
          is_active?: boolean;
          method_type: string;
          qris_image_path?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          account_name?: string | null;
          account_number?: string | null;
          bank_name?: string | null;
          created_at?: string;
          created_by?: string | null;
          display_name?: string;
          id?: string;
          instructions?: string | null;
          is_active?: boolean;
          method_type?: string;
          qris_image_path?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      payment_proofs: {
        Row: {
          destination_bank: string | null;
          destination_name: string | null;
          destination_number: string | null;
          id: string;
          method_type: string | null;
          payment_id: string;
          payment_method_id: string | null;
          rejection_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          storage_path: string;
          submitted_at: string;
          submitted_by: string | null;
          ticket_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          destination_bank?: string | null;
          destination_name?: string | null;
          destination_number?: string | null;
          id?: string;
          method_type?: string | null;
          payment_id: string;
          payment_method_id?: string | null;
          rejection_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          storage_path: string;
          submitted_at?: string;
          submitted_by?: string | null;
          ticket_id?: string | null;
        };
        Update: {
          destination_bank?: string | null;
          destination_name?: string | null;
          destination_number?: string | null;
          id?: string;
          method_type?: string | null;
          payment_id?: string;
          payment_method_id?: string | null;
          rejection_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          storage_path?: string;
          submitted_at?: string;
          submitted_by?: string | null;
          ticket_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payment_proofs_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_proofs_payment_method_id_fkey";
            columns: ["payment_method_id"];
            isOneToOne: false;
            referencedRelation: "payment_methods";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_proofs_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          created_at: string;
          expires_at: string | null;
          id: string;
          paid_at: string | null;
          payment_method: string;
          payment_url: string | null;
          provider: string;
          provider_reference: string | null;
          status: string;
          ticket_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          paid_at?: string | null;
          payment_method: string;
          payment_url?: string | null;
          provider: string;
          provider_reference?: string | null;
          status?: string;
          ticket_id?: string | null;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          paid_at?: string | null;
          payment_method?: string;
          payment_url?: string | null;
          provider?: string;
          provider_reference?: string | null;
          status?: string;
          ticket_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      service_catalog: {
        Row: {
          active: boolean;
          created_at: string;
          price_per_kg: number | null;
          service_code: string;
          service_name: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          price_per_kg?: number | null;
          service_code: string;
          service_name: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          price_per_kg?: number | null;
          service_code?: string;
          service_name?: string;
        };
        Relationships: [];
      };
      staff_profiles: {
        Row: {
          created_at: string;
          display_name: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name: string;
          role?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      ticket_events: {
        Row: {
          changed_at: string;
          changed_by: string | null;
          id: string;
          status: string;
          ticket_id: string;
        };
        ComputedFields: never;
        Insert: {
          changed_at?: string;
          changed_by?: string | null;
          id?: string;
          status: string;
          ticket_id: string;
        };
        Update: {
          changed_at?: string;
          changed_by?: string | null;
          id?: string;
          status?: string;
          ticket_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ticket_events_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      ticket_items: {
        Row: {
          created_at: string;
          id: string;
          item_name: string | null;
          item_type: string;
          line_total: number | null;
          notes: string | null;
          quantity: number;
          ticket_id: string;
          unit_price: number | null;
          variant: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          item_name?: string | null;
          item_type: string;
          line_total?: number | null;
          notes?: string | null;
          quantity?: number;
          ticket_id: string;
          unit_price?: number | null;
          variant?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          item_name?: string | null;
          item_type?: string;
          line_total?: number | null;
          notes?: string | null;
          quantity?: number;
          ticket_id?: string;
          unit_price?: number | null;
          variant?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ticket_items_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      tickets: {
        Row: {
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          created_at: string;
          created_by: string | null;
          customer_email: string | null;
          customer_name: string | null;
          customer_phone: string | null;
          deleted_at: string | null;
          deleted_by: string | null;
          deletion_reason: string | null;
          discount: number;
          estimated_at: string | null;
          extra_fee: number;
          id: string;
          note: string | null;
          payment_status: string;
          request_review_status: string | null;
          review_rejection_reason: string | null;
          reviewed_at: string | null;
          rejection_acknowledged_at: string | null;
          service_code: string | null;
          status: string;
          subtotal: number;
          ticket_code: string | null;
          total_amount: number;
          updated_at: string;
          user_id: string | null;
          weight_kg: number | null;
        };
        ComputedFields: never;
        Insert: {
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_email?: string | null;
          customer_name?: string | null;
          customer_phone?: string | null;
          deleted_at?: string | null;
          deleted_by?: string | null;
          deletion_reason?: string | null;
          discount?: number;
          estimated_at?: string | null;
          extra_fee?: number;
          id?: string;
          note?: string | null;
          payment_status?: string;
          request_review_status?: string | null;
          review_rejection_reason?: string | null;
          reviewed_at?: string | null;
          rejection_acknowledged_at?: string | null;
          service_code?: string | null;
          status?: string;
          subtotal?: number;
          ticket_code?: string | null;
          total_amount?: number;
          updated_at?: string;
          user_id?: string | null;
          weight_kg?: number | null;
        };
        Update: {
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_email?: string | null;
          customer_name?: string | null;
          customer_phone?: string | null;
          deleted_at?: string | null;
          deleted_by?: string | null;
          deletion_reason?: string | null;
          discount?: number;
          estimated_at?: string | null;
          extra_fee?: number;
          id?: string;
          note?: string | null;
          payment_status?: string;
          request_review_status?: string | null;
          review_rejection_reason?: string | null;
          reviewed_at?: string | null;
          rejection_acknowledged_at?: string | null;
          service_code?: string | null;
          status?: string;
          subtotal?: number;
          ticket_code?: string | null;
          total_amount?: number;
          updated_at?: string;
          user_id?: string | null;
          weight_kg?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "tickets_service_code_fkey";
            columns: ["service_code"];
            isOneToOne: false;
            referencedRelation: "service_catalog";
            referencedColumns: ["service_code"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_list_accounts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          email: string;
          display_name: string;
          phone: string;
          role: string;
          created_at: string;
        }[];
      };
      admin_set_operational_pricing: {
        Args: {
          p_pickup_fee: number;
          p_delivery_fee: number;
        };
        Returns: undefined;
      };
      admin_upsert_service: {
        Args: {
          p_service_code: string;
          p_service_name: string;
          p_price_per_kg: number;
          p_active: boolean;
        };
        Returns: undefined;
      };
      chat_delete_message: {
        Args: { p_message_id: string };
        Returns: undefined;
      };
      chat_edit_message: {
        Args: {
          p_message_id: string;
          p_content: string;
        };
        Returns: undefined;
      };
      chat_message_sender_identity: {
        Args: { p_conversation_id: string };
        Returns: {
          sender_id: string;
          display_name: string;
          email: string;
          role: string;
        }[];
      };
      customer_create_laundry_request: {
        Args: {
          p_service_code: string;
          p_weight_kg: number;
          p_items: Json;
          p_note: string | null;
          p_pickup_method: string;
          p_return_method: string;
          p_pickup_address: string | null;
          p_pickup_window_start: string | null;
          p_delivery_address: string | null;
          p_delivery_window_start: string | null;
        };
        Returns: string;
      };
      can_access_chat_conversation: {
        Args: { p_conversation_id: string };
        Returns: boolean;
      };
      can_access_chat_storage_path: {
        Args: { p_name: string };
        Returns: boolean;
      };
      chat_mark_conversation_read: {
        Args: { p_conversation_id: string };
        Returns: number;
      };
      create_laundry_order:
        | {
            Args: {
              p_customer_name: string;
              p_customer_phone: string;
              p_items?: Json;
              p_note?: string | null;
              p_service_code: string;
              p_weight_kg: number;
            };
            Returns: {
              new_ticket_id: string;
              order_status: string;
              order_subtotal: number;
              order_total: number;
              payment_status: string;
            }[];
          }
        | {
            Args: {
              p_customer_email: string | null;
              p_customer_name: string;
              p_customer_phone: string;
              p_items: Json;
              p_note: string | null;
              p_service_code: string;
              p_weight_kg: number;
            };
            Returns: {
              new_ticket_id: string;
              order_status: string;
              order_subtotal: number;
              order_total: number;
              payment_status: string;
            }[];
          };
      customer_confirm_receipt: {
        Args: { p_ticket_id: string };
        Returns: undefined;
      };
      customer_create_order_request: {
        Args: {
          p_items?: Json;
          p_note?: string;
          p_phone?: string;
          p_service_code: string;
          p_weight_kg: number;
        };
        Returns: string;
      };
      customer_rate_order: {
        Args: { p_comment?: string; p_rating: number; p_ticket_id: string };
        Returns: string;
      };
      customer_request_fulfillment: {
        Args: {
          p_delivery: boolean;
          p_delivery_address: string;
          p_delivery_notes: string | null;
          p_delivery_window_start: string | null;
          p_pickup: boolean;
          p_pickup_address: string;
          p_pickup_notes: string | null;
          p_pickup_window_start: string | null;
          p_ticket_id: string;
        };
        Returns: undefined;
      };
      customer_respond_order_quote: {
        Args: { p_accept: boolean; p_quote_id: string };
        Returns: undefined;
      };
      customer_set_whatsapp_consent: {
        Args: {
          p_consent_version: string;
          p_opt_in: boolean;
          p_phone: string;
          p_ticket_id: string;
        };
        Returns: string;
      };
      customer_submit_payment_proof: {
        Args: {
          p_payment_method_id: string;
          p_storage_path: string;
          p_ticket_id: string;
        };
        Returns: string;
      };
      customer_acknowledge_rejection: {
        Args: { p_ticket_id: string };
        Returns: undefined;
      };
      customer_hide_ticket_from_history: {
        Args: { p_ticket_id: string };
        Returns: undefined;
      };
      staff_finalize_laundry_review: {
        Args: {
          p_note?: string | null;
          p_quote_note?: string | null;
          p_service_code: string;
          p_ticket_id: string;
          p_weight_kg: number;
        };
        Returns: number;
      };
      staff_mark_laundry_received: {
        Args: { p_ticket_id: string };
        Returns: undefined;
      };
      staff_reject_laundry_request: {
        Args: { p_reason: string; p_ticket_id: string };
        Returns: undefined;
      };
      staff_submit_reviewed_order_quote: {
        Args: { p_amount: number; p_note?: string | null; p_ticket_id: string };
        Returns: undefined;
      };
      staff_update_order_review: {
        Args: {
          p_note?: string | null;
          p_service_code: string;
          p_ticket_id: string;
          p_weight_kg: number;
        };
        Returns: number;
      };
      staff_update_request_items: {
        Args: { p_items: Json; p_ticket_id: string };
        Returns: undefined;
      };
      is_vanta_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_vanta_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_vanta_ticket_owner: {
        Args: { p_ticket_id: string };
        Returns: boolean;
      };
      public_ticket_status: {
        Args: { p_ticket_code: string };
        Returns: {
          created_at: string;
          estimated_at: string;
          status: string;
          ticket_code: string;
        }[];
      };
      staff_approve_payment_proof: {
        Args: { p_proof_id: string };
        Returns: undefined;
      };
      staff_cancel_ticket: {
        Args: { p_reason: string; p_ticket_id: string };
        Returns: undefined;
      };
      staff_confirm_cash_payment: {
        Args: { p_ticket_id: string };
        Returns: undefined;
      };
      staff_delete_ticket: {
        Args: { p_reason: string; p_ticket_id: string };
        Returns: undefined;
      };
      staff_list_customers: {
        Args: Record<PropertyKey, never>;
        Returns: {
          display_name: string;
          email: string;
          registered_at: string;
          user_id: string;
        }[];
      };
      staff_permanently_delete_tickets: {
        Args: { p_reason: string; p_ticket_ids: string[] };
        Returns: number;
      };
      staff_reject_payment_proof: {
        Args: { p_proof_id: string; p_reason: string };
        Returns: undefined;
      };
      staff_save_payment_method: {
        Args: {
          p_account_name?: string;
          p_account_number?: string;
          p_bank_name?: string;
          p_display_name: string;
          p_id: string | null;
          p_instructions?: string;
          p_is_active?: boolean;
          p_method_type: string;
          p_qris_image_path?: string;
          p_sort_order?: number;
        };
        Returns: string;
      };
      staff_schedule_fulfillment: {
        Args: {
          p_delivery_window_start?: string | null;
          p_pickup_window_start?: string | null;
          p_ticket_id: string;
        };
        Returns: undefined;
      };
      staff_submit_order_quote: {
        Args: {
          p_amount: number;
          p_expires_at?: string;
          p_note?: string;
          p_ticket_id: string;
        };
        Returns: string;
      };
      staff_toggle_payment_method: {
        Args: { p_id: string; p_is_active: boolean };
        Returns: undefined;
      };
      staff_update_fulfillment_status: {
        Args: {
          p_delivery_status: string;
          p_pickup_status: string;
          p_staff_notes?: string | null;
          p_ticket_id: string;
        };
        Returns: undefined;
      };
      staff_update_own_profile: {
        Args: { p_display_name: string };
        Returns: undefined;
      };
      staff_update_ticket_status: {
        Args: { p_status: string; p_ticket_id: string };
        Returns: undefined;
      };
      submit_payment_proof: {
        Args: {
          p_payment_method_id: string;
          p_storage_path: string;
          p_ticket_id: string;
        };
        Returns: string;
      };
      write_activity_log: {
        Args: {
          p_action: string;
          p_customer_user_id: string;
          p_details: string;
          p_entity_id: string;
          p_entity_type: string;
          p_new_values: Json;
          p_old_values: Json;
          p_ticket_code: string;
          p_ticket_id: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
