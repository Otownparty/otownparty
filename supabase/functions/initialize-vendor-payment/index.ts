// Initialize a Paystack payment for vendor application.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
const schema = z.object({
  brandName: z.string().trim().min(1).max(100), brandDescription: z.string().trim().min(1).max(500),
  instagram: z.string().trim().min(1).max(60), city: z.string().max(60).optional(),
  phone: z.string().trim().min(1).max(20), email: z.string().trim().email().max(254),
  previousVendor: z.enum(['First time', 'Returning Vendor']), businessCategory: z.enum(['Consumable','Non-Consumable']),
  subCategoryKey: z.string().min(1).max(100), otherDescription: z.string().max(500).optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return new Response(JSON.stringify({ error: 'Check your registration details.', fields: parsed.error.flatten() }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    const body = parsed.data;
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const settingsResult = await supabase.rpc('get_vendor_settings');
    if (settingsResult.error || !settingsResult.data) throw new Error('Vendor settings could not be loaded');
    const settings = settingsResult.data;

    const {
      brandName, brandDescription, instagram, city, phone, email,
      previousVendor, businessCategory, subCategoryKey, otherDescription,
    } = body ?? {};

    const selectedOption = typeof subCategoryKey === "string" ? settings.options.find((o: { key: string }) => o.key === subCategoryKey) : null;
    if (!selectedOption || selectedOption.category !== businessCategory) {
      return new Response(JSON.stringify({ error: "Invalid vendor category" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!brandName || !email || !phone || !instagram || !brandDescription || !previousVendor) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (selectedOption.spots !== null && (settings.counts[subCategoryKey] ?? 0) >= selectedOption.spots) return new Response(JSON.stringify({ error: 'This vendor category is sold out. Refresh availability.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    const amount = selectedOption.price * 100;
    const subCategoryLabel = selectedOption.label === "Other" && otherDescription
      ? `Other — ${String(otherDescription).trim()}`
      : selectedOption.label;
    const reference = `VENDOR-${crypto.randomUUID()}`;

    const { error } = await supabase.from("vendor_applications").insert({
      reference,
      edition: settings.edition,
      brand_name: String(brandName).trim(),
      brand_description: String(brandDescription).trim(),
      instagram: String(instagram).trim(),
      city: city ? String(city).trim() : null,
      phone: String(phone).trim(),
      email: String(email).trim().toLowerCase(),
      previous_vendor: String(previousVendor),
      business_category: String(businessCategory),
      sub_category: subCategoryLabel,
      sub_category_key: String(subCategoryKey),
      amount,
      status: "pending",
    });
    if (error) throw error;

    const publicKey = Deno.env.get("PAYSTACK_PUBLIC_KEY");
    if (!publicKey) throw new Error("PAYSTACK_PUBLIC_KEY not configured");

    return new Response(JSON.stringify({ reference, amount, publicKey }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("initialize-vendor-payment error:", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
