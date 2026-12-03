import { useState } from "react";
import {
  checkAgentHealth,
  fetchTransactionSummary,
  getUserSettings,
  resetBudgetLimits,
  saveUserSettings,
} from "../services/api.js";

function Settings({
  authUser,
  accountId,
  accounts = [],
  onAccountIdChange,
  onSettingsChange,
  onSignOut,
}) {
  const [settings, setSettings] = useState(() => getUserSettings());
  const [savedMessage, setSavedMessage] = useState("");
  const [healthStatus, setHealthStatus] = useState(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const handleSave = (event) => {
    event.preventDefault();
    saveUserSettings(settings);
    onSettingsChange?.(settings);
    setSavedMessage("Settings saved.");
  };

  const handleCheckServices = async () => {
    setCheckingHealth(true);
    let agentOk;
    let backendOk = false;
    let backendDetail = "No active account selected";

    try {
      const res = await checkAgentHealth();
      agentOk = res?.status === "ok";
    } catch {
      agentOk = false;
    }

    if (accountId) {
      try {
        const res = await fetchTransactionSummary(accountId);
        backendOk = Boolean(res?.account);
        backendDetail = res?.account?.bankName
          ? `Connected (${res.account.bankName})`
          : "Connected";
      } catch (err) {
        backendOk = false;
        backendDetail = err?.message || "Offline or Account not found";
      }
    }

    setHealthStatus({ agentOk, backendOk, backendDetail });
    setCheckingHealth(false);
  };

  const handleClearLocalData = () => {
    resetBudgetLimits();
    try {
      localStorage.removeItem("orgin_investigation_statuses");
    } catch {
      // Ignore storage errors
    }
    setSavedMessage("Cleared local budget overrides and investigation review statuses.");
  };

  return (
    <main className="min-h-screen bg-[#080F20] px-5 py-10 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sky-400">
            WORKSPACE CONFIGURATION
          </p>
          <h1 className="mt-3 text-3xl font-bold">Settings</h1>
          <p className="mt-2 text-sm text-slate-400">
            Manage your workspace profile, PostgreSQL Account ID, and service connections.
          </p>
        </div>

        {savedMessage && (
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            {savedMessage}
          </div>
        )}

        <form
          onSubmit={handleSave}
          className="space-y-6 rounded-2xl border border-white/10 bg-[#142B4D]/45 p-6"
        >
          <h2 className="text-lg font-semibold">Profile & Account</h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Display Name
              </label>
              <input
                type="text"
                value={settings.displayName}
                onChange={(e) =>
                  setSettings({ ...settings, displayName: e.target.value })
                }
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080F20] px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Currency
              </label>
              <select
                value={settings.currency}
                onChange={(e) =>
                  setSettings({ ...settings, currency: e.target.value })
                }
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080F20] px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Monthly Income Baseline (₹)
              </label>
              <input
                type="number"
                min="0"
                value={settings.monthlyIncome}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    monthlyIncome: Number(e.target.value || 0),
                  })
                }
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080F20] px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Active Bank Account
              </label>
              {accounts.length > 0 ? (
                <select
                  value={accountId}
                  onChange={(e) => onAccountIdChange?.(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080F20] px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.bankName} ({acc.accountType || acc.currency})
                    </option>
                  ))}
                </select>
              ) : (
                <p className="mt-2 rounded-xl border border-white/10 bg-[#080F20]/60 px-4 py-2.5 text-xs text-slate-400">
                  No bank accounts created yet — add one from the top bar or Upload Statements.
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Save Settings
          </button>
        </form>

        {/* Connection Diagnostics */}
        <div className="rounded-2xl border border-white/10 bg-[#142B4D]/45 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Service Connections</h2>
              <p className="mt-1 text-xs text-slate-400">
                Verify connectivity to Backend (:3000) and Agent Engine (:8000).
              </p>
            </div>
            <button
              type="button"
              onClick={handleCheckServices}
              disabled={checkingHealth}
              className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-50"
            >
              {checkingHealth ? "Checking..." : "Test Connections"}
            </button>
          </div>

          {healthStatus && (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#080F20]/70 p-4">
                <p className="text-xs text-slate-400">Agent Engine (:8000)</p>
                <p
                  className={`mt-1 text-sm font-semibold ${
                    healthStatus.agentOk ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {healthStatus.agentOk ? "Connected (Healthy)" : "Offline"}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#080F20]/70 p-4">
                <p className="text-xs text-slate-400">Node Backend (:3000)</p>
                <p
                  className={`mt-1 text-sm font-semibold ${
                    healthStatus.backendOk ? "text-emerald-300" : "text-amber-300"
                  }`}
                >
                  {healthStatus.backendDetail}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Local data reset & Sign Out */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#142B4D]/40 p-6">
          <div>
            <h3 className="text-sm font-semibold">Session & Local Cache</h3>
            <p className="mt-1 text-xs text-slate-400">
              {authUser?.name
                ? `Signed in as @${authUser.username || authUser.name}. `
                : ""}
              Reset cached limits/statuses or sign out to switch bank users.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleClearLocalData}
              className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
            >
              Reset Local Cache
            </button>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-xl border border-rose-400/30 bg-rose-600/20 px-5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-600/35"
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default Settings;
