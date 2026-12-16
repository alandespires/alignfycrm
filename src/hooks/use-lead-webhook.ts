import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getActiveTenantId, requireTenantId } from "@/contexts/tenant-context";

export type LeadWebhookEvent = {
  id: string;
  received_at: string;
  status_code: number;
  action: string;
  lead_nome: string | null;
  erro: string | null;
};

export function useLeadWebhook(enabled: boolean) {
  const tenantId = getActiveTenantId();
  return useQuery({
    queryKey: ["lead-webhook", tenantId],
    enabled: enabled && !!tenantId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lead_webhook_endpoints")
        .select("token, rotated_at")
        .eq("tenant_id", tenantId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useLeadWebhookEvents(enabled: boolean) {
  const tenantId = getActiveTenantId();
  return useQuery({
    queryKey: ["lead-webhook-events", tenantId],
    enabled: enabled && !!tenantId,
    queryFn: async (): Promise<LeadWebhookEvent[]> => {
      const { data, error } = await supabase
        .from("lead_webhook_events")
        .select("id, received_at, status_code, action, lead_nome, erro")
        .eq("tenant_id", tenantId!)
        .order("received_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(15);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useRotateLeadWebhook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("rotate_lead_webhook_token", { _tenant_id: requireTenantId() });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["lead-webhook"] });
      toast.success("Chave do webhook gerada");
    },
    onError: (error: Error) => toast.error(error.message || "Não foi possível gerar a chave"),
  });
}
