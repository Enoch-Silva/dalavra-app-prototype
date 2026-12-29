// Escrito à mão a partir de supabase/migrations, no formato de `supabase gen types`.
// Quando houver projeto: `npm run db:types` substitui este ficheiro.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type OrderStatus = "pending" | "confirmed" | "delivered" | "cancelled";
type PaymentTiming = "prepaid" | "on_delivery";
type PaymentStatus = "unpaid" | "paid";
type Fulfillment = "pickup" | "delivery";
type PayMethod = "cash" | "mcx";
type ProductUnit = "kg" | "un" | "molho" | "dz" | "caixa" | "saco";
type ProposalStatus = "open" | "accepted" | "superseded";
type MessageKind = "text" | "image" | "system" | "proposal";

type OrderRow = {
  id: string;
  ref: string;
  checkout_id: string;
  buyer_id: string;
  producer_id: string;
  status: OrderStatus;
  payment_timing: PaymentTiming;
  payment_status: PaymentStatus;
  fulfillment: Fulfillment;
  pay_on_delivery_method: PayMethod | null;
  buyer_name: string;
  producer_name: string;
  place_text: string;
  place_reference: string | null;
  address_id: string | null;
  items_total: number;
  delivery_fee: number;
  total: number;
  scheduled_date: string | null;
  scheduled_window: string | null;
  proof_sent_at: string | null;
  paid_at: string | null;
  confirmed_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  created_at: string;
};

type ProposalRow = {
  id: string;
  order_id: string;
  proposed_by: string;
  date: string;
  time_window: string;
  note: string | null;
  status: ProposalStatus;
  created_at: string;
  accepted_at: string | null;
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: "13" };
  public: {
    Tables: {
      provinces: {
        Row: { id: number; name: string };
        Insert: { id: number; name: string };
        Update: { id?: number; name?: string };
        Relationships: [];
      };
      municipalities: {
        Row: { id: number; province_id: number; name: string };
        Insert: { id: number; province_id: number; name: string };
        Update: { id?: number; province_id?: number; name?: string };
        Relationships: [
          {
            foreignKeyName: "municipalities_province_id_fkey";
            columns: ["province_id"];
            isOneToOne: false;
            referencedRelation: "provinces";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: { id: number; slug: string; name: string; image_path: string | null; sort: number };
        Insert: { id: number; slug: string; name: string; image_path?: string | null; sort?: number };
        Update: { id?: number; slug?: string; name?: string; image_path?: string | null; sort?: number };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          phone: string | null;
          terms_accepted_at: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          phone?: string | null;
          terms_accepted_at?: string | null;
          created_at?: string;
        };
        Update: {
          full_name?: string;
          phone?: string | null;
          terms_accepted_at?: string | null;
        };
        Relationships: [];
      };
      addresses: {
        Row: {
          id: string;
          user_id: string;
          label: string;
          street: string;
          municipality_id: number;
          reference: string | null;
          is_default: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          label: string;
          street: string;
          municipality_id: number;
          reference?: string | null;
          is_default?: boolean;
          created_at?: string;
        };
        Update: {
          label?: string;
          street?: string;
          municipality_id?: number;
          reference?: string | null;
          is_default?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "addresses_municipality_id_fkey";
            columns: ["municipality_id"];
            isOneToOne: false;
            referencedRelation: "municipalities";
            referencedColumns: ["id"];
          },
        ];
      };
      producers: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          municipality_id: number;
          neighborhood: string | null;
          whatsapp_phone: string;
          pickup_enabled: boolean;
          pickup_address: string | null;
          pickup_hours: string | null;
          delivery_enabled: boolean;
          delivery_fee: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          name: string;
          description?: string | null;
          municipality_id: number;
          neighborhood?: string | null;
          whatsapp_phone: string;
          pickup_enabled?: boolean;
          pickup_address?: string | null;
          pickup_hours?: string | null;
          delivery_enabled?: boolean;
          delivery_fee?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          name?: string;
          description?: string | null;
          municipality_id?: number;
          neighborhood?: string | null;
          whatsapp_phone?: string;
          pickup_enabled?: boolean;
          pickup_address?: string | null;
          pickup_hours?: string | null;
          delivery_enabled?: boolean;
          delivery_fee?: number;
          is_active?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "producers_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "producers_municipality_id_fkey";
            columns: ["municipality_id"];
            isOneToOne: false;
            referencedRelation: "municipalities";
            referencedColumns: ["id"];
          },
        ];
      };
      producer_delivery_zones: {
        Row: { producer_id: string; municipality_id: number };
        Insert: { producer_id: string; municipality_id: number };
        Update: { producer_id?: string; municipality_id?: number };
        Relationships: [
          {
            foreignKeyName: "producer_delivery_zones_producer_id_fkey";
            columns: ["producer_id"];
            isOneToOne: false;
            referencedRelation: "producers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "producer_delivery_zones_municipality_id_fkey";
            columns: ["municipality_id"];
            isOneToOne: false;
            referencedRelation: "municipalities";
            referencedColumns: ["id"];
          },
        ];
      };
      producer_payment: {
        Row: { producer_id: string; mcx_phone: string };
        Insert: { producer_id: string; mcx_phone: string };
        Update: { mcx_phone?: string };
        Relationships: [
          {
            foreignKeyName: "producer_payment_producer_id_fkey";
            columns: ["producer_id"];
            isOneToOne: true;
            referencedRelation: "producers";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          id: string;
          producer_id: string;
          category_id: number;
          name: string;
          description: string | null;
          price: number;
          unit: ProductUnit;
          stock: number;
          delivery_available: boolean;
          is_active: boolean;
          search_text: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          producer_id?: string;
          category_id: number;
          name: string;
          description?: string | null;
          price: number;
          unit: ProductUnit;
          stock?: number;
          delivery_available?: boolean;
          is_active?: boolean;
        };
        Update: {
          category_id?: number;
          name?: string;
          description?: string | null;
          price?: number;
          unit?: ProductUnit;
          stock?: number;
          delivery_available?: boolean;
          is_active?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "products_producer_id_fkey";
            columns: ["producer_id"];
            isOneToOne: false;
            referencedRelation: "producers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      product_images: {
        Row: { id: string; product_id: string; path: string; position: number };
        Insert: { id?: string; product_id: string; path: string; position: number };
        Update: { path?: string; position?: number };
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: OrderRow;
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "orders_buyer_id_fkey";
            columns: ["buyer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_producer_id_fkey";
            columns: ["producer_id"];
            isOneToOne: false;
            referencedRelation: "producers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_address_id_fkey";
            columns: ["address_id"];
            isOneToOne: false;
            referencedRelation: "addresses";
            referencedColumns: ["id"];
          },
        ];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string | null;
          name: string;
          unit: ProductUnit;
          image_path: string | null;
          unit_price: number;
          quantity: number;
          line_total: number;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      delivery_proposals: {
        Row: ProposalRow;
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "delivery_proposals_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "delivery_proposals_proposed_by_fkey";
            columns: ["proposed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      order_messages: {
        Row: {
          id: string;
          order_id: string;
          sender_id: string | null;
          kind: MessageKind;
          body: string | null;
          image_path: string | null;
          is_payment_proof: boolean;
          proposal_id: string | null;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          id: string;
          order_id: string;
          sender_id: string;
          kind: "text" | "image";
          body?: string | null;
          image_path?: string | null;
          is_payment_proof?: boolean;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: "order_messages_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_messages_proposal_id_fkey";
            columns: ["proposal_id"];
            isOneToOne: false;
            referencedRelation: "delivery_proposals";
            referencedColumns: ["id"];
          },
        ];
      };
      order_issues: {
        Row: {
          id: string;
          order_id: string;
          reported_by: string;
          description: string;
          resolved_at: string | null;
          created_at: string;
        };
        Insert: { order_id: string; description: string };
        Update: never;
        Relationships: [
          {
            foreignKeyName: "order_issues_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      push_subscriptions: {
        Row: { endpoint: string; user_id: string; p256dh: string; auth: string; created_at: string };
        Insert: { endpoint: string; user_id?: string; p256dh: string; auth: string; created_at?: string };
        Update: { user_id?: string; p256dh?: string; auth?: string };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          order_id: string | null;
          title: string;
          body: string;
          url: string;
          created_at: string;
          sent_at: string | null;
        };
        Insert: never;
        Update: { sent_at?: string | null };
        Relationships: [];
      };
    };
    Views: {
      producer_dashboard: {
        Row: { producer_id: string; to_confirm: number; receivable: number; paid_7d: number };
        Relationships: [];
      };
    };
    Functions: {
      is_order_party: { Args: { p_order: string }; Returns: boolean };
      create_orders: {
        Args: { p_checkout: string; p_orders: Json };
        Returns: OrderRow[];
      };
      mark_order_paid: { Args: { p_order: string }; Returns: OrderRow };
      propose_delivery: {
        Args: { p_order: string; p_date: string; p_window: string; p_note?: string | null };
        Returns: ProposalRow;
      };
      accept_proposal: { Args: { p_proposal: string }; Returns: OrderRow };
      set_pay_method: { Args: { p_order: string; p_method: PayMethod }; Returns: OrderRow };
      confirm_received: { Args: { p_order: string }; Returns: OrderRow };
      complete_on_delivery: { Args: { p_order: string }; Returns: OrderRow };
      cancel_order: {
        Args: { p_order: string; p_reason?: string | null; p_no_show?: boolean };
        Returns: OrderRow;
      };
      mark_messages_read: { Args: { p_order: string }; Returns: undefined };
      get_order_contact: { Args: { p_order: string }; Returns: string | null };
    };
    Enums: {
      order_status: OrderStatus;
      payment_timing: PaymentTiming;
      payment_status: PaymentStatus;
      fulfillment: Fulfillment;
      pay_method: PayMethod;
      product_unit: ProductUnit;
      proposal_status: ProposalStatus;
      message_kind: MessageKind;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database["public"];
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];
