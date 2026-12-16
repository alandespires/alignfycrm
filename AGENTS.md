# Project architecture rules

- Reuse tenant-keyed TanStack Query option factories for CRM records so route preloading and components share one cache.
- Use AlignPanel for feature dialogs and drawers; navigation menus remain purpose-built overlays.
- Page transitions animate only the incoming content and never wait for an outgoing page animation.
- Use the shared icon adapter for UI icons and the shared Button for actions; re-export Lucide outline icons through the adapter to keep icon styling and accessible action labels consistent across modules.
- Render commercial summary metrics through AppShell using shared tenant query caches so every CRM screen stays aligned.
- Store account module restrictions in protected user_module_restrictions rows and enforce them through restrictive module RLS; navigation and route boundaries mirror the same permission.
- Keep company marketing in the campaigns workspace, linking editorial items to campaigns and deriving performance from recorded results.
- Store project assets and ordered instruction blocks in project JSON fields, sharing URL validation and editors between creation and details so execution checklists persist with tenant-scoped project access.- Desktop navigation regroups permission-filtered shell items into Início/Comercial/Operacional/Financeiro/Configurações inside DesktopSidebar; new records start from the global CreateMenu. Why: one grouping source keeps module restrictions intact.

- Inbound lead webhooks enter through src/routes/api/public/webhooks/leads.ts: the per-tenant key is checked first, payload aliases live in src/lib/leads/webhook-payload.ts, and matching/insert runs in the service-only ingest_lead_webhook SQL function. Why: one atomic path avoids duplicate leads and keeps the key check ahead of any write.
