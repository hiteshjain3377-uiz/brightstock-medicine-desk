
ALTER TABLE public.assignment_distribution_state DROP CONSTRAINT IF EXISTS assignment_distribution_state_entity_type_check;
ALTER TABLE public.assignment_distribution_state ADD CONSTRAINT assignment_distribution_state_entity_type_check CHECK (entity_type = ANY (ARRAY['support_tickets'::text, 'contact_queries'::text, 'synced_tickets'::text, 'synced_leads'::text]));
