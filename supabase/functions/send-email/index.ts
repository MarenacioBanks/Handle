// Supabase Edge Function: send-email
// Uses RESEND_API_KEY (server secret)

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

type SendEmailRequest = {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  from?: string;
  reply_to?: string;
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
    },
  });
}

serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) return json(500, { error: "Missing RESEND_API_KEY" });

  let payload: SendEmailRequest;
  try {
    payload = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  if (!payload.to || !payload.subject || (!payload.text && !payload.html)) {
    return json(400, { error: "to, subject, and one of text/html are required" });
  }

  const defaultFrom = Deno.env.get("RESEND_FROM") ?? "Handle <no-reply@handle.invalid>";
  const from = payload.from ?? defaultFrom;

  const resendResp = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
      reply_to: payload.reply_to,
    }),
  });

  const data = await resendResp.json().catch(() => null);

  if (!resendResp.ok) {
    return json(resendResp.status, { error: "Email provider error", details: data });
  }

  return json(200, { ok: true, provider: "resend", data });
});
