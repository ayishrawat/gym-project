import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase';

function isAuthorized(req: NextRequest) {
  const expected = process.env.ADMIN_PASSWORD || 'gymadmin123';
  const provided = req.headers.get('x-admin-password') || '';
  return provided.length > 0 && provided === expected;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabaseAdmin = createAdminClient();

    const [{ data: memberships, error: mErr }, { data: plans, error: pErr }] =
      await Promise.all([
        supabaseAdmin
          .from('memberships')
          .select(
            'id, status, starts_at, expires_at, razorpay_order_id, razorpay_payment_id, plan_id, profiles(id, full_name, phone, email), plans(id, name, price, duration_days)'
          )
          .order('expires_at', { ascending: true }),
        supabaseAdmin
          .from('plans')
          .select('id, name, price, duration_days')
          .order('price', { ascending: true }),
      ]);

    if (mErr) {
      return NextResponse.json({ error: mErr.message }, { status: 500 });
    }
    if (pErr) {
      return NextResponse.json({ error: pErr.message }, { status: 500 });
    }

    return NextResponse.json({
      memberships: memberships || [],
      plans: plans || [],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { fullName, phone, email, planId, paymentMode } = await req.json();

    if (!fullName || !phone || !planId) {
      return NextResponse.json(
        { error: 'Naam, phone, aur plan zaroori hain.' },
        { status: 400 }
      );
    }

    const supabaseAdmin = createAdminClient();

    const { data: plan, error: planErr } = await supabaseAdmin
      .from('plans')
      .select('id, name, price, duration_days')
      .eq('id', planId)
      .single();

    if (planErr || !plan) {
      return NextResponse.json({ error: 'Plan nahi mila.' }, { status: 404 });
    }

    const normalizedPhone = String(phone).trim();

    const { data: profile, error: profErr } = await supabaseAdmin
      .from('profiles')
      .upsert(
        {
          full_name: String(fullName).trim(),
          phone: normalizedPhone,
          email: email ? String(email).trim() : null,
        },
        { onConflict: 'phone' }
      )
      .select('id, full_name, phone, email')
      .single();

    if (profErr || !profile) {
      return NextResponse.json(
        { error: profErr?.message || 'Profile save nahi hua.' },
        { status: 500 }
      );
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + Number(plan.duration_days) * 24 * 60 * 60 * 1000
    );

    const modeTag = paymentMode === 'UPI_DIRECT' ? 'OFFLINE_UPI' : 'OFFLINE_CASH';

    const { data: membership, error: memErr } = await supabaseAdmin
      .from('memberships')
      .insert({
        profile_id: profile.id,
        plan_id: plan.id,
        status: 'active',
        starts_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        razorpay_order_id: modeTag,
        razorpay_payment_id: `${modeTag}_${Date.now()}`,
      })
      .select('id, status, starts_at, expires_at')
      .single();

    if (memErr) {
      return NextResponse.json({ error: memErr.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, membership, profile, plan });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
