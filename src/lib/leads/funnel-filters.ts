import type { LeadRow } from "@/hooks/use-leads";

/** Dias sem mudar de etapa a partir dos quais o lead conta como parado. */
export const STALLED_DAYS = 7;

export const FORECAST_FILTERS = ["vencida", "semana", "mes", "sem"] as const;
export type ForecastFilter = (typeof FORECAST_FILTERS)[number];

export const FORECAST_LABEL: Record<ForecastFilter, string> = {
  vencida: "Vencida",
  semana: "Próximos 7 dias",
  mes: "Este mês",
  sem: "Sem previsão",
};

export type FunnelLead = LeadRow & {
  etapa_alterada_em?: string | null;
  previsao_fechamento?: string | null;
  motivo_perda?: string | null;
};

export type FunnelFilters = {
  query?: string;
  owner?: string;
  origem?: string;
  previsao?: ForecastFilter;
  parado?: boolean;
  minScore?: number;
};

export type NextStep = { titulo: string; prazo: string | null; overdue: boolean };

type StepTask = { lead_id: string | null; titulo: string; prazo: string | null; status: string };

export function isForecastFilter(value: unknown): value is ForecastFilter {
  return typeof value === "string" && (FORECAST_FILTERS as readonly string[]).includes(value);
}

export function dayKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

export function isOpenLead(lead: Pick<LeadRow, "status">): boolean {
  return lead.status !== "fechado" && lead.status !== "perdido";
}

export function daysInStage(lead: FunnelLead, now: Date): number {
  const since = lead.etapa_alterada_em ?? lead.created_at;
  const ms = now.getTime() - new Date(since).getTime();
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 86_400_000) : 0;
}

export function isStalled(lead: FunnelLead, now: Date): boolean {
  return isOpenLead(lead) && daysInStage(lead, now) >= STALLED_DAYS;
}

export function isForecastOverdue(lead: FunnelLead, now: Date): boolean {
  const forecast = lead.previsao_fechamento?.slice(0, 10);
  return isOpenLead(lead) && !!forecast && forecast < dayKey(now);
}

export function matchesForecast(lead: FunnelLead, filter: ForecastFilter, now: Date): boolean {
  if (!isOpenLead(lead)) return false;
  const forecast = lead.previsao_fechamento?.slice(0, 10);
  if (filter === "sem") return !forecast;
  if (!forecast) return false;
  const today = dayKey(now);
  if (filter === "vencida") return forecast < today;
  if (filter === "semana") {
    const limit = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
    return forecast >= today && forecast <= dayKey(limit);
  }
  return forecast.slice(0, 7) === today.slice(0, 7);
}

function normalize(value: string | null | undefined): string {
  return (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR");
}

export function applyFunnelFilters<T extends FunnelLead>(leads: T[], filters: FunnelFilters, now: Date): T[] {
  const query = normalize(filters.query);
  const origem = normalize(filters.origem);
  return leads.filter((lead) => {
    if (filters.owner && lead.owner_id !== filters.owner) return false;
    if (origem && normalize(lead.origem) !== origem) return false;
    if (filters.previsao && !matchesForecast(lead, filters.previsao, now)) return false;
    if (filters.parado && !isStalled(lead, now)) return false;
    if (filters.minScore && (lead.ai_score ?? 0) < filters.minScore) return false;
    if (!query) return true;
    return [lead.nome, lead.empresa, lead.email].some((value) => normalize(value).includes(query));
  });
}

export function funnelOrigins(leads: Pick<LeadRow, "origem">[]): string[] {
  const seen = new Map<string, string>();
  for (const lead of leads) {
    const label = lead.origem?.trim();
    if (label && !seen.has(normalize(label))) seen.set(normalize(label), label);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Próxima tarefa em aberto de cada lead: a de prazo mais próximo; sem prazo fica por último. */
export function nextStepByLead(tasks: StepTask[], now: Date): Map<string, NextStep> {
  const today = dayKey(now);
  const best = new Map<string, StepTask>();
  for (const task of tasks) {
    if (!task.lead_id || (task.status !== "pendente" && task.status !== "em_andamento")) continue;
    const current = best.get(task.lead_id);
    if (!current || (task.prazo ?? "9999") < (current.prazo ?? "9999")) best.set(task.lead_id, task);
  }
  const result = new Map<string, NextStep>();
  for (const [leadId, task] of best) {
    result.set(leadId, { titulo: task.titulo, prazo: task.prazo, overdue: !!task.prazo && task.prazo.slice(0, 10) < today });
  }
  return result;
}
