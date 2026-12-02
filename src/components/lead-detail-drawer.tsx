import { Button } from "@/components/ui/button";
import { ForecastField } from "@/components/lead-forecast-field";
import { EntityProposals } from "@/components/entity-proposals";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Sparkles, Loader2, Mail, Phone, MessageSquare, Calendar, Plus, Building2, RefreshCw, Trash2, UserCheck, X, FileText, Kanban } from "@/components/ui/icons";
import { useScoreLead } from "@/hooks/use-score-lead";
import { useDeleteLead, useSetWhatsAppConsent, type LeadRow, type LeadStatus } from "@/hooks/use-leads";
import { useLeadActivities, useCreateActivity, type ActivityType } from "@/hooks/use-activities";
import { useTasks, useCreateTask, useToggleTask } from "@/hooks/use-tasks";
import { useConvertLeadToClient } from "@/hooks/use-convert-lead";
import { formatBRL } from "@/lib/mock-data";
import { AlignPanel, AlignPanelSection, AlignPanelFooter } from "@/components/align-panel";
import { WhatsAppContactLink } from "@/components/whatsapp-contact-link";

const STATUS_LABEL: Record<LeadStatus, string> = {
  novo: "Novo", contato_inicial: "Em contato", qualificacao: "Qualificado",
  proposta: "Proposta", negociacao: "Negociação", fechado: "Convertido", perdido: "Perdido",
};

const STATUS_TONE: Record<LeadStatus, "neutral" | "success" | "warn" | "info" | "danger"> = {
  novo: "info", contato_inicial: "info", qualificacao: "warn",
  proposta: "warn", negociacao: "warn", fechado: "success", perdido: "danger",
};

const TIPO_ICON: Record<ActivityType, any> = {
  ligacao: Phone, email: Mail, whatsapp: MessageSquare, reuniao: Calendar,
  nota: MessageSquare, movimentacao: RefreshCw, tarefa: Calendar,
};

function fmtDateTime(s: string) {
  return new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function LeadDetailDrawer({ lead, onClose, startConverting = false }: { lead: LeadRow | null; onClose: () => void; startConverting?: boolean }) {
  const consentMutation = useSetWhatsAppConsent();
  const open = !!lead;
  const score = useScoreLead();
  const del = useDeleteLead();
  const convert = useConvertLeadToClient();
  const { data: acts = [] } = useLeadActivities(lead?.id ?? null);
  const { data: tasks = [] } = useTasks({ leadId: lead?.id });
  const createAct = useCreateActivity();
  const createTask = useCreateTask();
  const toggle = useToggleTask();

  const [actTipo, setActTipo] = useState<ActivityType>("nota");
  const [actDesc, setActDesc] = useState("");
  const [taskTitle, setTaskTitle] = useState("");

  const [convertOpen, setConvertOpen] = useState(false);
  useEffect(() => { setConvertOpen(Boolean(lead && startConverting)); }, [lead?.id, startConverting]);
  const [genFin, setGenFin] = useState(true);
  const [finCat, setFinCat] = useState<"venda" | "assinatura" | "servico" | "consultoria" | "outros">("venda");
  const [finVenc, setFinVenc] = useState<string>(() => {
    const d = new Date(); d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [finValor, setFinValor] = useState<string>("");

  if (!open || !lead) return null;

  const isScoring = score.isPending && score.variables === lead.id;

  async function submitAct(e: FormEvent) {
    e.preventDefault();
    if (!actDesc.trim() || !lead) return;
    await createAct.mutateAsync({ tipo: actTipo, descricao: actDesc, lead_id: lead.id });
    setActDesc("");
  }

  async function submitTask(e: FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim() || !lead) return;
    await createTask.mutateAsync({ titulo: taskTitle, lead_id: lead.id });
    setTaskTitle("");
  }

  return (
    <>
      <AlignPanel
        open={open}
        onClose={onClose}
        eyebrow={lead.empresa ? `Lead · ${lead.empresa}` : "Lead"}
        title={lead.nome}
        subtitle={
          lead.valor_estimado && Number(lead.valor_estimado) > 0
            ? formatBRL(Number(lead.valor_estimado))
            : lead.empresa
            ? undefined
            : undefined
        }
        status={{ label: STATUS_LABEL[lead.status], tone: STATUS_TONE[lead.status] }}
        headerActions={
          <Button variant="unstyled" size="unstyled"
            onClick={() => score.mutate(lead.id)}
            disabled={isScoring}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 text-xs font-semibold text-primary transition hover:bg-primary/20 disabled:opacity-60"
          >
            {isScoring ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
            {lead.ai_score ? "Regenerar" : "IA"}
          </Button>
        }
        footer={
          <AlignPanelFooter
            extra={
              <Button variant="unstyled" size="unstyled"
                onClick={() => { if (confirm(`Remover ${lead.nome}?`)) { del.mutate(lead.id); onClose(); } }}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3 text-xs text-muted-foreground hover:border-destructive/40 hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            }
            primary={{
              label: lead.status === "fechado" ? "Já convertido" : "Converter em cliente",
              onClick: () => setConvertOpen(true),
              disabled: convert.isPending || lead.status === "fechado",
              loading: convert.isPending,
            }}
          />
        }
      >
        <div className="space-y-6">
          {/* Contato rápido */}
          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center [&>a]:justify-center">
            <div className="col-span-3 flex min-w-0 items-center gap-2 sm:col-span-1"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-sm font-bold text-foreground">
              {lead.nome.split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase()}
            </div>
            {lead.empresa && (
              <span className="inline-flex min-w-0 items-center gap-1 truncate text-xs text-muted-foreground">
                <Building2 className="h-3 w-3 shrink-0" /> {lead.empresa}
              </span>
            )}</div>
            {lead.email && (
              <a href={`mailto:${lead.email}`} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 text-xs hover:border-primary/40 hover:text-primary">
                <Mail className="h-3 w-3" /> Email
              </a>
            )}
            {lead.whatsapp && (
              <WhatsAppContactLink phone={lead.whatsapp} leadId={lead.id} consent={lead.whatsapp_consent_status} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 text-xs hover:border-success/40 hover:text-success">
                <MessageSquare className="h-3 w-3" /> WhatsApp
              </WhatsAppContactLink>
            )}
            <Link to="/propostas" search={{ lead: lead.id }} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 text-xs hover:border-primary/40 hover:text-primary">
              <FileText className="h-3 w-3" /> Proposta
            </Link>
            <Link to="/pipeline" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 text-xs hover:border-primary/40 hover:text-primary">
              <Kanban className="h-3 w-3" /> Funil
            </Link>
            <Link to="/clientes" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 text-xs hover:border-primary/40 hover:text-primary">
              <Building2 className="h-3 w-3" /> Clientes
            </Link>
          </div>

          <ForecastField lead={lead} />




          <EntityProposals leadId={lead.id} />

          <AlignPanelSection title={`Tarefas · ${tasks.length}`}>
            <form onSubmit={submitTask} className="mb-3 flex gap-2">
              <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Nova tarefa..." className="h-9 flex-1 rounded-lg border border-border bg-surface-2 px-3 text-sm focus:border-primary/60 focus:outline-none" />
              <Button variant="unstyled" size="unstyled" type="submit" disabled={createTask.isPending || !taskTitle.trim()} className="inline-flex h-9 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">
                <Plus className="h-3.5 w-3.5" /> Criar
              </Button>
            </form>
            <ul className="space-y-1.5">
              {tasks.map((t) => {
                const done = t.status === "concluida";
                return (
                  <li key={t.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2">
                    <input type="checkbox" checked={done} onChange={(e) => toggle.mutate({ id: t.id, done: e.target.checked })} className="h-4 w-4 accent-primary" />
                    <span className={`flex-1 text-sm ${done ? "text-muted-foreground line-through" : ""}`}>{t.titulo}</span>
                    {t.prazo && <span className="text-[10px] text-muted-foreground tabular-nums">{new Date(t.prazo).toLocaleDateString("pt-BR")}</span>}
                  </li>
                );
              })}
              {tasks.length === 0 && <li className="text-xs text-muted-foreground">Nenhuma tarefa.</li>}
            </ul>
          </AlignPanelSection>

          <AlignPanelSection title={`Timeline · ${acts.length}`}>
            <form onSubmit={submitAct} className="mb-4 space-y-2 rounded-lg border border-border bg-surface-2 p-3">
              <div className="flex gap-2">
                <select value={actTipo} onChange={(e) => setActTipo(e.target.value as ActivityType)} className="h-9 rounded-lg border border-border bg-surface-1 px-2 text-xs">
                  <option value="nota">Nota</option>
                  <option value="ligacao">Ligação</option>
                  <option value="email">Email</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="reuniao">Reunião</option>
                </select>
                <input value={actDesc} onChange={(e) => setActDesc(e.target.value)} placeholder="Descrição..." className="h-9 flex-1 rounded-lg border border-border bg-surface-1 px-3 text-sm focus:border-primary/60 focus:outline-none" />
                <Button variant="unstyled" size="unstyled" type="submit" disabled={createAct.isPending || !actDesc.trim()} className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">
                  Registrar
                </Button>
              </div>
            </form>
            <ol className="relative space-y-3 border-l border-border pl-5">
              {acts.map((a) => {
                const Icon = TIPO_ICON[a.tipo] ?? MessageSquare;
                return (
                  <li key={a.id} className="relative">
                    <span className="absolute -left-[26px] grid h-5 w-5 place-items-center rounded-full border border-border bg-surface-2 text-primary">
                      <Icon className="h-2.5 w-2.5" />
                    </span>
                    <div className="rounded-lg border border-border bg-surface-2 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{a.tipo}</span>
                        <span className="text-[10px] text-muted-foreground tabular-nums">{fmtDateTime(a.created_at)}</span>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed">{a.descricao}</p>
                    </div>
                  </li>
                );
              })}
              {acts.length === 0 && <li className="text-xs text-muted-foreground">Sem atividades ainda.</li>}
            </ol>
          </AlignPanelSection>
          <AlignPanelSection title="Análise IA" icon={Sparkles}>
            {lead.ai_score || lead.ai_resumo || lead.ai_sugestao ? (
              <div className="space-y-3">
                {lead.ai_score != null && lead.ai_score > 0 && (
                  <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-2 p-3">
                    <div className={`grid h-12 w-12 place-items-center rounded-lg text-base font-bold tabular-nums ${
                      lead.ai_score >= 80 ? "bg-success/15 text-success" : lead.ai_score >= 50 ? "bg-warning/15 text-warning" : "bg-surface-3 text-muted-foreground"
                    }`}>{lead.ai_score}</div>
                    <div className="text-xs text-muted-foreground">Score de fechamento (0–100)</div>
                  </div>
                )}
                {lead.ai_resumo && (
                  <div className="rounded-lg border border-border bg-surface-2 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Resumo</div>
                    <p className="mt-1 text-sm leading-relaxed">{lead.ai_resumo}</p>
                  </div>
                )}
                {lead.ai_sugestao && (
                  <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-primary">Próxima ação sugerida</div>
                    <p className="mt-1 text-sm leading-relaxed">{lead.ai_sugestao}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-surface-2/40 p-6 text-center text-xs text-muted-foreground">
                Clique em "IA" para gerar score, resumo e próxima ação.
              </div>
            )}
          </AlignPanelSection>
          {lead.whatsapp && (
            <AlignPanelSection title="Consentimento de WhatsApp" icon={MessageSquare}>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 p-3">
                <div>
                  <div className="text-xs font-semibold">{lead.whatsapp_consent_status === "granted" ? "Consentimento registrado" : lead.whatsapp_consent_status === "revoked" ? "Contato bloqueado pelo lead" : "Consentimento não registrado"}</div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">{lead.whatsapp_consent_source ? `Origem: ${lead.whatsapp_consent_source}` : "É obrigatório registrar a origem antes do primeiro contato."}</div>
                </div>
                {lead.whatsapp_consent_status === "granted" ? (
                  <Button variant="unstyled" size="unstyled" type="button" disabled={consentMutation.isPending} onClick={() => consentMutation.mutate({ id: lead.id, status: "revoked" })} className="rounded-lg border border-destructive/30 px-3 py-2 text-xs text-destructive">Registrar opt-out</Button>
                ) : (
                  <Button variant="unstyled" size="unstyled" type="button" disabled={consentMutation.isPending} onClick={() => {
                    const source = window.prompt("Informe a origem do consentimento (ex.: formulário do site, contrato, solicitação do cliente):");
                    if (source?.trim()) consentMutation.mutate({ id: lead.id, status: "granted", source });
                  }} className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary">Registrar consentimento</Button>
                )}
              </div>
            </AlignPanelSection>
          )}
        </div>
      </AlignPanel>

      {/* Convert confirmation — small modal on top */}
      {convertOpen && (
        <AlignPanel open onClose={() => setConvertOpen(false)} eyebrow={lead.nome} title="Converter em cliente" widthClass="md:max-w-[480px]">
            <div className="space-y-3 p-4">
              <p className="text-xs text-muted-foreground">
                Vamos criar o cliente <strong className="text-foreground">{lead.nome}</strong>
                {lead.valor_estimado && Number(lead.valor_estimado) > 0 ? <> e gerar negócio fechado no valor de <strong className="text-foreground">{formatBRL(Number(lead.valor_estimado))}</strong></> : null}.
              </p>

              <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-surface-2 p-3">
                <input type="checkbox" checked={genFin} onChange={(e) => setGenFin(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
                <div className="flex-1">
                  <div className="text-sm font-medium">Gerar entrada financeira?</div>
                  <div className="text-[11px] text-muted-foreground">Cria uma cobrança pendente vinculada ao negócio.</div>
                </div>
              </label>

              {genFin && (
                <div className="space-y-2 rounded-lg border border-dashed border-border p-3">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Valor</span>
                      <input type="number" step="0.01" value={finValor} onChange={(e) => setFinValor(e.target.value)} placeholder={String(Number(lead.valor_estimado ?? 0).toFixed(2))} className="mt-1 h-8 w-full rounded-md border border-border bg-surface-1 px-2 text-sm tabular-nums" />
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Categoria</span>
                      <select value={finCat} onChange={(e) => setFinCat(e.target.value as any)} className="mt-1 h-8 w-full rounded-md border border-border bg-surface-1 px-2 text-sm">
                        {(["venda", "assinatura", "servico", "consultoria", "outros"] as const).map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </label>
                  </div>
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Vencimento</span>
                    <input type="date" value={finVenc} onChange={(e) => setFinVenc(e.target.value)} className="mt-1 h-8 w-full rounded-md border border-border bg-surface-1 px-2 text-sm" />
                  </label>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button variant="unstyled" size="unstyled" onClick={() => setConvertOpen(false)} className="h-9 rounded-lg border border-border bg-surface-2 px-3 text-xs hover:border-primary/40">Cancelar</Button>
                <Button variant="unstyled" size="unstyled"
                  onClick={async () => {
                    if (!lead) return;
                    await convert.mutateAsync({
                      lead,
                      options: genFin ? {
                        generateFinancial: true,
                        finCategoria: finCat,
                        finVencimento: finVenc || null,
                        finValor: finValor ? Number(finValor) : undefined,
                      } : undefined,
                    });
                    setConvertOpen(false);
                    onClose();
                  }}
                  disabled={convert.isPending}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-success px-3 text-xs font-semibold text-success-foreground shadow-card disabled:opacity-50"
                >
                  {convert.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCheck className="h-3.5 w-3.5" />}
                  Confirmar conversão
                </Button>
              </div>
            </div>
        </AlignPanel>
      )}
    </>
  );
}
