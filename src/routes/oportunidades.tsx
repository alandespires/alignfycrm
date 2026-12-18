import { pageHead } from "@/lib/page-head";
import { Button } from "@/components/ui/button";
import { leadsQueryOptions, useLeads, useUpdateLeadStatus, useDeleteLead, type LeadRow, type LeadStatus } from "@/hooks/use-leads";
import { getActiveTenantId } from "@/contexts/tenant-context";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { FunnelViewSwitch } from "@/components/funnel-view-switch";
import { LeadFormDialog } from "@/components/lead-form-dialog";
import { LeadDetailDrawer } from "@/components/lead-detail-drawer";
import { LostReasonPanel } from "@/components/lost-reason-panel";
import { Checkbox } from "@/components/ui/checkbox";
import { LeadBulkBar } from "@/components/lead-bulk-bar";
import { selectionState, toggleAll, toggleId, visibleSelection } from "@/lib/leads/bulk-selection";
import { useMyCommercialRole } from "@/hooks/use-commercial-role";
import { useRealtimeSync } from "@/hooks/use-realtime";
import { formatBRL } from "@/lib/mock-data";
import { Target, Trash2, Search, TrendingUp } from "@/components/ui/icons";

export const Route = createFileRoute("/oportunidades")({
  head: () => pageHead("Funil de vendas · Lista"),
  loader: ({ context }) => {
    const tenantId = typeof window === "undefined" ? null : getActiveTenantId();
    if (!tenantId) return;
    void context.queryClient.prefetchQuery(leadsQueryOptions(tenantId));
  },
  component: OportunidadesPage,
});

// Mesmos estágios do Kanban: Lista e Kanban leem a mesma fonte (leads).
const STAGE_LABEL: Record<LeadStatus, string> = {
  novo: "Novo Lead", contato_inicial: "Contato Inicial", qualificacao: "Qualificação",
  proposta: "Proposta", negociacao: "Negociação", fechado: "Fechado", perdido: "Perdido",
};

function OportunidadesPage() {
  useRealtimeSync([{ table: "leads", queryKeys: [["leads"]] }]);
  const { data: leads = [], isLoading } = useLeads();
  const updateStatus = useUpdateLeadStatus();
  const del = useDeleteLead();
  const { canEdit, canDelete } = useMyCommercialRole();
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<LeadStatus | "todos">("todos");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = leads.find((l) => l.id === selectedId) ?? null;
  const [converting, setConverting] = useState(false);
  const [lostId, setLostId] = useState<string | null>(null);
  const changeStage = (id: string, status: LeadStatus) => {
    if (status === "fechado") { setConverting(true); setSelectedId(id); return; }
    if (status === "perdido") { setLostId(id); return; }
    updateStatus.mutate({ id, status });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((l) => {
      if (stageFilter !== "todos" && l.status !== stageFilter) return false;
      if (q && !`${l.nome} ${l.empresa ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [leads, query, stageFilter]);

  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const visibleIds = useMemo(() => filtered.map((l) => l.id), [filtered]);
  const pickedIds = useMemo(() => visibleSelection(picked, visibleIds), [picked, visibleIds]);
  const pickState = selectionState(picked, visibleIds);

  const valor = (l: LeadRow) => Number(l.valor_estimado || 0);
  const open = leads.filter((l) => l.status !== "fechado" && l.status !== "perdido");
  const pipelineOpen = open.reduce((a, l) => a + valor(l), 0);
  const won = leads.filter((l) => l.status === "fechado");
  const wonValue = won.reduce((a, l) => a + valor(l), 0);
  const ticketMedio = won.length ? wonValue / won.length : 0;
  const conversao = leads.length ? Math.round((won.length / leads.length) * 100) : 0;

  return (
    <AppShell
      title="Funil de vendas"
      subtitle={`${open.length} em aberto · ${formatBRL(pipelineOpen)} em pipeline`}
      action={<div className="flex items-center gap-2"><FunnelViewSwitch current="lista" />{canEdit && <LeadFormDialog />}</div>}
      floatingAction={<LeadBulkBar ids={pickedIds} onClear={() => setPicked(new Set())} />}
    >
      <div className="relative isolate">
      <div aria-hidden="true" className="liquid-aurora pointer-events-none absolute inset-0 -z-10" />
      <div className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Pipeline aberto" value={formatBRL(pipelineOpen)} icon={TrendingUp} />
        <Kpi label="Ganhas" value={String(won.length)} delta={formatBRL(wonValue)} />
        <Kpi label="Ticket médio" value={formatBRL(ticketMedio)} />
        <Kpi label="Taxa de conversão" value={`${conversao}%`} />
      </div>

      <div className="liquid-glass overflow-hidden rounded-[28px]">
        <div className="relative z-10 flex flex-wrap items-center gap-2.5 border-b border-border/60 p-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar negócio…"
              className="liquid-well h-10 w-full rounded-full border border-transparent pl-10 pr-4 text-sm outline-none placeholder:text-muted-foreground/80 focus:border-primary/50 focus:ring-2 focus:ring-primary/20" />
          </div>
          <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value as LeadStatus | "todos")}
            className="liquid-well h-10 rounded-full border border-transparent px-3.5 text-sm focus:border-primary/50 focus:outline-none">
            <option value="todos">Todos os estágios</option>
            {Object.entries(STAGE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <span className="px-2 text-xs font-medium text-muted-foreground tabular-nums">{filtered.length}/{leads.length}</span>
        </div>

        {isLoading ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">Carregando…</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
            <div className="liquid-well grid h-14 w-14 place-items-center rounded-2xl text-muted-foreground"><Target className="h-6 w-6" /></div>
            <p className="text-sm font-medium">{leads.length === 0 ? "Nenhum negócio no funil" : "Nada encontrado com esses filtros"}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="relative z-10 w-full text-sm">
              <thead className="border-b border-border/60 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  {canEdit && (
                    <th className="w-10 py-3.5 pl-5">
                      <Checkbox
                        aria-label="Selecionar todos os negócios"
                        checked={pickState === "all" ? true : pickState === "some" ? "indeterminate" : false}
                        onCheckedChange={() => setPicked((prev) => toggleAll(prev, visibleIds))}
                        className="border-border"
                      />
                    </th>
                  )}
                  <th className="px-5 py-3.5 font-medium">Negócio</th>
                  <th className="px-5 py-3.5 font-medium">Estágio</th>
                  <th className="px-5 py-3.5 font-medium">Score</th>
                  <th className="px-5 py-3.5 font-medium text-right">Valor</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filtered.map((l) => (
                  <tr key={l.id} onClick={() => setSelectedId(l.id)} className={`liquid-well-hover cursor-pointer transition-colors ${picked.has(l.id) ? "bg-primary/5" : ""}`}>
                    {canEdit && (
                      <td className="w-10 py-4 pl-5" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          aria-label={`Selecionar ${l.empresa || l.nome}`}
                          checked={picked.has(l.id)}
                          onCheckedChange={() => setPicked((prev) => toggleId(prev, l.id))}
                          className="border-border"
                        />
                      </td>
                    )}
                    <td className="px-5 py-4">
                      <div className="font-medium">{l.empresa || l.nome}</div>
                      {l.empresa && <div className="text-xs text-muted-foreground">{l.nome}</div>}
                    </td>
                    <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={l.status}
                        disabled={!canEdit}
                        onChange={(e) => changeStage(l.id, e.target.value as LeadStatus)}
                        className="liquid-well h-8 rounded-full border border-transparent px-3 text-xs font-medium focus:border-primary/50 focus:outline-none"
                      >
                        {Object.entries(STAGE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    </td>
                    <td className="px-5 py-3 text-muted-foreground tabular-nums">{l.ai_score ?? 0}</td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums">{valor(l) > 0 ? formatBRL(valor(l)) : "—"}</td>
                    <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                      {canDelete && (
                        <div className="flex justify-end">
                          <Button variant="unstyled" size="unstyled" onClick={() => { if (confirm(`Excluir "${l.empresa || l.nome}"?`)) del.mutate(l.id as any); }}
                            aria-label="Excluir negócio" className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </div>

      <LeadDetailDrawer lead={selected} startConverting={converting} onClose={() => { setSelectedId(null); setConverting(false); }} />
      <LostReasonPanel open={!!lostId} leadName={leads.find((l) => l.id === lostId)?.nome}
        onClose={() => setLostId(null)}
        onConfirm={(motivo) => { if (lostId) updateStatus.mutate({ id: lostId, status: "perdido", motivo_perda: motivo }); setLostId(null); }} />
    </AppShell>
  );
}

function Kpi({ label, value, delta, icon: Icon }: { label: string; value: string; delta?: string; icon?: any }) {
  return (
    <div className="liquid-glass relative rounded-[24px] p-5 transition-transform hover:-translate-y-0.5">
      <div className="relative z-10 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
        {Icon && <Icon className="h-4 w-4 text-primary" />}
      </div>
      <div className="relative z-10 mt-2 flex items-baseline gap-2">
        <span className="font-display text-2xl font-semibold tracking-tight tabular-nums">{value}</span>
        {delta && <span className="text-[11px] font-semibold text-success">{delta}</span>}
      </div>
    </div>
  );
}
