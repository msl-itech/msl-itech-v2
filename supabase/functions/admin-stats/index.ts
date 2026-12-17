// Statistiques de l'espace admin : l'accès est un mot de passe unique (secret ADMIN_PASSWORD),
// vérifié ici ; le navigateur ne lit jamais les tables directement.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

const Body = z.object({
  password: z.string().min(1).max(200),
  days: z.number().int().min(1).max(365).default(30),
});

async function digest(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

/** Comparaison en temps constant (sur les empreintes, donc sans fuite de longueur). */
async function samePassword(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);

  const expected = Deno.env.get("ADMIN_PASSWORD") ?? "";
  if (expected.length < 8) return json({ error: "not configured" }, 503);
  if (!(await samePassword(parsed.data.password, expected))) {
    // Ralentit les essais en série.
    await new Promise((resolve) => setTimeout(resolve, 800));
    return json({ error: "wrong password" }, 401);
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const [dashboard, recent] = await Promise.all([
    supabase.rpc("admin_dashboard", { _days: parsed.data.days }),
    supabase
      .from("chat_questions")
      .select("id, created_at, question, topic, page_path")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(50),
  ]);
  if (dashboard.error || recent.error) {
    console.error("admin-stats", dashboard.error?.message, recent.error?.message);
    return json({ error: "stats unavailable" }, 500);
  }
  return json({ dashboard: dashboard.data, recent: recent.data });
});
