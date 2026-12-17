import { pageHead } from "@/lib/page-head";
import { Button } from "@/components/ui/button";
import { clientsQueryOptions } from "@/hooks/use-clients";
import { getActiveTenantId } from "@/contexts/tenant-context";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { AppShell, PrimaryButton, StatusPill } from "@/components/app-shell";
import { AlignPanel, AlignPanelFooter } from "@/components/align-panel";
import { RealtimeBadge } from "@/components/realtime-badge";
import { useRealtimeSync } from "@/hooks/use-realtime";
import { ClientDetailDrawer } from "@/components/client-detail-drawer";
import { useClients, useCreateClient, useDeleteClient, type ClientRow } from "@/hooks/use-clients";
import { Plus, Building2, Mail, Phone, Loader2, Inbox, Trash2, X, Search } from "@/components/ui/icons";
import { CardGridSkeleton } from "@/components/skeletons";
import { WhatsAppContactLink } from "@/components/whatsapp-contact-link";

export const Route = createFileRoute("/clientes")({
  head: () => pageHead("Clientes"),
  loader: ({ context }) => {
    const tenantId = typeof window === "undefined" ? null : getActiveTenantId();
    if (!tenantId) return;
    void context.queryClient.prefetchQuery(clientsQueryOptions(tenantId));
  },
  component: ClientesPage,
});

function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

type ClientFilter = "todos" | "com_contrato" | "sem_contrato";

function ClientesPage() {
  const realtimeStatus = useRealtimeSync([
    { table: "clients", queryKeys: [["clients"]] },
    { table: "activities", queryKeys: [["activities"], ["client-activities"]] },
    { table: "deals", queryKeys: [["deals"], ["client-deals"]] },
  ]);
  const { data: clients = [], isLoading } = useClients();
  const create = useCreateClient();
  const del = useDeleteClient();
  const [selected, setSelected] = useState<ClientRow | null>(null);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ClientFilter>("todos");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      if (filter === "com_contrato" && !(Number(c.contrato_valor ?? 0) > 0)) return false;
      if (filter === "sem_contrato" && Number(c.contrato_valor ?? 0) > 0) return false;
      if (!q) return true;
      return [c.nome, c.empresa, c.email, c.whatsapp].some((v) => (v ?? "").toLowerCase().includes(q));
    });
  }, [clients, query, filter]);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ nome: "", empresa: "", email: "", whatsapp: "", contrato_valor: "", observacoes: "" });

  function set<K extends keyof typeof form>(k: K, v: string) { setForm((p) => ({ ...p, [k]: v })); }

  async function submit(e: FormEvent) {
    e.preventDefault();
    await create.mutateAsync({
      nome: form.nome,
      empresa: form.empresa || undefined,
      email: form.email || undefined,
      whatsapp: form.whatsapp || undefined,
      contrato_valor: form.contrato_valor ? Number(form.contrato_valor) : undefined,
      observacoes: form.observacoes || undefined,
    });
    setForm({ nome: "", empresa: "", email: "", whatsapp: "", contrato_valor: "", observacoes: "" });
    setOpen(false);
  }

  const totalMRR = clients.reduce((a, c) => a + Number(c.contrato_valor ?? 0), 0);

  return (
    <AppShell
      title="Clientes"
      subtitle={`${clients.length} contas ativas · ${formatBRL(totalMRR)} em contratos`}
      action={
        <div className="flex items-center gap-2">
          <RealtimeBadge status={realtimeStatus} />
          <PrimaryButton icon={Plus} onClick={() => setOpen(true)}>Novo cliente</PrimaryButton>
        </div>
      }
    >
      <div className="relative isolate">
      <div aria-hidden="true" className="liquid-aurora pointer-events-none absolute inset-0 -z-10" />
      <div className="liquid-glass mb-5 flex flex-wrap items-center gap-2.5 rounded-[22px] p-2.5">
        <div className="relative z-10 min-w-[220px] max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome, empresa, email..."
            className="liquid-well h-10 w-full rounded-full border border-transparent pl-10 pr-4 text-sm placeholder:text-muted-foreground/80 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20" />
        </div>
        <div className="liquid-well relative z-10 flex rounded-full p-1">
          {([
            { v: "todos", l: "Todos" },
            { v: "com_contrato", l: "Com contrato" },
            { v: "sem_contrato", l: "Sem contrato" },
          ] as { v: ClientFilter; l: string }[]).map((opt) => (
            <Button variant="unstyled" size="unstyled" key={opt.v} onClick={() => setFilter(opt.v)}
              className={`h-8 rounded-full px-3.5 text-xs font-medium transition ${filter === opt.v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {opt.l}
            </Button>
          ))}
        </div>
        <span className="relative z-10 ml-auto px-2 text-xs font-medium text-muted-foreground tabular-nums">{filtered.length} de {clients.length}</span>
      </div>

      {isLoading ? (
        <CardGridSkeleton count={6} />
      ) : clients.length === 0 ? (
        <div className="liquid-glass grid place-items-center rounded-[28px] px-6 py-20 text-center">
          <div className="liquid-well mb-4 grid h-14 w-14 place-items-center rounded-2xl text-muted-foreground">
            <Inbox className="h-6 w-6" />
          </div>
          <h3 className="font-display text-lg font-semibold tracking-tight">Sem clientes ainda</h3>
          <p className="mb-6 mt-1 max-w-sm text-sm text-muted-foreground">Cadastre seu primeiro cliente ou converta um lead fechado em cliente.</p>
          <PrimaryButton icon={Plus} onClick={() => setOpen(true)}>Novo cliente</PrimaryButton>
        </div>
      ) : filtered.length === 0 ? (
        <div className="liquid-glass grid place-items-center rounded-[28px] px-6 py-16 text-center">
          <p className="text-sm text-muted-foreground">Nenhum cliente bate com os filtros.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c: ClientRow) => (
            <div key={c.id} onClick={() => setSelected(c)} className="liquid-glass group relative cursor-pointer rounded-[26px] p-5 transition-transform hover:-translate-y-0.5">
              <div className="relative z-10 flex items-start justify-between gap-2">
                <div className="liquid-well grid h-11 w-11 place-items-center rounded-2xl text-primary">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  <StatusPill tone="success">Ativo</StatusPill>
                  <Button variant="unstyled" size="unstyled" aria-label={`Remover cliente ${c.nome}`} onClick={(e) => { e.stopPropagation(); if (confirm(`Remover ${c.nome}?`)) del.mutate(c.id); }} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <h3 className="relative z-10 mt-4 truncate font-display text-base font-semibold tracking-tight">{c.empresa || c.nome}</h3>
              <p className="relative z-10 truncate text-xs text-muted-foreground">{c.nome}{c.email ? ` · ${c.email}` : ""}</p>

              <div className="relative z-10 mt-3 flex items-center gap-3 text-muted-foreground" onClick={(e) => e.stopPropagation()}>
                {c.email && <a href={`mailto:${c.email}`} aria-label={`Enviar e-mail para ${c.nome}`} className="hover:text-primary"><Mail className="h-3.5 w-3.5" /></a>}
                {c.whatsapp && <WhatsAppContactLink phone={c.whatsapp} className="hover:text-success"><Phone className="h-3.5 w-3.5" /></WhatsAppContactLink>}
              </div>

              <div className="liquid-well relative z-10 mt-4 grid grid-cols-2 gap-3 rounded-2xl p-3.5 text-xs">
                <div>
                  <div className="text-[11px] text-muted-foreground">Contrato</div>
                  <div className="mt-0.5 font-semibold text-foreground tabular-nums">{c.contrato_valor ? formatBRL(Number(c.contrato_valor)) : "—"}</div>
                </div>
                <div>
                  <div className="text-[11px] text-muted-foreground">Início</div>
                  <div className="mt-0.5 font-semibold text-foreground">{c.contrato_inicio ? new Date(c.contrato_inicio).toLocaleDateString("pt-BR") : "—"}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      </div>

      <AlignPanel
        open={open}
        onClose={() => setOpen(false)}
        eyebrow="Cliente"
        title="Novo cliente"
        widthClass="md:max-w-[560px]"
        footer={
          <AlignPanelFooter
            secondary={{ label: "Cancelar", onClick: () => setOpen(false) }}
            primary={{ label: "Criar cliente", onClick: () => (document.getElementById("novo-cliente-form") as HTMLFormElement | null)?.requestSubmit(), loading: create.isPending }}
          />
        }
      >
        <form id="novo-cliente-form" onSubmit={submit} className="grid grid-cols-2 gap-3">
          <Field label="Nome do contato *"><input required value={form.nome} onChange={(e) => set("nome", e.target.value)} className={inp} /></Field>
          <Field label="Empresa"><input value={form.empresa} onChange={(e) => set("empresa", e.target.value)} className={inp} /></Field>
          <Field label="Email"><input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} className={inp} /></Field>
          <Field label="WhatsApp"><input value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} className={inp} /></Field>
          <Field label="Valor do contrato (R$)" full>
            <input type="number" min="0" step="100" value={form.contrato_valor} onChange={(e) => set("contrato_valor", e.target.value)} className={inp} />
          </Field>
          <Field label="Observações" full>
            <textarea rows={3} value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} className={inp + " resize-none"} />
          </Field>
        </form>
      </AlignPanel>

      <ClientDetailDrawer client={selected} onClose={() => setSelected(null)} />
    </AppShell>
  );
}

const inp = "h-10 w-full rounded-lg border border-border bg-surface-1 px-3 text-sm focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20";

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <label className={["block", full ? "col-span-2" : ""].join(" ")}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
