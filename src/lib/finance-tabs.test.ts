import { describe, expect, it } from "vitest";
import { FINANCE_AREAS, financeAreaOf, parseFinanceTab } from "./finance-tabs";

describe("áreas do Financeiro", () => {
  it("mostra só três áreas: Visão geral, Contas e Recorrência", () => {
    expect(FINANCE_AREAS.map((a) => a.label)).toEqual(["Visão geral", "Contas", "Recorrência"]);
  });

  it("mantém as nove visões, cada uma em uma única área", () => {
    const ids = FINANCE_AREAS.flatMap((a) => a.views.map((v) => v.id));
    expect(ids).toHaveLength(9);
    expect(new Set(ids).size).toBe(9);
  });

  it("abre a área certa para cada visão", () => {
    expect(financeAreaOf("fluxo").id).toBe("visao");
    expect(financeAreaOf("inadimplencia").id).toBe("contas");
    expect(financeAreaOf("comissoes").id).toBe("recorrencia");
  });

  it("aceita links antigos e cai no resumo quando a visão não existe", () => {
    expect(parseFinanceTab("parcelas")).toBe("parcelas");
    expect(parseFinanceTab("qualquer")).toBe("dashboard");
    expect(parseFinanceTab(undefined)).toBe("dashboard");
  });
});
