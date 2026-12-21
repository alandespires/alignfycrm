import { pageHead } from "@/lib/page-head";
import { Button } from "@/components/ui/button";
import { dealsQueryOptions } from "@/hooks/use-deals";
import { leadsQueryOptions } from "@/hooks/use-leads";
import { getActiveTenantId } from "@/contexts/tenant-context";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent, useDraggable, useDroppable,
} from "@dnd-kit/core";
import { AppShell } from "@/components/app-shell";
import { FunnelViewSwitch } from "@/components/funnel-view-switch";
import { LeadFormDialog } from "@/components/lead-form-dialog";
import { LeadDetailDrawer } from "@/components/lead-detail-drawer";
import { LostReasonPanel } from "@/components/lost-reason-panel";
import { createContext, useContext } from "react";
const OpenLeadContext = createContext<(id: string) => void>(() => {});
import { RealtimeBadge } from "@/components/realtime-badge";
import { formatBRL } from "@/lib/mock-data";
import { useLeads, useUpdateLeadStatus, type LeadStatus } from "@/hooks/use-leads";
import { useTasks } from "@/hooks/use-tasks";
import { useTeam } from "@/hooks/use-commercial-role";
import { useAuth } from "@/contexts/auth-context";
import {
  applyFunnelFilters, daysInStage, funnelOrigins, isForecastFilter, isForecastOverdue, isOpenLead, isStalled,
  nextStepByLead, FORECAST_FILTERS, FORECAST_LABEL, type FunnelLead, type NextStep,
} from "@/lib/leads/funnel-filters";
import { useRealtimeSync } from "@/hooks/use-realtime";
import { Plus, Search, X, Clock, ListChecks } from "@/components/ui/icons";
import { KanbanSkeleton } from "@/components/skeletons";

const STAGES: { id: LeadStatus; label: string; color: string }[] = [
  { id: "novo", label: "Novo Lead", color: "oklch(0.65 0.02 250)" },
  { id: "contato_inicial", label: "Contato Inicial", color: "oklch(0.7 0.12 220)" },
  { id: "qualificacao", label: "Qualificação", color: "oklch(0.72 0.14 180)" },
  { id: "proposta", label: "Proposta", color: "oklch(0.78 0.16 80)" },
  { id: "negociacao", label: "Negociação", color: "oklch(0.685 0.175 45)" },
  { id: "fechado", label: "Fechado", color: "oklch(0.72 0.21 142)" },
  { id: "perdido", label: "Perdido", color: "oklch(0.55 0.18 25)" },
];

type FunnelSearch = { owner?: string; origem?: string; previsao?: string; parado?: boolean; score?: number };

const pill = "liquid-well relative z-10 h-9 max-w-[11rem] rounded-full border px-3 text-xs font-medium focus:border-primary/50 focus:outline-hidden";
const pillTone = (active: boolean) => (active ? "border-primary/50 text-foreground" : "border-transparent text-muted-foreground");

export const Route = createFileRoute("/pipeline")({
  head: () => pageHead("Pipeline"),
  validateSearch: (search: Record<string, unknown>): FunnelSearch => {
    const out: FunnelSearch = {};
    const owner = search["owner"]; if (typeof owner === "string" && owner) out.owner = owner;
    const origem = search["origem"]; if (typeof origem === "string" && origem) out.origem = origem;
    const previsao = search["previsao"]; if (typeof previsao === "string" && previsao) out.previsao = previsao;
    if (search["parado"] === true) out.parado = true;
    const score = Number(search["score"]); if (score > 0) out.score = score;
    return out;
  },
  loader: ({ context }) => {
    const tenantId = typeof window === "undefined" ? null : getActiveTenantId();
    if (!tenantId) return;
    void context.queryClient.prefetchQuery(dealsQueryOptions(tenantId));
    void context.queryClient.prefetchQuery(leadsQueryOptions(tenantId));
  },
  component: PipelinePage,
});

const NextStepContext = createContext<Map<string, NextStep>>(new Map());

function shortDate(value: string) {
  return new Date(value.slice(0, 10) + "T00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function LeadCard({ lead, dragging }: { lead: FunnelLead; dragging?: boolean }) {
  const step = useContext(NextStepContext).get(lead.id);
  const now = new Date();
  const open = isOpenLead(lead);
  const days = daysInStage(lead, now);
  const stalled = isStalled(lead, now);
  const overdue = isForecastOverdue(lead, now);
  const score = lead.ai_score ?? 0;
  const value = Number(lead.valor_estimado || 0);
  return (
    <div className={[
      "liquid-well liquid-well-hover group cursor-grab rounded-[20px] border border-border/50 p-3.5 transition active:cursor-grabbing",
      dragging ? "opacity-40" : "hover:-translate-y-0.5 hover:border-primary/40",
    ].join(" ")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="truncate text-sm font-semibold leading-snug">{lead.empresa || lead.nome}</h4>
          {lead.empresa && lead.empresa.trim() !== lead.nome.trim() && <p className="truncate text-xs text-muted-foreground">{lead.nome}</p>}
        </div>
        {score > 0 && (
          <span title="Pontuação da IA" className={`shrink-0 text-[11px] font-semibold tabular-nums ${score >= 80 ? "text-success" : score >= 50 ? "text-warning" : "text-muted-foreground"}`}>{score}</span>
        )}
      </div>

      {open && (
        <p className={`mt-2.5 flex min-w-0 items-center gap-1.5 text-xs ${step ? (step.overdue ? "text-destructive" : "text-foreground/80") : "text-muted-foreground/70"}`}>
          <ListChecks className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{step ? step.titulo : "Sem próximo passo"}</span>
          {step?.prazo && <span className="shrink-0 tabular-nums">· {shortDate(step.prazo)}</span>}
        </p>
      )}
      {lead.status === "perdido" && lead.motivo_perda && (
        <p className="mt-2.5 truncate text-xs text-destructive">{lead.motivo_perda}</p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold tabular-nums">{value > 0 ? formatBRL(value) : "—"}</span>
        <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium tabular-nums">
          {overdue && lead.previsao_fechamento && (
            <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-destructive" title="Previsão de fechamento vencida">Prev. {shortDate(lead.previsao_fechamento)}</span>
          )}
          {open && (
            <span title={stalled ? "Parado nesta etapa" : "Dias nesta etapa"} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${stalled ? "bg-warning/15 text-warning" : "text-muted-foreground"}`}>
              <Clock className="h-3 w-3" aria-hidden="true" /> {days}d
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function DraggableLead({ lead }: { lead: FunnelLead }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id });
  const openLead = useContext(OpenLeadContext);
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} onClick={() => openLead(lead.id)}>
      <LeadCard lead={lead} dragging={isDragging} />
    </div>
  );
}

function Column({ stage, leads }: { stage: typeof STAGES[number]; leads: FunnelLead[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const [visibleCount, setVisibleCount] = useState(30);
  const total = leads.reduce((a, l) => a + Number(l.valor_estimado || 0), 0);
  const visibleLeads = leads.slice(0, visibleCount);
  return (
    <div
      ref={setNodeRef}
      className={[
        "liquid-glass relative flex w-72 shrink-0 flex-col rounded-[26px] transition",
        isOver ? "ring-2 ring-primary/50" : "",
      ].join(" ")}
    >
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 pb-1.5 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: stage.color, boxShadow: `0 0 8px ${stage.color}` }} />
          <span className="font-display text-sm font-semibold tracking-tight">{stage.label}</span>
          <span className="liquid-well rounded-full px-2 py-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums">{leads.length}</span>
        </div>
        <LeadFormDialog
          defaultStatus={stage.id}
          trigger={
            <Button variant="unstyled" size="unstyled" aria-label={`Adicionar lead em ${stage.label}`} className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground transition hover:bg-[var(--lg-well-hover)] hover:text-foreground">
              <Plus className="h-3.5 w-3.5" />
            </Button>
          }
        />
      </div>
      <div className="relative z-10 border-b border-border/50 px-4 pb-3 text-xs font-medium text-muted-foreground tabular-nums">{formatBRL(total)}</div>
      <div className="relative z-10 flex max-h-[62vh] min-h-[200px] flex-1 flex-col gap-2.5 overflow-y-auto p-3">
        {visibleLeads.map((l) => <DraggableLead key={l.id} lead={l} />)}
        {visibleCount < leads.length && (
          <Button variant="unstyled" size="unstyled" type="button" onClick={() => setVisibleCount((count) => count + 30)} className="liquid-well liquid-well-hover rounded-full px-3 py-2 text-xs font-semibold text-primary">
            Mostrar mais 30 · {leads.length - visibleCount} restantes
          </Button>
        )}
        {leads.length === 0 && (
          <div className="grid place-items-center rounded-[18px] border border-dashed border-border/60 p-5 text-center text-[11px] text-muted-foreground">
            Nenhum lead nesta etapa
          </div>
        )}
      </div>
    </div>
  );
}

function PipelinePage() {
  const realtimeStatus = useRealtimeSync([
    { table: "leads", queryKeys: [["leads"]] },
    { table: "activities", queryKeys: [["activities"]] },
    { table: "tasks", queryKeys: [["tasks"]] },
  ]);
  const { data: leadRows = [], isLoading } = useLeads();
  const leads = leadRows as FunnelLead[];
  const { data: tasks = [] } = useTasks();
  const { data: team = [] } = useTeam();
  const { user } = useAuth();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const updateStatus = useUpdateLeadStatus();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [openLead, setOpenLead] = useState<{ id: string; convert: boolean } | null>(null);
  const [lostId, setLostId] = useState<string | null>(null);
  const selectedLead = openLead ? leads.find((l) => l.id === openLead.id) ?? null : null;

  const previsao = isForecastFilter(search.previsao) ? search.previsao : undefined;
  const minScore = search.score === 50 || search.score === 80 ? search.score : 0;
  const hasActiveFilters = Boolean(query.trim()) || !!search.owner || !!search.origem || !!previsao || !!search.parado || minScore > 0;

  function setFilter(patch: { [K in keyof FunnelSearch]: FunnelSearch[K] | undefined }) {
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next: FunnelSearch = { ...prev };
        for (const key of Object.keys(patch) as (keyof FunnelSearch)[]) {
          delete next[key];
          const value = patch[key];
          if (value !== undefined && value !== "" && value !== false && value !== 0) Object.assign(next, { [key]: value });
        }
        return next;
      },
    });
  }
  function clearFilters() {
    setQuery("");
    void navigate({ to: ".", replace: true, search: {} });
  }

  const origins = useMemo(() => funnelOrigins(leads), [leads]);
  const owners = useMemo(() => {
    const list = team.map((m) => ({ id: m.user_id, label: m.user_id === user?.id ? "Meus leads" : (m.profile?.full_name || m.profile?.email || "Sem nome") }));
    if (user && !list.some((o) => o.id === user.id)) list.unshift({ id: user.id, label: "Meus leads" });
    return list.sort((a, b) => (a.id === user?.id ? -1 : b.id === user?.id ? 1 : a.label.localeCompare(b.label, "pt-BR")));
  }, [team, user]);
  const nextSteps = useMemo(() => nextStepByLead(tasks, new Date()), [tasks]);
  const displayedLeads = useMemo(() => {
    const filters = {
      query,
      ...(search.owner ? { owner: search.owner } : {}),
      ...(search.origem ? { origem: search.origem } : {}),
      ...(previsao ? { previsao } : {}),
      ...(search.parado ? { parado: true } : {}),
      ...(minScore ? { minScore } : {}),
    };
    return applyFunnelFilters(leads, filters, new Date());
  }, [leads, query, search.owner, search.origem, search.parado, previsao, minScore]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function onDragStart(e: DragStartEvent) { setActiveId(String(e.active.id)); }
  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const overId = e.over?.id as LeadStatus | undefined;
    if (!overId) return;
    const id = String(e.active.id);
    const lead = leads.find((l) => l.id === id);
    if (!lead || lead.status === overId) return;
    if (overId === "fechado") {
      setOpenLead({ id, convert: true });
      return;
    }
    if (overId === "perdido") { setLostId(id); return; }
    updateStatus.mutate({ id, status: overId });
  }

  const activeLead = leads.find((l) => l.id === activeId);
  const totalValue = displayedLeads.reduce((a, l) => a + Number(l.valor_estimado || 0), 0);

  return (
    <AppShell
      title="Funil de vendas"
      subtitle={`${displayedLeads.length}${displayedLeads.length !== leads.length ? ` de ${leads.length}` : ""} leads no funil · ${formatBRL(totalValue)} em pipeline`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <FunnelViewSwitch current="kanban" />
          <RealtimeBadge status={realtimeStatus} />
          <LeadFormDialog />
        </div>
      }
    >
      <div className="relative isolate">
      <div aria-hidden="true" className="liquid-aurora pointer-events-none absolute inset-0 -z-10" />
      <div role="search" aria-label="Filtros do funil" className="liquid-glass mb-5 flex flex-wrap items-center gap-2 rounded-[22px] p-2.5">
        <label className="relative z-10 min-w-[200px] flex-1">
          <span className="sr-only">Buscar no pipeline</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar lead ou empresa…" className="liquid-well h-9 w-full rounded-full border border-transparent pl-10 pr-10 text-sm placeholder:text-muted-foreground/80 focus:border-primary/50 focus:outline-hidden focus:ring-2 focus:ring-primary/20" />
          {query && <Button variant="unstyled" size="unstyled" type="button" aria-label="Limpar busca" onClick={() => setQuery("")} className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-[var(--lg-well-hover)] hover:text-foreground"><X className="h-3.5 w-3.5" /></Button>}
        </label>
        <select aria-label="Responsável" value={search.owner ?? ""} onChange={(event) => setFilter({ owner: event.target.value })} className={`${pill} ${pillTone(!!search.owner)}`}>
          <option value="">Responsável</option>
          {owners.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        <select aria-label="Origem" value={search.origem ?? ""} onChange={(event) => setFilter({ origem: event.target.value })} className={`${pill} ${pillTone(!!search.origem)}`}>
          <option value="">Origem</option>
          {search.origem && !origins.includes(search.origem) && <option value={search.origem}>{search.origem}</option>}
          {origins.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        <select aria-label="Previsão de fechamento" value={previsao ?? ""} onChange={(event) => setFilter({ previsao: event.target.value })} className={`${pill} ${pillTone(!!previsao)}`}>
          <option value="">Previsão</option>
          {FORECAST_FILTERS.map((f) => <option key={f} value={f}>{FORECAST_LABEL[f]}</option>)}
        </select>
        <select aria-label="Pontuação mínima" value={minScore} onChange={(event) => setFilter({ score: Number(event.target.value) })} className={`${pill} ${pillTone(minScore > 0)}`}>
          <option value={0}>Pontuação</option><option value={50}>50+</option><option value={80}>80+</option>
        </select>
        <Button variant="unstyled" size="unstyled" type="button" aria-pressed={!!search.parado} onClick={() => setFilter({ parado: !search.parado })} className={`${pill} inline-flex items-center gap-1.5 transition hover:text-foreground ${search.parado ? "border-warning/50 text-warning" : "border-transparent text-muted-foreground"}`}>
          <Clock className="h-3.5 w-3.5" /> Parados
        </Button>
        {hasActiveFilters && <Button variant="unstyled" size="unstyled" type="button" onClick={clearFilters} className="liquid-well liquid-well-hover relative z-10 inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-primary"><X className="h-3.5 w-3.5" /> Limpar</Button>}
      </div>
      {isLoading ? (
        <KanbanSkeleton columns={6} />
      ) : (
        <NextStepContext.Provider value={nextSteps}><OpenLeadContext.Provider value={(id) => setOpenLead({ id, convert: false })}><DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <div className="-mx-5 overflow-x-auto px-5 pb-4 md:-mx-8 md:px-8" aria-label="Etapas do pipeline; deslize horizontalmente para ver todas">
            <div className="flex gap-4">
              {STAGES.map((s) => (
                <Column key={s.id} stage={s} leads={displayedLeads.filter((l) => l.status === s.id)} />
              ))}
            </div>
          </div>
          <DragOverlay>{activeLead ? <div className="w-72 rounded-[20px] shadow-elevated"><LeadCard lead={activeLead} /></div> : null}</DragOverlay>
        </DndContext></OpenLeadContext.Provider></NextStepContext.Provider>
      )}
      </div>
      <LeadDetailDrawer lead={selectedLead} startConverting={openLead?.convert ?? false} onClose={() => setOpenLead(null)} />
      <LostReasonPanel open={!!lostId} leadName={leads.find((l) => l.id === lostId)?.nome}
        onClose={() => setLostId(null)}
        onConfirm={(motivo) => { if (lostId) updateStatus.mutate({ id: lostId, status: "perdido", motivo_perda: motivo }); setLostId(null); }} />
    </AppShell>
  );
}
