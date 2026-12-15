import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  Home, Users, BarChart3, Settings, Wallet, Briefcase,
  Sparkles, ChevronDown, PanelLeftClose, PanelLeftOpen, LogOut, Shield,
  ShoppingBag, Megaphone, LifeBuoy,
} from "@/components/ui/icons";
import { LaunchIcon } from "@/components/launch-icon";

type Item = { to: string; label: string; icon: any; availability?: string };
type Group = { id: string; label: string; icon: any; items: Item[] };
type Section = { id: string; label: string; icon: any; groups: Group[]; active: boolean };
type SubsectionDef = { id: string; label: string; icon: any; paths: string[] };

const COMERCIAL_SUBSECTIONS: SubsectionDef[] = [
  { id: "vendas", label: "Vendas", icon: ShoppingBag, paths: ["/leads", "/prospeccao", "/pipeline", "/propostas", "/follow-up", "/automacao"] },
  { id: "clientes", label: "Clientes", icon: Users, paths: ["/clientes", "/contatos", "/empresas", "/interacoes", "/clinicas"] },
  { id: "marketing", label: "Marketing", icon: Megaphone, paths: ["/campanhas"] },
];
const OPERACIONAL_SUBSECTIONS: SubsectionDef[] = [
  { id: "trabalho", label: "Trabalho", icon: Briefcase, paths: ["/projetos", "/tarefas", "/equipe"] },
  { id: "suporte", label: "Suporte", icon: LifeBuoy, paths: ["/tickets", "/base-conhecimento"] },
];
const FINANCEIRO_SUBSECTIONS: SubsectionDef[] = [
  { id: "financas", label: "Finanças", icon: Wallet, paths: ["/financeiro", "/metas"] },
  { id: "inteligencia", label: "Inteligência", icon: BarChart3, paths: ["/relatorios", "/insights"] },
];

function matchesPath(pathname: string, to: string) {
  return pathname === to || pathname.startsWith(to + "/") || (to === "/pipeline" && pathname.startsWith("/oportunidades"));
}

/** Regroups the shell's permission-filtered items into three parent areas. */
export function buildSections(groups: Group[], pathname: string): Section[] {
  const items = groups.flatMap((g) => g.items);
  const by = (paths: string[]) => paths.map((p) => p === "/financeiro"
    ? { to: p, label: "Financeiro", icon: Wallet }
    : items.find((i) => i.to === p)).filter(Boolean) as Item[];
  const subsections = (defs: SubsectionDef[]) => defs
    .map((d) => ({ id: d.id, label: d.label, icon: d.icon, items: by(d.paths) }))
    .filter((g) => g.items.length);
  const operationalGroups = [
    ...subsections(OPERACIONAL_SUBSECTIONS),
    ...groups.filter((g) => (g.id === "consultor" || g.id === "escolar") && g.items.length),
  ];
  const sections: Section[] = [
    { id: "comercial", label: "Comercial", icon: ShoppingBag, groups: subsections(COMERCIAL_SUBSECTIONS), active: false },
    { id: "operacional", label: "Operacional", icon: Briefcase, groups: operationalGroups, active: false },
    { id: "financeiro", label: "Financeiro", icon: Wallet, groups: subsections(FINANCEIRO_SUBSECTIONS), active: false },
  ];
  return sections
    .filter((s) => s.groups.length)
    .map((s) => ({ ...s, active: s.groups.some((g) => g.items.some((i) => matchesPath(pathname, i.to))) }));
}

const KEY = "align.sidebar.collapsed";
const OPEN_KEY = "align.sidebar.sections";

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    setCollapsed(localStorage.getItem(KEY) === "1");
  }, []);
  const set = (v: boolean) => {
    setCollapsed(v);
    localStorage.setItem(KEY, v ? "1" : "0");
  };
  return [collapsed, set] as const;
}

export function DesktopSidebar({
  collapsed, onToggle, pathname, comercial, operacional, mais, active,
  operacionalBadge, onLaunch, launchOpen, isSuperAdmin, onSignOut,
}: {
  collapsed: boolean; onToggle: (v: boolean) => void; pathname: string;
  comercial: Group[]; operacional: Group[]; mais: Group[];
  active: { home: boolean; comercial: boolean; operacional: boolean; financeiro: boolean };
  operacionalBadge?: number; onLaunch: () => void; launchOpen: boolean;
  isSuperAdmin: boolean; onSignOut: () => void;
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try { setOpen(JSON.parse(localStorage.getItem(OPEN_KEY) || "{}")); } catch { /* ignore */ }
  }, []);
  // auto-open the section containing the current page
  const activeSection = buildSections([...comercial, ...operacional, ...mais], pathname).find((s) => s.active)?.id;
  useEffect(() => {
    if (activeSection) setOpen((o) => ({ ...o, [activeSection]: true }));
  }, [activeSection]);

  const toggle = (id: string) => {
    if (collapsed) { onToggle(false); setOpen((o) => ({ ...o, [id]: true })); return; }
    setOpen((o) => {
      const n = { ...o, [id]: !o[id] };
      localStorage.setItem(OPEN_KEY, JSON.stringify(n));
      return n;
    });
  };

  const sections = buildSections([...comercial, ...operacional, ...mais], pathname);
  const isActive = (to: string) => to === "/" ? pathname === "/" : matchesPath(pathname, to);

  return (
    <aside
      aria-label="Navegação principal"
      className={[
        "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border bg-background/95 backdrop-blur-xl transition-[width] duration-200 ease-out md:flex",
        collapsed ? "w-[72px]" : "w-60",
      ].join(" ")}
    >
      <div className={["flex h-16 items-center border-b border-border px-3", collapsed ? "justify-center" : "justify-end"].join(" ")}>
        <Button variant="unstyled" size="unstyled"
          onClick={() => onToggle(!collapsed)}
          aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
          className="grid h-9 w-9 place-items-center rounded-xl text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </Button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3 [scrollbar-width:thin]">
        <NavLink to="/" label="Início" icon={Home} active={active.home} collapsed={collapsed} />
        {sections.map((sec) => (
          <Section key={sec.id} id={sec.id} label={sec.label} icon={sec.icon} groups={sec.groups}
            open={!!open[sec.id]} active={sec.active} collapsed={collapsed} onToggle={toggle} isActive={isActive}
            badge={sec.id === "operacional" ? operacionalBadge : undefined} />
        ))}
        <NavLink to="/configuracoes" label="Configurações" icon={Settings} active={isActive("/configuracoes")} collapsed={collapsed} />
        {!collapsed && (
          <div className="mt-2 space-y-1 border-t border-border pt-2">
            {isSuperAdmin && (
              <Link to="/super-admin" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-primary hover:bg-primary/10">
                <Shield className="h-4 w-4" /> Super Admin
              </Link>
            )}
            <Button variant="unstyled" size="unstyled" onClick={onSignOut} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground">
              <LogOut className="h-4 w-4" /> Sair
            </Button>
          </div>
        )}
      </nav>

      <div className="border-t border-border p-3">
        <Button variant="unstyled" size="unstyled"
          onClick={onLaunch}
          aria-label="Launch — Inteligência"
          className={[
            "flex h-11 w-full items-center gap-2.5 rounded-xl border border-primary/30 bg-primary/10 px-3 text-sm font-semibold text-foreground transition hover:bg-primary/15",
            collapsed ? "justify-center px-0" : "",
            launchOpen ? "ring-1 ring-primary/60" : "",
          ].join(" ")}
        >
          <LaunchIcon className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Launch</span>}
          {!collapsed && <Sparkles className="ml-auto h-4 w-4 text-primary" />}
        </Button>
      </div>
    </aside>
  );
}

function rowClass(active: boolean, collapsed: boolean) {
  return [
    "relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-colors",
    collapsed ? "justify-center px-0" : "",
    active ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
  ].join(" ");
}

function NavLink({ to, label, icon: Icon, active, collapsed }: { to: string; label: string; icon: any; active: boolean; collapsed: boolean }) {
  return (
    <Link to={to as any} title={collapsed ? label : undefined} aria-label={label} aria-current={active ? "page" : undefined} className={rowClass(active, collapsed)}>
      {active && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />}
      <Icon className={["h-[18px] w-[18px] shrink-0", active ? "text-primary" : ""].join(" ")} />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );
}

function Section({
  id, label, icon: Icon, groups, open, active, collapsed, onToggle, isActive, badge, footer,
}: {
  id: string; label: string; icon: any; groups: Group[]; open: boolean; active: boolean; collapsed: boolean;
  onToggle: (id: string) => void; isActive: (to: string) => boolean; badge?: number; footer?: ReactNode;
}) {
  const expanded = open && !collapsed;
  return (
    <div>
      <Button variant="unstyled" size="unstyled" onClick={() => onToggle(id)} aria-expanded={expanded} title={collapsed ? label : undefined} className={rowClass(active && !expanded, collapsed)}>
        {active && !expanded && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />}
        <Icon className={["h-[18px] w-[18px] shrink-0", active ? "text-primary" : ""].join(" ")} />
        {!collapsed && <span className="truncate">{label}</span>}
        {!!badge && badge > 0 && (
          <span className={["grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground", collapsed ? "absolute right-2 top-1" : "ml-auto"].join(" ")}>
            {badge > 99 ? "99+" : badge}
          </span>
        )}
        {!collapsed && <ChevronDown className={["h-3.5 w-3.5 shrink-0 transition-transform", badge ? "" : "ml-auto", expanded ? "rotate-180" : ""].join(" ")} />}
      </Button>
      {expanded && (
        <div className="mb-2 ml-[22px] mt-1 space-y-3 border-l border-border pl-3 animate-in fade-in slide-in-from-top-1 duration-150">
          {groups.map((g) => (
            <div key={g.id}>
              {groups.length > 1 && (
                <div className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">{g.label}</div>
              )}
              {g.items.map(({ to, label: l, icon: I, availability }) => {
                const a = isActive(to);
                return (
                  <Link key={to} to={to as any} aria-current={a ? "page" : undefined} className={[
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
                    a ? "bg-primary/10 font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  ].join(" ")}>
                    <I className={["h-3.5 w-3.5 shrink-0", a ? "text-primary" : ""].join(" ")} />
                    <span className="truncate">{l}</span>
                    {availability === "coming-soon" && <span className="ml-auto rounded-full bg-warning/15 px-1.5 text-[9px] font-semibold uppercase text-warning">Breve</span>}
                  </Link>
                );
              })}
            </div>
          ))}
          {footer}
        </div>
      )}
    </div>
  );
}
