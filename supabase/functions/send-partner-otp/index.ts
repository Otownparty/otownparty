// Generate an Auth OTP without sending a default email; Resend delivers it.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { otownSender, codeEmail } from "./email.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const BodySchema = z.object({ email: z.string().trim().toLowerCase().email().max(255) });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "A valid email is required" }, 400);
    const { email } = parsed.data;

    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) throw new Error("Otown Party's Resend service isn't configured. No code was sent.");
    const fromAddress = otownSender(Deno.env.get("RESEND_FROM_EMAIL"));

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    // The provider owns expiry, single use and session validation. generateLink
    // supports both new and existing users and does not send an email itself.
    const { data: link, error: linkError } = await supabase.auth.admin.generateLink({
      type: "magiclink", email,
    });
    if (linkError) {
      console.error("RaveMeet code generation failed", linkError.status, linkError.code);
      return json({ error: "Couldn't generate your code. Please try again." }, linkError.status === 429 ? 429 : 502);
    }
    const emailContent = codeEmail(link.properties.email_otp);
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: fromAddress, to: [email],
        ...emailContent,
      }),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text();
      console.error("Resend error:", resendRes.status, errText);
      return json({ error: "Resend couldn't send your Otown Party code. Please try again.", status: resendRes.status, details: errText }, 502);
    }

    const receipt = await resendRes.json();
    if (!receipt.id) return json({ error: "Resend did not confirm your email. Please try again." }, 502);
    console.info("RaveMeet OTP accepted by Resend", { id: receipt.id, sender: "Otown Party" });
    // No OTP, token hash, action link or user record ever goes to this caller.
    return json({ success: true });
  } catch (err) {
    console.error("send-partner-otp error:", err);
    return json({ error: (err as Error).message }, 500);
  }
});
