import { useState } from "react";
import {
  checkAgentHealth,
  fetchTransactionSummary,
  getUserSettings,
  resetBudgetLimits,
  saveUserSettings,
} from "../services/api.js";

function Settings({ accountId, onAccountIdChange, onSettingsChange }) {
  const [settings, setSettings] = useState(() => getUserSettings());
  const [draftAccountId, setDraftAccountId] = useState(accountId || "");
  const [savedMessage, setSavedMessage] = useState("");
  const [healthStatus, setHealthStatus] = useState(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const handleSave = (event) => {
    event.preventDefault();
    saveUserSettings(settings);
    onAccountIdChange?.(draftAccountId);
    onSettingsChange?.(settings);
    setSavedMessage("Settings and Account ID saved.");
  };

  const handleCheckServices = async () => {
    setCheckingHealth(true);
    let agentOk;
    let backendOk = false;
    let backendDetail = "Set Account ID to test";

    try {
      const res = await checkAgentHealth();
      agentOk = res?.status === "ok";
    } catch {
      agentOk = false;
    }

    if (draftAccountId.trim()) {
      try {
        const res = await fetchTransactionSummary(draftAccountId.trim());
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
                PostgreSQL Account ID (UUID)
              </label>
              <input
                type="text"
                placeholder="e.g. 71a59444-5611-422a-9957-204b00a4ae3d"
                value={draftAccountId}
                onChange={(e) => setDraftAccountId(e.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080F20] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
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

        {/* Local data reset */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#142B4D]/40 p-6">
          <div>
            <h3 className="text-sm font-semibold">Reset Local Workspace Cache</h3>
            <p className="mt-1 text-xs text-slate-400">
              Clears custom budget overrides and saved investigation review statuses from this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClearLocalData}
            className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
          >
            Reset Local Cache
          </button>
        </div>
      </div>
    </main>
  );
}

export default Settings;
