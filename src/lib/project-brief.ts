import { z } from "zod";

export function safeProjectUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch { return null; }
}

const urlSchema = z.string().trim().refine(value => safeProjectUrl(value) !== null, "Informe um link completo (https://…).");
export const assetSchema = z.object({ id: z.string(), title: z.string().trim().min(1, "Dê um nome ao asset."), url: urlSchema });
export const instructionSchema = z.object({
  id: z.string(), type: z.enum(["text", "checklist", "image", "video", "link"]),
  title: z.string(), content: z.string(), url: z.string(),
  items: z.array(z.object({ id: z.string(), text: z.string(), checked: z.boolean() })),
}).superRefine((block, ctx) => {
  if (["image", "video", "link"].includes(block.type) && !safeProjectUrl(block.url)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Informe um link completo (https://…).", path: ["url"] });
  }
  if (block.type === "text" && !block.content.trim()) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Preencha o texto da instrução.", path: ["content"] });
  if (block.type === "checklist" && (!block.items.length || block.items.some(item => !item.text.trim()))) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Preencha os itens do checklist.", path: ["items"] });
});
export const projectBriefSchema = z.object({ assets: z.array(assetSchema), instrucoes: z.array(instructionSchema) });
export type ProjectAsset = z.infer<typeof assetSchema>;
export type InstructionBlock = z.infer<typeof instructionSchema>;
export type ProjectBrief = z.infer<typeof projectBriefSchema>;

export function newInstruction(type: InstructionBlock["type"]): InstructionBlock {
  return { id: crypto.randomUUID(), type, title: "", content: "", url: "", items: type === "checklist" ? [{ id: crypto.randomUUID(), text: "", checked: false }] : [] };
}

export function moveInstruction(blocks: InstructionBlock[], index: number, direction: -1 | 1): InstructionBlock[] {
  const target = index + direction;
  const item = blocks[index];
  if (!item || target < 0 || target >= blocks.length) return blocks;
  const result = [...blocks];
  result.splice(index, 1); result.splice(target, 0, item);
  return result;
}

export function projectVideoEmbed(value: string): string | null {
  const safe = safeProjectUrl(value);
  if (!safe) return null;
  const url = new URL(safe);
  const host = url.hostname.replace(/^www\./, "");
  const id = host === "youtu.be" ? url.pathname.slice(1) : host === "youtube.com" ? (url.searchParams.get("v") || url.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)/)?.[1]) : null;
  if (id && /^[\w-]{11}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
  if (host === "vimeo.com" && /^\/\d+$/.test(url.pathname)) return `https://player.vimeo.com/video${url.pathname}`;
  return null;
}