import { describe, expect, it } from "vitest";
import { parseLeadWebhookPayload, readWebhookToken } from "./webhook-payload";

const TOKEN = `whk_${"a".repeat(64)}`;

describe("parseLeadWebhookPayload", () => {
  it("aceita o formato em português com campos extras", () => {
    const result = parseLeadWebhookPayload({
      nome: "Carla Oliveira",
      email: "Carla@Empresa.com.br",
      telefone: "(11) 98765-4321",
      empresa: "Oliveira Tech",
      cargo: "Diretora de Operações",
      nicho: "Tecnologia",
      valor: 12500,
      origem: "Formulário Site",
      observacoes: "Interesse no plano anual",
      custom_fields: { campanha: "Google Ads" },
    });
    expect(result).toEqual({
      ok: true,
      lead: {
        nome: "Carla Oliveira",
        email: "carla@empresa.com.br",
        whatsapp: "(11) 98765-4321",
        empresa: "Oliveira Tech",
        cidade: null,
        nicho: "Tecnologia",
        interesse: null,
        origem: "Formulário Site",
        observacoes: "Interesse no plano anual\nCargo: Diretora de Operações\ncampanha: Google Ads",
        valor_estimado: 12500,
        tags: [],
      },
    });
  });

  it("reconhece as chaves em inglês", () => {
    const result = parseLeadWebhookPayload({ first_name: "John", "Last Name": "Doe", phone: "+55 11 91234-5678", company: "Acme", source: "Typeform", notes: "Call me", value: "R$ 1.250,50" });
    expect(result.ok && result.lead).toMatchObject({ nome: "John Doe", whatsapp: "+55 11 91234-5678", empresa: "Acme", origem: "Typeform", observacoes: "Call me", valor_estimado: 1250.5 });
  });

  it("lê dados enviados dentro de um envelope", () => {
    const result = parseLeadWebhookPayload({ event: "new", data: { name: "Ana", email: "ana@x.com" } });
    expect(result.ok && result.lead.nome).toBe("Ana");
  });

  it("recusa envio sem e-mail e sem telefone", () => {
    expect(parseLeadWebhookPayload({ nome: "Sem contato" })).toEqual({ ok: false, error: "Informe e-mail ou telefone do lead." });
  });

  it("recusa envio sem nome", () => {
    expect(parseLeadWebhookPayload({ email: "a@b.com" })).toEqual({ ok: false, error: "Informe o nome do lead." });
  });

  it("recusa e-mail inválido e corpo que não é objeto", () => {
    expect(parseLeadWebhookPayload({ nome: "A", email: "errado" }).ok).toBe(false);
    expect(parseLeadWebhookPayload([{ nome: "A" }]).ok).toBe(false);
  });
});

describe("readWebhookToken", () => {
  const url = new URL("https://x.test/api/public/webhooks/leads");
  it("lê a chave do cabeçalho ou da URL", () => {
    expect(readWebhookToken(new Headers({ authorization: `Bearer ${TOKEN}` }), url)).toBe(TOKEN);
    expect(readWebhookToken(new Headers(), new URL(`${url.href}?token=${TOKEN}`))).toBe(TOKEN);
  });
  it("ignora chave ausente ou fora do formato", () => {
    expect(readWebhookToken(new Headers(), url)).toBeNull();
    expect(readWebhookToken(new Headers({ authorization: "Bearer whk_curta" }), url)).toBeNull();
  });
});
