'use client';

import { useState, FormEvent } from 'react';
import Script from 'next/script';

interface Plan {
  id: string;
  name: string;
  price: number;
  duration_days: number;
}

interface JoinPlanModalProps {
  plan: Plan | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

export default function JoinPlanModal({
  plan,
  onClose,
  onSuccess,
}: JoinPlanModalProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!plan) return null;

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    if (!plan) return;

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          fullName,
          phone,
          email,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Live order create nahi hua.');
        setLoading(false);
        return;
      }

      if (!window.Razorpay) {
        setErrorMsg('Razorpay checkout script load nahi hui. Page refresh karein.');
        setLoading(false);
        return;
      }

      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: 'IronPulse Gym',
        description: `${plan.name} (${plan.duration_days} days) - Live Membership`,
        order_id: data.orderId,
        prefill: {
          name: fullName,
          contact: phone,
          email,
        },
        theme: { color: '#10b981' },
        handler: async function (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) {
          const verifyRes = await fetch('/api/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...response,
              planId: plan.id,
              fullName,
              phone,
              email,
            }),
          });

          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            setErrorMsg(verifyData.error || 'Live payment verify nahi hua.');
            setLoading(false);
          } else {
            setLoading(false);
            onSuccess('Live payment verified! Membership active ho gayi hai.');
            onClose();
          }
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch {
      setErrorMsg('Network error aaya.');
      setLoading(false);
    }
  }

  return (
    <>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />
      <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-white">
              Join {plan.name}
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="text-zinc-400 hover:text-white text-sm"
            >
              Close
            </button>
          </div>

          <p className="text-sm text-zinc-400">
            Amount: <strong className="text-emerald-400">₹{plan.price}</strong> •{' '}
            {plan.duration_days} days
          </p>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-950/70 border border-red-800 text-red-200 text-xs">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleCheckout} className="space-y-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rahul Sharma"
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                WhatsApp / Phone Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Email (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rahul@example.com"
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-white text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-emerald-500 text-zinc-950 font-semibold hover:bg-emerald-400 disabled:opacity-50"
            >
              {loading ? 'Processing...' : `Pay ₹${plan.price}`}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
