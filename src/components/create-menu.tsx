import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, Users, FileText, ListChecks, Briefcase } from "@/components/ui/icons";
import { LeadFormDialog } from "@/components/lead-form-dialog";

/** Global "Criar" action: one entry point for every new record. */
export function CreateMenu() {
  const navigate = useNavigate();
  const [leadOpen, setLeadOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="unstyled" size="unstyled" aria-label="Criar"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:brightness-105">
            <Plus className="h-4 w-4" /><span className="hidden sm:inline">Criar</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onSelect={() => setLeadOpen(true)}><Users className="mr-2 h-4 w-4" />Lead</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate({ to: "/propostas" })}><FileText className="mr-2 h-4 w-4" />Proposta</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate({ to: "/tarefas" })}><ListChecks className="mr-2 h-4 w-4" />Tarefa</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate({ to: "/projetos" })}><Briefcase className="mr-2 h-4 w-4" />Projeto</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <LeadFormDialog open={leadOpen} onOpenChange={setLeadOpen} />
    </>
  );
}
