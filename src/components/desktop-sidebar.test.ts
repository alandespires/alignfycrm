import { describe, expect, it } from "vitest";
import { buildSections } from "./desktop-sidebar";

const item = (to: string) => ({ to, label: to, icon: null });
const group = (id: string, paths: string[]) => ({ id, label: id, icon: null, items: paths.map(item) });

const allGroups = [
  group("vendas", ["/leads", "/prospeccao", "/pipeline", "/propostas", "/follow-up", "/automacao"]),
  group("clientes", ["/clientes", "/contatos", "/empresas", "/interacoes"]),
  group("trabalho", ["/projetos", "/tarefas", "/metas", "/equipe"]),
  group("marketing", ["/campanhas"]),
  group("suporte", ["/tickets", "/base-conhecimento"]),
  group("consultor", ["/consultor", "/consultor/cotas"]),
  group("escolar", ["/escolar", "/escolar/cursos"]),
  group("inteligencia", ["/relatorios", "/insights"]),
];

describe("desktop navigation sections", () => {
  it("groups every available module under Comercial, Operacional and Financeiro", () => {
    const sections = buildSections(allGroups, "/");

    expect(sections.map((section) => section.label)).toEqual(["Comercial", "Operacional", "Financeiro"]);
    expect(sections.find((section) => section.id === "comercial")?.groups.map((group) => group.id)).toEqual(["vendas", "clientes", "marketing"]);
    expect(sections.find((section) => section.id === "operacional")?.groups.map((group) => group.id)).toEqual(["trabalho", "suporte", "consultor", "escolar"]);
    expect(sections.find((section) => section.id === "financeiro")?.groups.flatMap((group) => group.items.map((item) => item.to))).toEqual(["/financeiro", "/metas", "/relatorios", "/insights"]);
  });

  it("keeps the list view inside Comercial and omits empty parent sections", () => {
    const sections = buildSections([group("vendas", ["/pipeline"])], "/oportunidades");

    expect(sections.map((section) => section.id)).toEqual(["comercial", "financeiro"]);
    expect(sections[0]?.active).toBe(true);
    expect(sections.some((section) => section.id === "operacional")).toBe(false);
  });
});
