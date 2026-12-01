import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { createClient } from '@supabase/supabase-js';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL ya SUPABASE_SERVICE_ROLE_KEY missing hai.');
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function POST(req: NextRequest) {
  try {
    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: 'Live Razorpay API keys (.env.local) configure nahi hain.' },
        { status: 400 }
      );
    }

    if (!keyId.startsWith('rzp_live_')) {
      return NextResponse.json(
        { error: 'Live mode ke liye NEXT_PUBLIC_RAZORPAY_KEY_ID rzp_live_ se shuru hona chahiye.' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { planId, fullName, phone, email } = body;

    if (!planId || !fullName || !phone) {
      return NextResponse.json(
        { error: 'planId, fullName aur phone zaroori hain.' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: plan, error: planError } = await supabaseAdmin
      .from('plans')
      .select('id, name, price, duration_days')
      .eq('id', planId)
      .single();

    if (planError || !plan) {
      return NextResponse.json(
        { error: planError?.message || 'Selected plan nahi mila.' },
        { status: 404 }
      );
    }

    const amountPaise = Math.round(Number(plan.price) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return NextResponse.json(
        { error: 'Live payment ke liye plan price kam se kam ₹1 hona chahiye.' },
        { status: 400 }
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `gym_live_${Date.now()}`,
      notes: {
        mode: 'live',
        plan_id: String(plan.id),
        plan_name: String(plan.name),
        duration_days: String(plan.duration_days),
        full_name: String(fullName).trim(),
        phone: String(phone).trim(),
        email: email ? String(email).trim() : '',
      },
    });

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      plan,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Live Razorpay order create nahi ho paya.';
    console.error('Live order creation error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
