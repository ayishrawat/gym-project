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
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-10">
        <header className="border-b border-zinc-800 pb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">
              Dehradun, Uttarakhand
            </span>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight mt-1">
              Uttrakhand Health Clube
            </h1>
            <p className="text-zinc-400 mt-1 text-sm md:text-base">
              Strength training, cardio, personal coaching, and flexible gym memberships.
            </p>
          </div>
          <div className="text-xs text-zinc-400 space-y-1">
            <p>Timings: Mon–Sat, 5:30 AM – 10:00 PM</p>
            <p>Support: uttrakhandhealthclube@gmail.com</p>
          </div>
        </header>

        <section aria-label="Membership Plans" className="space-y-4">
          <h2 className="text-xl font-semibold text-white">Membership Plans</h2>
          <Suspense
            fallback={
              <div className="p-5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 text-sm">
                Loading plans...
              </div>
            }
          >
            <PlansList />
          </Suspense>
        </section>

        <footer className="border-t border-zinc-800 pt-8 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-zinc-400">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-zinc-200">
              Contact & Location
            </h3>
            <p>Uttrakhand Health Clube, Dehradun, Uttarakhand, India</p>
            <p>Email: uttrakhandhealthclube@gmail.com</p>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-zinc-200">
              Terms, Privacy & Refund Policy
            </h3>
            <p>
              <strong>Terms:</strong> Memberships activate immediately after verified online payment and remain valid for the selected plan duration.
            </p>
            <p>
              <strong>Privacy Policy:</strong> Member name, phone number, and email are used strictly for gym registration and membership management.
            </p>
            <p>
              <strong>Refund & Cancellation:</strong> Membership fees are non-transferable once activated. Duplicate or failed transaction refunds are processed within 5–7 business days.
            </p>
          </div>
        </footer>
      </div>
    </main>
  );
}
