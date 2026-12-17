// Compte une page vue pour la page admin. Aucun cookie, aucune adresse IP enregistrée.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

const Body = z.object({
  sessionId: z.string().regex(/^[\w-]{8,64}$/),
  path: z.string().min(1).max(200).regex(/^\/[^\s?#]*$/),
  referrerHost: z.string().max(120).optional().nullable(),
  lang: z.string().max(12).optional().nullable(),
  device: z.enum(["mobile", "tablette", "ordinateur"]).optional().nullable(),
});

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|curl|wget|python|scrapy|httpclient/i;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const { sessionId, path, referrerHost, lang, device } = parsed.data;

  const ua = req.headers.get("user-agent") ?? "";
  if (path === "/admin" || path.startsWith("/admin/")) return json({ counted: false, reason: "admin" });
  // L'en-tête peut être absent selon le chemin réseau : le navigateur filtre déjà les robots de son côté.
  if (ua && BOT.test(ua)) return json({ counted: false, reason: "bot" });

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { error } = await supabase.from("site_visits").insert({
    session_id: sessionId,
    path,
    referrer_host: referrerHost || null,
    lang: lang || null,
    device: device || null,
  });
  if (error) {
    console.error("track-visit error:", error.message);
    return json({ error: "storage failed" }, 500);
  }
  return json({ counted: true });
});
