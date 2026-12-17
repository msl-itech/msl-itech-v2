import { Navigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAdminSession } from "@/hooks/useAdminSession";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type DayRow = { day: string; visits: number; page_views: number; conversations: number; questions: number };
type Dashboard = {
  totals: { visits: number; page_views: number; conversations: number; questions: number };
  by_day: DayRow[];
  top_pages: { path: string; page_views: number; visits: number }[];
  sources: { source: string; visits: number }[];
  devices: { device: string; visits: number }[];
  topics: { topic: string; questions: number }[];
  top_questions: { question: string; times: number; last_asked: string }[];
  chat_pages: { page_path: string; conversations: number }[];
};

const PERIODS = [7, 30, 90] as const;

const visitsConfig = {
  visits: { label: "Visites", color: "hsl(var(--primary))" },
  page_views: { label: "Pages vues", color: "hsl(var(--primary) / 0.35)" },
} satisfies ChartConfig;

const chatConfig = {
  conversations: { label: "Conversations", color: "hsl(var(--primary))" },
  questions: { label: "Questions", color: "hsl(var(--primary) / 0.35)" },
} satisfies ChartConfig;

const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const nf = new Intl.NumberFormat("fr-FR");

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      {hint && <CardContent className="pt-0 text-xs text-muted-foreground">{hint}</CardContent>}
    </Card>
  );
}

function Empty({ children }: { children: string }) {
  return <p className="py-6 text-sm text-muted-foreground">{children}</p>;
}

/** Liste classée avec une barre proportionnelle. */
function RankList({ rows, unit }: { rows: { label: string; value: number }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="min-w-0 break-words">{r.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {nf.format(r.value)} {unit}
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function AdminDashboardPage() {
  const { status, email } = useAdminSession();
  const [params, setParams] = useSearchParams();
  const asked = Number(params.get("jours"));
  const days = (PERIODS as readonly number[]).includes(asked) ? asked : 30;
  const isAdmin = status === "admin";

  const dashboard = useQuery({
    queryKey: ["admin-dashboard", days],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_dashboard", { _days: days });
      if (error) throw error;
      return data as unknown as Dashboard;
    },
  });

  const recent = useQuery({
    queryKey: ["admin-recent-questions"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_questions")
        .select("id, created_at, question, topic, page_path")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  if (status === "loading") {
    return <div className="min-h-screen" role="status" aria-label="Chargement" />;
  }
  if (status === "signedOut") return <Navigate to="/admin/connexion" replace />;

  const signOut = () => supabase.auth.signOut();

  if (status === "denied") {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
          <h1 className="text-2xl font-semibold">Accès non autorisé</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Le compte {email} n'a pas accès aux statistiques. Si c'est une erreur, vérifiez que votre courriel est
            confirmé et qu'il fait partie des adresses autorisées.
          </p>
          <Button className="mt-6" variant="outline" onClick={signOut}>
            Se déconnecter
          </Button>
        </div>
      </main>
    );
  }

  const d = dashboard.data;
  const usage = d && d.totals.visits > 0 ? (d.totals.conversations / d.totals.visits) * 100 : null;
  const chartDays = d?.by_day.map((r) => ({ ...r, label: dayLabel(r.day) })) ?? [];

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">MSL-iTECH · Administration</p>
          <h1 className="mt-2 text-3xl font-semibold">Visites et assistant IA</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Période" className="flex rounded-md border border-border bg-card p-1">
            {PERIODS.map((p) => (
              <Button
                key={p}
                size="sm"
                variant={p === days ? "default" : "ghost"}
                aria-pressed={p === days}
                onClick={() =>
                  setParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.set("jours", String(p));
                    return next;
                  })
                }
              >
                {p} jours
              </Button>
            ))}
          </div>
          <Button size="sm" variant="outline" onClick={signOut}>
            Se déconnecter
          </Button>
        </div>
      </header>

      {dashboard.isError && (
        <p role="alert" className="mt-8 text-sm text-destructive">
          Les statistiques n'ont pas pu être chargées. Rechargez la page.
        </p>
      )}
      {dashboard.isLoading && <div className="mt-8 h-[600px]" role="status" aria-label="Chargement des statistiques" />}

      {d && (
        <>
          <section aria-label="Chiffres clés" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Visites" value={nf.format(d.totals.visits)} hint={`${nf.format(d.totals.page_views)} pages vues`} />
            <Kpi label="Conversations avec l'assistant" value={nf.format(d.totals.conversations)} />
            <Kpi label="Questions posées" value={nf.format(d.totals.questions)} />
            <Kpi
              label="Visites qui utilisent l'assistant"
              value={usage === null ? "—" : `${usage.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`}
              hint="Conversations rapportées aux visites"
            />
          </section>

          <section className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Visites par jour</CardTitle>
                <CardDescription>Heure du Maroc. Le comptage a démarré avec cette page admin.</CardDescription>
              </CardHeader>
              <CardContent>
                {d.totals.page_views === 0 ? (
                  <Empty>Aucune visite enregistrée sur cette période.</Empty>
                ) : (
                  <ChartContainer config={visitsConfig} className="h-64 w-full">
                    <BarChart data={chartDays}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="page_views" fill="var(--color-page_views)" radius={3} />
                      <Bar dataKey="visits" fill="var(--color-visits)" radius={3} />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Assistant IA par jour</CardTitle>
                <CardDescription>Conversations ouvertes et questions posées.</CardDescription>
              </CardHeader>
              <CardContent>
                {d.totals.questions === 0 ? (
                  <Empty>Aucune question posée à l'assistant sur cette période.</Empty>
                ) : (
                  <ChartContainer config={chatConfig} className="h-64 w-full">
                    <BarChart data={chartDays}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="questions" fill="var(--color-questions)" radius={3} />
                      <Bar dataKey="conversations" fill="var(--color-conversations)" radius={3} />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>
          </section>

          <section className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Questions les plus posées</CardTitle>
                <CardDescription>Questions identiques regroupées. Courriels et téléphones masqués.</CardDescription>
              </CardHeader>
              <CardContent>
                {d.top_questions.length === 0 ? (
                  <Empty>Aucune question pour le moment.</Empty>
                ) : (
                  <RankList rows={d.top_questions.map((q) => ({ label: q.question, value: q.times }))} unit="fois" />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Thèmes abordés</CardTitle>
                <CardDescription>Chaque question est classée selon ses mots-clés.</CardDescription>
              </CardHeader>
              <CardContent>
                {d.topics.length === 0 ? (
                  <Empty>Aucun thème pour le moment.</Empty>
                ) : (
                  <RankList rows={d.topics.map((t) => ({ label: t.topic, value: t.questions }))} unit="questions" />
                )}
                {d.chat_pages.length > 0 && (
                  <>
                    <h3 className="mb-3 mt-8 text-sm font-semibold">Pages où l'assistant est utilisé</h3>
                    <RankList
                      rows={d.chat_pages.map((p) => ({ label: p.page_path, value: p.conversations }))}
                      unit="conversations"
                    />
                  </>
                )}
              </CardContent>
            </Card>
          </section>

          <section className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-lg">Pages les plus vues</CardTitle>
              </CardHeader>
              <CardContent>
                {d.top_pages.length === 0 ? (
                  <Empty>Aucune page vue sur cette période.</Empty>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Page</TableHead>
                        <TableHead className="text-right">Pages vues</TableHead>
                        <TableHead className="text-right">Visites</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {d.top_pages.map((p) => (
                        <TableRow key={p.path}>
                          <TableCell className="break-all">{p.path}</TableCell>
                          <TableCell className="text-right tabular-nums">{nf.format(p.page_views)}</TableCell>
                          <TableCell className="text-right tabular-nums">{nf.format(p.visits)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Provenance et appareils</CardTitle>
              </CardHeader>
              <CardContent>
                {d.sources.length === 0 ? (
                  <Empty>Aucune donnée sur cette période.</Empty>
                ) : (
                  <>
                    <RankList rows={d.sources.map((s) => ({ label: s.source, value: s.visits }))} unit="visites" />
                    <h3 className="mb-3 mt-8 text-sm font-semibold">Appareils</h3>
                    <RankList rows={d.devices.map((s) => ({ label: s.device, value: s.visits }))} unit="visites" />
                  </>
                )}
              </CardContent>
            </Card>
          </section>
        </>
      )}

      <section className="mt-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Dernières questions</CardTitle>
            <CardDescription>Les 50 plus récentes, toutes périodes confondues.</CardDescription>
          </CardHeader>
          <CardContent>
            {recent.isError ? (
              <p role="alert" className="text-sm text-destructive">
                Les questions n'ont pas pu être chargées.
              </p>
            ) : !recent.data || recent.data.length === 0 ? (
              <Empty>{recent.isLoading ? "Chargement…" : "Aucune question pour le moment."}</Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Question</TableHead>
                    <TableHead>Thème</TableHead>
                    <TableHead>Page</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recent.data.map((q) => (
                    <TableRow key={q.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{dateTime(q.created_at)}</TableCell>
                      <TableCell className="min-w-[16rem]">{q.question}</TableCell>
                      <TableCell className="whitespace-nowrap">{q.topic}</TableCell>
                      <TableCell className="break-all text-muted-foreground">{q.page_path ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
