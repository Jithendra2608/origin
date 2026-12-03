
import { useEffect, useState } from "react";

import Sidebar from "./components/Sidebar.jsx";
import Header from "./components/Header.jsx";

import Dashboard from "./pages/Dashboard.jsx";
import UploadStatements from "./pages/UploadStatements.jsx";
import SpendingAnalytics from "./pages/SpendingAnalytics.jsx";
import InvestigationFeed from "./pages/InvestigationFeed.jsx";
import BudgetTracker from "./pages/BudgetTracker.jsx";
import Settings from "./pages/Settings.jsx";

const ACCOUNT_STORAGE_KEY = "orgin_account_id";

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [accountId, setAccountId] = useState(() => {
    try {
      return localStorage.getItem(ACCOUNT_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [dataRefreshKey, setDataRefreshKey] = useState(0);

  const handleAccountIdChange = (nextId) => {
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

  return (
    <div className="flex min-h-screen bg-[#080F20] text-white">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      <div className="min-w-0 flex-1">
        <Header
          activePage={activePage}
          accountId={accountId}
          onAccountIdChange={handleAccountIdChange}
          onNavigate={setActivePage}
        />

        {activePage === "Dashboard" && (
          <Dashboard
            key={`dashboard-${dataRefreshKey}`}
            accountId={accountId}
            onNavigate={setActivePage}
          />
        )}

        {activePage === "Upload Statements" && (
          <UploadStatements
            key="upload"
            accountId={accountId}
            onAccountIdChange={handleAccountIdChange}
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
            accountId={accountId}
          />
        )}

        {activePage === "Budget Tracker" && (
          <BudgetTracker
            key={`budgets-${dataRefreshKey}`}
            accountId={accountId}
          />
        )}

        {activePage === "Settings" && (
          <Settings
            key="settings"
            accountId={accountId}
            onAccountIdChange={handleAccountIdChange}
            onSettingsChange={triggerDataRefresh}
          />
        )}
      </div>
    </div>
  );
}

export default App;
