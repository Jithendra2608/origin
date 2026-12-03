import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { FilterIcon, PlusIcon } from "../components/Icons.jsx";
import {
  buildCategoryDistribution,
  categorizeText,
  createTransaction,
  deleteTransaction,
  fetchTransactions,
  filterTransactions,
} from "../services/api.js";

const sampleTransactions = [
  {
    id: "sample-tx-1",
    date: "2026-11-14",
    description: "Swiggy Order #4821",
    merchant: "Swiggy",
    debit: 2500,
    credit: 0,
    currency: "INR",
  },
  {
    id: "sample-tx-2",
    date: "2026-11-15",
    description: "Netflix Monthly Plan",
    merchant: "Netflix",
    debit: 649,
    credit: 0,
    currency: "INR",
  },
  {
    id: "sample-tx-3",
    date: "2026-11-18",
    description: "Amazon Shopping",
    merchant: "Amazon",
    debit: 3200,
    credit: 0,
    currency: "INR",
  },
  {
    id: "sample-tx-4",
    date: "2026-11-01",
    description: "Monthly Salary Credit",
    merchant: "Employer Payroll",
    debit: 0,
    credit: 45000,
    currency: "INR",
  },
  {
    id: "sample-tx-5",
    date: "2026-11-19",
    description: "Uber Ride",
    merchant: "Uber",
    debit: 420,
    credit: 0,
    currency: "INR",
  },
];

const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

function SpendingAnalytics({ accountId, onDataChange }) {
  const [transactions, setTransactions] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  // Filters
  const [merchantFilter, setMerchantFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");

  // Add transaction form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTx, setNewTx] = useState({
    date: new Date().toISOString().slice(0, 10),
    description: "",
    merchant: "",
    debit: "",
    credit: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadTransactions = useCallback(
    async (useFilters = false) => {
      if (!accountId) {
        setTransactions(sampleTransactions);
        setStatus("sample");
        setError("");
        return;
      }

      setStatus("loading");
      setError("");
      try {
        const hasFilters =
          useFilters &&
          (merchantFilter ||
            typeFilter ||
            startDate ||
            endDate ||
            minAmount ||
            maxAmount);

        const res = hasFilters
          ? await filterTransactions(accountId, {
              merchant: merchantFilter,
              type: typeFilter,
              startDate,
              endDate,
              minAmount,
              maxAmount,
            })
          : await fetchTransactions(accountId);

        setTransactions(res?.transactions || []);
        setStatus("live");
      } catch (err) {
        setError(err?.message || "Could not load transactions from backend.");
        setTransactions(sampleTransactions);
        setStatus("sample");
      }
    },
    [accountId, merchantFilter, typeFilter, startDate, endDate, minAmount, maxAmount]
  );

  useEffect(() => {
    loadTransactions(false);
  }, [loadTransactions]);

  const handleApplyFilters = (event) => {
    event.preventDefault();
    if (!accountId) {
      // Client-side filter on sample data
      const filtered = sampleTransactions.filter((tx) => {
        if (
          merchantFilter &&
          !`${tx.merchant || ""} ${tx.description || ""}`
            .toLowerCase()
            .includes(merchantFilter.toLowerCase())
        ) {
          return false;
        }
        if (typeFilter === "debit" && Number(tx.debit) <= 0) return false;
        if (typeFilter === "credit" && Number(tx.credit) <= 0) return false;
        if (startDate && tx.date < startDate) return false;
        if (endDate && tx.date > endDate) return false;
        const amt = Math.max(Number(tx.debit || 0), Number(tx.credit || 0));
        if (minAmount && amt < Number(minAmount)) return false;
        if (maxAmount && amt > Number(maxAmount)) return false;
        return true;
      });
      setTransactions(filtered);
      return;
    }
    loadTransactions(true);
  };

  const handleResetFilters = () => {
    setMerchantFilter("");
    setTypeFilter("");
    setStartDate("");
    setEndDate("");
    setMinAmount("");
    setMaxAmount("");
    if (accountId) {
      fetchTransactions(accountId)
        .then((res) => setTransactions(res?.transactions || []))
        .catch(() => {});
    } else {
      setTransactions(sampleTransactions);
    }
  };

  const handleCreateTransaction = async (event) => {
    event.preventDefault();
    if (!accountId) {
      setError("Set an Account ID first to save transactions to PostgreSQL.");
      return;
    }
    setIsSubmitting(true);
    setError("");
    try {
      await createTransaction(accountId, {
        date: newTx.date,
        description: newTx.description,
        merchant: newTx.merchant || null,
        debit: Number(newTx.debit || 0),
        credit: Number(newTx.credit || 0),
      });
      setNewTx({
        date: new Date().toISOString().slice(0, 10),
        description: "",
        merchant: "",
        debit: "",
        credit: "",
      });
      setShowAddForm(false);
      await loadTransactions(false);
      onDataChange?.();
    } catch (err) {
      setError(err?.message || "Failed to create transaction.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (transactionId) => {
    if (!accountId || status !== "live") return;
    setError("");
    try {
      await deleteTransaction(accountId, transactionId);
      setTransactions((prev) => prev.filter((tx) => tx.id !== transactionId));
      onDataChange?.();
    } catch (err) {
      setError(err?.message || "Failed to delete transaction.");
    }
  };

  const categoryTotals = useMemo(
    () => buildCategoryDistribution(transactions),
    [transactions]
  );

  const totals = useMemo(() => {
    return transactions.reduce(
      (acc, tx) => {
        acc.debit += Number(tx.debit || 0);
        acc.credit += Number(tx.credit || 0);
        return acc;
      },
      { debit: 0, credit: 0 }
    );
  }, [transactions]);

  return (
    <main className="min-h-screen bg-[#080F20] px-5 py-10 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sky-400">
              TRANSACTION EXPLORER
            </p>
            <h1 className="mt-3 text-3xl font-bold">Spending Analytics</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Filter transactions by merchant, date range, type, or amount, and inspect category totals.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                status === "live"
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-400/30 bg-amber-500/10 text-amber-300"
              }`}
            >
              {status === "live" ? "Live PostgreSQL" : "Sample Data"}
            </span>
            {accountId && (
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500"
              >
                <PlusIcon className="h-4 w-4" />
                Add Transaction
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-4 text-xs text-amber-200">
            {error}
          </div>
        )}

        {/* Add transaction drawer */}
        {showAddForm && (
          <form
            onSubmit={handleCreateTransaction}
            className="rounded-2xl border border-sky-400/25 bg-[#142B4D]/60 p-6"
          >
            <h2 className="text-base font-semibold">Create Single Transaction</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="date"
                required
                value={newTx.date}
                onChange={(e) => setNewTx({ ...newTx, date: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-400"
              />
              <input
                type="text"
                required
                placeholder="Description"
                value={newTx.description}
                onChange={(e) =>
                  setNewTx({ ...newTx, description: e.target.value })
                }
                className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-400"
              />
              <input
                type="text"
                placeholder="Merchant (optional)"
                value={newTx.merchant}
                onChange={(e) =>
                  setNewTx({ ...newTx, merchant: e.target.value })
                }
                className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-400"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Debit (₹)"
                value={newTx.debit}
                onChange={(e) => setNewTx({ ...newTx, debit: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-400"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Credit (₹)"
                value={newTx.credit}
                onChange={(e) =>
                  setNewTx({ ...newTx, credit: e.target.value })
                }
                className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-400"
              />
            </div>
            <div className="mt-4 flex gap-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {isSubmitting ? "Saving..." : "Save Transaction"}
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Summary KPIs */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
            <p className="text-xs text-slate-400">Matching Transactions</p>
            <p className="mt-2 text-2xl font-bold text-white">
              {transactions.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
            <p className="text-xs text-slate-400">Total Debits (Expenses)</p>
            <p className="mt-2 text-2xl font-bold text-rose-300">
              {money(totals.debit)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
            <p className="text-xs text-slate-400">Total Credits (Income)</p>
            <p className="mt-2 text-2xl font-bold text-emerald-300">
              {money(totals.credit)}
            </p>
          </div>
        </div>

        {/* Category Spend Chart */}
        <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
          <h2 className="mb-4 font-semibold">Category Spend Breakdown</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryTotals}>
                <CartesianGrid stroke="#ffffff12" vertical={false} />
                <XAxis dataKey="name" stroke="#94A3B8" tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#94A3B8"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(v) => money(v)}
                  contentStyle={{
                    background: "#142B4D",
                    border: "1px solid #334155",
                    borderRadius: "12px",
                    color: "#fff",
                  }}
                />
                <Bar dataKey="value" name="Spent" fill="#38BDF8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Filter Bar */}
        <form
          onSubmit={handleApplyFilters}
          className="rounded-2xl border border-white/10 bg-[#142B4D]/40 p-5"
        >
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-sky-300">
            <FilterIcon className="h-4 w-4" />
            Filter Transactions
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <input
              type="text"
              placeholder="Merchant..."
              value={merchantFilter}
              onChange={(e) => setMerchantFilter(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
            >
              <option value="">All types</option>
              <option value="debit">Debit only</option>
              <option value="credit">Credit only</option>
            </select>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
            />
            <input
              type="number"
              min="0"
              placeholder="Min ₹"
              value={minAmount}
              onChange={(e) => setMinAmount(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
            />
            <input
              type="number"
              min="0"
              placeholder="Max ₹"
              value={maxAmount}
              onChange={(e) => setMaxAmount(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
            />
          </div>
          <div className="mt-4 flex gap-3">
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
            >
              Apply Filters
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs text-slate-300 hover:bg-white/5"
            >
              Reset
            </button>
          </div>
        </form>

        {/* Transactions Table */}
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#142B4D]/40">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-[#0B1930] text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Merchant / Description</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5 text-right">Debit</th>
                  <th className="px-5 py-3.5 text-right">Credit</th>
                  {status === "live" && <th className="px-5 py-3.5 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-white/5">
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-400">
                      {String(tx.date || "").slice(0, 10)}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-white">
                        {tx.merchant || tx.description}
                      </p>
                      {tx.merchant && tx.description && (
                        <p className="text-xs text-slate-400">{tx.description}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-full border border-sky-400/20 bg-sky-500/10 px-2.5 py-0.5 text-xs text-sky-300">
                        {categorizeText(`${tx.merchant || ""} ${tx.description || ""}`)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right font-medium text-rose-300">
                      {Number(tx.debit || 0) > 0 ? money(tx.debit) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right font-medium text-emerald-300">
                      {Number(tx.credit || 0) > 0 ? money(tx.credit) : "—"}
                    </td>
                    {status === "live" && (
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(tx.id)}
                          className="rounded-lg border border-rose-400/20 px-2.5 py-1 text-xs text-rose-300 transition hover:bg-rose-500/15"
                        >
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {transactions.length === 0 && (
                  <tr>
                    <td
                      colSpan={status === "live" ? 6 : 5}
                      className="px-5 py-10 text-center text-sm text-slate-400"
                    >
                      No transactions match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}

export default SpendingAnalytics;
