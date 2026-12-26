import { beforeEach, describe, expect, it, vi } from "vitest";
import { otownSender } from "../../supabase/functions/send-partner-otp/email";

const mocks = vi.hoisted(() => ({ invoke: vi.fn(), signInWithOtp: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  functions: { invoke: mocks.invoke }, auth: { signInWithOtp: mocks.signInWithOtp },
} }));
import { requestRaveMeetCode } from "./ravemeet-auth";

beforeEach(() => vi.clearAllMocks());
describe("RaveMeet Resend signup", () => {
  it("requests the Resend sender, not default authentication email", async () => {
    mocks.invoke.mockResolvedValue({ data: { success: true }, error: null });
    await requestRaveMeetCode(" Raver@Example.com ");
    expect(mocks.invoke).toHaveBeenCalledWith("send-partner-otp", { body: { email: "raver@example.com" } });
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });
  it("does not fall back to default email when Resend fails", async () => {
    mocks.invoke.mockResolvedValue({ data: { error: "Resend unavailable" }, error: null });
    await expect(requestRaveMeetCode("raver@example.com")).rejects.toThrow("Resend unavailable");
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });
  it("uses Otown Party and the existing ticket sender mailbox", () => {
    expect(otownSender("Tickets <tickets@otownparty.com>")).toBe("Otown Party <tickets@otownparty.com>");
    expect(otownSender("tickets@otownparty.com")).toBe("Otown Party <tickets@otownparty.com>");
  });
  it("refuses missing and default senders rather than silently replacing the brand", () => {
    for (const sender of [undefined, "", "Otown Party <onboarding@resend.dev>", "Auth <noreply@lovable.dev>"]) {
      expect(() => otownSender(sender)).toThrow("verified Resend sender");
    }
  });
});