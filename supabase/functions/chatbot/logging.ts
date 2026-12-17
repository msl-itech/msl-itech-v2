// Journal des questions posées à l'assistant (page admin).
// Les courriels et numéros de téléphone sont masqués avant enregistrement.
import { createClient } from "npm:@supabase/supabase-js@2";

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?:\+|00)?\d[\d\s().-]{7,}\d/g;

export function redact(text: string): string {
  return text.replace(EMAIL, "[courriel]").replace(PHONE, "[téléphone]").replace(/\s+/g, " ").trim().slice(0, 500);
}

const TOPICS: { label: string; pattern: RegExp }[] = [
  { label: "Prix et budget", pattern: /\b(prix|tarifs?|co[uû]ts?|combien|budget|devis|€|mad|dh|dirhams?)\b/i },
  { label: "Facturation électronique", pattern: /(facturation [ée]lectronique|e-?facture|e-?invoic|dgi|peppol|conformit[ée])/i },
  { label: "Rendez-vous et contact", pattern: /(rendez-vous|rdv|d[ée]mo|rappel|contacter|joindre|appeler|[ée]change|audit)/i },
  { label: "Site web", pattern: /(site web|site internet|site vitrine|e-?commerce|wordpress|refonte|landing|react)/i },
  { label: "Marketing digital", pattern: /\b(seo|geo|ads|r[ée]f[ée]rencement|marketing|acquisition|leads?|publicit[ée])\b/i },
  { label: "Odoo et ERP", pattern: /\b(odoo|erp|crm|stock|comptabilit[ée]|facturation|paie|rh|production|migration|sage|module|int[ée]gra)/i },
];

export function classifyTopic(text: string): string {
  return TOPICS.find((t) => t.pattern.test(text))?.label ?? "Autre";
}

export async function logQuestion(input: {
  conversationId: unknown;
  pagePath: unknown;
  palier: string;
  messages: { role: string; content: unknown }[];
}): Promise<void> {
  try {
    const last = input.messages[input.messages.length - 1];
    if (!last || last.role !== "user" || typeof last.content !== "string") return;
    const question = redact(last.content);
    if (!question) return;
    const conversationId =
      typeof input.conversationId === "string" && /^[\w-]{8,64}$/.test(input.conversationId)
        ? input.conversationId
        : crypto.randomUUID();
    const pagePath =
      typeof input.pagePath === "string" && input.pagePath.startsWith("/") ? input.pagePath.slice(0, 200) : null;
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { error } = await supabase.from("chat_questions").insert({
      conversation_id: conversationId,
      question,
      topic: classifyTopic(question),
      page_path: pagePath,
      palier: input.palier,
      position: input.messages.filter((m) => m.role === "user").length,
    });
    if (error) console.error("chat log error:", error.message);
  } catch (e) {
    console.error("chat log error:", e);
  }
}
