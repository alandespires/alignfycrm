import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LostReasonPanel } from "@/components/lost-reason-panel";
import { ArrowRightLeft, Loader2, Trash2, X } from "@/components/ui/icons";
import { useBulkDeleteLeads, useBulkMoveLeads, type LeadStatus } from "@/hooks/use-leads";
import { useMyCommercialRole } from "@/hooks/use-commercial-role";
import { BULK_STAGES } from "@/lib/leads/bulk-selection";
import { STAGE_LABEL } from "@/lib/stage-automation";

const ITEM =
  "relative z-20 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-foreground transition-colors hover:bg-[var(--lg-well-hover)] disabled:opacity-50";

/** Floating toolbar shown while leads are selected in Leads or in the Funil list. */
export function LeadBulkBar({ ids, onClear }: { ids: string[]; onClear: () => void }) {
  const move = useBulkMoveLeads();
  const remove = useBulkDeleteLeads();
  const { canEdit, canDelete } = useMyCommercialRole();
  const [askLost, setAskLost] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const count = ids.length;
  const busy = move.isPending || remove.isPending;
  const label = `${count} lead${count === 1 ? "" : "s"}`;

  const moveTo = (status: LeadStatus, motivo_perda?: string) =>
    move.mutate(motivo_perda ? { ids, status, motivo_perda } : { ids, status }, { onSuccess: onClear });

  return (
    <>
      {count > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+88px)] z-40 flex justify-center px-3 md:bottom-5">
          <div
            role="toolbar"
            aria-label="Ações para os leads selecionados"
            className="liquid-glass pointer-events-auto relative inline-flex max-w-full items-center gap-0.5 rounded-full p-1 shadow-lg"
          >
            <span className="relative z-20 px-3 text-sm font-semibold tabular-nums" aria-live="polite">
              {count} <span className="font-normal text-muted-foreground">selecionado{count === 1 ? "" : "s"}</span>
            </span>
            {canEdit && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="unstyled" size="unstyled" disabled={busy} className={ITEM}>
                    {move.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRightLeft className="h-4 w-4" />}
                    Mover
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="center" className="w-48">
                  {BULK_STAGES.map((status) => (
                    <DropdownMenuItem
                      key={status}
                      onSelect={() => (status === "perdido" ? setAskLost(true) : moveTo(status))}
                    >
                      {STAGE_LABEL[status]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {canDelete && (
              <Button
                variant="unstyled" size="unstyled" disabled={busy}
                onClick={() => setAskDelete(true)}
                className={`${ITEM} text-destructive hover:bg-destructive/10`}
              >
                {remove.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Excluir
              </Button>
            )}
            <Button
              variant="unstyled" size="unstyled"
              onClick={onClear}
              aria-label="Limpar seleção"
              title="Limpar seleção"
              className="relative z-20 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-[var(--lg-well-hover)] hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <LostReasonPanel
        open={askLost}
        leadName={label}
        onClose={() => setAskLost(false)}
        onConfirm={(motivo) => { setAskLost(false); moveTo("perdido", motivo); }}
      />

      <AlertDialog open={askDelete} onOpenChange={setAskDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {label}?</AlertDialogTitle>
            <AlertDialogDescription>
              O histórico e os dados desses leads serão apagados. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => remove.mutate(ids, { onSuccess: onClear })}
            >
              Excluir {label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
