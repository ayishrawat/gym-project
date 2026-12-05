'use client';

import React, { useEffect, useMemo, useState } from 'react';

interface Plan {
  id: string;
  name: string;
  price: number;
  duration_days: number;
}

interface Profile {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
}

interface MembershipRow {
  id: string;
  status: string;
  starts_at: string;
  expires_at: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  plan_id: string;
  profiles: Profile | Profile[] | null;
  plans: Plan | Plan[] | null;
}

type FilterType = 'all' | 'active' | 'expiring' | 'expired';

function firstItem<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] || null : val;
}

export default function AdminDashboardPage() {
  const [password, setPassword] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [authError, setAuthError] = useState('');

  const [memberships, setMemberships] = useState<MembershipRow[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');

  // Offline / Cash form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [planId, setPlanId] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI_DIRECT'>('CASH');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState('');
  const [nowMs, setNowMs] = useState<number | null>(null);

  async function fetchData(pw: string) {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/members', {
        headers: { 'x-admin-password': pw },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setAuthError('Galat admin password.');
        setUnlocked(false);
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Data load nahi ho paya.');
      } else {
        setMemberships(data.memberships || []);
        setPlans(data.plans || []);
        if (!planId && data.plans?.length > 0) {
          setPlanId(data.plans[0].id);
        }
        setUnlocked(true);
        setAuthError('');
      }
    } catch {
      setErrorMsg('Network error aaya.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setNowMs(Date.now());
    const saved = sessionStorage.getItem('uhc_admin_pw');
    if (saved) {
      setPassword(saved);
      fetchData(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    sessionStorage.setItem('uhc_admin_pw', password);
    fetchData(password);
  }

  async function handleAddOffline(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setToast('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/members', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': password,
        },
        body: JSON.stringify({
          fullName,
          phone,
          email: email || undefined,
          planId,
          paymentMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Member add nahi ho paya.');
      } else {
        setToast(`${fullName} ki membership activate/renew ho gayi!`);
        setFullName('');
        setPhone('');
        setEmail('');
        await fetchData(password);
      }
    } catch {
      setErrorMsg('Submit karte waqt error aaya.');
    } finally {
      setSubmitting(false);
    }
  }

  
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  const stats = useMemo(() => {
    let activeCount = 0;
    let expiringCount = 0;
    let expiredCount = 0;

    if (nowMs === null) return { activeCount: 0, expiringCount: 0, expiredCount: 0 };
    for (const m of memberships) {
      const exp = new Date(m.expires_at).getTime();
      if (exp <= nowMs) {
        expiredCount++;
      } else {
        activeCount++;
        if (exp - nowMs <= sevenDaysMs) {
          expiringCount++;
        }
      }
    }
    return { activeCount, expiringCount, expiredCount };
  }, [memberships, nowMs, sevenDaysMs]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memberships.filter((m) => {
      if (nowMs === null) return true;
      const exp = new Date(m.expires_at).getTime();
      const isExpired = exp <= nowMs;
      const isExpiringSoon = !isExpired && exp - nowMs <= sevenDaysMs;

      if (filter === 'active' && isExpired) return false;
      if (filter === 'expiring' && !isExpiringSoon) return false;
      if (filter === 'expired' && !isExpired) return false;

      if (!q) return true;
      const prof = firstItem(m.profiles);
      const plan = firstItem(m.plans);
      return (
        (prof?.full_name || '').toLowerCase().includes(q) ||
        (prof?.phone || '').toLowerCase().includes(q) ||
        (plan?.name || '').toLowerCase().includes(q)
      );
    });
  }, [memberships, search, filter, nowMs, sevenDaysMs]);

  if (!unlocked) {
    return (
      <main className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <h1 className="text-xl font-bold">Uttrakhand Health Clube — Admin</h1>
          <p className="text-sm text-zinc-400">
            Members aur renewals manage karne ke liye admin password daalein.
          </p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Admin Password"
            className="w-full px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-700 text-white focus:outline-none"
            required
          />
          {authError && <p className="text-sm text-red-400">{authError}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold"
          >
            {loading ? 'Checking...' : 'Login'}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-white p-4 md:p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Uttrakhand Health Clube — Admin Dashboard</h1>
          <p className="text-sm text-zinc-400">Active memberships, expiry alerts, aur offline renewals</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => fetchData(password)}
            className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm"
          >
            Refresh
          </button>
          <button
            onClick={() => {
              sessionStorage.removeItem('uhc_admin_pw');
              setUnlocked(false);
              setPassword('');
            }}
            className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 text-sm"
          >
            Logout
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <p className="text-xs uppercase text-zinc-400">Active Members</p>
          <p className="text-3xl font-bold text-emerald-400 mt-1">{stats.activeCount}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <p className="text-xs uppercase text-zinc-400">Expiring in 7 Days</p>
          <p className="text-3xl font-bold text-amber-400 mt-1">{stats.expiringCount}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
          <p className="text-xs uppercase text-zinc-400">Expired</p>
          <p className="text-3xl font-bold text-rose-400 mt-1">{stats.expiredCount}</p>
        </div>
      </div>

      {/* Offline / Cash Add or Renew */}
      <form
        onSubmit={handleAddOffline}
        className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4"
      >
        <h2 className="text-lg font-semibold">Offline / Cash Member Add ya Renew</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Member Naam *"
            className="px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-700 text-sm"
            required
          />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone Number *"
            className="px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-700 text-sm"
            required
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email (optional)"
            className="px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-700 text-sm"
          />
          <select
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-700 text-sm"
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (₹{p.price} / {p.duration_days}d)
              </option>
            ))}
          </select>
          <select
            value={paymentMode}
            onChange={(e) => setPaymentMode(e.target.value as 'CASH' | 'UPI_DIRECT')}
            className="px-3 py-2 rounded-lg bg-zinc-800 border border-zinc-700 text-sm"
          >
            <option value="CASH">Cash</option>
            <option value="UPI_DIRECT">Direct UPI</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm"
        >
          {submitting ? 'Saving...' : 'Save Membership'}
        </button>
        {toast && <p className="text-sm text-emerald-400">{toast}</p>}
        {errorMsg && <p className="text-sm text-rose-400">{errorMsg}</p>}
      </form>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', 'All'],
              ['active', 'Active'],
              ['expiring', 'Expiring Soon'],
              ['expired', 'Expired'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                filter === key
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Naam, phone, ya plan search karein..."
          className="w-full sm:w-72 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-sm"
        />
      </div>

      {/* Members Table */}
      <div className="overflow-x-auto bg-zinc-900 border border-zinc-800 rounded-2xl">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-800 text-zinc-400">
            <tr>
              <th className="py-3 px-4">Member</th>
              <th className="py-3 px-4">Phone</th>
              <th className="py-3 px-4">Plan</th>
              <th className="py-3 px-4">Expires On</th>
              <th className="py-3 px-4">Source</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 px-4 text-center text-zinc-500">
                  Koi member record nahi mila.
                </td>
              </tr>
            ) : (
              filteredRows.map((m) => {
                const prof = firstItem(m.profiles);
                const plan = firstItem(m.plans);
                const exp = new Date(m.expires_at);
                const isExpired = nowMs !== null && exp.getTime() <= nowMs;
                const isExpiring = nowMs !== null && !isExpired && exp.getTime() - nowMs <= sevenDaysMs;

                return (
                  <tr key={m.id} className="hover:bg-zinc-800/40">
                    <td className="py-3 px-4 font-medium">{prof?.full_name || '—'}</td>
                    <td className="py-3 px-4 text-zinc-300">{prof?.phone || '—'}</td>
                    <td className="py-3 px-4 text-zinc-300">{plan?.name || '—'}</td>
                    <td className="py-3 px-4 text-zinc-300">
                      {exp.toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-400">
                      {m.razorpay_order_id?.startsWith('OFFLINE')
                        ? m.razorpay_order_id
                        : 'Razorpay'}
                    </td>
                    <td className="py-3 px-4">
                      {isExpired ? (
                        <span className="px-2.5 py-1 rounded-full text-xs bg-rose-500/20 text-rose-300">
                          Expired
                        </span>
                      ) : isExpiring ? (
                        <span className="px-2.5 py-1 rounded-full text-xs bg-amber-500/20 text-amber-300">
                          Expiring Soon
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-xs bg-emerald-500/20 text-emerald-300">
                          Active
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
