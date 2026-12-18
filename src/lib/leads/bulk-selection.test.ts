import { describe, expect, it } from "vitest";
import { BULK_STAGES, chunkIds, selectionState, toggleAll, toggleId, visibleSelection } from "./bulk-selection";

describe("seleção em massa de leads", () => {
  it("não permite fechar negócios em lote, mas permite marcar como perdido", () => {
    expect(BULK_STAGES).not.toContain("fechado");
    expect(BULK_STAGES).toContain("perdido");
  });

  it("marca e desmarca um lead", () => {
    const one = toggleId(new Set(), "a");
    expect([...one]).toEqual(["a"]);
    expect([...toggleId(one, "a")]).toEqual([]);
  });

  it("ignora leads selecionados que saíram da tela pelo filtro", () => {
    const selected = new Set(["a", "b", "c"]);
    expect(visibleSelection(selected, ["b", "d"])).toEqual(["b"]);
    expect(selectionState(selected, ["b", "d"])).toBe("some");
    expect(selectionState(selected, ["d"])).toBe("none");
    expect(selectionState(selected, [])).toBe("none");
  });

  it("selecionar todos marca os visíveis e, se já estão todos, limpa só eles", () => {
    const all = toggleAll(new Set(["x"]), ["a", "b"]);
    expect([...all].sort()).toEqual(["a", "b", "x"]);
    expect(selectionState(all, ["a", "b"])).toBe("all");
    expect([...toggleAll(all, ["a", "b"])]).toEqual(["x"]);
  });

  it("divide os ids em blocos", () => {
    expect(chunkIds(["a", "b", "c"], 2)).toEqual([["a", "b"], ["c"]]);
    expect(chunkIds([])).toEqual([]);
  });
});
