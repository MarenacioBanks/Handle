// Supabase Edge Function: receive-email
// Webhook endpoint for inbound email from Resend (or similar provider).
// Parses the incoming payload and inserts it into the mailbox table.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  // Verify webhook secret (optional but recommended)
  const webhookSecret = Deno.env.get("INBOUND_EMAIL_WEBHOOK_SECRET");
  if (webhookSecret) {
    const authHeader = req.headers.get("authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    if (token !== webhookSecret) {
      return json(401, { error: "Unauthorized" });
    }
  }

  // Initialize Supabase client with service role for inserting inbound mail
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  let payload: {
    from: string;
    from_name?: string;
    to: string | string[];
    subject: string;
    text?: string;
    html?: string;
    in_reply_to_provider_id?: string;
  };

  try {
    payload = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  if (!payload.from || !payload.to || !payload.subject) {
    return json(400, { error: "from, to, and subject are required" });
  }

  // Normalize `to` into an array
  const recipients = Array.isArray(payload.to) ? payload.to : [payload.to];
  const results: { to: string; status: string; error?: string }[] = [];

  for (const toAddr of recipients) {
    // Extract the local part to find the Handle user
    const normalizedTo = toAddr.toLowerCase().trim();

    // Look up user by email_alias
    const { data: user, error: lookupError } = await supabase
      .from("users")
      .select("id, email_alias")
      .eq("email_alias", normalizedTo)
      .maybeSingle();

    if (lookupError || !user) {
      results.push({ to: toAddr, status: "skipped", error: "User not found" });
      continue;
    }

    // If replying to an existing thread, find the thread_id
    let threadId: string | null = null;
    let inReplyTo: string | null = null;

    if (payload.in_reply_to_provider_id) {
      const { data: parentMsg } = await supabase
        .from("mailbox")
        .select("id, thread_id")
        .eq("provider_id", payload.in_reply_to_provider_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (parentMsg) {
        threadId = parentMsg.thread_id ?? parentMsg.id;
        inReplyTo = parentMsg.id;
      }
    }

    // Insert the inbound email
    const { error: insertError } = await supabase.from("mailbox").insert({
      user_id: user.id,
      direction: "inbound",
      from_address: payload.from,
      from_name: payload.from_name ?? null,
      to_address: normalizedTo,
      to_name: null,
      subject: payload.subject,
      body_text: payload.text ?? null,
      body_html: payload.html ?? null,
      thread_id: threadId,
      in_reply_to: inReplyTo,
      sent_at: new Date().toISOString(),
    });

    if (insertError) {
      results.push({ to: toAddr, status: "error", error: insertError.message });
    } else {
      results.push({ to: toAddr, status: "delivered" });
    }
  }

  return json(200, { ok: true, results });
});
