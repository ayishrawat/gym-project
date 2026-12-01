'use client';

import { useState } from 'react';
import JoinPlanModal from './JoinPlanModal';

interface Plan {
  id: string;
  name: string;
  price: number;
  duration_days: number;
}

export default function PlansGrid({ plans }: { plans: Plan[] }) {
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [bannerMsg, setBannerMsg] = useState('');

  return (
    <div className="space-y-4">
      {bannerMsg && (
        <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-sm">
          {bannerMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className="p-5 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between"
          >
            <div>
              <h2 className="text-lg font-semibold">{plan.name}</h2>
              <p className="text-2xl font-bold mt-2">₹{plan.price}</p>
              <p className="text-sm text-zinc-400 mt-1">
                Validity: {plan.duration_days} days
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPlan(plan)}
              className="mt-6 w-full py-2 px-4 rounded-lg bg-emerald-500 text-zinc-950 font-semibold hover:bg-emerald-400 transition"
            >
              Select Plan
            </button>
          </div>
        ))}
      </div>

      <JoinPlanModal
        plan={selectedPlan}
        onClose={() => setSelectedPlan(null)}
        onSuccess={(msg) => setBannerMsg(msg)}
      />
    </div>
  );
}
