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
    <section aria-labelledby="prio-title" className="mb-6 rounded-xl border border-border bg-card p-4 shadow-card">
      <h2 id="prio-title" className="mb-3 text-sm font-semibold">Prioridades de hoje</h2>
      {loading ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : failed ? (
        <p className="text-sm text-destructive">Não foi possível carregar as prioridades. Recarregue a página.</p>
      ) : active.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-success" /> Nada pendente. Tudo em dia.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {active.map(({ key, label, count, to, icon: Icon, tone }) => (
            <li key={key}>
              <Link to={to} className="flex items-center gap-3 rounded-lg border border-border bg-surface-1 px-3 py-2.5 transition hover:bg-muted">
                <Icon className={`h-4 w-4 shrink-0 ${tone === "danger" ? "text-destructive" : tone === "warn" ? "text-warning" : "text-muted-foreground"}`} aria-hidden="true" />
                <span className="flex-1 text-sm">{label}</span>
                <span className="text-sm font-semibold tabular-nums">{count}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
