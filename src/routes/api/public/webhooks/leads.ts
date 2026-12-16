import { createFileRoute } from "@tanstack/react-router";
import { parseLeadWebhookPayload, readWebhookToken } from "@/lib/leads/webhook-payload";

const MAX_BODY = 64 * 1024;

function reply(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function parseBody(raw: string, contentType: string): unknown {
  if (contentType.includes("application/x-www-form-urlencoded")) {
    return Object.fromEntries(new URLSearchParams(raw));
  }
  return JSON.parse(raw);
}

export const Route = createFileRoute("/api/public/webhooks/leads")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // A chave da conta é verificada antes de qualquer leitura do corpo.
        const token = readWebhookToken(request.headers, new URL(request.url));
        if (!token) return reply(401, { success: false, error: "Chave do webhook ausente ou inválida." });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: endpoint, error: endpointError } = await supabaseAdmin
          .from("lead_webhook_endpoints")
          .select("tenant_id, created_by")
          .eq("token", token)
          .maybeSingle();
        if (endpointError) {
          console.error("[webhook leads] endpoint lookup failed", endpointError.message);
          return reply(500, { success: false, error: "Não foi possível processar o envio." });
        }
        if (!endpoint) return reply(401, { success: false, error: "Chave do webhook ausente ou inválida." });

        const reject = async (status: number, error: string, leadNome: string | null = null) => {
          await supabaseAdmin.from("lead_webhook_events").insert({
            tenant_id: endpoint.tenant_id,
            status_code: status,
            action: "rejected",
            lead_nome: leadNome,
            erro: error,
          });
          return reply(status, { success: false, error });
        };

        const raw = await request.text();
        if (raw.length > MAX_BODY) return reject(413, "O envio é grande demais.");

        let body: unknown;
        try {
          body = parseBody(raw, (request.headers.get("content-type") ?? "").toLowerCase());
        } catch {
          return reject(400, "O corpo do envio não é um JSON válido.");
        }

        const parsed = parseLeadWebhookPayload(body);
        if (!parsed.ok) return reject(400, parsed.error);

        const { data, error } = await supabaseAdmin.rpc("ingest_lead_webhook", {
          _tenant_id: endpoint.tenant_id,
          _user_id: endpoint.created_by,
          _lead: parsed.lead,
        });
        if (error) {
          console.error("[webhook leads] ingest failed", error.message);
          return reject(500, "Não foi possível salvar o lead.", parsed.lead.nome);
        }

        const result = data as { lead_id: string; action: "created" | "updated"; stage: string };
        return reply(result.action === "created" ? 201 : 200, { success: true, ...result });
      },
    },
  },
});
