import { Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import PlansGrid from '@/components/PlansGrid';

interface Plan {
  id: string;
  name: string;
  price: number;
  duration_days: number;
}

async function PlansList() {
  const { data: plans, error } = await supabase
    .from('plans')
    .select('id, name, price, duration_days')
    .order('price', { ascending: true });

  if (error) {
    return (
      <div className="p-4 rounded-lg bg-red-950/60 border border-red-800 text-red-200 text-sm">
        Database error: {error.message}
      </div>
    );
  }

  return <PlansGrid plans={(plans as Plan[] | null) ?? []} />;
}

export default function HomePage() {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">IronPulse Gym</h1>
          <p className="text-zinc-400 mt-1">
            Live database connection aur membership plans.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="p-5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 text-sm">
              Loading plans...
            </div>
          }
        >
          <PlansList />
        </Suspense>
      </div>
    </main>
  );
}
