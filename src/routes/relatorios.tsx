import { pageHead } from "@/lib/page-head";
import { Button } from "@/components/ui/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import {
  BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
  AreaChart, Area, LineChart, Line,
} from "recharts";
import { TrendingUp, Target, DollarSign, Trophy, Users, Kanban } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiSkeleton } from "@/components/skeletons";
import { useLeads } from "@/hooks/use-leads";
import { useDeals, useRevenueSeries } from "@/hooks/use-dashboard";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL } from "@/lib/mock-data";

export const Route = createFileRoute("/relatorios")({
  head: () => pageHead("Relatórios"),
  component: RelatoriosPage,
});

const STAGES: { id: string; label: string; color: string }[] = [
  { id: "novo", label: "Novo", color: "oklch(0.65 0.02 250)" },
  { id: "contato_inicial", label: "Contato", color: "oklch(0.7 0.12 220)" },
  { id: "qualificacao", label: "Qualif.", color: "oklch(0.72 0.14 180)" },
  { id: "proposta", label: "Proposta", color: "oklch(0.78 0.16 80)" },
  { id: "negociacao", label: "Negoc.", color: "oklch(0.685 0.175 45)" },
  { id: "fechado", label: "Fechado", color: "oklch(0.72 0.21 142)" },
];

function useSellersRanking() {
  return useQuery({
    queryKey: ["ranking-vendedores"],
    queryFn: async () => {
      const [{ data: deals }, { data: profiles }] = await Promise.all([
        supabase.from("deals").select("owner_id, valor, stage"),
        supabase.from("profiles").select("id, full_name, email"),
      ]);
      const map = new Map<string, { name: string; fechados: number; valor: number }>();
      (profiles ?? []).forEach((p: any) =>
        map.set(p.id, { name: p.full_name || p.email, fechados: 0, valor: 0 }),
      );
      (deals ?? []).forEach((d: any) => {
        if (!d.owner_id) return;
        const cur = map.get(d.owner_id) ?? { name: "—", fechados: 0, valor: 0 };
        if (d.stage === "fechado") {
          cur.fechados += 1;
          cur.valor += Number(d.valor ?? 0);
        }
        map.set(d.owner_id, cur);
      });
      return Array.from(map.values())
        .filter((v) => v.fechados > 0 || v.valor > 0)
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 8);
    },
  });
}

function KpiTile({ label, value, icon: Icon, hint }: { label: string; value: string; icon: any; hint?: string }) {
  return (
    <div className="liquid-glass relative rounded-[24px] p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      </div>
      <div className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

const TOOLTIP_STYLE = {
  background: "var(--popover)",
  color: "var(--popover-foreground)",
  border: "1px solid var(--border)",
  borderRadius: 14,
  fontSize: 12,
  boxShadow: "var(--lg-shadow)",
} as const;

type PeriodKey = "7" | "30" | "90" | "all";
const PERIODS: { id: PeriodKey; label: string }[] = [
  { id: "7", label: "7 dias" },
  { id: "30", label: "30 dias" },
  { id: "90", label: "90 dias" },
  { id: "all", label: "Tudo" },
];

function RelatoriosPage() {
  const [period, setPeriod] = useState<PeriodKey>("30");
  const leads = useLeads();
  const deals = useDeals();
  const revenue = useRevenueSeries();
  const ranking = useSellersRanking();

  const cutoff = useMemo(() => {
    if (period === "all") return null;
    const d = new Date();
    d.setDate(d.getDate() - parseInt(period, 10));
    return d.getTime();
  }, [period]);

  const inPeriod = (iso?: string | null) => {
    if (!cutoff) return true;
    if (!iso) return false;
    return new Date(iso).getTime() >= cutoff;
  };

  const leadList = (leads.data ?? []).filter((l) => inPeriod(l.created_at));
  const dealList = (deals.data ?? []).filter((d: any) => inPeriod(d.created_at ?? d.fechado_em));

  // Funil
  const funnel = useMemo(
    () =>
      STAGES.map((s) => ({
        name: s.label,
        leads: leadList.filter((l) => l.status === s.id).length,
        color: s.color,
      })),
    [leadList],
  );

  // Origem dos melhores leads (ranking por receita fechada + score)
  const bestOrigins = useMemo(() => {
    const map = new Map<string, { origem: string; total: number; fechados: number; receita: number; scoreMedio: number; scoreSum: number; scoreCount: number }>();
    for (const l of leadList) {
      const key = (l.origem || "Desconhecida").trim() || "Desconhecida";
      const cur = map.get(key) ?? { origem: key, total: 0, fechados: 0, receita: 0, scoreMedio: 0, scoreSum: 0, scoreCount: 0 };
      cur.total += 1;
      if (l.status === "fechado") {
        cur.fechados += 1;
        cur.receita += Number(l.valor_estimado ?? 0);
      }
      if (typeof l.ai_score === "number") { cur.scoreSum += l.ai_score; cur.scoreCount += 1; }
      map.set(key, cur);
    }
    return Array.from(map.values())
      .map((v) => ({ ...v, scoreMedio: v.scoreCount > 0 ? Math.round(v.scoreSum / v.scoreCount) : 0, conversao: v.total > 0 ? Math.round((v.fechados / v.total) * 100) : 0 }))
      .sort((a, b) => b.receita - a.receita || b.scoreMedio - a.scoreMedio)
      .slice(0, 6);
  }, [leadList]);


  // Métricas
  const fechados = leadList.filter((l) => l.status === "fechado").length;
  const perdidos = leadList.filter((l) => l.status === "perdido").length;
  const total = leadList.length;
  const taxa = total > 0 ? Math.round((fechados / total) * 100) : 0;
  const receitaFechada = dealList
    .filter((d) => d.stage === "fechado")
    .reduce((a, d) => a + Number(d.valor ?? 0), 0);
  const ticket = fechados > 0 ? Math.round(receitaFechada / fechados) : 0;
  const pipeline = leadList
    .filter((l) => l.status !== "fechado" && l.status !== "perdido")
    .reduce((a, l) => a + Number(l.valor_estimado ?? 0), 0);

  const isLoading = leads.isLoading || deals.isLoading;

  return (
    <AppShell
      title="Relatórios"
      subtitle="Performance comercial em tempo real"
      action={
        <div className="liquid-glass relative flex flex-wrap items-center gap-1 rounded-full p-1">
          {PERIODS.map((p) => (
            <Button variant="unstyled" size="unstyled"
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className={[
                "relative z-10 rounded-full px-3 py-1 text-[11px] font-medium transition",
                period === p.id ? "liquid-well text-foreground" : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              {p.label}
            </Button>
          ))}
        </div>
      }
    >
      {isLoading ? (
        <KpiSkeleton count={4} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <KpiTile label="Taxa de fechamento" value={`${taxa}%`} icon={Target} hint={`${fechados} fechados / ${perdidos} perdidos`} />
          <KpiTile label="Receita fechada" value={formatBRL(receitaFechada)} icon={DollarSign} />
          <KpiTile label="Pipeline em aberto" value={formatBRL(pipeline)} icon={TrendingUp} />
          <KpiTile label="Ticket médio" value={formatBRL(ticket)} icon={Trophy} />
        </div>
      )}

      {!isLoading && (leads.data ?? []).length === 0 && (
        <div className="liquid-glass relative mt-5 grid place-items-center rounded-[28px] px-6 py-12 text-center">
          <div className="liquid-well mb-4 grid h-14 w-14 place-items-center rounded-2xl text-muted-foreground">
            <TrendingUp className="h-6 w-6" />
          </div>
          <h3 className="font-display text-lg font-semibold tracking-tight">Ainda não há dados para mostrar</h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">Os relatórios se preenchem sozinhos conforme os leads entram e avançam no Funil.</p>
          <div className="relative z-10 mt-5 flex flex-wrap justify-center gap-2">
            <Link to="/leads" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90">
              <Users className="h-4 w-4" /> Cadastrar leads
            </Link>
            <Link to="/pipeline" className="liquid-well liquid-well-hover inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-foreground">
              <Kanban className="h-4 w-4" /> Abrir Funil
            </Link>
          </div>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* Funil */}
        <div className="liquid-glass relative rounded-[28px] p-5">
          <h3 className="font-display text-base font-semibold tracking-tight">Funil de conversão</h3>
          <p className="text-xs text-muted-foreground">Volume de leads por estágio</p>
          <div className="mt-4 h-72">
            {isLoading ? (
              <Skeleton className="h-full w-full rounded-lg" />            
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={funnel} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis type="number" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis dataKey="name" type="category" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} width={70} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--lg-well)" }} />
                  <Bar dataKey="leads" radius={[0, 6, 6, 0]}>
                    {funnel.map((f, i) => (
                      <Bar key={i} dataKey="leads" fill={f.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Receita mensal */}
        <div className="liquid-glass relative rounded-[28px] p-5">
          <h3 className="font-display text-base font-semibold tracking-tight">Receita mensal</h3>
          <p className="text-xs text-muted-foreground">Previsto vs. fechado (últimos 7 meses, R$ mil)</p>
          <div className="mt-4 h-72">
            {revenue.isLoading ? (
              <Skeleton className="h-full w-full rounded-lg" />            
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenue.data ?? []}>
                  <defs>
                    <linearGradient id="rg1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.685 0.175 45)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="oklch(0.685 0.175 45)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="rg2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.72 0.21 142)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="oklch(0.72 0.21 142)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}k`} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--lg-well)" }} formatter={(v: number) => `R$ ${v}k`} />
                  <Area type="monotone" dataKey="previsto" stroke="oklch(0.685 0.175 45)" strokeWidth={2.5} fill="url(#rg1)" />
                  <Area type="monotone" dataKey="fechado" stroke="oklch(0.72 0.21 142)" strokeWidth={2.5} fill="url(#rg2)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Taxa de fechamento por mês (linha) */}
        <div className="liquid-glass relative rounded-[28px] p-5">
          <h3 className="font-display text-base font-semibold tracking-tight">Conversão prevista vs. fechada</h3>
          <p className="text-xs text-muted-foreground">Acompanhamento do desempenho mensal</p>
          <div className="mt-4 h-64">
            {revenue.isLoading ? (
              <Skeleton className="h-full w-full rounded-lg" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={(revenue.data ?? []).map((r) => ({
                  month: r.month,
                  taxa: r.previsto > 0 ? Math.round((r.fechado / r.previsto) * 100) : 0,
                }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--lg-well)" }} formatter={(v: number) => `${v}%`} />
                  <Line type="monotone" dataKey="taxa" stroke="oklch(0.72 0.21 142)" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Ranking de vendedores */}
        <div className="liquid-glass relative rounded-[28px] p-5">
          <h3 className="font-display text-base font-semibold tracking-tight">Ranking de vendedores</h3>
          <p className="text-xs text-muted-foreground">Top fechadores por receita</p>
          <div className="mt-4">
            {ranking.isLoading ? (
              <ul className="space-y-2">
                {[0,1,2,3].map((i) => (
                  <li key={i} className="liquid-well flex items-center gap-3 rounded-2xl p-3">
                    <Skeleton className="h-8 w-8 rounded-md" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-2/3" />
                      <Skeleton className="h-2.5 w-1/3" />
                    </div>
                    <Skeleton className="h-3 w-20" />
                  </li>
                ))}
              </ul>
            ) : (ranking.data ?? []).length === 0 ? (
              <div className="relative z-10 grid place-items-center gap-3 px-4 py-8 text-center">
                <p className="text-sm text-muted-foreground">Nenhum negócio fechado ainda.</p>
                <Link to="/pipeline" className="liquid-well liquid-well-hover inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-foreground">
                  <Kanban className="h-3.5 w-3.5" /> Abrir Funil
                </Link>
              </div>
            ) : (
              <ul className="space-y-2">
                {(ranking.data ?? []).map((r, i) => (
                  <li key={i} className="liquid-well flex items-center gap-3 rounded-2xl p-3">
                    <div className={`grid h-8 w-8 place-items-center rounded-md text-xs font-bold ${
                      i === 0 ? "bg-warning/20 text-warning" : i === 1 ? "bg-surface-3 text-foreground" : i === 2 ? "bg-primary/15 text-primary" : "bg-surface-3 text-muted-foreground"
                    }`}>{i + 1}</div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{r.name}</div>
                      <div className="text-[11px] text-muted-foreground">{r.fechados} {r.fechados === 1 ? "fechamento" : "fechamentos"}</div>
                    </div>
                    <div className="text-sm font-semibold tabular-nums text-success">{formatBRL(r.valor)}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Origem dos melhores leads */}
        <div className="liquid-glass relative rounded-[28px] p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold tracking-tight">Origem dos melhores leads</h3>
              <p className="text-xs text-muted-foreground">Onde nascem os leads que mais convertem em receita</p>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Top 6</span>
          </div>
          <div className="mt-4">
            {bestOrigins.length === 0 ? (
              <div className="relative z-10 grid place-items-center gap-3 px-4 py-8 text-center">
                <p className="text-sm text-muted-foreground">Cadastre a origem dos leads para ver este ranking.</p>
                <Link to="/leads" className="liquid-well liquid-well-hover inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-foreground">
                  <Users className="h-3.5 w-3.5" /> Ir para Leads
                </Link>
              </div>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {bestOrigins.map((o, i) => (
                  <li key={o.origem} className="liquid-well rounded-2xl p-3">
                    <div className="flex items-center gap-2">
                      <div className={`grid h-7 w-7 place-items-center rounded-md text-[11px] font-bold ${i === 0 ? "bg-warning/20 text-warning" : i === 1 ? "bg-primary/15 text-primary" : "bg-surface-3 text-muted-foreground"}`}>{i + 1}</div>
                      <div className="min-w-0 flex-1 truncate text-sm font-semibold">{o.origem}</div>
                      <div className="text-xs font-semibold tabular-nums text-success">{formatBRL(o.receita)}</div>
                    </div>
                    <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
                      <span><b className="text-foreground">{o.total}</b> leads</span>
                      <span><b className="text-foreground">{o.fechados}</b> fechados</span>
                      <span><b className="text-foreground">{o.conversao}%</b> conv.</span>
                      {o.scoreMedio > 0 && <span>score IA <b className="text-foreground">{o.scoreMedio}</b></span>}
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
                      <div className="h-full rounded-full bg-gradient-to-r from-primary to-success" style={{ width: `${Math.min(100, o.conversao)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
