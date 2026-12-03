
import { useState } from "react";
import { BellIcon, SearchIcon } from "./Icons.jsx";

function Header({ activePage, accountId, onAccountIdChange }) {
  const [draftAccountId, setDraftAccountId] = useState(accountId || "");
  const [isEditingAccount, setIsEditingAccount] = useState(false);

  const pageDetails = {
    Dashboard: {
      title: "Financial Overview",
      subtitle: "Your financial intelligence at a glance",
    },
    "Upload Statements": {
      title: "Upload Statements",
      subtitle: "Import your financial data for analysis",
    },
    "Investigation Feed": {
      title: "Investigation Center",
      subtitle: "Explore unusual financial activity and evidence",
    },
  };

  const currentPage = pageDetails[activePage] || pageDetails.Dashboard;

  const saveAccountId = (event) => {
    event.preventDefault();
    onAccountIdChange?.(draftAccountId);
    setIsEditingAccount(false);
  };

  return (
    <header className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#0B1930] px-6 py-5 sm:px-8">
      <div>
        <h2 className="text-xl font-bold text-white">
          {currentPage.title}
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          {currentPage.subtitle}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {isEditingAccount ? (
          <form onSubmit={saveAccountId} className="flex items-center gap-2">
            <input
              type="text"
              value={draftAccountId}
              onChange={(event) => setDraftAccountId(event.target.value)}
              placeholder="Paste account UUID..."
              className="w-56 rounded-xl border border-sky-400/40 bg-[#080F20] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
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
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraftAccountId(accountId || "");
              setIsEditingAccount(true);
            }}
            className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left transition hover:border-sky-400/40 md:flex"
            title="Click to set or change your PostgreSQL Account ID"
          >
            <SearchIcon className="h-4 w-4 text-sky-400" />
            <span className="text-xs text-slate-300">
              {accountId
                ? `Account: ${accountId.slice(0, 8)}...`
                : "Set Account ID"}
            </span>
          </button>
        )}

        <button
          type="button"
          aria-label="Notifications"
          className="relative rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-300 transition hover:border-sky-400/40 hover:text-sky-300"
        >
          <BellIcon className="h-5 w-5" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-sky-400" />
        </button>

        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-sky-400/30 bg-blue-500/20 font-bold text-sky-300">
          S
        </div>
      </div>
    </header>
  );
}

export default Header;
