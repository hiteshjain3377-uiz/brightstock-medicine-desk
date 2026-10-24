// Compatibility endpoint for existing feature callers. Store-creation messages
// are fixed templates whose recipients and data are read from persisted events.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts';
import { sendStoreCreatedEmails } from '../_shared/store-created-emails.ts';
import { createHostClient } from '../_shared/host-client.ts';

const schema = z.object({
  templateName: z.string().min(1).max(80),
  recipientEmail: z.string().email().optional(),
  idempotencyKey: z.string().min(1).max(255),
  templateData: z.record(z.unknown()).default({}),
});
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const fmt = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
    const { templateName, idempotencyKey, templateData, recipientEmail } = parsed.data;
    const url = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !serviceKey) return json({ error: 'Server configuration error' }, 500);
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const key = req.headers.get('apikey') || '';
    const serviceCall = token === serviceKey || key === serviceKey;
    const publicKeys = [Deno.env.get('SUPABASE_ANON_KEY'), Deno.env.get('SUPABASE_PUBLISHABLE_KEY'), ...(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '').split(',')].filter(Boolean);
    let authorized = serviceCall || publicKeys.includes(key) || publicKeys.includes(token);
    if (!authorized && token) {
      const client = createClient(url, serviceKey, { auth: { persistSession: false } });
      const { data, error } = await client.auth.getUser(token);
      authorized = !error && !!data.user;
    }
    if (!authorized) return json({ error: 'Unauthorized' }, 401);

    if (templateName === 'welcome' || templateName === 'subscription-confirmation') {
      const host = createHostClient();
      let storeId: string | undefined;
      let subscription: Record<string, any> | null = null;
      if (templateName === 'welcome') storeId = idempotencyKey.replace(/^welcome-/, '');
      else {
        const subscriptionId = idempotencyKey.replace(/^sub-confirm-/, '');
        if (!z.string().uuid().safeParse(subscriptionId).success) return json({ error: 'Invalid subscription event' }, 400);
        const { data, error } = await host.from('salezy_store_subscriptions').select('*').eq('id', subscriptionId).maybeSingle();
        if (error) throw error;
        subscription = data;
        storeId = data?.store_id;
      }
      if (!z.string().uuid().safeParse(storeId).success) return json({ error: 'Invalid store event' }, 400);
      const { data: store, error } = await host.from('salezy_stores').select('*').eq('id', storeId).maybeSingle();
      if (error) throw error;
      if (!store || !store.email_verified || store.status !== 'active') return json({ error: 'Verified active store required' }, 400);
      if (!subscription) {
        const { data, error: subError } = await host.from('salezy_store_subscriptions').select('*').eq('store_id', store.id).eq('payment_status', 'completed').order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (subError) throw subError;
        subscription = data;
      }
      if (!subscription || subscription.payment_status !== 'completed') return json({ error: 'Completed subscription required' }, 400);
      const recipient = String(store.email || '').trim().toLowerCase();
      if (!z.string().email().safeParse(recipient).success) return json({ error: 'Store email is invalid' }, 400);
      const planId = String(subscription.plan_type);
      const tierLabel = planId.startsWith('pro_') ? 'Pro' : planId.startsWith('local_') ? 'Local' : 'Starter';
      const durationMonths = Number(planId.match(/_(\d+)/)?.[1]) || 0;
      const confirmation = {
        ownerName: store.owner_name, storeName: store.name, storeEmail: recipient,
        planLabel: `${tierLabel} — ${durationMonths} Months`, tierLabel, durationMonths,
        startDate: fmt(subscription.start_date), endDate: subscription.end_date ? fmt(subscription.end_date) : '',
        amount: Number(subscription.amount) || 0, currencySymbol: store.currency_symbol || '₹',
        paymentMethod: Number(subscription.amount) === 0 ? 'Free Trial' : 'Online',
        upiTransactionId: subscription.upi_transaction_id,
        invoiceNumber: `MFB-${String(subscription.id).slice(0, 8).toUpperCase()}`,
        invoiceDate: fmt(subscription.created_at || subscription.start_date), isFreeTrial: Number(subscription.amount) === 0,
        loginUrl: 'https://salezy.bisionn.in/admin/login',
      };
      const welcome = { name: store.owner_name, storeName: store.name, accessCode: store.access_code, password: store.admin_password, loginUrl: 'https://salezy.bisionn.in/admin/login' };
      // A creation trigger sends the pair; renewal confirmations send only their e-bill.
      if (templateName === 'welcome') {
        const results = await sendStoreCreatedEmails(sendTemplateEmail, { storeId: store.id, subscriptionId: String(subscription.id), recipient, welcome, confirmation });
        const failed = results.some(result => 'error' in result);
        return json({ success: !failed, results }, failed ? 502 : 200);
      }
      return json({ success: true, ...await sendTemplateEmail('subscription-confirmation', recipient, { idempotencyKey: `sub-confirm-${subscription.id}`, templateData: confirmation }) });
    }
    // Only trusted feature functions may use the legacy non-creation contract.
    if (!serviceCall) return json({ error: 'Server-side feature trigger required' }, 403);
    if (!recipientEmail) return json({ error: 'Recipient required' }, 400);
    const result = await sendTemplateEmail(templateName, recipientEmail, { idempotencyKey, templateData });
    return json({ success: result.sent, ...result });
  } catch (error) {
    console.error('App email failed:', error);
    return json({ error: error instanceof Error ? error.message : 'Email failed' }, 502);
  }
});
