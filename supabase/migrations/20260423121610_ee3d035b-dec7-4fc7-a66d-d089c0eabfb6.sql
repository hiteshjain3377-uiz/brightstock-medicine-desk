-- Create stamp reminder logs table to track WhatsApp/SMS reminders sent to customers
CREATE TABLE IF NOT EXISTS public.stamp_reminder_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id UUID NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_name TEXT,
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  stamps_at_send INTEGER,
  stamps_required INTEGER,
  message_preview TEXT,
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS (matches other public-access tables in this project)
ALTER TABLE public.stamp_reminder_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public access to stamp_reminder_logs"
  ON public.stamp_reminder_logs
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Helpful indexes for fast lookups by store and customer
CREATE INDEX IF NOT EXISTS idx_stamp_reminder_logs_store_phone
  ON public.stamp_reminder_logs (store_id, customer_phone, sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_stamp_reminder_logs_sent_at
  ON public.stamp_reminder_logs (sent_at DESC);