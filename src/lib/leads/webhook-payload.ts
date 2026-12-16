// Formato universal do webhook de entrada de leads: aceita chaves em português ou inglês.

export type WebhookLead = {
  nome: string;
  email: string | null;
  whatsapp: string | null;
  empresa: string | null;
  cidade: string | null;
  nicho: string | null;
  interesse: string | null;
  origem: string | null;
  observacoes: string | null;
  valor_estimado: number | null;
  tags: string[];
};

export type WebhookParseResult = { ok: true; lead: WebhookLead } | { ok: false; error: string };

type Field =
  | "nome" | "primeiroNome" | "sobrenome" | "email" | "whatsapp" | "empresa" | "cargo" | "cidade"
  | "nicho" | "interesse" | "origem" | "observacoes" | "valor" | "tags" | "extras";

const ALIASES: Record<Field, string[]> = {
  nome: ["nome", "name", "fullname", "nomecompleto", "contato", "contact"],
  primeiroNome: ["firstname", "primeironome"],
  sobrenome: ["lastname", "sobrenome"],
  email: ["email", "mail", "emailaddress"],
  whatsapp: ["telefone", "phone", "whatsapp", "celular", "mobile", "phonenumber", "tel", "fone"],
  empresa: ["empresa", "company", "companyname", "organization", "organizacao"],
  cargo: ["cargo", "jobtitle", "title", "position", "role"],
  cidade: ["cidade", "city"],
  nicho: ["nicho", "niche", "segmento", "segment", "industry"],
  interesse: ["interesse", "interest", "produto", "product"],
  origem: ["origem", "source", "utmsource"],
  observacoes: ["observacoes", "observacao", "notes", "note", "mensagem", "message", "comentario", "comments", "obs"],
  valor: ["valor", "value", "valorestimado", "amount", "dealvalue"],
  tags: ["tags"],
  extras: ["customfields", "camposextras", "extras"],
};

const WRAPPERS = ["data", "lead", "payload", "fields"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function keyOf(raw: string): string {
  return raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function indexKeys(source: Record<string, unknown>): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const [key, value] of Object.entries(source)) {
    const normalized = keyOf(key);
    if (normalized && !map.has(normalized)) map.set(normalized, value);
  }
  return map;
}

function pick(map: Map<string, unknown>, field: Field): unknown {
  for (const alias of ALIASES[field]) {
    const value = map.get(alias);
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
}

function text(value: unknown, max = 200): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const trimmed = String(value).trim().replace(/\s+/g, " ");
  return trimmed ? trimmed.slice(0, max) : null;
}

function money(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value !== "string") return null;
  let cleaned = value.replace(/[^\d.,-]/g, "");
  if (cleaned.includes(",")) cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  const parsed = Number(cleaned);
  return cleaned && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function tagList(value: unknown): string[] {
  const items = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  const tags = items.map((item) => text(item, 40)).filter((item): item is string => !!item);
  return [...new Set(tags)].slice(0, 10);
}

export function parseLeadWebhookPayload(input: unknown): WebhookParseResult {
  if (!isRecord(input)) return { ok: false, error: "Envie um objeto JSON com os dados do lead." };

  let map = indexKeys(input);
  const known = new Set(Object.values(ALIASES).flat());
  if (![...map.keys()].some((key) => known.has(key))) {
    const wrapper = WRAPPERS.map((name) => map.get(name)).find(isRecord);
    if (wrapper) map = indexKeys(wrapper);
  }

  const emailRaw = text(pick(map, "email"));
  const email = emailRaw ? emailRaw.toLowerCase() : null;
  if (email && !EMAIL_RE.test(email)) return { ok: false, error: "O e-mail informado é inválido." };

  const phoneRaw = text(pick(map, "whatsapp"), 40);
  const digits = phoneRaw ? phoneRaw.replace(/\D/g, "") : "";
  const whatsapp = digits.length >= 8 && digits.length <= 15 ? phoneRaw : null;
  if (phoneRaw && !whatsapp && !email) return { ok: false, error: "O telefone informado é inválido." };

  if (!email && !whatsapp) return { ok: false, error: "Informe e-mail ou telefone do lead." };

  const empresa = text(pick(map, "empresa"));
  const fullName = [text(pick(map, "primeiroNome")), text(pick(map, "sobrenome"))].filter(Boolean).join(" ");
  const nome = text(pick(map, "nome")) ?? (fullName || null) ?? empresa;
  if (!nome) return { ok: false, error: "Informe o nome do lead." };

  const notes: string[] = [];
  const observacoes = text(pick(map, "observacoes"), 2000);
  if (observacoes) notes.push(observacoes);
  const cargo = text(pick(map, "cargo"));
  if (cargo) notes.push(`Cargo: ${cargo}`);
  const extras = pick(map, "extras");
  if (isRecord(extras)) {
    for (const [key, value] of Object.entries(extras).slice(0, 20)) {
      const label = text(key, 60);
      const content = text(value, 300);
      if (label && content) notes.push(`${label}: ${content}`);
    }
  }

  return {
    ok: true,
    lead: {
      nome,
      email,
      whatsapp,
      empresa,
      cidade: text(pick(map, "cidade")),
      nicho: text(pick(map, "nicho")),
      interesse: text(pick(map, "interesse")),
      origem: text(pick(map, "origem"), 80),
      observacoes: notes.length ? notes.join("\n").slice(0, 4000) : null,
      valor_estimado: money(pick(map, "valor")),
      tags: tagList(pick(map, "tags")),
    },
  };
}

/** Lê a chave enviada no cabeçalho Authorization, em x-webhook-token ou em ?token=. */
export function readWebhookToken(headers: Headers, url: URL): string | null {
  const bearer = /^Bearer\s+(.+)$/i.exec(headers.get("authorization") ?? "")?.[1];
  const token = (bearer ?? headers.get("x-webhook-token") ?? url.searchParams.get("token") ?? "").trim();
  return /^whk_[a-f0-9]{64}$/.test(token) ? token : null;
}
