import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key, x-platform",
};

interface PlatformOrderItem {
  name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  modifiers?: any;
  special_instructions?: string;
}

interface PlatformOrder {
  platform_order_id: string;
  customer_name?: string;
  customer_phone?: string;
  order_type: "dine_in" | "takeaway" | "delivery";
  items: PlatformOrderItem[];
  subtotal: number;
  tax_amount?: number;
  discount_amount?: number;
  total_amount: number;
  special_instructions?: string;
  delivery_address?: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Use SharedBackend (host) so orders land in the same project the dashboard reads from.
    const supabase = createClient(
      Deno.env.get("NEW_HOST_SUPABASE_URL") ??
        Deno.env.get("HOST_SUPABASE_URL") ??
        Deno.env.get("SUPABASE_URL") ??
        "",
      Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") ??
        Deno.env.get("HOST_SERVICE_ROLE_KEY") ??
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
        ""
    );

    // Get platform and API key from headers
    const platform = req.headers.get("x-platform")?.toLowerCase(); // zomato, swiggy, other
    const apiKey = req.headers.get("x-api-key");

    if (!platform || !apiKey) {
      return new Response(
        JSON.stringify({ error: "Missing platform or API key" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate API key against store settings
    let keyColumn: string;
    switch (platform) {
      case "zomato":
        keyColumn = "zomato_api_key";
        break;
      case "swiggy":
        keyColumn = "swiggy_api_key";
        break;
      default:
        keyColumn = "other_platform_api_key";
        break;
    }

    // Find store by API key
    const { data: store, error: storeError } = await supabase
      .from("medico_stores")
      .select("id, name")
      .eq(keyColumn, apiKey)
      .single();

    if (storeError || !store) {
      console.error("Invalid API key for platform:", platform);
      return new Response(
        JSON.stringify({ error: "Invalid API key" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse incoming order
    const orderData: PlatformOrder = await req.json();

    // Generate order number
    const today = new Date();
    const datePrefix = `${String(today.getDate()).padStart(2, "0")}${String(today.getMonth() + 1).padStart(2, "0")}`;
    
    // Get order count for today
    const startOfDay = new Date(today);
    startOfDay.setHours(0, 0, 0, 0);
    
    const { count } = await supabase
      .from("medico_orders")
      .select("*", { count: "exact", head: true })
      .eq("store_id", store.id)
      .gte("created_at", startOfDay.toISOString());

    const orderNumber = `${platform.toUpperCase().slice(0, 2)}-${datePrefix}-${String((count || 0) + 1).padStart(3, "0")}`;

    // Create order
    const { data: order, error: orderError } = await supabase
      .from("medico_orders")
      .insert({
        store_id: store.id,
        order_number: orderNumber,
        customer_name: orderData.customer_name,
        customer_phone: orderData.customer_phone,
        order_type: orderData.order_type || "delivery",
        status: "pending",
        subtotal: orderData.subtotal,
        tax_amount: orderData.tax_amount || 0,
        discount_amount: orderData.discount_amount || 0,
        total_amount: orderData.total_amount,
        special_instructions: orderData.special_instructions,
        delivery_address: orderData.delivery_address,
        is_online_order: true,
        online_platform: platform,
        payment_status: "pending",
      })
      .select()
      .single();

    if (orderError) {
      console.error("Error creating order:", orderError);
      return new Response(
        JSON.stringify({ error: "Failed to create order" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create order items
    if (orderData.items && orderData.items.length > 0) {
      const orderItems = orderData.items.map((item) => ({
        order_id: order.id,
        item_name: item.name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_price: item.total_price,
        modifiers: item.modifiers || null,
        special_instructions: item.special_instructions || null,
        status: "pending",
      }));

      const { error: itemsError } = await supabase
        .from("medico_order_items")
        .insert(orderItems);

      if (itemsError) {
        console.error("Error creating order items:", itemsError);
      }
    }

    console.log(`Order ${orderNumber} created from ${platform} for store ${store.name}`);

    return new Response(
      JSON.stringify({
        success: true,
        order_id: order.id,
        order_number: orderNumber,
        message: "Order received successfully",
      }),
      { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
