export type FinanceTab =
  | "dashboard" | "receber" | "pagar" | "fluxo" | "parcelas"
  | "assinaturas" | "inadimplencia" | "comissoes" | "relatorios";

export type FinanceAreaId = "visao" | "contas" | "recorrencia";

/** The Financeiro screen shows three areas; each one holds the views that belong together. */
export const FINANCE_AREAS: { id: FinanceAreaId; label: string; views: { id: FinanceTab; label: string }[] }[] = [
  {
    id: "visao",
    label: "Visão geral",
    views: [
      { id: "dashboard", label: "Resumo" },
      { id: "fluxo", label: "Fluxo de caixa" },
      { id: "relatorios", label: "Relatórios" },
    ],
  },
  {
    id: "contas",
    label: "Contas",
    views: [
      { id: "receber", label: "A receber" },
      { id: "pagar", label: "A pagar" },
      { id: "parcelas", label: "Parcelas" },
      { id: "inadimplencia", label: "Em atraso" },
    ],
  },
  {
    id: "recorrencia",
    label: "Recorrência",
    views: [
      { id: "assinaturas", label: "Assinaturas" },
      { id: "comissoes", label: "Comissões" },
    ],
  },
];

const ALL_TABS = FINANCE_AREAS.flatMap((area) => area.views.map((view) => view.id));

/** Old links keep working: any known view id is accepted, anything else opens the summary. */
export function parseFinanceTab(value: unknown): FinanceTab {
  return ALL_TABS.find((id) => id === value) ?? "dashboard";
}

export function financeAreaOf(tab: FinanceTab) {
  return FINANCE_AREAS.find((area) => area.views.some((view) => view.id === tab)) ?? FINANCE_AREAS[0]!;
}
