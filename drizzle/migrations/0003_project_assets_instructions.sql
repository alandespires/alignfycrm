ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS assets jsonb NOT NULL DEFAULT '[]'::jsonb, ADD COLUMN IF NOT EXISTS instrucoes jsonb NOT NULL DEFAULT '[]'::jsonb;
COMMENT ON COLUMN public.projects.assets IS 'Named external project asset links';
COMMENT ON COLUMN public.projects.instrucoes IS 'Ordered instruction blocks: text, checklist, image, video and link';