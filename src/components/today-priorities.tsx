import { Link } from "@tanstack/react-router";
import { useTasks } from "@/hooks/use-tasks";
import { useLeads } from "@/hooks/use-leads";
import { useProposals } from "@/hooks/use-proposals";
import { computePriorities } from "@/lib/priorities";
import { AlertTriangle, CalendarCheck, Clock, FileText, CheckCircle2 } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";

type Item = { key: string; label: string; count: number; to: "/tarefas" | "/pipeline" | "/propostas"; icon: typeof Clock; tone: "danger" | "warn" | "neutral" };

export function TodayPriorities() {
  const tasks = useTasks();
  const leads = useLeads();
  const proposals = useProposals();
  const loading = tasks.isLoading || leads.isLoading || proposals.isLoading;
  const failed = tasks.isError || leads.isError || proposals.isError;

  const p = computePriorities({
    tasks: tasks.data ?? [],
    leads: (leads.data ?? []) as any,
    proposals: proposals.data ?? [],
  });
  const items: Item[] = [
    { key: "late", label: "Tarefas atrasadas", count: p.overdueTasks.length, to: "/tarefas", icon: AlertTriangle, tone: "danger" },
    { key: "today", label: "Tarefas para hoje", count: p.todayTasks.length, to: "/tarefas", icon: CalendarCheck, tone: "neutral" },
    { key: "stale", label: "Negócios parados há 7+ dias", count: p.staleLeads.length, to: "/pipeline", icon: Clock, tone: "warn" },
    { key: "forecast", label: "Previsões de fechamento vencidas", count: p.overdueForecasts.length, to: "/pipeline", icon: Clock, tone: "warn" },
    { key: "proposals", label: "Propostas sem resposta (3+ dias)", count: p.waitingProposals.length, to: "/propostas", icon: FileText, tone: "neutral" },
  ];
  const active = items.filter((i) => i.count > 0);

  return (
    <section id="prioridades" aria-labelledby="prio-title" className="liquid-glass scroll-mt-24 rounded-[28px] p-5 md:p-6">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 id="prio-title" className="font-display text-lg font-semibold tracking-tight">Prioridades de hoje</h2>
        {!loading && !failed && active.length > 0 && (
          <span className="text-xs text-muted-foreground">{active.length} {active.length === 1 ? "ponto de atenção" : "pontos de atenção"}</span>
        )}
      </div>
      {loading ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
      ) : failed ? (
        <p className="text-sm text-destructive">Não foi possível carregar as prioridades. Recarregue a página.</p>
      ) : active.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-success" /> Nada pendente. Tudo em dia.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {active.map(({ key, label, count, to, icon: Icon, tone }) => (
            <li key={key}>
              <Link to={to} className="liquid-well liquid-well-hover grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-4 py-3">
                <span className="font-display text-2xl font-semibold tabular-nums leading-none">{count}</span>
                <span className="min-w-0 text-sm leading-snug text-muted-foreground">{label}</span>
                <Icon className={`h-4 w-4 shrink-0 ${tone === "danger" ? "text-destructive" : tone === "warn" ? "text-warning" : "text-muted-foreground"}`} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
