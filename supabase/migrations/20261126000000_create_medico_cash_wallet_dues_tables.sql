-- Cash-register / wallet / dues tables used by CashRegisterReport and counter flows.
-- Idempotent: safe to re-run on a DB that already has these tables.
-- Shapes mirror docs/host-migrations/medico_full_install.sql plus later
-- additive columns (cash_expenses, wallet audit columns, dues payment_breakdown).
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.medico_store_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  counter_name text NOT NULL,
  cashier_name text,
  password text,
  is_active boolean DEFAULT true,
  can_sell_membership boolean DEFAULT true NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT medico_store_counters_store_id_counter_name_key UNIQUE (store_id, counter_name)
);

CREATE TABLE IF NOT EXISTS public.medico_cash_register (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  counter_name text NOT NULL DEFAULT 'Counter 1',
  cashier_name text,
  opening_balance numeric(10,2) NOT NULL DEFAULT 0,
  cash_sales numeric(10,2) DEFAULT 0,
  upi_sales numeric(10,2) DEFAULT 0,
  card_sales numeric(10,2) DEFAULT 0,
  online_sales numeric(10,2) DEFAULT 0,
  cash_in numeric(10,2) DEFAULT 0,
  cash_out numeric(10,2) DEFAULT 0,
  cash_expenses numeric(12,2) NOT NULL DEFAULT 0,
  closing_balance numeric(10,2),
  actual_cash numeric(10,2),
  difference numeric(10,2),
  notes text,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT medico_cash_register_store_id_date_counter_name_key UNIQUE (store_id, date, counter_name)
);

CREATE TABLE IF NOT EXISTS public.medico_customer_wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  customer_phone text,
  customer_name text,
  type text NOT NULL CHECK (type IN ('recharge', 'deduct', 'refund')),
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  balance_after numeric(10,2) NOT NULL,
  order_id uuid,
  order_number text,
  payment_method text,
  note text,
  counter_name text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medico_cwt_customer
  ON public.medico_customer_wallet_transactions (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_medico_cwt_store
  ON public.medico_customer_wallet_transactions (store_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.medico_customer_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  customer_phone text NOT NULL,
  customer_name text,
  tier text NOT NULL CHECK (tier IN ('bronze', 'silver', 'gold')),
  start_date timestamptz NOT NULL DEFAULT now(),
  end_date timestamptz,
  amount_paid numeric NOT NULL DEFAULT 0,
  payment_status text NOT NULL DEFAULT 'completed',
  birth_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT medico_customer_memberships_store_id_customer_phone_key UNIQUE (store_id, customer_phone)
);

CREATE TABLE IF NOT EXISTS public.medico_dues_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  store_id uuid NOT NULL,
  order_id uuid,
  order_number text,
  customer_phone text NOT NULL,
  customer_name text,
  actor_counter text,
  action text NOT NULL CHECK (action IN ('mark_due', 'clear_all', 'partial_clear', 'due_and_clear')),
  bill_total numeric(12,2) NOT NULL DEFAULT 0,
  previous_due_balance numeric(12,2) NOT NULL DEFAULT 0,
  previous_dues_cleared numeric(12,2) NOT NULL DEFAULT 0,
  new_due_amount numeric(12,2) NOT NULL DEFAULT 0,
  amount_paid numeric(12,2) NOT NULL DEFAULT 0,
  remaining_dues_after numeric(12,2) NOT NULL DEFAULT 0,
  payment_breakdown jsonb
);

CREATE INDEX IF NOT EXISTS medico_dues_audit_store_phone_idx
  ON public.medico_dues_audit_log (store_id, customer_phone, created_at DESC);
CREATE INDEX IF NOT EXISTS medico_dues_audit_order_idx
  ON public.medico_dues_audit_log (order_id);

-- Additive columns for DBs created from the older base definitions.
ALTER TABLE public.medico_cash_register
  ADD COLUMN IF NOT EXISTS cash_expenses numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.medico_customer_wallet_transactions
  ADD COLUMN IF NOT EXISTS customer_phone text,
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS counter_name text,
  ADD COLUMN IF NOT EXISTS order_number text;
ALTER TABLE public.medico_dues_audit_log
  ADD COLUMN IF NOT EXISTS payment_breakdown jsonb;

ALTER TABLE public.medico_store_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_cash_register ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_customer_wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_customer_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_dues_audit_log ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_store_counters TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_cash_register TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_customer_wallet_transactions TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_customer_memberships TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_dues_audit_log TO anon, authenticated;
GRANT ALL ON public.medico_store_counters TO service_role;
GRANT ALL ON public.medico_cash_register TO service_role;
GRANT ALL ON public.medico_customer_wallet_transactions TO service_role;
GRANT ALL ON public.medico_customer_memberships TO service_role;
GRANT ALL ON public.medico_dues_audit_log TO service_role;

DROP POLICY IF EXISTS "medico_store_counters_all" ON public.medico_store_counters;
CREATE POLICY "medico_store_counters_all" ON public.medico_store_counters FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_cash_register_all" ON public.medico_cash_register;
CREATE POLICY "medico_cash_register_all" ON public.medico_cash_register FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_customer_wallet_transactions_all" ON public.medico_customer_wallet_transactions;
CREATE POLICY "medico_customer_wallet_transactions_all" ON public.medico_customer_wallet_transactions FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_customer_memberships_all" ON public.medico_customer_memberships;
CREATE POLICY "medico_customer_memberships_all" ON public.medico_customer_memberships FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_dues_audit_log_all" ON public.medico_dues_audit_log;
CREATE POLICY "medico_dues_audit_log_all" ON public.medico_dues_audit_log FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
