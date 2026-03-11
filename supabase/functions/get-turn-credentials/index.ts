import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Generates time-limited TURN credentials using coturn's use-auth-secret mechanism:
//   username = "<unix_expiry_timestamp>:<user_id>"
//   credential = BASE64(HMAC-SHA1(username, TURN_SECRET))
// Set TURN_SECRET in Supabase Function secrets — must match static-auth-secret in turnserver.conf

const TURN_SECRET = Deno.env.get('TURN_SECRET');
const TURN_HOST = Deno.env.get('TURN_HOST') ?? '50.116.38.158';
const TTL_SECONDS = 86400; // credentials valid for 24 hours

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, content-type',
      },
    });
  }

  // Verify the caller is an authenticated Handle user
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  if (!TURN_SECRET) {
    console.error('[turn-credentials] TURN_SECRET env var is not set');
    return new Response(JSON.stringify({ error: 'TURN not configured' }), { status: 503 });
  }

  // Build the username and HMAC-SHA1 credential
  const expiry = Math.floor(Date.now() / 1000) + TTL_SECONDS;
  const username = `${expiry}:${user.id}`;

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(TURN_SECRET),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );

  const signatureBuffer = await crypto.subtle.sign(
    'HMAC',
    keyMaterial,
    new TextEncoder().encode(username)
  );

  const credential = btoa(String.fromCharCode(...new Uint8Array(signatureBuffer)));

  const iceServers = [
    { urls: `stun:${TURN_HOST}:3478` },
    {
      urls: [
        `turn:${TURN_HOST}:3478?transport=udp`,
        `turn:${TURN_HOST}:3478?transport=tcp`,
      ],
      username,
      credential,
    },
  ];

  return new Response(JSON.stringify({ iceServers, ttl: TTL_SECONDS }), {
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
});
