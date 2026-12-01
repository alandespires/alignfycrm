import { describe, it, expect } from "vitest";
import { computePriorities } from "./priorities";

const now = new Date("2026-12-10T12:00:00Z");
const base = { tasks: [], leads: [], proposals: [] };

describe("prioridades de hoje", () => {
  it("separa tarefas atrasadas das de hoje e ignora concluídas", () => {
    const r = computePriorities({ ...base, tasks: [
      { id: "a", titulo: "", status: "pendente", prazo: "2026-12-09" },
      { id: "b", titulo: "", status: "pendente", prazo: "2026-12-10" },
      { id: "c", titulo: "", status: "concluida", prazo: "2026-12-01" },
    ] }, now);
    expect(r.overdueTasks.map((t) => t.id)).toEqual(["a"]);
    expect(r.todayTasks.map((t) => t.id)).toEqual(["b"]);
  });
  it("negócio aberto parado há 7 dias ou mais", () => {
    const r = computePriorities({ ...base, leads: [
      { id: "x", nome: "", status: "proposta", etapa_alterada_em: "2026-12-03T12:00:00Z" },
      { id: "y", nome: "", status: "proposta", etapa_alterada_em: "2026-12-04T12:00:01Z" },
      { id: "z", nome: "", status: "fechado", etapa_alterada_em: "2026-11-01T00:00:00Z" },
    ] }, now);
    expect(r.staleLeads.map((l) => l.id)).toEqual(["x"]);
  });
  it("proposta enviada há 3 dias sem resposta", () => {
    const r = computePriorities({ ...base, proposals: [
      { id: "p1", titulo: "", status: "enviada", updated_at: "2026-12-07T12:00:00Z" },
      { id: "p2", titulo: "", status: "enviada", updated_at: "2026-12-08T12:00:00Z" },
      { id: "p3", titulo: "", status: "aceita", updated_at: "2026-11-01T00:00:00Z" },
    ] }, now);
    expect(r.waitingProposals.map((p) => p.id)).toEqual(["p1"]);
  });
});
