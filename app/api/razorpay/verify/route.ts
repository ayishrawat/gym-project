import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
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
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keySecret) {
      return NextResponse.json(
        { error: 'RAZORPAY_KEY_SECRET configure nahi hai.' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      planId,
      fullName,
      phone,
      email,
    } = body;

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature ||
      !planId ||
      !fullName ||
      !phone
    ) {
      return NextResponse.json(
        { error: 'Payment verification ke liye zaroori fields missing hain.' },
        { status: 400 }
      );
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return NextResponse.json(
        { error: 'Invalid live Razorpay payment signature.' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data: existingMembership } = await supabaseAdmin
      .from('memberships')
      .select('id, status, starts_at, expires_at')
      .eq('razorpay_payment_id', String(razorpay_payment_id))
      .maybeSingle();

    if (existingMembership) {
      return NextResponse.json({
        success: true,
        duplicate: true,
        membership: existingMembership,
      });
    }

    const { data: plan, error: planError } = await supabaseAdmin
      .from('plans')
      .select('id, name, price, duration_days')
      .eq('id', planId)
      .single();

    if (planError || !plan) {
      return NextResponse.json(
        { error: 'Plan database mein nahi mila.' },
        { status: 404 }
      );
    }

    const normalizedPhone = String(phone).trim();

    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .upsert(
        {
          full_name: String(fullName).trim(),
          phone: normalizedPhone,
          email: email ? String(email).trim() : null,
        },
        { onConflict: 'phone' }
      )
      .select('id, full_name, phone')
      .single();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: `Profile save nahi hua: ${profileError?.message || 'Unknown error'}` },
        { status: 500 }
      );
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + Number(plan.duration_days) * 24 * 60 * 60 * 1000
    );

    const { data: membership, error: membershipError } = await supabaseAdmin
      .from('memberships')
      .insert({
        profile_id: profile.id,
        plan_id: plan.id,
        status: 'active',
        starts_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        razorpay_order_id,
        razorpay_payment_id,
      })
      .select('id, status, starts_at, expires_at')
      .single();

    if (membershipError) {
      return NextResponse.json(
        { error: `Membership save nahi hui: ${membershipError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      membership,
      plan: plan.name,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Live payment verification mein error aaya.';
    console.error('Live verify error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
