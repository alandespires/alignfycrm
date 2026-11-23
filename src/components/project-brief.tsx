import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { AlignPanelSection } from "@/components/align-panel";
import { Paperclip, Plus, Trash2, ChevronUp, ChevronDown, FileText, ListChecks, Play, Eye, ArrowUpRight, Pencil, Save } from "@/components/ui/icons";
import { type ProjectAsset, type InstructionBlock, type ProjectBrief, newInstruction, moveInstruction, safeProjectUrl, projectVideoEmbed, projectBriefSchema } from "@/lib/project-brief";
import { useUpdateProject } from "@/hooks/use-projects";

const field = "w-full min-w-0 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm focus:outline-none focus:border-primary/60";
const TYPES = [
  { type: "text", label: "Texto", icon: FileText },
  { type: "checklist", label: "Checklist", icon: ListChecks },
  { type: "image", label: "Imagem", icon: Eye },
  { type: "video", label: "Vídeo", icon: Play },
  { type: "link", label: "Link", icon: Paperclip },
] as const;

export function ProjectAssetsEditor({ assets, onChange }: { assets: ProjectAsset[]; onChange: (assets: ProjectAsset[]) => void }) {
  function patch(id: string, changes: Partial<ProjectAsset>) { onChange(assets.map(asset => asset.id === id ? { ...asset, ...changes } : asset)); }
  return <AlignPanelSection title="Assets" icon={Paperclip}>
    <div className="space-y-3">
      {assets.map((asset, index) => <div key={asset.id} className="flex items-start gap-2 rounded-lg border border-border p-3">
        <div className="min-w-0 flex-1 space-y-2">
          <input aria-label={`Nome do asset ${index + 1}`} placeholder="Nome do material" value={asset.title} onChange={e => patch(asset.id, { title: e.target.value })} className={field} />
          <input aria-label={`Link do asset ${index + 1}`} inputMode="url" placeholder="https://…" value={asset.url} onChange={e => patch(asset.id, { url: e.target.value })} className={field} />
        </div>
        <Button type="button" variant="ghost" size="icon" title="Remover asset" aria-label={`Remover asset ${index + 1}`} onClick={() => onChange(assets.filter(a => a.id !== asset.id))}><Trash2 className="h-4 w-4" /></Button>
      </div>)}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...assets, { id: crypto.randomUUID(), title: "", url: "" }])}><Plus className="h-4 w-4" />Adicionar asset</Button>
    </div>
  </AlignPanelSection>;
}

export function ProjectInstructionsEditor({ blocks, onChange }: { blocks: InstructionBlock[]; onChange: (blocks: InstructionBlock[]) => void }) {
  function patch(id: string, changes: Partial<InstructionBlock>) { onChange(blocks.map(block => block.id === id ? { ...block, ...changes } : block)); }
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2">
      {TYPES.map(({ type, label, icon: Icon }) => <Button key={type} type="button" variant="outline" size="sm" onClick={() => onChange([...blocks, newInstruction(type)])}><Icon className="h-4 w-4" />{label}</Button>)}
    </div>
    {blocks.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma instrução adicionada.</p>}
    {blocks.map((block, index) => <section key={block.id} className="space-y-3 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">{index + 1}. {TYPES.find(t => t.type === block.type)?.label}</span>
        <div className="flex shrink-0 gap-1">
          <Button type="button" variant="ghost" size="icon" title="Mover para cima" aria-label={`Mover instrução ${index + 1} para cima`} disabled={index === 0} onClick={() => onChange(moveInstruction(blocks, index, -1))}><ChevronUp className="h-4 w-4" /></Button>
          <Button type="button" variant="ghost" size="icon" title="Mover para baixo" aria-label={`Mover instrução ${index + 1} para baixo`} disabled={index === blocks.length - 1} onClick={() => onChange(moveInstruction(blocks, index, 1))}><ChevronDown className="h-4 w-4" /></Button>
          <Button type="button" variant="ghost" size="icon" title="Remover instrução" aria-label={`Remover instrução ${index + 1}`} onClick={() => onChange(blocks.filter(b => b.id !== block.id))}><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>
      <input aria-label={`Título da instrução ${index + 1}`} placeholder="Título da etapa (opcional)" className={field} value={block.title} onChange={e => patch(block.id, { title: e.target.value })} />
      {block.type === "text" && <>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="sm" title="Negrito" aria-label={`Adicionar negrito na instrução ${index + 1}`} onClick={() => patch(block.id, { content: `${block.content}**destaque**` })}><strong>B</strong></Button>
          <Button type="button" variant="ghost" size="sm" title="Lista" aria-label={`Adicionar lista na instrução ${index + 1}`} onClick={() => patch(block.id, { content: `${block.content}\n- ` })}><ListChecks className="h-4 w-4" /></Button>
        </div>
        <textarea aria-label={`Texto da instrução ${index + 1}`} rows={5} placeholder="O que fazer e como executar…" className={field} value={block.content} onChange={e => patch(block.id, { content: e.target.value })} />
      </>}
      {block.type === "checklist" && <div className="space-y-2">
        {block.items.map((item, itemIndex) => <div key={item.id} className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" aria-label={`Concluir item ${itemIndex + 1} da instrução ${index + 1}`} checked={item.checked} onChange={e => patch(block.id, { items: block.items.map(i => i.id === item.id ? { ...i, checked: e.target.checked } : i) })} />
          <input aria-label={`Item ${itemIndex + 1} da instrução ${index + 1}`} placeholder="Item a executar" className={field} value={item.text} onChange={e => patch(block.id, { items: block.items.map(i => i.id === item.id ? { ...i, text: e.target.value } : i) })} />
          <Button type="button" variant="ghost" size="icon" title="Remover item" aria-label={`Remover item ${itemIndex + 1} da instrução ${index + 1}`} onClick={() => patch(block.id, { items: block.items.filter(i => i.id !== item.id) })}><Trash2 className="h-4 w-4" /></Button>
        </div>)}
        <Button type="button" variant="ghost" size="sm" onClick={() => patch(block.id, { items: [...block.items, { id: crypto.randomUUID(), text: "", checked: false }] })}><Plus className="h-4 w-4" />Adicionar item</Button>
      </div>}
      {["image", "video", "link"].includes(block.type) && <>
        <input aria-label={`Link da instrução ${index + 1}`} inputMode="url" className={field} placeholder={block.type === "video" ? "https://youtube.com/… ou link do vídeo" : "https://…"} value={block.url} onChange={e => patch(block.id, { url: e.target.value })} />
        <textarea aria-label={`Legenda da instrução ${index + 1}`} rows={2} className={field} placeholder="Legenda (opcional)" value={block.content} onChange={e => patch(block.id, { content: e.target.value })} />
      </>}
    </section>)}
  </div>;
}

function ProjectVideo({ url, title }: { url: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  const embed = projectVideoEmbed(url);
  const safe = safeProjectUrl(url);
  if (!safe) return null;
  if (embed) return playing ? <iframe src={embed} title={title || "Vídeo da instrução"} className="aspect-video w-full rounded-lg border border-border" allow="fullscreen; picture-in-picture" allowFullScreen referrerPolicy="no-referrer" /> : <Button variant="outline" className="aspect-video h-auto w-full flex-col gap-3" onClick={() => setPlaying(true)}><Play className="h-10 w-10 text-primary" />{title || "Assistir vídeo"}</Button>;
  if (/\.(mp4|webm|ogg)$/i.test(new URL(safe).pathname)) return <video controls preload="none" src={safe} className="aspect-video w-full rounded-lg bg-surface-2" />;
  return <ExternalAsset url={safe} title={title || "Abrir vídeo"} />;
}

function ExternalAsset({ url, title }: { url: string; title: string }) {
  const safe = safeProjectUrl(url);
  if (!safe) return null;
  return <a href={safe} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center gap-3 rounded-lg border border-border bg-surface-2 p-3 transition hover:border-primary/50">
    <Paperclip className="h-4 w-4 shrink-0 text-primary" /><span className="min-w-0 flex-1"><span className="block break-words text-sm font-medium">{title}</span><span className="block truncate text-xs text-muted-foreground">{new URL(safe).hostname}</span></span><ArrowUpRight className="h-4 w-4 shrink-0" />
  </a>;
}

function InstructionViewer({ blocks, onCheck, saving }: { blocks: InstructionBlock[]; onCheck: (blocks: InstructionBlock[]) => void; saving: boolean }) {
  return <div className="space-y-5">
    {blocks.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma instrução adicionada.</p>}
    {blocks.map((block, index) => <section key={block.id} className="min-w-0 space-y-3 border-b border-border pb-5 last:border-0">
      <h3 className="flex gap-2 text-sm font-semibold"><span className="text-primary">{index + 1}.</span>{block.title || TYPES.find(t => t.type === block.type)?.label}</h3>
      {block.content && <div className="break-words text-sm leading-relaxed [&_a]:text-primary [&_h1]:text-lg [&_h2]:text-base [&_li]:ml-5 [&_ol]:list-decimal [&_p]:mb-2 [&_ul]:list-disc"><ReactMarkdown urlTransform={url => safeProjectUrl(url) ?? ""} components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>{block.content}</ReactMarkdown></div>}
      {block.type === "checklist" && <div className="space-y-2">
        <p className="text-xs text-muted-foreground">{block.items.filter(i => i.checked).length}/{block.items.length} concluídos</p>
        {block.items.map(item => <label key={item.id} className="flex items-start gap-3 rounded-lg bg-surface-2 p-3 text-sm"><input type="checkbox" disabled={saving} checked={item.checked} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" onChange={e => onCheck(blocks.map(b => b.id === block.id ? { ...b, items: b.items.map(i => i.id === item.id ? { ...i, checked: e.target.checked } : i) } : b))} /><span className={item.checked ? "break-words text-muted-foreground line-through" : "break-words"}>{item.text}</span></label>)}
      </div>}
      {block.type === "image" && safeProjectUrl(block.url) && <a href={safeProjectUrl(block.url) ?? ""} target="_blank" rel="noopener noreferrer"><img src={safeProjectUrl(block.url) ?? ""} alt={block.title || "Referência do projeto"} loading="lazy" referrerPolicy="no-referrer" className="max-h-96 w-full rounded-lg object-contain" /></a>}
      {block.type === "video" && <ProjectVideo url={block.url} title={block.title} />}
      {block.type === "link" && <ExternalAsset url={block.url} title={block.title || "Abrir referência"} />}
    </section>)}
  </div>;
}

export function ProjectBriefTab({ projectId, assets, blocks, kind }: { projectId: string; assets: ProjectAsset[]; blocks: InstructionBlock[]; kind: "assets" | "instructions" }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProjectBrief>({ assets, instrucoes: blocks });
  const [visibleBlocks, setVisibleBlocks] = useState(blocks);
  const [error, setError] = useState("");
  const update = useUpdateProject();
  useEffect(() => { setVisibleBlocks(blocks); }, [blocks]);
  async function checkItems(next: InstructionBlock[]) {
    const previous = visibleBlocks;
    setVisibleBlocks(next);
    try { await update.mutateAsync({ id: projectId, instrucoes: next }); }
    catch { setVisibleBlocks(previous); }
  }
  async function save() {
    const parsed = projectBriefSchema.safeParse(draft);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || "Confira os campos."); return; }
    setError("");
    try { await update.mutateAsync({ id: projectId, ...parsed.data }); setEditing(false); } catch { /* mutation displays error; draft remains */ }
  }
  return <div className="space-y-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">{kind === "assets" ? "Materiais do projeto" : "Instruções"}</h2>
      {editing ? <div className="flex gap-2"><Button variant="ghost" size="sm" disabled={update.isPending} onClick={() => setEditing(false)}>Cancelar</Button><Button size="sm" disabled={update.isPending} onClick={save}><Save className="h-4 w-4" />{update.isPending ? "Salvando…" : "Salvar"}</Button></div> : <Button variant="outline" size="sm" onClick={() => { setDraft({ assets, instrucoes: blocks }); setError(""); setEditing(true); }}><Pencil className="h-4 w-4" />Editar</Button>}
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {editing ? <fieldset disabled={update.isPending} className="min-w-0">{kind === "assets" ? <ProjectAssetsEditor assets={draft.assets} onChange={next => setDraft({ ...draft, assets: next })} /> : <ProjectInstructionsEditor blocks={draft.instrucoes} onChange={next => setDraft({ ...draft, instrucoes: next })} />}</fieldset> : kind === "assets" ? <div className="space-y-2">{assets.length ? assets.map(asset => <ExternalAsset key={asset.id} url={asset.url} title={asset.title} />) : <p className="py-8 text-center text-sm text-muted-foreground">Nenhum asset adicionado.</p>}</div> : <InstructionViewer blocks={visibleBlocks} saving={update.isPending} onCheck={checkItems} />}
  </div>;
}