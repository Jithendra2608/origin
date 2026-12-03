
import { useCallback, useEffect, useState } from "react";

import Sidebar from "./components/Sidebar.jsx";
import Header from "./components/Header.jsx";

import Dashboard from "./pages/Dashboard.jsx";
import UploadStatements from "./pages/UploadStatements.jsx";
import SpendingAnalytics from "./pages/SpendingAnalytics.jsx";
import InvestigationFeed from "./pages/InvestigationFeed.jsx";
import BudgetTracker from "./pages/BudgetTracker.jsx";
import Settings from "./pages/Settings.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import {
  clearAuthUser,
  createAccount,
  fetchAccounts,
  getAuthUser,
  saveAuthUser,
} from "./services/api.js";

const ACCOUNT_STORAGE_KEY = "orgin_account_id";

function App() {
  const [authUser, setAuthUser] = useState(() => getAuthUser());
  const [activePage, setActivePage] = useState("Dashboard");
  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState(() => {
    try {
      return localStorage.getItem(ACCOUNT_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [dataRefreshKey, setDataRefreshKey] = useState(0);

  const handleAccountIdChange = useCallback((nextId) => {
    const trimmed = nextId.trim();
    setAccountId(trimmed);
    try {
      if (trimmed) {
        localStorage.setItem(ACCOUNT_STORAGE_KEY, trimmed);
      } else {
        localStorage.removeItem(ACCOUNT_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  }, []);

  const loadAccounts = useCallback(async () => {
    if (!authUser?.id) return;
    try {
      const res = await fetchAccounts(authUser.id);
      const list = res?.accounts || [];
      setAccounts(list);
      if (list.length > 0) {
        setAccountId((current) => {
          if (current && list.some((a) => a.id === current)) return current;
          const firstId = list[0].id;
          try {
            localStorage.setItem(ACCOUNT_STORAGE_KEY, firstId);
          } catch {
            // Ignore storage errors
          }
          return firstId;
        });
      } else {
        handleAccountIdChange("");
      }
    } catch {
      // Backend may be offline; ignore silently
    }
  }, [authUser?.id, handleAccountIdChange]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleAuthSuccess = (user, userAccounts = []) => {
    saveAuthUser(user);
    setAuthUser(user);
    setAccounts(userAccounts);
    if (userAccounts.length > 0) {
      handleAccountIdChange(userAccounts[0].id);
    } else {
      handleAccountIdChange("");
    }
    setActivePage("Dashboard");
    setDataRefreshKey((prev) => prev + 1);
  };

  const handleSignOut = () => {
    clearAuthUser();
    setAuthUser(null);
    setAccounts([]);
    handleAccountIdChange("");
    setActivePage("Dashboard");
  };

  const handleCreateAccount = async (payload) => {
    const res = await createAccount({
      ...payload,
      userId: authUser?.id,
    });
    if (res?.account?.id) {
      setAccounts((prev) => [res.account, ...prev]);
      handleAccountIdChange(res.account.id);
    }
    return res?.account;
  };

  const triggerDataRefresh = () => {
    setDataRefreshKey((prev) => prev + 1);
  };

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
  }, [activePage]);

  if (!authUser) {
    return <AuthPage onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="flex min-h-screen bg-[#080F20] text-white">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      <div className="min-w-0 flex-1">
        <Header
          activePage={activePage}
          authUser={authUser}
          accountId={accountId}
          accounts={accounts}
          onAccountIdChange={handleAccountIdChange}
          onCreateAccount={handleCreateAccount}
          onSignOut={handleSignOut}
          onNavigate={setActivePage}
        />

        {activePage === "Dashboard" && (
          <Dashboard
            key={`dashboard-${dataRefreshKey}`}
            authUser={authUser}
            accountId={accountId}
            onNavigate={setActivePage}
          />
        )}

        {activePage === "Upload Statements" && (
          <UploadStatements
            key="upload"
            authUser={authUser}
            accountId={accountId}
            accounts={accounts}
            onAccountIdChange={handleAccountIdChange}
            onCreateAccount={handleCreateAccount}
            onUploadSuccess={triggerDataRefresh}
            onNavigate={setActivePage}
          />
        )}

        {activePage === "Spending Analytics" && (
          <SpendingAnalytics
            key={`analytics-${dataRefreshKey}`}
            accountId={accountId}
            onDataChange={triggerDataRefresh}
          />
        )}

        {activePage === "Investigation Feed" && (
          <InvestigationFeed
            key={`investigations-${dataRefreshKey}`}
            authUser={authUser}
            accountId={accountId}
            onNavigate={setActivePage}
          />
        )}

        {activePage === "Budget Tracker" && (
          <BudgetTracker
            key={`budgets-${dataRefreshKey}`}
            authUser={authUser}
            accountId={accountId}
          />
        )}

        {activePage === "Settings" && (
          <Settings
            key="settings"
            authUser={authUser}
            accountId={accountId}
            accounts={accounts}
            onAccountIdChange={handleAccountIdChange}
            onSettingsChange={triggerDataRefresh}
            onSignOut={handleSignOut}
          />
        )}
      </div>
    </div>
  );
}

export default App;
