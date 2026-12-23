import { pageHead } from "@/lib/page-head";
import { Button } from "@/components/ui/button";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppShell, PrimaryButton, StatusPill } from "@/components/app-shell";
import { AlignPanel, AlignPanelFooter } from "@/components/align-panel";
import { useProposals, useUpsertProposal, useDeleteProposal, type ProposalRow, type ProposalStatus } from "@/hooks/use-proposals";
import { useMyCommercialRole } from "@/hooks/use-commercial-role";
import { useRealtimeSync } from "@/hooks/use-realtime";
import { formatBRL } from "@/lib/mock-data";
import { FileText, Plus, Pencil, Trash2, Search, Filter, Send, CheckCircle2 } from "@/components/ui/icons";
import { toast } from "sonner";
import { useLeads, type LeadRow } from "@/hooks/use-leads";
import { LeadDetailDrawer } from "@/components/lead-detail-drawer";

export const Route = createFileRoute("/propostas")({
  head: () => pageHead("Propostas"),
  validateSearch: (s: Record<string, unknown>): { lead?: string } => ({ lead: typeof s.lead === "string" ? s.lead : undefined }),
  component: PropostasPage,
});

const STATUS_LABEL: Record<string, string> = {
  rascunho: "Rascunho", enviada: "Enviada", visualizada: "Visualizada",
  aceita: "Aceita", recusada: "Recusada", expirada: "Expirada",
};
const STATUS_TONE = (s: string): any =>
  s === "aceita" ? "success" : s === "recusada" || s === "expirada" ? "danger"
  : s === "enviada" || s === "visualizada" ? "info" : "neutral";

function PropostasPage() {
  useRealtimeSync([{ table: "proposals", queryKeys: [["proposals"]] }]);
  const { data: proposals = [], isLoading } = useProposals();
  const upsert = useUpsertProposal();
  const del = useDeleteProposal();
  const { canEdit, canDelete } = useMyCommercialRole();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [editing, setEditing] = useState<Partial<ProposalRow> | null>(null);
  const { data: leads = [] } = useLeads();
  const leadById = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);
  const [convertLead, setConvertLead] = useState<LeadRow | null>(null);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  useEffect(() => {
    if (!search.lead || !canEdit) return;
    const l = leadById.get(search.lead);
    if (!l) return;
    setEditing({ titulo: `Proposta — ${l.empresa || l.nome}`, valor: Number(l.valor_estimado ?? 0), status: "rascunho", lead_id: l.id });
    void navigate({ search: {}, replace: true });
  }, [search.lead, leadById, canEdit, navigate]);

  const filtered = useMemo(() => proposals.filter((p) => {
    if (statusFilter !== "todos" && p.status !== statusFilter) return false;
    if (query && !p.titulo.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  }), [proposals, query, statusFilter]);

  const now = new Date();
  const sentMonth = proposals.filter((p) => {
    const dt = new Date(p.created_at);
    return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
  });
  const accepted = proposals.filter((p) => p.status === "aceita");
  const acceptedValue = accepted.reduce((a, p) => a + Number(p.valor || 0), 0);
  const taxa = proposals.length > 0 ? Math.round((accepted.length / proposals.length) * 100) : 0;
  const pendentes = proposals.filter((p) => p.status === "enviada" || p.status === "visualizada").length;

  return (
    <AppShell
      title="Propostas"
      subtitle={`${proposals.length} no total · ${formatBRL(acceptedValue)} aceito`}
      action={canEdit ? <PrimaryButton icon={Plus} onClick={() => setEditing({ titulo: "", valor: 0, status: "rascunho" })}>Nova proposta</PrimaryButton> : null}
    >
      <div className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Enviadas no mês" value={String(sentMonth.length)} icon={Send} />
        <Kpi label="Aceitas" value={String(accepted.length)} delta={formatBRL(acceptedValue)} icon={CheckCircle2} />
        <Kpi label="Taxa de aceite" value={`${taxa}%`} />
        <Kpi label="Pendentes" value={String(pendentes)} />
      </div>

      <div className="liquid-glass relative overflow-hidden rounded-[28px]">
        <div className="relative z-10 flex flex-wrap items-center gap-2 p-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar proposta…"
              aria-label="Buscar proposta"
              className="liquid-well h-10 w-full rounded-full border border-transparent pl-10 pr-3 text-sm placeholder:text-muted-foreground/80 focus:border-primary/50 focus:outline-hidden focus:ring-2 focus:ring-primary/20" />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Situação"
            className="liquid-well h-10 rounded-full border border-transparent px-3.5 text-xs font-medium focus:border-primary/50 focus:outline-hidden">
            <option value="todos">Todos os status</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <span className="px-2 text-xs tabular-nums text-muted-foreground">{filtered.length} de {proposals.length}</span>
        </div>

        {isLoading ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">Carregando…</div>
        ) : filtered.length === 0 ? (
          proposals.length === 0 ? (
            <EmptyState icon={FileText} label="Nenhuma proposta ainda" hint="Crie a primeira e acompanhe envio, aceite e valor fechado aqui."
              {...(canEdit ? { cta: { label: "Nova proposta", icon: Plus, primary: true, onClick: () => setEditing({ titulo: "", valor: 0, status: "rascunho" }) } } : {})} />
          ) : (
            <EmptyState icon={Search} label="Nenhuma proposta corresponde aos filtros"
              cta={{ label: "Limpar filtros", icon: Filter, onClick: () => { setQuery(""); setStatusFilter("todos"); } }} />
          )
        ) : (
          <div className="relative z-10 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-[11px] font-medium text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Título</th>
                <th className="px-5 py-3 font-medium">Lead</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Validade</th>
                <th className="px-5 py-3 font-medium text-right">Valor</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filtered.map((p) => (
                <tr key={p.id} className="liquid-well-hover transition-colors">
                  <td className="px-5 py-3 font-medium">{p.titulo}</td>
                  <td className="px-5 py-3 text-muted-foreground">{p.lead_id ? (leadById.get(p.lead_id)?.empresa || leadById.get(p.lead_id)?.nome || "—") : "—"}</td>
                  <td className="px-5 py-3"><StatusPill tone={STATUS_TONE(p.status)}>{STATUS_LABEL[p.status] ?? p.status}</StatusPill></td>
                  <td className="px-5 py-3 text-muted-foreground">{p.validade ? new Date(p.validade).toLocaleDateString("pt-BR") : "—"}</td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatBRL(Number(p.valor || 0))}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1">
                      {canEdit && <Button variant="unstyled" size="unstyled" onClick={() => setEditing(p)} aria-label="Editar proposta" className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></Button>}
                      {canDelete && <Button variant="unstyled" size="unstyled" onClick={() => { if (confirm(`Excluir "${p.titulo}"?`)) del.mutate(p.id); }} aria-label="Excluir proposta" className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-destructive/15 hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>

      {editing && (
        <ProposalDialog draft={editing} leads={leads} onClose={() => setEditing(null)}
          onSave={(d) => {
            if (!d.titulo?.trim()) { toast.error("Informe um título"); return; }
            upsert.mutate({
              id: d.id, titulo: d.titulo!, valor: Number(d.valor ?? 0),
              status: (d.status as ProposalStatus) ?? "rascunho",
              validade: d.validade || null,
              lead_id: d.lead_id || null,
            }, { onSuccess: () => {
              setEditing(null);
              const l = d.lead_id ? leadById.get(d.lead_id) : undefined;
              if (d.status === "aceita" && l && l.status !== "fechado") setConvertLead({ ...l, valor_estimado: Number(d.valor ?? l.valor_estimado ?? 0) });
            } });
          }} />
      )}
      <LeadDetailDrawer lead={convertLead} startConverting onClose={() => setConvertLead(null)} />
    </AppShell>
  );
}

function Kpi({ label, value, delta, icon: Icon }: { label: string; value: string; delta?: string; icon?: any }) {
  return (
    <div className="liquid-glass relative rounded-[24px] p-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
        {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-2">
        <span className="font-display text-3xl font-semibold tracking-tight tabular-nums">{value}</span>
        {delta && <span className="text-[11px] font-semibold text-success">{delta}</span>}
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, label, hint, cta }: { icon: any; label: string; hint?: string; cta?: { label: string; icon: any; primary?: boolean; onClick: () => void } }) {
  return (
    <div className="relative z-10 flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="liquid-well mb-4 grid h-14 w-14 place-items-center rounded-2xl text-muted-foreground"><Icon className="h-6 w-6" /></div>
      <h3 className="font-display text-lg font-semibold tracking-tight">{label}</h3>
      {hint && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{hint}</p>}
      {cta && (
        <Button variant="unstyled" size="unstyled" onClick={cta.onClick}
          className={cta.primary
            ? "mt-5 inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            : "liquid-well liquid-well-hover mt-4 inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-foreground"}>
          <cta.icon className="h-3.5 w-3.5" /> {cta.label}
        </Button>
      )}
    </div>
  );
}

function ProposalDialog({ draft, leads, onClose, onSave }: { draft: Partial<ProposalRow>; leads: LeadRow[]; onClose: () => void; onSave: (d: Partial<ProposalRow>) => void }) {
  const [d, setD] = useState(draft);
  return (
    <AlignPanel
      open
      onClose={onClose}
      eyebrow="Proposta"
      title={d.id ? "Editar proposta" : "Nova proposta"}
      widthClass="md:max-w-[520px]"
      footer={
        <AlignPanelFooter
          secondary={{ label: "Cancelar", onClick: onClose }}
          primary={{ label: "Salvar", onClick: () => onSave(d) }}
        />
      }
    >
      <div className="space-y-3">
        <L label="Lead">
          <select value={d.lead_id ?? ""} onChange={(e) => {
            const l = leads.find((x) => x.id === e.target.value);
            setD({ ...d, lead_id: e.target.value || null,
              titulo: d.titulo?.trim() ? d.titulo : l ? `Proposta — ${l.empresa || l.nome}` : d.titulo,
              valor: !d.valor && l ? Number(l.valor_estimado ?? 0) : d.valor });
          }} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm">
            <option value="">Sem lead</option>
            {leads.map((l) => <option key={l.id} value={l.id}>{l.empresa ? `${l.empresa} · ${l.nome}` : l.nome}</option>)}
          </select>
        </L>
        {d.status === "aceita" && d.lead_id && <p className="text-[11px] text-success">Ao salvar como aceita, abriremos a conversão do lead em cliente.</p>}
        <L label="Título"><Inp value={d.titulo ?? ""} onChange={(v) => setD({ ...d, titulo: v })} autoFocus /></L>
        <div className="grid grid-cols-2 gap-3">
          <L label="Valor (R$)"><Inp type="number" value={String(d.valor ?? 0)} onChange={(v) => setD({ ...d, valor: Number(v) })} /></L>
          <L label="Validade"><Inp type="date" value={d.validade ?? ""} onChange={(v) => setD({ ...d, validade: v })} /></L>
        </div>
        <L label="Status">
          <select value={d.status ?? "rascunho"} onChange={(e) => setD({ ...d, status: e.target.value })}
            className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm">
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </L>
      </div>
    </AlignPanel>
  );
}

function L({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>{children}</label>;
}
function Inp({ onChange, ...rest }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> & { onChange: (v: string) => void }) {
  return <input {...rest} onChange={(e) => onChange(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/25" />;
}
