import { pageHead } from "@/lib/page-head";
import { Button } from "@/components/ui/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { LeadFormDialog } from "@/components/lead-form-dialog";
import {
  TrendingUp, Target, DollarSign,
  CheckCircle2, Sparkles, Plus, ArrowRight, Phone, Mail, Zap, ChevronDown, LayoutGrid,
} from "@/components/ui/icons";
import { LaunchIcon } from "@/components/launch-icon";
import { useDashboardWidgets, WIDGET_LABELS, type WidgetId } from "@/hooks/use-dashboard-widgets";
import {
  AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";
import { formatBRL as formatBRLRaw } from "@/lib/mock-data";
import { useLeads, type LeadStatus } from "@/hooks/use-leads";
import { useActivities, useDeals, useRevenueSeries } from "@/hooks/use-dashboard";
import { useEntries, computeEntryReceived, startOfMonth, endOfMonth } from "@/hooks/use-finance";
import { useAllPayments } from "@/hooks/use-payments";
import { useInsights } from "@/hooks/use-insights";
import { usePrivacyMode } from "@/hooks/use-privacy";
import { PrivacyToggle } from "@/components/privacy-toggle";
import { useRealtimeSync } from "@/hooks/use-realtime";
import { Skeleton } from "@/components/ui/skeleton";
import { ListSkeleton } from "@/components/skeletons";
import { TodayPriorities } from "@/components/today-priorities";

export const Route = createFileRoute("/")({
  head: () => pageHead("Início"),
  component: DashboardPage,
});

const STAGES: { id: LeadStatus; label: string }[] = [
  { id: "novo", label: "Novo Lead" },
  { id: "contato_inicial", label: "Contato Inicial" },
  { id: "qualificacao", label: "Qualificação" },
  { id: "proposta", label: "Proposta" },
  { id: "negociacao", label: "Negociação" },
  { id: "fechado", label: "Fechado" },
  { id: "perdido", label: "Perdido" },
];

/** Cor da barra do funil: neutra por padrão, verde só no ganho, vermelho suave na perda. */
function stageFill(id: LeadStatus) {
  if (id === "fechado") return "var(--primary)";
  if (id === "perdido") return "color-mix(in oklab, var(--destructive) 45%, transparent)";
  return "color-mix(in oklab, var(--foreground) 16%, transparent)";
}

const CAPSULE_ITEM = "relative z-20 inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-[var(--lg-well-hover)] hover:text-foreground";
const MENU = "absolute bottom-[calc(100%+0.5rem)] z-20 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-elevated";

function GlassCard({ id, className = "", children }: { id?: string; className?: string; children: ReactNode }) {
  return <section id={id} className={`liquid-glass scroll-mt-24 rounded-[28px] ${className}`}>{children}</section>;
}

function CardHead({ title, hint, right }: { title: string; hint?: string; right?: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-5 pt-5 md:px-6 md:pt-6">
      <div className="min-w-0">
        <h2 className="truncate font-display text-lg font-semibold tracking-tight">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

const ACTIVITY_ICONS: Record<string, any> = {
  ligacao: Phone,
  email: Mail,
  whatsapp: Mail,
  reuniao: CheckCircle2,
  nota: Sparkles,
  movimentacao: Zap,
  tarefa: Zap,
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  return `há ${d}d`;
}

type Periodo = "hoje" | "semana" | "mes" | "tudo";
const PERIODO_LABEL: Record<Periodo, string> = { hoje: "Hoje", semana: "Esta semana", mes: "Este mês", tudo: "Todo o período" };
const PERIODO_DAYS: Record<Periodo, number | null> = { hoje: 1, semana: 7, mes: 30, tudo: null };

export function DashboardPage() {
  useRealtimeSync([
    { table: "leads", queryKeys: [["leads"]] },
    { table: "deals", queryKeys: [["deals"], ["revenue_series"]] },
    { table: "activities", queryKeys: [["activities"]] },
    { table: "ai_insights", queryKeys: [["ai_insights"]] },
    { table: "financial_entries", queryKeys: [["fin-entries"], ["revenue_series"]] },
    { table: "financial_payments", queryKeys: [["fin-payments-all"], ["fin-entries"]] },
    { table: "projects", queryKeys: [["projects"]] },
  ]);
  const [periodo, setPeriodo] = useState<Periodo>("semana");
  const [periodoOpen, setPeriodoOpen] = useState(false);
  const [widgetsOpen, setWidgetsOpen] = useState(false);
  const { visible, toggle, reset } = useDashboardWidgets();
  const { hidden, toggle: togglePrivacy } = usePrivacyMode();
  const formatBRL = (n: number) => (hidden ? "•••••" : formatBRLRaw(n));

  const leads = useLeads();
  const deals = useDeals();
  const activities = useActivities(5);
  const revenue = useRevenueSeries();
  const insights = useInsights("todas");
  const entries = useEntries();
  const payments = useAllPayments();

  const leadList = leads.data ?? [];
  const dealList = deals.data ?? [];
  const entryList = entries.data ?? [];
  const paymentList = payments.data ?? [];

  const periodDays = PERIODO_DAYS[periodo];
  const cutoffMs = periodDays != null ? Date.now() - periodDays * 864e5 : 0;
  const leadsPeriodo = periodDays == null
    ? leadList
    : leadList.filter((l) => new Date(l.created_at).getTime() >= cutoffMs);

  const stageCounts = STAGES.map((s) => {
    const count = leadList.filter((l) => l.status === s.id).length;
    const value = leadList.filter((l) => l.status === s.id).reduce((acc, l) => acc + Number(l.valor_estimado ?? 0), 0);
    return { ...s, count, value };
  });

  const totalPipeline = leadList
    .filter((l) => l.status !== "fechado" && l.status !== "perdido")
    .reduce((a, l) => a + Number(l.valor_estimado ?? 0), 0);

  // "Fechado no mês" agora usa receita REAL recebida (pagamentos + entradas pagas),
  // excluindo canceladas — em vez de somar deals.valor que ignorava exclusões/cancelamentos.
  const ini = startOfMonth();
  const fim = endOfMonth();
  const inMonthDate = (iso: string | null | undefined) => !!iso && new Date(iso) >= ini && new Date(iso) <= fim;

  const wonMonth = (() => {
    // Pagamentos parciais registrados no mês
    const fromPayments = paymentList
      .filter((p) => inMonthDate(p.pago_em + "T12:00:00"))
      .reduce((s, p) => s + Number(p.valor || 0), 0);
    // Entradas marcadas como pagas no mês SEM pagamentos parciais (evita duplicidade)
    const paidEntriesIds = new Set(paymentList.map((p) => p.entry_id));
    const fromEntries = entryList
      .filter((e) => e.status === "pago" && !paidEntriesIds.has(e.id) && inMonthDate((e.recebido_em || e.created_at) + (e.recebido_em ? "T12:00:00" : "")))
      .reduce((s, e) => s + computeEntryReceived(e, paymentList), 0);
    return fromPayments + fromEntries;
  })();

  const oportunidadesAbertas = leadList.filter((l) => l.status !== "fechado" && l.status !== "perdido").length;
  const maxStage = Math.max(1, ...stageCounts.map((s) => s.count));

  const topInsights = (insights.data ?? []).filter((i) => !i.lido).slice(0, 3);
  const topActivities = (activities.data ?? []).slice(0, 5);
  const isLoading = leads.isLoading || deals.isLoading;
  const revenueHasData = (revenue.data ?? []).some((item) => Number(item.previsto) > 0 || Number(item.fechado) > 0);

  const hour = new Date().getHours();
  const greeting = hour < 5 ? "Boa madrugada" : hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  const sections: { id: string; label: string; icon: any; count?: number; show: boolean }[] = [
    { id: "prioridades", label: "Prioridades", icon: Target, show: true },
    { id: "receita", label: "Receita", icon: DollarSign, show: visible.receita },
    { id: "launch", label: "Launch", icon: Sparkles, count: topInsights.length, show: visible.insights },
    { id: "funil", label: "Funil", icon: TrendingUp, count: oportunidadesAbertas, show: visible.pipeline },
    { id: "atividade", label: "Atividade", icon: Zap, show: visible.atividade },
  ];
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <AppShell
      title={greeting}
      subtitle={new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
      floatingAction={
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+88px)] z-40 flex justify-center px-3 md:bottom-5">
        <div role="toolbar" aria-label="Ações do Início" className="liquid-glass pointer-events-auto relative z-30 inline-flex max-w-full items-center gap-0.5 rounded-full p-1">
          <PrivacyToggle
            hidden={hidden}
            onToggle={togglePrivacy}
            className="relative z-20 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-[var(--lg-well-hover)] hover:text-foreground"
          />
          <div className="relative z-20">
            <Button variant="unstyled" size="unstyled"
              onClick={() => { setWidgetsOpen((v) => !v); setPeriodoOpen(false); }}
              className={CAPSULE_ITEM}
              title="Personalizar"
              aria-label="Personalizar"
              aria-expanded={widgetsOpen}
            >
              <LayoutGrid className="h-4 w-4" /> <span className="hidden sm:inline">Personalizar</span>
            </Button>
            {widgetsOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setWidgetsOpen(false)} />
                <div className={`${MENU} left-0 w-64 sm:left-auto sm:right-0`}>
                  <div className="px-4 pb-1 pt-3 text-xs text-muted-foreground">Mostrar no Início</div>
                  {(Object.keys(WIDGET_LABELS) as WidgetId[]).map((id) => (
                    <label key={id} className="flex cursor-pointer items-center justify-between gap-2 px-4 py-2 text-sm transition hover:bg-muted">
                      <span>{WIDGET_LABELS[id]}</span>
                      <input
                        type="checkbox"
                        checked={visible[id]}
                        onChange={() => toggle(id)}
                        className="h-4 w-4 accent-primary"
                      />
                    </label>
                  ))}
                  <Button variant="unstyled" size="unstyled"
                    onClick={() => { reset(); setWidgetsOpen(false); }}
                    className="w-full border-t border-border px-4 py-2.5 text-left text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  >
                    Restaurar padrão
                  </Button>
                </div>
              </>
            )}
          </div>
          <div className="relative z-20">
            <Button variant="unstyled" size="unstyled"
              onClick={() => { setPeriodoOpen((v) => !v); setWidgetsOpen(false); }}
              className={CAPSULE_ITEM}
              aria-expanded={periodoOpen}
            >
              {PERIODO_LABEL[periodo]} <ChevronDown className="h-3.5 w-3.5" />
            </Button>
            {periodoOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setPeriodoOpen(false)} />
                <div className={`${MENU} right-0 w-44 py-1`}>
                  {(Object.keys(PERIODO_LABEL) as Periodo[]).map((p) => (
                    <Button variant="unstyled" size="unstyled"
                      key={p}
                      onClick={() => { setPeriodo(p); setPeriodoOpen(false); }}
                      className={`flex w-full items-center justify-between px-4 py-2 text-left text-sm transition hover:bg-muted ${periodo === p ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                    >
                      {PERIODO_LABEL[p]}
                      {periodo === p && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                    </Button>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="relative z-20">
            <LeadFormDialog
              trigger={
                <Button variant="unstyled" size="unstyled" className="relative z-20 inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:brightness-95">
                  <Plus className="h-4 w-4" /> Novo lead
                </Button>
              }
            />
          </div>
        </div>
        </div>
      }
    >
      <div className="relative isolate pb-20 md:pb-16">
        {/* Luz ambiente atrás do vidro */}
        <div aria-hidden="true" className="liquid-aurora pointer-events-none absolute inset-0 -z-10" />

        {/* Atalhos de seção */}
        <nav aria-label="Seções do Início" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {sections.filter((s) => s.show).map(({ id, label, icon: Icon, count }) => (
            <Button key={id} variant="unstyled" size="unstyled" onClick={() => goTo(id)}
              className="liquid-glass inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium text-foreground transition-transform hover:-translate-y-px">
              <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              {label}
              {count != null && count > 0 && (
                <span className={"rounded-full bg-foreground px-1.5 py-px text-[11px] font-semibold tabular-nums text-background" + (hidden ? " privacy-hidden" : "")}>{count}</span>
              )}
            </Button>
          ))}
        </nav>

        {/* Um número só, grande */}
        {visible.kpis && (
          <div className="px-1 pb-8 pt-10 md:pb-10 md:pt-14">
            <div className="text-sm text-muted-foreground">Recebido neste mês</div>
            <div className="mt-2 break-words font-display text-5xl font-semibold leading-none tracking-tight tabular-nums md:text-7xl">
              {isLoading ? <Skeleton className="h-14 w-64 rounded-2xl md:h-[72px]" /> : formatBRL(wonMonth)}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              <span className={hidden ? "privacy-hidden" : undefined}>
                <strong className="font-semibold text-foreground">{leadsPeriodo.length}</strong> {leadsPeriodo.length === 1 ? "lead novo" : "leads novos"} · {PERIODO_LABEL[periodo].toLowerCase()}
              </span>
              <span className="mx-2">·</span>
              <span><strong className="font-semibold text-foreground">{formatBRL(totalPipeline)}</strong> em aberto no funil</span>
            </p>
          </div>
        )}

        <div className={visible.kpis ? "" : "mt-6"}>
          <TodayPriorities />
        </div>

        {(visible.receita || visible.insights) && (
          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            {visible.receita && (
              <GlassCard id="receita" className={visible.insights ? "xl:col-span-2" : "xl:col-span-3"}>
                <CardHead
                  title="Receita"
                  hint="Previsto e fechado nos últimos 7 meses"
                  right={
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-muted-foreground" />Previsto</span>
                      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" />Fechado</span>
                    </div>
                  }
                />
                <div className={"h-72 px-2 pb-4 pt-4" + (hidden ? " privacy-hidden" : "")}>
                  {revenue.isLoading ? (
                    <Skeleton className="mx-4 h-full rounded-2xl" />
                  ) : revenueHasData ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={revenue.data ?? []} margin={{ top: 10, right: 24, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--muted-foreground)" stopOpacity={0.18} />
                            <stop offset="100%" stopColor="var(--muted-foreground)" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.4} />
                            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} stroke="var(--border)" />
                        <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}k`} />
                        <Tooltip
                          contentStyle={{ background: "var(--popover)", color: "var(--popover-foreground)", border: "1px solid var(--border)", borderRadius: 14, fontSize: 12, boxShadow: "var(--shadow-elevated)" }}
                          labelStyle={{ color: "var(--popover-foreground)" }}
                          formatter={(v: number) => `R$ ${v}k`}
                        />
                        <Area type="monotone" dataKey="previsto" stroke="var(--muted-foreground)" strokeWidth={2} fill="url(#g1)" />
                        <Area type="monotone" dataKey="fechado" stroke="var(--primary)" strokeWidth={2.5} fill="url(#g2)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="grid h-full place-items-center px-6 text-center">
                      <div>
                        <div className="text-sm font-semibold">Ainda não há receita para comparar</div>
                        <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">Coloque valores nos leads e registre recebimentos para ver previsto e fechado.</p>
                        <Link to="/pipeline" className="liquid-well liquid-well-hover mt-4 inline-flex items-center gap-1 rounded-full px-4 py-2 text-xs font-semibold">Abrir funil <ArrowRight className="h-3 w-3" /></Link>
                      </div>
                    </div>
                  )}
                </div>
              </GlassCard>
            )}

            {/* Launch fala, em vez de mais um painel de cartões */}
            {visible.insights && (
              <GlassCard id="launch" className={visible.receita ? "" : "xl:col-span-3"}>
                <CardHead
                  title="Launch"
                  hint="O que merece sua atenção"
                  right={<Link to="/insights" className="text-xs text-muted-foreground transition-colors hover:text-foreground">Ver tudo</Link>}
                />
                <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 p-5 md:p-6">
                  <div className="grid h-9 w-9 place-items-center rounded-full bg-foreground text-primary">
                    <LaunchIcon className="h-4 w-4" />
                  </div>
                  <div className="space-y-2">
                    {insights.isLoading ? (
                      [0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)
                    ) : topInsights.length === 0 ? (
                      <div className="liquid-well rounded-2xl rounded-tl-md px-4 py-3 text-sm text-muted-foreground">
                        Nada novo por aqui. Quando eu analisar seus leads, os avisos aparecem neste espaço.
                      </div>
                    ) : topInsights.map((i, idx) => {
                      const label = i.prioridade === "urgente" ? "Urgente" : i.prioridade === "alta" ? "Alta prioridade" : i.prioridade === "media" ? "Atenção" : null;
                      const dot = i.prioridade === "urgente" ? "bg-destructive" : i.prioridade === "alta" ? "bg-primary" : "bg-warning";
                      return (
                        <Link key={i.id} to="/insights"
                          className={`liquid-well liquid-well-hover block rounded-2xl px-4 py-3 ${idx === 0 ? "rounded-tl-md" : ""}`}>
                          {label && (
                            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                              <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />{label}
                            </div>
                          )}
                          <div className="text-sm font-semibold leading-snug">{i.titulo}</div>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{i.conteudo}</p>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </GlassCard>
            )}
          </div>
        )}

        {(visible.pipeline || visible.atividade) && (
          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            {visible.pipeline && (
              <GlassCard id="funil" className={visible.atividade ? "xl:col-span-2" : "xl:col-span-3"}>
                <CardHead
                  title="Funil"
                  hint="Leads e valor em cada etapa"
                  right={<Link to="/pipeline" className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground">Abrir <ArrowRight className="h-3 w-3" /></Link>}
                />
                <ul className="space-y-3 p-5 md:p-6">
                  {stageCounts.map((s) => (
                    <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[8rem_minmax(0,1fr)_2rem_6.5rem]">
                      <div className="truncate text-sm text-muted-foreground">{s.label}</div>
                      <div className="liquid-well order-last col-span-2 h-2 overflow-hidden rounded-full sm:order-none sm:col-span-1">
                        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(s.count / maxStage) * 100}%`, background: stageFill(s.id) }} />
                      </div>
                      <div className={"hidden text-right text-sm font-semibold tabular-nums sm:block" + (hidden ? " privacy-hidden" : "")}>{s.count}</div>
                      <div className="text-right text-sm tabular-nums">
                        <span className={"mr-2 font-semibold sm:hidden" + (hidden ? " privacy-hidden" : "")}>{s.count}</span>
                        <span className="text-muted-foreground">{formatBRL(s.value)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </GlassCard>
            )}

            {visible.atividade && (
              <GlassCard id="atividade" className={visible.pipeline ? "" : "xl:col-span-3"}>
                <CardHead title="Atividade recente" />
                {activities.isLoading ? (
                  <ListSkeleton rows={5} />
                ) : topActivities.length === 0 ? (
                  <div className="px-6 py-10 text-center text-sm text-muted-foreground">Nenhuma atividade registrada ainda.</div>
                ) : (
                  <ul className="space-y-1 p-3 md:p-4">
                    {topActivities.map((a) => {
                      const Icon = ACTIVITY_ICONS[a.tipo] ?? Sparkles;
                      return (
                        <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl px-2 py-2.5">
                          <div className="liquid-well grid h-8 w-8 place-items-center rounded-full text-muted-foreground">
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm leading-snug">{a.descricao}</p>
                            <div className="mt-0.5 text-[11px] text-muted-foreground"><span className="capitalize">{a.tipo}</span> · {timeAgo(a.created_at)}</div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </GlassCard>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
