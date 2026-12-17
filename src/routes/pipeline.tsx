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
import { useLeads, useUpdateLeadStatus, type LeadRow, type LeadStatus } from "@/hooks/use-leads";
import { useScoreLead } from "@/hooks/use-score-lead";
import { useRealtimeSync } from "@/hooks/use-realtime";
import { Plus, Filter, Sparkles, Loader2, Search, Rows3, X } from "@/components/ui/icons";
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

export const Route = createFileRoute("/pipeline")({
  head: () => pageHead("Pipeline"),
  loader: ({ context }) => {
    const tenantId = typeof window === "undefined" ? null : getActiveTenantId();
    if (!tenantId) return;
    void context.queryClient.prefetchQuery(dealsQueryOptions(tenantId));
    void context.queryClient.prefetchQuery(leadsQueryOptions(tenantId));
  },
  component: PipelinePage,
});

function ScoreBadge({ score }: { score: number }) {
  const tone = score >= 80 ? "text-success bg-success/15" : score >= 50 ? "text-warning bg-warning/15" : "text-muted-foreground bg-surface-3";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${tone}`}>
      <Sparkles className="h-2.5 w-2.5" /> {score}
    </span>
  );
}

function initialsOf(name: string) {
  return name.split(" ").map((s) => s[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
}

function StageSignals({ lead }: { lead: LeadRow }) {
  const l = lead as LeadRow & { etapa_alterada_em?: string; previsao_fechamento?: string | null; motivo_perda?: string | null };
  const open = l.status !== "fechado" && l.status !== "perdido";
  const days = l.etapa_alterada_em ? Math.floor((Date.now() - new Date(l.etapa_alterada_em).getTime()) / 86400000) : 0;
  const overdue = open && l.previsao_fechamento && new Date(l.previsao_fechamento) < new Date(new Date().toDateString());
  if (!(open && days >= 7) && !l.previsao_fechamento && !l.motivo_perda) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-semibold">
      {open && days >= 7 && <span className="rounded-md bg-warning/15 px-1.5 py-0.5 text-warning" title="Sem mudança de etapa">Parado há {days}d</span>}
      {open && l.previsao_fechamento && <span className={`rounded-md px-1.5 py-0.5 ${overdue ? "bg-destructive/15 text-destructive" : "bg-surface-3 text-muted-foreground"}`}>Prev. {new Date(l.previsao_fechamento + "T00:00").toLocaleDateString("pt-BR")}</span>}
      {l.status === "perdido" && l.motivo_perda && <span className="rounded-md bg-destructive/15 px-1.5 py-0.5 text-destructive">{l.motivo_perda}</span>}
    </div>
  );
}


function LeadCard({ lead, dragging, compact = false }: { lead: LeadRow; dragging?: boolean; compact?: boolean }) {
  const score = useScoreLead();
  const isScoring = score.isPending && score.variables === lead.id;
  return (
    <div className={[
      "liquid-well liquid-well-hover group cursor-grab rounded-[20px] border border-border/50 p-3.5 transition active:cursor-grabbing",
      dragging ? "opacity-40" : "hover:-translate-y-0.5 hover:border-primary/40",
    ].join(" ")}>
      <div className="mb-2 flex items-start justify-between gap-2">
        <h4 className="min-w-0 truncate text-sm font-semibold leading-snug">{lead.empresa || lead.nome}</h4>
        <ScoreBadge score={lead.ai_score ?? 0} />
      </div>
      {!compact && <p className="truncate text-xs text-muted-foreground">{lead.empresa ? lead.nome : lead.interesse}</p>}

      <StageSignals lead={lead} />
      <div className="mt-3 flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground tabular-nums">
          {lead.valor_estimado && lead.valor_estimado > 0 ? formatBRL(Number(lead.valor_estimado)) : "—"}
        </span>
        <div className="flex items-center gap-1.5">
          <Button variant="unstyled" size="unstyled"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); score.mutate(lead.id); }}
            disabled={isScoring}
            title="Analisar com IA"
            aria-label={`Analisar ${lead.nome} com IA`}
            className="grid h-6 w-6 place-items-center rounded-full border border-border/60 bg-background/60 text-muted-foreground transition hover:border-primary/50 hover:text-primary disabled:opacity-50"
          >
            {isScoring ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
          </Button>
          <div className="grid h-6 w-6 place-items-center rounded-full bg-background/60 text-[10px] font-semibold text-muted-foreground">
            {initialsOf(lead.nome)}
          </div>
        </div>
      </div>
    </div>
  );
}

function DraggableLead({ lead, compact }: { lead: LeadRow; compact: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id });
  const openLead = useContext(OpenLeadContext);
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} onClick={() => openLead(lead.id)}>
      <LeadCard lead={lead} dragging={isDragging} compact={compact} />
    </div>
  );
}

function Column({ stage, leads, compact }: { stage: typeof STAGES[number]; leads: LeadRow[]; compact: boolean }) {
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
        {visibleLeads.map((l) => <DraggableLead key={l.id} lead={l} compact={compact} />)}
        {visibleCount < leads.length && (
          <Button variant="unstyled" size="unstyled" type="button" onClick={() => setVisibleCount((count) => count + 30)} className="liquid-well liquid-well-hover rounded-full px-3 py-2 text-xs font-semibold text-primary">
            Mostrar mais 30 · {leads.length - visibleCount} restantes
          </Button>
        )}
        {leads.length === 0 && (
          <div className="grid place-items-center rounded-[18px] border border-dashed border-border/60 p-5 text-center text-[11px] text-muted-foreground">
            Arraste um lead aqui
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
  ]);
  const { data: leads = [], isLoading } = useLeads();
  const updateStatus = useUpdateLeadStatus();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [minimumScore, setMinimumScore] = useState(0);
  const [compact, setCompact] = useState(true);
  const [openLead, setOpenLead] = useState<{ id: string; convert: boolean } | null>(null);
  const [lostId, setLostId] = useState<string | null>(null);
  const selectedLead = openLead ? leads.find((l) => l.id === openLead.id) ?? null : null;
  const hasActiveFilters = Boolean(query.trim()) || minimumScore > 0;
  const displayedLeads = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
    return leads.filter((lead) => {
      if ((lead.ai_score ?? 0) < minimumScore) return false;
      return !normalizedQuery || [lead.nome, lead.empresa, lead.email].some((value) => (value ?? "").toLocaleLowerCase("pt-BR").includes(normalizedQuery));
    });
  }, [leads, minimumScore, query]);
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
          <Button variant="unstyled" size="unstyled" type="button" aria-pressed={compact} onClick={() => setCompact((value) => !value)} className="liquid-glass inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm text-muted-foreground transition hover:text-foreground">
            <Rows3 className="h-3.5 w-3.5" /> {compact ? "Compacto" : "Detalhado"}
          </Button>
          <Button variant="unstyled" size="unstyled" type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((value) => !value)} className="liquid-glass relative inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm text-muted-foreground transition hover:text-foreground">
            <Filter className="h-3.5 w-3.5" /> Filtros
            {hasActiveFilters && <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-label="Há filtros ativos" />}
          </Button>
          <LeadFormDialog />
        </div>
      }
    >
      <div className="relative isolate">
      <div aria-hidden="true" className="liquid-aurora pointer-events-none absolute inset-0 -z-10" />
      <div className="liquid-glass mb-5 flex flex-wrap items-center gap-3 rounded-[22px] p-2.5">
        <label className="relative z-10 min-w-[220px] flex-1">
          <span className="sr-only">Buscar no pipeline</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar lead ou empresa…" className="liquid-well h-10 w-full rounded-full border border-transparent pl-10 pr-10 text-sm placeholder:text-muted-foreground/80 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20" />
          {query && <Button variant="unstyled" size="unstyled" type="button" aria-label="Limpar busca" onClick={() => setQuery("")} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-[var(--lg-well-hover)] hover:text-foreground"><X className="h-3.5 w-3.5" /></Button>}
        </label>
        {filtersOpen && <label className="relative z-10 flex items-center gap-2 text-xs text-muted-foreground">Score mínimo
            <select value={minimumScore} onChange={(event) => setMinimumScore(Number(event.target.value))} className="liquid-well h-10 rounded-full border border-transparent px-3.5 text-sm text-foreground focus:border-primary/50 focus:outline-none">
              <option value={0}>Todos</option><option value={50}>50+</option><option value={80}>80+</option>
            </select>
          </label>}
        <div className="relative z-10 px-2 text-xs font-medium text-muted-foreground tabular-nums">{displayedLeads.length} resultado{displayedLeads.length === 1 ? "" : "s"}</div>
        {hasActiveFilters && <Button variant="unstyled" size="unstyled" type="button" onClick={() => { setQuery(""); setMinimumScore(0); }} className="liquid-well liquid-well-hover relative z-10 inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-primary"><X className="h-3.5 w-3.5" /> Limpar</Button>}
      </div>
      {isLoading ? (
        <KanbanSkeleton columns={6} />
      ) : (
        <OpenLeadContext.Provider value={(id) => setOpenLead({ id, convert: false })}><DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <div className="-mx-5 overflow-x-auto px-5 pb-4 md:-mx-8 md:px-8" aria-label="Etapas do pipeline; deslize horizontalmente para ver todas">
            <div className="flex gap-4">
              {STAGES.map((s) => (
                <Column key={s.id} stage={s} leads={displayedLeads.filter((l) => l.status === s.id)} compact={compact} />
              ))}
            </div>
          </div>
          <DragOverlay>{activeLead ? <div className="w-72 rounded-[20px] shadow-elevated"><LeadCard lead={activeLead} /></div> : null}</DragOverlay>
        </DndContext></OpenLeadContext.Provider>
      )}
      </div>
      <LeadDetailDrawer lead={selectedLead} startConverting={openLead?.convert ?? false} onClose={() => setOpenLead(null)} />
      <LostReasonPanel open={!!lostId} leadName={leads.find((l) => l.id === lostId)?.nome}
        onClose={() => setLostId(null)}
        onConfirm={(motivo) => { if (lostId) updateStatus.mutate({ id: lostId, status: "perdido", motivo_perda: motivo }); setLostId(null); }} />
    </AppShell>
  );
}
