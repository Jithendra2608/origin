import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildCategoryDistribution,
  buildLocalInsightsFromTransactions,
  fetchBudgets,
  fetchTransactions,
  getBudgetLimits,
  resetBudgetLimits,
  resetBudgetsDb,
  saveBudgetDb,
  saveBudgetLimits,
} from "../services/api.js";

const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

function BudgetTracker({ authUser, accountId }) {
  const [limits, setLimits] = useState(() => getBudgetLimits());
  const [transactions, setTransactions] = useState([]);
  const [agentWarnings, setAgentWarnings] = useState([]);
  const [isLive, setIsLive] = useState(false);

  const [editingCategory, setEditingCategory] = useState(null);
  const [draftLimit, setDraftLimit] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryLimit, setNewCategoryLimit] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  const loadData = useCallback(async () => {
    if (authUser?.id) {
      try {
        const bRes = await fetchBudgets(authUser.id);
        if (bRes?.limits && Object.keys(bRes.limits).length > 0) {
          setLimits(bRes.limits);
          saveBudgetLimits(bRes.limits);
        }
      } catch {
        // Fallback to localStorage limits if backend offline
      }
    }

    if (!accountId) {
      setTransactions([]);
      setAgentWarnings([]);
      setIsLive(false);
      return;
    }

    try {
      const res = await fetchTransactions(accountId);
      const txList = res?.transactions || [];
      setTransactions(txList);
      setIsLive(true);

      if (txList.length > 0) {
        const insights = buildLocalInsightsFromTransactions(accountId, txList);
        setAgentWarnings(insights?.financial_plan?.budget_overrun_warnings || []);
      } else {
        setAgentWarnings([]);
      }
    } catch {
      setTransactions([]);
      setAgentWarnings([]);
      setIsLive(false);
    }
  }, [accountId, authUser?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const spendMap = useMemo(() => {
    if (transactions.length > 0) {
      const dist = buildCategoryDistribution(transactions);
      return Object.fromEntries(dist.map((d) => [d.name, d.value]));
    }
    return {};
  }, [transactions]);

  const budgetRows = useMemo(() => {
    return Object.entries(limits).map(([name, limit]) => {
      const spent = Number(spendMap[name] || 0);
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      return { name, limit: Number(limit), spent, pct };
    });
  }, [limits, spendMap]);

  const totalLimit = budgetRows.reduce((s, r) => s + r.limit, 0);
  const totalSpent = budgetRows.reduce((s, r) => s + r.spent, 0);

  const handleSaveLimit = async (category) => {
    const val = Number(draftLimit);
    if (!Number.isFinite(val) || val <= 0) return;
    const next = { ...limits, [category]: Math.round(val) };
    setLimits(next);
    saveBudgetLimits(next);
    setEditingCategory(null);
    if (authUser?.id) {
      try {
        await saveBudgetDb(authUser.id, category, Math.round(val));
      } catch {
        // Ignore if offline
      }
    }
    setSavedNotice(`Updated ${category} monthly limit to ${money(val)}.`);
  };

  const handleAddCategory = async (event) => {
    event.preventDefault();
    const name = newCategoryName.trim();
    const val = Number(newCategoryLimit);
    if (!name || !Number.isFinite(val) || val <= 0) return;
    const next = { ...limits, [name]: Math.round(val) };
    setLimits(next);
    saveBudgetLimits(next);
    setNewCategoryName("");
    setNewCategoryLimit("");
    if (authUser?.id) {
      try {
        await saveBudgetDb(authUser.id, name, Math.round(val));
      } catch {
        // Ignore if offline
      }
    }
    setSavedNotice(`Added budget category "${name}" (${money(val)}).`);
  };

  const handleReset = async () => {
    let defaults = resetBudgetLimits();
    if (authUser?.id) {
      try {
        const res = await resetBudgetsDb(authUser.id);
        if (res?.limits) {
          defaults = res.limits;
          saveBudgetLimits(defaults);
        }
      } catch {
        // Ignore if offline
      }
    }
    setLimits(defaults);
    setSavedNotice("Reset all budget limits to defaults.");
  };

  return (
    <main className="min-h-screen bg-[#080F20] px-5 py-10 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sky-400">
              BUDGET INTELLIGENCE
            </p>
            <h1 className="mt-3 text-3xl font-bold">Budget Tracker</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Customize monthly spending limits per category. Spending is calculated directly from the active account&apos;s uploaded statements.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
          >
            Reset to Defaults
          </button>
        </div>

        {savedNotice && (
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            {savedNotice}
          </div>
        )}

        {agentWarnings.length > 0 && (
          <div className="space-y-2">
            {agentWarnings.map((w, i) => (
              <div
                key={i}
                className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
              >
                ⚠ Budget Alert: {w}
              </div>
            ))}
          </div>
        )}

        {/* Overall summary */}
        <div className="rounded-2xl border border-sky-400/20 bg-[#142B4D]/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-400">
                Total Monthly Budget Utilization (
                {isLive
                  ? `${transactions.length} transactions in active account`
                  : "No statements uploaded"}
                )
              </p>
              <h2 className="mt-2 text-3xl font-bold">
                {money(totalSpent)}{" "}
                <span className="text-base font-normal text-slate-400">
                  / {money(totalLimit)}
                </span>
              </h2>
            </div>
            <span className="rounded-full border border-sky-400/30 bg-sky-500/10 px-4 py-1.5 text-sm font-semibold text-sky-300">
              {totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0}% used
            </span>
          </div>
        </div>

        {/* Category cards */}
        <div className="grid gap-4 md:grid-cols-2">
          {budgetRows.map((row) => {
            const exceeded = row.spent > row.limit;
            const nearLimit = !exceeded && row.pct >= 80;
            const isEditing = editingCategory === row.name;

            return (
              <div
                key={row.name}
                className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">{row.name}</h3>
                  <span
                    className={`text-xs font-semibold ${
                      exceeded
                        ? "text-rose-400"
                        : nearLimit
                          ? "text-amber-300"
                          : "text-emerald-400"
                    }`}
                  >
                    {exceeded
                      ? "Limit exceeded"
                      : nearLimit
                        ? "Near limit"
                        : "Within budget"}
                  </span>
                </div>

                <div className="mt-4 flex items-end justify-between">
                  <p className="text-2xl font-bold">{money(row.spent)}</p>
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        value={draftLimit}
                        onChange={(e) => setDraftLimit(e.target.value)}
                        className="w-28 rounded-lg border border-sky-400/40 bg-[#080F20] px-2.5 py-1 text-xs text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveLimit(row.name)}
                        className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCategory(row.name);
                        setDraftLimit(String(row.limit));
                      }}
                      className="text-xs text-sky-300 hover:underline"
                    >
                      Limit {money(row.limit)} (Edit)
                    </button>
                  )}
                </div>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${Math.min(row.pct, 100)}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      exceeded
                        ? "bg-rose-500"
                        : nearLimit
                          ? "bg-amber-400"
                          : "bg-sky-400"
                    }`}
                  />
                </div>

                <div className="mt-3 flex justify-between text-xs text-slate-400">
                  <span>{row.pct}% used</span>
                  <span>
                    {row.limit - row.spent >= 0
                      ? `${money(row.limit - row.spent)} remaining`
                      : `${money(row.spent - row.limit)} over`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add new category */}
        <form
          onSubmit={handleAddCategory}
          className="rounded-2xl border border-white/10 bg-[#142B4D]/40 p-5"
        >
          <h3 className="text-sm font-semibold">Add Custom Budget Category</h3>
          <div className="mt-4 flex flex-wrap gap-3">
            <input
              type="text"
              required
              placeholder="Category name (e.g. Education)"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="flex-1 rounded-xl border border-white/10 bg-[#080F20] px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
            />
            <input
              type="number"
              required
              min="1"
              placeholder="Monthly limit (₹)"
              value={newCategoryLimit}
              onChange={(e) => setNewCategoryLimit(e.target.value)}
              className="w-48 rounded-xl border border-white/10 bg-[#080F20] px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500"
            >
              Add Category
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

export default BudgetTracker;
