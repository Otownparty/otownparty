export function otownSender(configured: string | undefined): string {
  const address = configured?.trim().match(/^(?:[^<>]*<)?([^<>\s@]+@[^<>\s@]+)(?:>)?$/)?.[1];
  if (!address || /@(?:resend\.dev|.*lovable\.(?:app|dev))$/i.test(address)) {
    throw new Error("Otown Party's verified Resend sender isn't configured. No code was sent.");
  }
  // Reuse the exact verified mailbox used for ticket delivery, not an invented one.
  return `Otown Party <${address}>`;
}

export function codeEmail(code: string) {
  if (!/^\d{6,8}$/.test(code)) throw new Error("The sign-in provider did not generate a valid code.");
  return {
    subject: "Your Otown Party RaveMeet sign-in code",
    text: `Otown Party — RaveMeet\n\nYour sign-in code is: ${code}\n\nEnter this code on the RaveMeet page where you requested it. Do not share it. If you didn't request it, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;background:#fff;color:#0a0a0a;max-width:600px;margin:0 auto;padding:24px"><h1 style="color:#f5a623;margin:0 0 4px">Otown Party</h1><p style="color:#666">RaveMeet</p><p>Here's your sign-in code:</p><div style="border:1px solid #eee;border-radius:12px;padding:24px;text-align:center;background:#fafafa;font-size:36px;letter-spacing:6px;font-weight:bold">${code}</div><p>Enter this code on the RaveMeet page where you requested it.</p><p style="font-size:13px;color:#666">Do not share this code. If you didn't request it, you can ignore this email.</p></div>`,
  };
}