import Stripe from "npm:stripe@^22";
import { createClient } from "npm:@supabase/supabase-js@^2";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

Deno.serve(async (req) => {
  const siteUrl = Deno.env.get("SITE_URL") ?? "";
  const headers = {
    ...corsHeaders,
    "Access-Control-Allow-Origin": siteUrl || "null"
  };

  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!supabaseUrl || !anonKey || !stripeSecretKey || !siteUrl) {
      throw new Error("Payment service is not configured. Contact the store owner.");
    }

    const authorization = req.headers.get("Authorization") ?? "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token) return new Response(JSON.stringify({ error: "Sign in before checkout." }), { status: 401, headers });

    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData.user) return new Response(JSON.stringify({ error: "Your session is invalid. Please sign in again." }), { status: 401, headers });

    const body = await req.json();
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 20) {
      return new Response(JSON.stringify({ error: "Your bag is empty or contains too many items." }), { status: 400, headers });
    }

    const quantities = new Map<string, number>();
    for (const item of body.items) {
      const productId = String(item.productId ?? "");
      const quantity = Number(item.quantity ?? 1);
      if (!/^[a-z0-9-]{2,80}$/.test(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 5) {
        return new Response(JSON.stringify({ error: "Invalid item in your bag." }), { status: 400, headers });
      }
      quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
    }

    const ids = [...quantities.keys()];
    const { data: products, error: productsError } = await supabase
      .from("products")
      .select("id,title,description,price_cents,currency,stripe_price_id,is_published")
      .in("id", ids)
      .eq("is_published", true);

    if (productsError) throw productsError;
    if (!products || products.length !== ids.length) {
      return new Response(JSON.stringify({ error: "One or more products are unavailable. Refresh your bag and try again." }), { status: 400, headers });
    }
    if (products.some((product) => product.currency !== "usd" || product.price_cents <= 0)) {
      throw new Error("A product has an invalid USD price. Please contact the store owner.");
    }

    const stripe = new Stripe(stripeSecretKey);
    const lineItems = products.map((product) => {
      const quantity = quantities.get(product.id) ?? 1;
      if (product.stripe_price_id) {
        return { price: product.stripe_price_id, quantity };
      }
      return {
        price_data: {
          currency: "usd",
          unit_amount: product.price_cents,
          product_data: {
            name: product.title,
            description: product.description.slice(0, 500)
          }
        },
        quantity
      };
    });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: lineItems,
      customer_email: authData.user.email,
      client_reference_id: authData.user.id,
      metadata: {
        user_id: authData.user.id,
        product_quantities: JSON.stringify([...quantities.entries()])
      },
      success_url: `${siteUrl.replace(/\/$/, "")}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl.replace(/\/$/, "")}/?payment=cancelled`
    });

    return new Response(JSON.stringify({ url: session.url }), { status: 200, headers });
  } catch (error) {
    console.error("create-checkout-session:", error);
    return new Response(JSON.stringify({ error: error.message ?? "Unable to start checkout." }), { status: 500, headers });
  }
});
