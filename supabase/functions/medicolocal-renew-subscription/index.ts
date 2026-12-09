// Local plan renewal for signed-in stores (web and installed apps).
// The signed store session proves which store pays; the price always comes from the saved plan.
// Body: { action: 'create_order', planId, storeSession } -> { orderId, amount, currency, keyId }
//       { action: 'verify', planId, storeSession, razorpay_order_id, razorpay_payment_id, razorpay_signature } -> { verified, endDate }
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { createHostClient } from '../_shared/medicolocal/host-client.ts';
import { verifyStoreSession } from '../_shared/medicolocal/store-session.ts';
import { localSubscription } from '../_shared/medicolocal/subscription.ts';

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const schema = z.object({
  action: z.enum(['create_order', 'verify']),
  planId: z.string().min(1).max(64),
  storeSession: z.string().min(10).max(512),
  razorpay_order_id: z.string().max(64).optional(),
  razorpay_payment_id: z.string().max(64).optional(),
  razorpay_signature: z.string().max(256).optional(),
});

async function hmacHex(key: string, msg: string) {
  const e = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', e.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(msg)))).map(b => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const KEY_ID = Deno.env.get('RAZORPAY_KEY_ID');
    const KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET');
    if (!KEY_ID || !KEY_SECRET) return json({ error: 'Payments are not configured.' }, 500);
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Invalid request', fields: parsed.error.flatten().fieldErrors }, 400);
    const p = parsed.data;
    const storeId = await verifyStoreSession(p.storeSession);
    if (!storeId) return json({ error: 'Your sign-in has expired. Please sign in again.' }, 401);

    const db = createHostClient();
    const { data: store } = await db.from('medicolocal_stores').select('id').eq('id', storeId).maybeSingle();
    if (!store) return json({ error: 'Store not found.' }, 404);
    const { data: plan } = await db.from('medicolocal_subscription_plans').select('id,plan_key,duration_months,price,plan_tier,is_active').eq(/^local_(3|6|12)$/.test(p.planId) ? 'plan_key' : 'id', p.planId).eq('plan_tier', 'local').limit(1).maybeSingle();
    if (!plan) return json({ error: 'Select an active Local plan.' }, 400);
    let sub;
    try { sub = localSubscription(storeId, plan); } catch (e) { return json({ error: (e as Error).message }, 400); }
    const amountPaise = Math.round(Number(plan.price) * 100);
    const auth = 'Basic ' + btoa(`${KEY_ID}:${KEY_SECRET}`);

    if (p.action === 'create_order') {
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt: `ml_${storeId.slice(0, 8)}_${Date.now()}`.slice(0, 40), notes: { storeId, planId: plan.id, kind: 'medicolocal_renewal' } }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.id) { console.error('order failed', res.status, data); return json({ error: data?.error?.description || 'Could not start the payment.' }, 502); }
      return json({ orderId: data.id, amount: data.amount, currency: data.currency, keyId: KEY_ID });
    }

    const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = p;
    if (!oid || !pid || !sig) return json({ error: 'Missing payment details' }, 400);
    if (await hmacHex(KEY_SECRET, `${oid}|${pid}`) !== sig) return json({ error: 'Invalid payment signature', verified: false }, 400);
    // Read the order from Razorpay: it must be paid, for this store and plan, at the saved price.
    const oRes = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(oid)}`, { headers: { Authorization: auth } });
    const order = await oRes.json().catch(() => ({}));
    if (!oRes.ok) return json({ error: 'Could not confirm the payment. Please retry.' }, 502);
    if (order.status !== 'paid' || Number(order.amount_paid) !== amountPaise || order.notes?.storeId !== storeId || order.notes?.planId !== plan.id) {
      return json({ error: 'Payment not confirmed for this plan.', verified: false }, 400);
    }
    // Same payment never extends twice.
    const { data: dup } = await db.from('medicolocal_store_subscriptions').select('end_date').eq('store_id', storeId).eq('upi_transaction_id', pid).maybeSingle();
    if (dup) return json({ verified: true, endDate: dup.end_date });
    // Stack after the latest running period.
    const now = new Date();
    const { data: running } = await db.from('medicolocal_store_subscriptions').select('end_date').eq('store_id', storeId).in('payment_status', ['completed', 'paid']).gt('end_date', now.toISOString()).order('end_date', { ascending: false }).limit(1);
    const base = running?.[0]?.end_date ? new Date(running[0].end_date) : now;
    const row = { ...localSubscription(storeId, plan, base), upi_transaction_id: pid };
    const { error } = await db.from('medicolocal_store_subscriptions').insert(row);
    if (error) { console.error('save failed', error); return json({ error: 'Payment received but saving failed. Keep payment ID ' + pid }, 500); }
    await db.from('medicolocal_stores').update({ status: 'active' }).eq('id', storeId);
    return json({ verified: true, endDate: row.end_date });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message || 'Unexpected error' }, 500);
  }
});
