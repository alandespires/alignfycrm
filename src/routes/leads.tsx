import { pageHead } from "@/lib/page-head";
import { Button } from "@/components/ui/button";
import { leadsQueryOptions } from "@/hooks/use-leads";
import { getActiveTenantId } from "@/contexts/tenant-context";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell, StatusPill } from "@/components/app-shell";
import { LeadFormDialog } from "@/components/lead-form-dialog";
import { LeadDetailDrawer } from "@/components/lead-detail-drawer";
import { LeadImportDialog } from "@/components/lead-import-dialog";
import {
  LeadFiltersDialog,
  applyLeadFilters,
  countActiveFilters,
  EMPTY_FILTERS,
  type LeadFilters,
} from "@/components/lead-filters-dialog";
import { useLeads, useDeleteLead, type LeadRow, type LeadStatus } from "@/hooks/use-leads";
import { useScoreLead } from "@/hooks/use-score-lead";
import { useRealtimeSync } from "@/hooks/use-realtime";
import { Trash2, Mail, Phone, Loader2, Inbox, Sparkles, Search, X } from "@/components/ui/icons";
import { TableRowsSkeleton } from "@/components/skeletons";
import { WhatsAppContactLink } from "@/components/whatsapp-contact-link";
import { Checkbox } from "@/components/ui/checkbox";
import { LeadBulkBar } from "@/components/lead-bulk-bar";
import { selectionState, toggleAll, toggleId, visibleSelection } from "@/lib/leads/bulk-selection";

export const Route = createFileRoute("/leads")({
  head: () => pageHead("Leads"),
  loader: ({ context }) => {
    const tenantId = typeof window === "undefined" ? null : getActiveTenantId();
    if (!tenantId) return;
    void context.queryClient.prefetchQuery(leadsQueryOptions(tenantId));
  },
  component: LeadsPage,
});

const STATUS_LABEL: Record<LeadStatus, string> = {
  novo: "Novo",
  contato_inicial: "Em contato",
  qualificacao: "Qualificado",
  proposta: "Proposta",
  negociacao: "Negociação",
  fechado: "Convertido",
  perdido: "Perdido",
};

const statusTone = (s: LeadStatus) =>
  s === "fechado"
    ? "success"
    : s === "qualificacao" || s === "negociacao"
      ? "info"
      : s === "contato_inicial" || s === "proposta"
        ? "warn"
        : s === "perdido"
          ? "danger"
          : "neutral";

function initialsOf(name: string) {
  return (
    name
      .split(" ")
      .map((s) => s[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

function fmtDate(s: string) {
  return new Date(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function ScorePill({ score }: { score: number | null | undefined }) {
  if (score == null || score === 0) return <span className="text-xs text-muted-foreground">—</span>;
  const tone =
    score >= 80
      ? "text-success bg-success/15"
      : score >= 50
        ? "text-warning bg-warning/15"
        : "text-muted-foreground bg-surface-3";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${tone}`}
    >
      <Sparkles className="h-3 w-3" /> {score}
    </span>
  );
}

function LeadsPage() {
  useRealtimeSync([
    { table: "leads", queryKeys: [["leads"]] },
    { table: "activities", queryKeys: [["activities"]] },
    { table: "tasks", queryKeys: [["tasks"]] },
  ]);
  const { data: leads = [], isLoading } = useLeads();
  const del = useDeleteLead();
  const score = useScoreLead();
  const [selected, setSelected] = useState<LeadRow | null>(null);
  const [filters, setFilters] = useState<LeadFilters>(EMPTY_FILTERS);
  const filteredLeads = useMemo(() => applyLeadFilters(leads, filters), [leads, filters]);
  const activeFilterCount = countActiveFilters(filters);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const visibleIds = useMemo(() => filteredLeads.map((l) => l.id), [filteredLeads]);
  const pickedIds = useMemo(() => visibleSelection(picked, visibleIds), [picked, visibleIds]);
  const pickState = selectionState(picked, visibleIds);
  const novosSemana = leads.filter(
    (l) => Date.now() - new Date(l.created_at).getTime() < 7 * 864e5,
  ).length;

  // Keep selected synced with latest data
  const selectedLive = selected ? (leads.find((l) => l.id === selected.id) ?? null) : null;

  return (
    <AppShell
      title="Leads"
      subtitle={`${leads.length} leads ativos · ${novosSemana} novos esta semana`}
      action={
        <div className="flex flex-wrap gap-2">
          <LeadImportDialog leads={leads} />
          <LeadFiltersDialog leads={leads} value={filters} onChange={setFilters} />
          <LeadFormDialog />
        </div>
      }
      floatingAction={<LeadBulkBar ids={pickedIds} onClear={() => setPicked(new Set())} />}
    >
      <div className="relative isolate">
      <div aria-hidden="true" className="liquid-aurora pointer-events-none absolute inset-0 -z-10" />
      <div className="liquid-glass mb-5 flex flex-wrap items-center gap-3 rounded-[22px] p-2.5">
        <label className="relative z-10 min-w-[220px] flex-1">
          <span className="sr-only">Buscar leads</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={filters.q}
            onChange={(event) => setFilters({ ...filters, q: event.target.value })}
            placeholder="Buscar leads…"
            className="liquid-well h-10 w-full rounded-full border border-transparent pl-10 pr-10 text-sm placeholder:text-muted-foreground/80 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          {filters.q && (
            <Button variant="unstyled" size="unstyled"
              type="button"
              aria-label="Limpar busca"
              onClick={() => setFilters({ ...filters, q: "" })}
              className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-[var(--lg-well-hover)] hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </label>
        <div className="relative z-10 px-2 text-xs font-medium text-muted-foreground tabular-nums">
          {filteredLeads.length} resultado{filteredLeads.length === 1 ? "" : "s"}
        </div>
      </div>
      {isLoading ? (
        <div className="liquid-glass overflow-hidden rounded-[28px]">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border/60">
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3.5 font-medium">Lead</th>
                  <th className="px-5 py-3.5 font-medium">Empresa</th>
                  <th className="px-5 py-3.5 font-medium">Contato</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium">Score</th>
                </tr>
              </thead>
              <tbody>
                <TableRowsSkeleton rows={6} cols={5} />
              </tbody>
            </table>
          </div>
        </div>
      ) : leads.length === 0 ? (
        <div className="liquid-glass grid place-items-center rounded-[28px] px-6 py-20 text-center">
          <div className="liquid-well mb-4 grid h-14 w-14 place-items-center rounded-2xl text-muted-foreground">
            <Inbox className="h-6 w-6" />
          </div>
          <h3 className="font-display text-lg font-semibold tracking-tight">Nenhum lead ainda</h3>
          <p className="mb-6 mt-1 max-w-sm text-sm text-muted-foreground">
            Sua lista está vazia.
          </p>
          <LeadFormDialog />
        </div>
      ) : (
        <div className="space-y-3">
          {activeFilterCount > 0 && (
            <div className="liquid-glass flex flex-wrap items-center justify-between gap-2 rounded-2xl border-primary/30 px-4 py-2.5 text-sm">
              <span className="relative z-10 text-foreground/90">
                <span className="font-semibold text-primary">{filteredLeads.length}</span>
                <span className="text-muted-foreground"> de {leads.length} leads · {activeFilterCount} filtro{activeFilterCount === 1 ? "" : "s"} ativo{activeFilterCount === 1 ? "" : "s"}</span>
              </span>
              <Button variant="unstyled" size="unstyled"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="liquid-well liquid-well-hover relative z-10 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" /> Limpar
              </Button>
            </div>
          )}
          {filteredLeads.length === 0 ? (
            <div className="liquid-glass grid place-items-center rounded-[28px] px-6 py-16 text-center">
              <div className="liquid-well mb-4 grid h-14 w-14 place-items-center rounded-2xl text-muted-foreground">
                <Inbox className="h-6 w-6" />
              </div>
              <h3 className="font-display text-lg font-semibold tracking-tight">Nenhum lead corresponde aos filtros</h3>
              <p className="mb-5 mt-1 max-w-sm text-sm text-muted-foreground">
                Ajuste ou limpe os filtros para ver mais resultados.
              </p>
              <Button variant="unstyled" size="unstyled"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="liquid-well liquid-well-hover relative z-10 inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-foreground"
              >
                <X className="h-3.5 w-3.5" /> Limpar filtros
              </Button>
            </div>
          ) : (
        <div className="liquid-glass overflow-hidden rounded-[28px]">
          <div className="overflow-x-auto">
            <table className="relative z-10 w-full text-sm">
              <thead className="border-b border-border/60">
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="w-10 py-3.5 pl-5">
                    <Checkbox
                      aria-label="Selecionar todos os leads"
                      checked={pickState === "all" ? true : pickState === "some" ? "indeterminate" : false}
                      onCheckedChange={() => setPicked((prev) => toggleAll(prev, visibleIds))}
                      className="border-border"
                    />
                  </th>
                  <th className="px-5 py-3.5 font-medium">Lead</th>
                  <th className="px-5 py-3.5 font-medium">Empresa</th>
                  <th className="px-5 py-3.5 font-medium">Contato</th>
                  <th className="px-5 py-3.5 font-medium">Nicho</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium">Score IA</th>
                  <th className="px-5 py-3.5 font-medium">Próxima ação (IA)</th>
                  <th className="px-5 py-3.5 font-medium">Criado</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filteredLeads.map((l) => {
                  const isScoring = score.isPending && score.variables === l.id;
                  return (
                    <tr
                      key={l.id}
                      onClick={() => setSelected(l)}
                      className={`liquid-well-hover cursor-pointer transition-colors ${picked.has(l.id) ? "bg-primary/5" : ""}`}
                    >
                      <td className="w-10 py-4 pl-5" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          aria-label={`Selecionar ${l.nome}`}
                          checked={picked.has(l.id)}
                          onCheckedChange={() => setPicked((prev) => toggleId(prev, l.id))}
                          className="border-border"
                        />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="liquid-well grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-foreground">
                            {initialsOf(l.nome)}
                          </div>
                          <div className="leading-tight">
                            <div className="font-medium text-foreground">{l.nome}</div>
                            {l.ai_resumo && (
                              <div
                                className="mt-0.5 max-w-[260px] truncate text-[11px] text-muted-foreground"
                                title={l.ai_resumo}
                              >
                                {l.ai_resumo}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-muted-foreground">{l.empresa ?? "—"}</td>
                      <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-3 text-muted-foreground">
                          {l.email && (
                            <a href={`mailto:${l.email}`} className="hover:text-primary">
                              <Mail className="h-3.5 w-3.5" />
                            </a>
                          )}
                          {l.whatsapp && (
                            <WhatsAppContactLink phone={l.whatsapp} leadId={l.id} consent={l.whatsapp_consent_status} className="hover:text-success">
                              <Phone className="h-3.5 w-3.5" />
                            </WhatsAppContactLink>
                          )}
                          {!l.email && !l.whatsapp && <span className="text-xs">—</span>}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {l.nicho || l.interesse ? (
                          <span className="liquid-well inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {l.nicho ?? l.interesse}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusPill tone={statusTone(l.status) as any}>
                          {STATUS_LABEL[l.status]}
                        </StatusPill>
                      </td>
                      <td className="px-5 py-3.5">
                        <ScorePill score={l.ai_score} />
                      </td>
                      <td className="px-5 py-3.5">
                        {l.ai_sugestao ? (
                          <span
                            className="block max-w-[280px] truncate text-xs text-foreground/90"
                            title={l.ai_sugestao}
                          >
                            {l.ai_sugestao}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-muted-foreground tabular-nums">
                        {fmtDate(l.created_at)}
                      </td>
                      <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="unstyled" size="unstyled"
                            onClick={() => score.mutate(l.id)}
                            disabled={isScoring}
                            title="Analisar com IA"
                            className="liquid-well liquid-well-hover inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-muted-foreground transition hover:text-primary disabled:opacity-50"
                          >
                            {isScoring ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3" />
                            )}
                            IA
                          </Button>
                          <Button variant="unstyled" size="unstyled"
                            onClick={() => {
                              if (confirm(`Remover ${l.nome}?`)) del.mutate(l.id);
                            }}
                            className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                            aria-label={`Remover lead ${l.nome}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
          )}
        </div>
      )}
      </div>

      <LeadDetailDrawer lead={selectedLive} onClose={() => setSelected(null)} />
    </AppShell>
  );
}
