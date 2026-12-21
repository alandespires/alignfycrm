import { describe, expect, it } from "vitest";
import { applyFunnelFilters, daysInStage, funnelOrigins, isStalled, matchesForecast, nextStepByLead, type FunnelLead } from "./funnel-filters";

const now = new Date(2026, 11, 21, 12, 0, 0);

function lead(over: Partial<FunnelLead>): FunnelLead {
  return {
    id: "l", nome: "Ana", empresa: null, email: null, whatsapp: null, origem: null, interesse: null, nicho: null,
    observacoes: null, tags: null, status: "novo", valor_estimado: null, ai_score: null, ai_resumo: null, ai_sugestao: null,
    owner_id: "u1", created_by: "u1", created_at: new Date(2026, 11, 20).toISOString(), updated_at: "", ultimo_contato_em: null,
    whatsapp_consent_status: "unknown", whatsapp_consent_at: null, whatsapp_consent_source: null, whatsapp_opt_out_at: null,
    whatsapp_last_contact_at: null, ...over,
  };
}

describe("filtros do Funil", () => {
  it("conta os dias na etapa desde a última mudança e marca parado a partir de 7 dias", () => {
    const six = lead({ etapa_alterada_em: new Date(2026, 11, 15, 9).toISOString() });
    const seven = lead({ etapa_alterada_em: new Date(2026, 11, 14, 9).toISOString() });
    expect(daysInStage(six, now)).toBe(6);
    expect(isStalled(six, now)).toBe(false);
    expect(isStalled(seven, now)).toBe(true);
    expect(isStalled({ ...seven, status: "fechado" }, now)).toBe(false);
  });

  it("separa previsão vencida, dos próximos 7 dias, do mês e sem previsão", () => {
    expect(matchesForecast(lead({ previsao_fechamento: "2026-12-20" }), "vencida", now)).toBe(true);
    expect(matchesForecast(lead({ previsao_fechamento: "2026-12-21" }), "vencida", now)).toBe(false);
    expect(matchesForecast(lead({ previsao_fechamento: "2026-12-28" }), "semana", now)).toBe(true);
    expect(matchesForecast(lead({ previsao_fechamento: "2026-12-29" }), "semana", now)).toBe(false);
    expect(matchesForecast(lead({ previsao_fechamento: "2026-12-02" }), "mes", now)).toBe(true);
    expect(matchesForecast(lead({ previsao_fechamento: "2027-01-02" }), "mes", now)).toBe(false);
    expect(matchesForecast(lead({}), "sem", now)).toBe(true);
    expect(matchesForecast(lead({ status: "perdido" }), "sem", now)).toBe(false);
  });

  it("combina responsável, origem, pontuação e busca sem acento", () => {
    const leads = [
      lead({ id: "a", nome: "João", origem: "Indicação", owner_id: "u1", ai_score: 80 }),
      lead({ id: "b", nome: "Bia", origem: "indicacao ", owner_id: "u2", ai_score: 40 }),
      lead({ id: "c", nome: "Caio", origem: "Webhook", owner_id: "u1", ai_score: 90 }),
    ];
    expect(applyFunnelFilters(leads, { origem: "Indicação" }, now).map((l) => l.id)).toEqual(["a", "b"]);
    expect(applyFunnelFilters(leads, { origem: "Indicação", owner: "u1" }, now).map((l) => l.id)).toEqual(["a"]);
    expect(applyFunnelFilters(leads, { minScore: 80 }, now).map((l) => l.id)).toEqual(["a", "c"]);
    expect(applyFunnelFilters(leads, { query: "joao" }, now).map((l) => l.id)).toEqual(["a"]);
    expect(applyFunnelFilters(leads, {}, now)).toHaveLength(3);
    expect(funnelOrigins(leads)).toEqual(["Indicação", "Webhook"]);
  });

  it("escolhe como próximo passo a tarefa em aberto de prazo mais próximo", () => {
    const steps = nextStepByLead([
      { lead_id: "a", titulo: "Enviar proposta", prazo: "2026-12-23", status: "pendente" },
      { lead_id: "a", titulo: "Ligar", prazo: "2026-12-19", status: "em_andamento" },
      { lead_id: "a", titulo: "Feita", prazo: "2026-12-01", status: "concluida" },
      { lead_id: "b", titulo: "Sem data", prazo: null, status: "pendente" },
      { lead_id: null, titulo: "Solta", prazo: "2026-12-01", status: "pendente" },
    ], now);
    expect(steps.get("a")).toEqual({ titulo: "Ligar", prazo: "2026-12-19", overdue: true });
    expect(steps.get("b")).toEqual({ titulo: "Sem data", prazo: null, overdue: false });
    expect(steps.size).toBe(2);
  });
});
