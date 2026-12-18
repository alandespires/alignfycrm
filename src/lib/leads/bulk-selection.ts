import type { LeadStatus } from "@/hooks/use-leads";

/**
 * Etapas permitidas em lote. "fechado" fica de fora: fechar um negócio cria o
 * cliente e exige a conversão individual de cada lead.
 */
export const BULK_STAGES: LeadStatus[] = [
  "novo",
  "contato_inicial",
  "qualificacao",
  "proposta",
  "negociacao",
  "perdido",
];

export type SelectionState = "none" | "some" | "all";

export function toggleId(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** Only the ids that are still on screen count as selected. */
export function visibleSelection(selected: ReadonlySet<string>, visibleIds: readonly string[]): string[] {
  return visibleIds.filter((id) => selected.has(id));
}

export function selectionState(selected: ReadonlySet<string>, visibleIds: readonly string[]): SelectionState {
  const count = visibleSelection(selected, visibleIds).length;
  if (count === 0) return "none";
  return count === visibleIds.length ? "all" : "some";
}

/** Header checkbox: selects every visible row, or clears them when all are already selected. */
export function toggleAll(selected: ReadonlySet<string>, visibleIds: readonly string[]): Set<string> {
  const next = new Set(selected);
  if (selectionState(selected, visibleIds) === "all") visibleIds.forEach((id) => next.delete(id));
  else visibleIds.forEach((id) => next.add(id));
  return next;
}

export function chunkIds(ids: readonly string[], size = 100): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  return out;
}
