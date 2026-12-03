import { useCallback, useEffect, useState } from "react";

import {
  AlertCircleIcon,
  CheckCircleIcon,
  InvestigationIcon,
} from "../components/Icons.jsx";
import {
  buildAgentPayloadFromTransactions,
  buildLocalInsightsFromTransactions,
  categorizeText,
  fetchTransactionSummary,
  fetchTransactions,
  runAgentInvestigation,
  saveReport,
  updateReportStatusDb,
} from "../services/api.js";

const STATUS_STORAGE_KEY = "orgin_investigation_statuses";

function loadSavedStatuses() {
  try {
    const raw = localStorage.getItem(STATUS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function mapFindingsToFeed(findings = [], savedStatuses = {}) {
  return findings.map((f) => ({
    id: f.transaction_id,
    merchant: f.merchant,
    category: categorizeText(f.merchant),
    amount: Number(f.amount || 0),
    date: f.is_recurring ? "Recurring" : "Flagged",
    risk: f.confidence_level || "Medium",
    reason: f.possible_explanation,
    evidence: Array.isArray(f.supporting_evidence)
      ? f.supporting_evidence
      : [String(f.supporting_evidence || "")],
    action: f.suggested_corrective_action,
    clarificationNeeded: Boolean(f.clarification_needed),
    clarificationQuestion: f.clarification_question || "",
    status: savedStatuses[f.transaction_id] || "Pending",
  }));
}

function InvestigationFeed({ authUser, accountId, onNavigate }) {
  const [investigations, setInvestigations] = useState([]);
  const [agentMeta, setAgentMeta] = useState(null);
  const [savedReportId, setSavedReportId] = useState(null);
  const [sourceMode, setSourceMode] = useState("idle");
  const [error, setError] = useState("");
  const [isRunningLive, setIsRunningLive] = useState(false);

  const [filter, setFilter] = useState("All");
  const [expandedId, setExpandedId] = useState(null);

  const loadCalculatedFindings = useCallback(async () => {
    if (!accountId) {
      setInvestigations([]);
      setAgentMeta(null);
      setSourceMode("no-account");
      setError("");
      return;
    }

    setSourceMode("loading");
    setError("");
    try {
      const [summaryRes, txRes] = await Promise.all([
        fetchTransactionSummary(accountId),
        fetchTransactions(accountId),
      ]);
      const transactions = txRes?.transactions || [];
      if (transactions.length === 0) {
        setInvestigations([]);
        setAgentMeta(null);
        setSourceMode("empty");
        return;
      }

      const calculated = buildLocalInsightsFromTransactions(
        accountId,
        transactions,
        summaryRes?.summary
      );
      const savedStatuses = loadSavedStatuses();
      setInvestigations(
        mapFindingsToFeed(
          calculated.investigation_report?.findings || [],
          savedStatuses
        )
      );
      setAgentMeta({
        financialPlan: calculated.financial_plan || null,
        monitoringReport: calculated.monitoring_report || null,
      });
      setSourceMode("calculated");
    } catch (err) {
      setInvestigations([]);
      setAgentMeta(null);
      setSourceMode("error");
      setError(
        err?.message ||
          "Could not load account transactions from backend (:3000)."
      );
    }
  }, [accountId]);

  useEffect(() => {
    loadCalculatedFindings();
  }, [loadCalculatedFindings]);

  const handleRunLiveInvestigation = async () => {
    if (!accountId || isRunningLive) return;
    setIsRunningLive(true);
    setError("");
    try {
      const [summaryRes, txRes] = await Promise.all([
        fetchTransactionSummary(accountId),
        fetchTransactions(accountId),
      ]);
      const transactions = txRes?.transactions || [];
      if (transactions.length === 0) {
        setError("No transactions found for this Account ID yet.");
        return;
      }
      const payload = buildAgentPayloadFromTransactions(
        accountId,
        transactions,
        summaryRes?.summary,
        txRes?.account?.userId
      );
      const liveData = await runAgentInvestigation(payload);
      const savedStatuses = loadSavedStatuses();
      const findings = liveData?.investigation_report?.findings || [];
      setInvestigations(mapFindingsToFeed(findings, savedStatuses));
      setAgentMeta({
        financialPlan: liveData?.financial_plan || null,
        monitoringReport: liveData?.monitoring_report || null,
      });
      setSourceMode("agent-live");
      if (authUser?.id) {
        saveReport(
          authUser.id,
          `AI Investigation (${summaryRes?.account?.bankName || "Account"})`,
          liveData
        )
          .then((r) => {
            if (r?.report?.id) setSavedReportId(r.report.id);
          })
          .catch(() => {});
      }
    } catch (err) {
      setError(err?.message || "Failed to run live investigation.");
    } finally {
      setIsRunningLive(false);
    }
  };

  const updateStatus = (id, newStatus) => {
    setInvestigations((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, status: newStatus } : item
      )
    );
    try {
      const saved = loadSavedStatuses();
      saved[id] = newStatus;
      localStorage.setItem(STATUS_STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage errors
    }
    if (savedReportId) {
      updateReportStatusDb(savedReportId, id, newStatus).catch(() => {});
    }
  };

  const getRiskColor = (risk) => {
    const styles = {
      High: "border-rose-400/20 bg-rose-500/10 text-rose-300",
      Medium: "border-amber-400/20 bg-amber-500/10 text-amber-300",
      Low: "border-emerald-400/20 bg-emerald-500/10 text-emerald-300",
    };

    return styles[risk] || styles.Low;
  };

  const getStatusColor = (status) => {
    const styles = {
      Pending: "text-amber-300",
      Reviewed: "text-emerald-300",
      Dismissed: "text-slate-400",
    };

    return styles[status] || "text-slate-400";
  };

  const pendingCount = investigations.filter(
    (item) => item.status === "Pending"
  ).length;

  const highRiskCount = investigations.filter(
    (item) => item.risk === "High"
  ).length;

  const reviewedCount = investigations.filter(
    (item) => item.status === "Reviewed"
  ).length;

  const filteredInvestigations =
    filter === "All"
      ? investigations
      : investigations.filter((item) => item.status === filter);

  return (
    <main className="min-h-screen bg-[#080F20] px-5 py-10 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-6xl">

        {/* Heading */}
        <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sky-400">
              FINANCIAL INVESTIGATION CENTER
            </p>

            <h1 className="mt-3 text-3xl font-bold">
              Investigation Feed
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400">
              Review unusual transaction patterns calculated from your uploaded
              bank statements, or run the LangGraph AI Agent for deep root-cause
              investigation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {accountId && investigations.length > 0 && (
              <button
                type="button"
                onClick={handleRunLiveInvestigation}
                disabled={isRunningLive}
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
              >
                {isRunningLive
                  ? "Running Live Investigation..."
                  : "Run Live Investigation on Account ✦"}
              </button>
            )}
            <button
              type="button"
              onClick={loadCalculatedFindings}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
            >
              Refresh Feed
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-amber-400/20 bg-amber-500/10 p-4 text-xs text-amber-200">
            {error}
          </div>
        )}

        {/* Empty / Onboarding state */}
        {(sourceMode === "no-account" || sourceMode === "empty") && (
          <div className="mb-8 rounded-2xl border border-sky-400/20 bg-[#142B4D]/50 p-10 text-center">
            <h2 className="text-lg font-semibold text-white">
              {sourceMode === "no-account"
                ? "Create an account or upload a bank statement first"
                : "No bank statements uploaded for this account yet"}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Once you upload a statement, unusual spikes and evidence will be calculated here automatically.
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("Upload Statements")}
                className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500"
              >
                Go to Upload Statements →
              </button>
            )}
          </div>
        )}

        {/* Summary cards */}
        <div className="mb-9 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
            <p className="text-sm text-slate-400">Pending reviews</p>
            <h2 className="mt-3 text-3xl font-bold text-amber-300">
              {pendingCount}
            </h2>
            <p className="mt-2 text-xs text-slate-500">
              Need your attention
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
            <p className="text-sm text-slate-400">High-confidence findings</p>
            <h2 className="mt-3 text-3xl font-bold text-rose-300">
              {highRiskCount}
            </h2>
            <p className="mt-2 text-xs text-slate-500">
              {sourceMode === "agent-live"
                ? "Live AI Agent investigation"
                : sourceMode === "calculated"
                  ? "Calculated from uploaded statement"
                  : "Waiting for statement"}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
            <p className="text-sm text-slate-400">Reviewed</p>
            <h2 className="mt-3 text-3xl font-bold text-emerald-300">
              {reviewedCount}
            </h2>
            <p className="mt-2 text-xs text-slate-500">
              Completed reviews
            </p>
          </div>
        </div>

        {/* Selected strategy summary */}
        {agentMeta?.financialPlan?.selected_strategy && (
          <div className="mb-8 rounded-2xl border border-sky-400/20 bg-[#142B4D]/45 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
              Active Planning Strategy
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-white">
                {agentMeta.financialPlan.selected_strategy.strategy_name}
              </h2>
              <span className="text-sm font-semibold text-emerald-300">
                Projected monthly savings: ₹
                {Number(
                  agentMeta.financialPlan.selected_strategy
                    .projected_monthly_savings || 0
                ).toLocaleString("en-IN")}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-300">
              {agentMeta.financialPlan.selection_reasoning}
            </p>
          </div>
        )}

        {/* Filter */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">
              Transaction investigations
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {filteredInvestigations.length} records displayed
            </p>
          </div>

          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="rounded-xl border border-white/10 bg-[#142B4D] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
          >
            <option value="All">All investigations</option>
            <option value="Pending">Pending</option>
            <option value="Reviewed">Reviewed</option>
            <option value="Dismissed">Dismissed</option>
          </select>
        </div>

        {/* Investigation cards */}
        <div className="space-y-5">
          {filteredInvestigations.map((item) => {
            const isExpanded = expandedId === item.id;

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-[#142B4D]/45 p-5 transition hover:border-sky-400/30 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/15">
                      <InvestigationIcon className="h-6 w-6 text-sky-400" />
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold">
                        {item.merchant}
                      </h3>

                      <p className="mt-1 text-xs text-slate-400">
                        {item.category} · {item.date}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${getRiskColor(item.risk)}`}
                  >
                    {item.risk} Confidence
                  </span>
                </div>

                <div className="mt-6">
                  <p className="text-xs text-slate-500">
                    Transaction amount
                  </p>

                  <h2 className="mt-1 text-3xl font-bold">
                    ₹{item.amount.toLocaleString("en-IN")}
                  </h2>
                </div>

                <div className="mt-6">
                  <p className="text-sm font-semibold text-slate-200">
                    Explanation
                  </p>

                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    {item.reason}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setExpandedId(isExpanded ? null : item.id)
                  }
                  className="mt-5 text-sm font-semibold text-sky-300 transition hover:text-sky-200"
                >
                  {isExpanded
                    ? "Hide investigation evidence ↑"
                    : "View investigation evidence →"}
                </button>

                {isExpanded && (
                  <div className="mt-4 rounded-xl border border-sky-400/15 bg-[#080F20]/70 p-5">
                    <div className="flex items-center gap-2">
                      <AlertCircleIcon className="h-5 w-5 text-sky-400" />
                      <h4 className="text-sm font-semibold text-sky-300">
                        Supporting evidence
                      </h4>
                    </div>

                    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-300">
                      {item.evidence.map((ev, idx) => (
                        <li key={idx}>{ev}</li>
                      ))}
                    </ul>

                    {item.action && (
                      <div className="mt-4 rounded-lg border border-emerald-400/20 bg-emerald-500/10 p-3 text-xs leading-5 text-emerald-200">
                        <span className="font-semibold">Suggested action: </span>
                        {item.action}
                      </div>
                    )}

                    {item.clarificationNeeded && item.clarificationQuestion && (
                      <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-500/10 p-3 text-xs leading-5 text-amber-200">
                        <span className="font-semibold">Clarification needed: </span>
                        {item.clarificationQuestion}
                      </div>
                    )}

                    <div className="mt-4 border-t border-white/10 pt-4">
                      <p className="text-xs text-slate-500">
                        Current investigation status
                      </p>

                      <p
                        className={`mt-1 text-sm font-semibold ${getStatusColor(item.status)}`}
                      >
                        {item.status}
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
                  <div>
                    <p className="text-xs text-slate-500">
                      Investigation status
                    </p>

                    <p
                      className={`mt-1 text-sm font-semibold ${getStatusColor(item.status)}`}
                    >
                      {item.status}
                    </p>
                  </div>

                  {item.status === "Pending" ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateStatus(item.id, "Reviewed")
                        }
                        className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                      >
                        <CheckCircleIcon className="h-4 w-4" />
                        Mark Reviewed
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateStatus(item.id, "Dismissed")
                        }
                        className="rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/10"
                      >
                        Dismiss
                      </button>
                    </div>
                  ) : (
                    <span className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-400">
                      Action completed
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {filteredInvestigations.length === 0 &&
            sourceMode !== "no-account" &&
            sourceMode !== "empty" && (
              <div className="rounded-2xl border border-white/10 bg-[#142B4D]/40 px-5 py-14 text-center">
                <CheckCircleIcon className="mx-auto h-10 w-10 text-emerald-400" />

                <h3 className="mt-4 font-semibold">
                  No investigations found
                </h3>

                <p className="mt-2 text-sm text-slate-400">
                  There are no records matching this filter.
                </p>
              </div>
            )}
        </div>

      </div>
    </main>
  );
}

export default InvestigationFeed;
