import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Check, Copy, Loader2, RefreshCw, Zap } from "@/components/ui/icons";
import { StatusPill } from "@/components/app-shell";
import { useTenant } from "@/contexts/tenant-context";
import { useLeadWebhook, useLeadWebhookEvents, useRotateLeadWebhook } from "@/hooks/use-lead-webhook";

// Endereço estável do app publicado: não muda quando o projeto é renomeado.
const WEBHOOK_ENDPOINT = "https://project--2c47a923-dc87-4ff4-87ee-50546a020d80.lovable.app/api/public/webhooks/leads";

const ACTION_LABEL: Record<string, { label: string; tone: "success" | "info" | "danger" }> = {
  created: { label: "Lead criado", tone: "success" },
  updated: { label: "Lead atualizado", tone: "info" },
  rejected: { label: "Recusado", tone: "danger" },
};

const ghostButton = "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-border px-3 text-xs font-medium text-foreground transition hover:bg-surface-3 disabled:opacity-60";

export function LeadWebhookPanel() {
  const { current } = useTenant();
  const isAdmin = current?.role === "tenant_admin";
  const endpoint = useLeadWebhook(isAdmin);
  const events = useLeadWebhookEvents(isAdmin && !!endpoint.data);
  const rotate = useRotateLeadWebhook();
  const [confirming, setConfirming] = useState(false);

  const token = endpoint.data?.token;
  const url = token ? `${WEBHOOK_ENDPOINT}?token=${token}` : "";
  const curl = token
    ? `curl -X POST "${WEBHOOK_ENDPOINT}" \\\n  -H "Authorization: Bearer ${token}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"nome":"Carla Oliveira","email":"carla@empresa.com.br","telefone":"(11) 98765-4321","empresa":"Oliveira Tech","origem":"Formulário Site"}'`
    : "";

  function generate() {
    rotate.mutate(undefined, { onSettled: () => setConfirming(false) });
  }

  return (
    <section className="mb-5 overflow-hidden rounded-2xl border border-border bg-surface-2 shadow-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-semibold"><Zap className="h-4 w-4 text-primary" aria-hidden="true" />Webhook de leads</h2>
          <p className="mt-1 text-xs text-muted-foreground">Receba leads de formulários, anúncios e automações direto no Funil.</p>
        </div>
        <StatusPill tone={token ? "success" : "neutral"}>{token ? "Ativo" : "Não configurado"}</StatusPill>
      </header>

      <div className="space-y-5 p-6">
        {!isAdmin ? (
          <p className="text-sm text-muted-foreground">Somente o administrador da conta pode configurar o webhook.</p>
        ) : endpoint.isLoading ? (
          <div className="grid min-h-24 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : endpoint.isError ? (
          <p className="text-sm text-destructive">Não foi possível carregar o webhook. Tente novamente.</p>
        ) : !token ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Gere o endereço para começar a receber leads.</p>
            <Button variant="unstyled" size="unstyled" type="button" disabled={rotate.isPending} onClick={generate} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-60">
              <Zap className="h-4 w-4" aria-hidden="true" />{rotate.isPending ? "Gerando…" : "Gerar endereço"}
            </Button>
          </div>
        ) : (
          <>
            <CopyBlock label="Endereço com a chave" value={url} />
            <CopyBlock label="Exemplo de envio" value={curl} multiline />

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-1 p-3">
              <p className="min-w-0 text-xs text-muted-foreground">{confirming ? "A chave atual para de funcionar na hora. Confirmar?" : "Trate o endereço como uma senha. Se ele vazar, gere uma nova chave."}</p>
              <div className="flex shrink-0 gap-2">
                {confirming && <Button variant="unstyled" size="unstyled" type="button" className={ghostButton} onClick={() => setConfirming(false)}>Cancelar</Button>}
                <Button variant="unstyled" size="unstyled" type="button" disabled={rotate.isPending} className={ghostButton} onClick={() => (confirming ? generate() : setConfirming(true))}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />{confirming ? "Confirmar troca" : "Gerar nova chave"}
                </Button>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Últimos envios</h3>
                <Button variant="unstyled" size="unstyled" type="button" className={ghostButton} disabled={events.isFetching} onClick={() => void events.refetch()}>
                  <RefreshCw className={`h-3.5 w-3.5 ${events.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />Atualizar
                </Button>
              </div>
              {events.isError ? (
                <p className="text-sm text-destructive">Não foi possível carregar os envios.</p>
              ) : !events.data?.length ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">Nenhum envio recebido ainda.</p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border bg-surface-1">
                  {events.data.map((event) => {
                    const meta = ACTION_LABEL[event.action] ?? { label: event.action, tone: "info" as const };
                    return (
                      <li key={event.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{event.lead_nome ?? event.erro ?? "Envio sem dados"}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {new Date(event.received_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {event.status_code}
                            {event.lead_nome && event.erro ? ` · ${event.erro}` : ""}
                          </div>
                        </div>
                        <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function CopyBlock({ label, value, multiline }: { label: string; value: string; multiline?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success("Copiado");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Não foi possível copiar");
    }
  }

  return (
    <div>
      <div className="mb-1.5 text-xs font-medium text-muted-foreground">{label}</div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        {multiline ? (
          <pre className="max-h-44 overflow-auto rounded-lg border border-border bg-surface-1 p-3 font-mono text-xs leading-relaxed">{value}</pre>
        ) : (
          <input readOnly aria-label={label} value={value} onFocus={(event) => event.currentTarget.select()} className="h-10 w-full min-w-0 rounded-lg border border-border bg-surface-1 px-3 font-mono text-xs focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20" />
        )}
        <Button variant="unstyled" size="unstyled" type="button" aria-label={`Copiar ${label.toLowerCase()}`} onClick={() => void copy()} className={ghostButton + " h-10"}>
          {copied ? <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}Copiar
        </Button>
      </div>
    </div>
  );
}
