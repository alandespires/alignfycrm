import { describe, expect, it } from "vitest";
import { projectBriefSchema, safeProjectUrl, moveInstruction, newInstruction, projectVideoEmbed } from "./project-brief";

describe("materiais e instruções de projetos", () => {
  it("preserva assets e instruções dinâmicas no cadastro", () => {
    const text = { ...newInstruction("text"), content: "**Objetivo:** entregar a campanha" };
    const checklist = { ...newInstruction("checklist"), items: [{ id: "1", text: "Revisar peças", checked: true }] };
    const brief = { assets: [{ id: "a", title: "Pasta de materiais", url: "https://drive.google.com/drive/folders/materiais" }], instrucoes: [text, checklist, { ...newInstruction("image"), url: "https://example.com/referencia.png" }, { ...newInstruction("video"), url: "https://youtu.be/dQw4w9WgXcQ" }] };
    expect(projectBriefSchema.parse(brief)).toEqual(brief);
  });
  it("bloqueia links executáveis em assets e mídias", () => {
    expect(safeProjectUrl("javascript:alert(1)")).toBeNull();
    expect(projectBriefSchema.safeParse({ assets: [{ id: "a", title: "Asset", url: "javascript:alert(1)" }], instrucoes: [] }).success).toBe(false);
    expect(projectBriefSchema.safeParse({ assets: [], instrucoes: [{ ...newInstruction("image"), url: "data:text/html,unsafe" }] }).success).toBe(false);
  });
  it("reordena as etapas sem perder o checklist", () => {
    const first = { ...newInstruction("text"), content: "Briefing" };
    const second = { ...newInstruction("checklist"), items: [{ id: "1", text: "Revisão", checked: true }] };
    expect(moveInstruction([first, second], 1, -1)).toEqual([second, first]);
  });
  it("incorpora somente vídeos de provedores reconhecidos", () => {
    expect(projectVideoEmbed("https://youtu.be/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(projectVideoEmbed("https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ")).toBeNull();
  });
});