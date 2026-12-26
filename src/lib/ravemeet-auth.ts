import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// Resend sends the provider-generated OTP; verifyOtp still creates the session.
// Never fall back to signInWithOtp: it sends the default authentication email.
export async function requestRaveMeetCode(email: string) {
  const { data, error } = await supabase.functions.invoke("send-partner-otp", {
    body: { email: email.trim().toLowerCase() },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.json().catch(() => null);
      throw new Error(details?.error || "Otown Party couldn't send your code. Please try again.");
    }
    throw error;
  }
  if (!data?.success) throw new Error(data?.error || "Otown Party couldn't send your code. Please try again.");
}