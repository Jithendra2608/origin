import { useEffect, useState } from "react";
import { BellIcon, SearchIcon } from "./Icons.jsx";
import { fetchAgentDemo, getUserSettings } from "../services/api.js";

function Header({
  activePage,
  accountId,
  accounts = [],
  onAccountIdChange,
  onCreateAccount,
  onNavigate,
}) {
  const [draftAccountId, setDraftAccountId] = useState(accountId || "");
  const [isEditingAccount, setIsEditingAccount] = useState(false);
  const [newBankName, setNewBankName] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const userSettings = getUserSettings();
  const displayName = (userSettings.displayName || "Santhosh").trim();
  const avatarLetter = displayName.charAt(0).toUpperCase() || "S";

  useEffect(() => {
    let active = true;
    fetchAgentDemo()
      .then((data) => {
        if (!active) return;
        const items = [];
        const warnings = data?.financial_plan?.budget_overrun_warnings || [];
        warnings.forEach((w, idx) => {
          items.push({ id: `warn-${idx}`, type: "Budget", text: w });
        });
        const findings = data?.investigation_report?.findings || [];
        findings.forEach((f) => {
          items.push({
            id: `find-${f.transaction_id}`,
            type: "Investigation",
            text: `${f.merchant} (₹${Number(f.amount || 0).toLocaleString("en-IN")}): ${f.possible_explanation}`,
          });
        });
        setNotifications(items);
      })
      .catch(() => {
        if (!active) return;
        setNotifications([
          {
            id: "offline-1",
            type: "System",
            text: "Connect Agent Engine (:8000) to receive live AI investigation & budget alerts.",
          },
        ]);
      });

    return () => {
      active = false;
    };
  }, [activePage]);

  const pageDetails = {
    Dashboard: {
      title: "Financial Overview",
      subtitle: "Your financial intelligence at a glance",
    },
    "Upload Statements": {
      title: "Upload Statements",
      subtitle: "Import your financial data for analysis",
    },
    "Spending Analytics": {
      title: "Spending Analytics",
      subtitle: "Filter transactions and explore category spending",
    },
    "Investigation Feed": {
      title: "Investigation Center",
      subtitle: "Explore unusual financial activity and evidence",
    },
    "Budget Tracker": {
      title: "Budget Tracker",
      subtitle: "Manage category spending limits and overrun alerts",
    },
    Settings: {
      title: "Workspace Settings",
      subtitle: "Configure your profile, Account ID, and connections",
    },
  };

  const currentPage = pageDetails[activePage] || pageDetails.Dashboard;

  const saveAccountId = (event) => {
    event.preventDefault();
    onAccountIdChange?.(draftAccountId);
    setIsEditingAccount(false);
  };

  const handleQuickCreate = async (event) => {
    event.preventDefault();
    if (!newBankName.trim() || !onCreateAccount || isCreating) return;
    setIsCreating(true);
    try {
      await onCreateAccount({ bankName: newBankName.trim() });
      setNewBankName("");
      setIsEditingAccount(false);
    } catch {
      // Handled by caller/banner if offline
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <header className="relative z-30 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#0B1930] px-6 py-5 sm:px-8">
      <div>
        <h2 className="text-xl font-bold text-white">
          {currentPage.title}
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          {currentPage.subtitle}
        </p>
      </div>

      <div className="relative flex flex-wrap items-center gap-3">
        {isEditingAccount ? (
          <div className="flex flex-wrap items-center gap-2">
            {onCreateAccount && (
              <form onSubmit={handleQuickCreate} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newBankName}
                  onChange={(e) => setNewBankName(e.target.value)}
                  placeholder="New bank name (e.g. HDFC)"
                  className="w-44 rounded-xl border border-emerald-400/40 bg-[#080F20] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  disabled={isCreating}
                  className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  {isCreating ? "..." : "+ Create"}
                </button>
              </form>
            )}
            <form onSubmit={saveAccountId} className="flex items-center gap-1.5">
              <input
                type="text"
                value={draftAccountId}
                onChange={(event) => setDraftAccountId(event.target.value)}
                placeholder="Or paste account UUID..."
                className="w-44 rounded-xl border border-sky-400/40 bg-[#080F20] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftAccountId(accountId || "");
                  setIsEditingAccount(false);
                }}
                className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:bg-white/5"
              >
                Cancel
              </button>
            </form>
          </div>
        ) : (
          <div className="hidden items-center gap-2 md:flex">
            {accounts.length > 0 && (
              <select
                value={accountId}
                onChange={(e) => onAccountIdChange?.(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#080F20] px-3 py-2 text-xs text-slate-200 outline-none focus:border-sky-400"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.bankName} ({acc.accountType || acc.currency})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => {
                setDraftAccountId(accountId || "");
                setIsEditingAccount(true);
              }}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left transition hover:border-sky-400/40"
              title="Create a new account or paste an Account ID UUID"
            >
              <SearchIcon className="h-4 w-4 text-sky-400" />
              <span className="text-xs text-slate-300">
                {accounts.length > 0
                  ? "+ Account"
                  : accountId
                    ? `Account: ${accountId.slice(0, 8)}...`
                    : "Set / Create Account"}
              </span>
            </button>
          </div>
        )}

        {/* Notifications Bell */}
        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => {
              setShowNotifications((prev) => !prev);
              setShowProfileMenu(false);
            }}
            className="relative rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-300 transition hover:border-sky-400/40 hover:text-sky-300"
          >
            <BellIcon className="h-5 w-5" />
            {notifications.length > 0 && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-sky-400" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-white/15 bg-[#0B1930] p-4 shadow-2xl shadow-black/50">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                  Notifications ({notifications.length})
                </p>
                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Close
                </button>
              </div>
              <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-white/10 bg-[#080F20]/80 p-3 text-xs leading-5 text-slate-300"
                  >
                    <span className="font-semibold text-sky-300">
                      [{n.type}]{" "}
                    </span>
                    {n.text}
                  </div>
                ))}
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifications(false);
                    onNavigate("Investigation Feed");
                  }}
                  className="mt-3 w-full rounded-xl bg-blue-600 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
                >
                  Open Investigation Feed →
                </button>
              )}
            </div>
          )}
        </div>

        {/* Profile Avatar */}
        <div className="relative">
          <button
            type="button"
            aria-label="Profile menu"
            onClick={() => {
              setShowProfileMenu((prev) => !prev);
              setShowNotifications(false);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-sky-400/30 bg-blue-500/20 font-bold text-sky-300 transition hover:border-sky-400 hover:bg-blue-500/30"
          >
            {avatarLetter}
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-white/15 bg-[#0B1930] p-4 shadow-2xl shadow-black/50">
              <p className="text-sm font-semibold text-white">{displayName}</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Currency: {userSettings.currency || "INR"}
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-500">
                {accountId ? `Account: ${accountId}` : "No Account ID set"}
              </p>
              <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
                {onNavigate && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onNavigate("Budget Tracker");
                      }}
                      className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-300 transition hover:bg-white/5 hover:text-white"
                    >
                      Budget Tracker
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onNavigate("Settings");
                      }}
                      className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-300 transition hover:bg-white/5 hover:text-white"
                    >
                      Workspace Settings
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
