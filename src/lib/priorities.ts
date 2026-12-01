export type PriorityTask = { id: string; titulo: string; status: string; prazo: string | null };
export type PriorityLead = { id: string; nome: string; status: string; etapa_alterada_em?: string | null; previsao_fechamento?: string | null };
export type PriorityProposal = { id: string; titulo: string; status: string; updated_at: string };

export const STALE_DAYS = 7;
export const PROPOSAL_WAIT_DAYS = 3;
const DAY = 86_400_000;
const open = (s: string) => s !== "fechado" && s !== "perdido";

export function computePriorities(
  input: { tasks: PriorityTask[]; leads: PriorityLead[]; proposals: PriorityProposal[] },
  now: Date = new Date(),
) {
  const today = now.toISOString().slice(0, 10);
  const pending = input.tasks.filter((t) => t.status !== "concluida" && t.status !== "cancelada" && t.prazo);
  const overdueTasks = pending.filter((t) => t.prazo!.slice(0, 10) < today);
  const todayTasks = pending.filter((t) => t.prazo!.slice(0, 10) === today);
  const staleLeads = input.leads.filter(
    (l) => open(l.status) && l.etapa_alterada_em && now.getTime() - new Date(l.etapa_alterada_em).getTime() >= STALE_DAYS * DAY,
  );
  const overdueForecasts = input.leads.filter((l) => open(l.status) && l.previsao_fechamento && l.previsao_fechamento < today);
  const waitingProposals = input.proposals.filter(
    (p) => (p.status === "enviada" || p.status === "visualizada") && now.getTime() - new Date(p.updated_at).getTime() >= PROPOSAL_WAIT_DAYS * DAY,
  );
  return { overdueTasks, todayTasks, staleLeads, overdueForecasts, waitingProposals };
}
