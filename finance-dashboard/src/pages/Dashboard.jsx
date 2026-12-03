import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import {
  buildAgentPayloadFromTransactions,
  buildCategoryDistribution,
  buildLocalInsightsFromTransactions,
  buildMonthlyChartData,
  categorizeText,
  fetchBudgets,
  fetchTransactionSummary,
  fetchTransactions,
  getBudgetLimits,
  runAgentInvestigation,
  saveBudgetLimits,
  saveReport,
} from "../services/api.js";

const chartColors = [
  "#38BDF8",
  "#2563EB",
  "#14B8A6",
  "#F59E0B",
  "#F472B6",
  "#A78BFA",
  "#34D399",
];

const sections = [
  { id: "overview", label: "Overview" },
  { id: "analytics", label: "Analytics" },
  { id: "investigations", label: "Investigations" },
  { id: "budgets", label: "Budgets" },
  { id: "recommendations", label: "Recommendations" },
];

const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="mb-8">
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-sky-400">
        {eyebrow}
      </p>
      <h2 className="text-2xl font-bold text-white sm:text-3xl">
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
        {description}
      </p>
    </div>
  );
}

function StatCard({ label, value, change, icon, accent }) {
  return (
    <motion.div
      whileHover={{ y: -5 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl border border-white/10 bg-[#142B4D]/60 p-5 shadow-lg shadow-black/10"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-400">{label}</span>
        <span className={`text-xl ${accent}`}>{icon}</span>
      </div>
      <h3 className="mt-4 text-2xl font-bold text-white">{value}</h3>
      <p className="mt-2 text-xs text-slate-400">{change}</p>
    </motion.div>
  );
}

function Dashboard({ authUser, accountId, onNavigate }) {
  const [selectedPeriod, setSelectedPeriod] = useState("6 months");
  const [selectedInvestigation, setSelectedInvestigation] = useState(null);
  const [showAllRecommendations, setShowAllRecommendations] = useState(false);

  const [summaryData, setSummaryData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [accountUserId, setAccountUserId] = useState(null);
  const [agentData, setAgentData] = useState(null);

  const [backendStatus, setBackendStatus] = useState("idle");
  const [backendError, setBackendError] = useState("");
  const [agentStatus, setAgentStatus] = useState("idle");
  const [agentError, setAgentError] = useState("");
  const [isRunningLiveAgent, setIsRunningLiveAgent] = useState(false);

  const [activeSection, setActiveSection] = useState("overview");

  const loadDashboardData = useCallback(async () => {
    if (!accountId) {
      setSummaryData(null);
      setTransactions([]);

      setAgentData(null);

      setAccountUserId(null);

      setBackendStatus("no-account");
      setAgentStatus("idle");
      setBackendError("");
      setAgentError("");
      return;
    }

    setBackendStatus("loading");
    setBackendError("");
    setAgentError("");

    try {
      if (authUser?.id) {
        fetchBudgets(authUser.id)
          .then((bRes) => {
            if (bRes?.limits && Object.keys(bRes.limits).length > 0) {
              saveBudgetLimits(bRes.limits);
            }
          })
          .catch(() => {});
      }

      const [summaryRes, txRes] = await Promise.all([
        fetchTransactionSummary(accountId),
        fetchTransactions(accountId),
      ]);
      const txList = txRes?.transactions || [];
      setSummaryData(summaryRes);

      setTransactions(txList);

      setTransactions(txRes?.transactions || []);
      setAccountUserId(txRes?.account?.userId || null);

      setBackendStatus("connected");

      if (txList.length > 0) {
        // Immediately compute real insights from uploaded bank statement
        const calculated = buildLocalInsightsFromTransactions(
          accountId,
          txList,
          summaryRes?.summary
        );
        setAgentData(calculated);
        setAgentStatus("calculated");
      } else {
        setAgentData(null);
        setAgentStatus("empty");
      }
    } catch (err) {
      setSummaryData(null);
      setTransactions([]);

      setAgentData(null);

      setAccountUserId(null);

      setBackendStatus("error");
      setAgentStatus("idle");
      setBackendError(err?.message || "Could not connect to backend");
    }
  }, [accountId, authUser?.id]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleRunLiveAgent = async () => {
    if (!transactions.length || isRunningLiveAgent) return;

    setIsRunningLiveAgent(true);
    setAgentError("");
    try {
      const payload = buildAgentPayloadFromTransactions(
        accountId,
        transactions,
        summaryData?.summary,
        accountUserId
      );
      const liveResult = await runAgentInvestigation(payload);
      setAgentData(liveResult);
      setAgentStatus("live");
      if (authUser?.id) {
        saveReport(
          authUser.id,
          `AI Investigation (${summaryData?.account?.bankName || "Account"})`,
          liveResult
        ).catch(() => {});
      }
    } catch (err) {
      setAgentError(err?.message || "Live agent investigation failed");
    } finally {
      setIsRunningLiveAgent(false);
    }
  };

  useEffect(() => {
    const sectionElements = sections
      .map((section) => document.getElementById(section.id))
      .filter(Boolean);

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleSections = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top
          );

        if (visibleSections.length > 0) {
          setActiveSection(visibleSections[0].target.id);
        }
      },
      {
        rootMargin: "-20% 0px -65% 0px",
        threshold: 0,
      }
    );

    sectionElements.forEach((section) => observer.observe(section));

    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const hasBackendData =
    backendStatus === "connected" && Boolean(summaryData?.summary);
  const hasTransactions = transactions.length > 0;

  const totalIncome = hasBackendData
    ? Number(summaryData.summary.totalReceived || 0)
    : 0;
  const totalExpenses = hasBackendData
    ? Number(summaryData.summary.totalSpent || 0)
    : 0;
  const remainingBalance = hasBackendData
    ? Number(summaryData.summary.netCashFlow || 0)
    : 0;
  const projectedSavings =
    agentData?.financial_plan?.selected_strategy?.projected_monthly_savings ?? 0;

  const monthlyData = useMemo(() => {
    if (transactions.length > 0) {
      return buildMonthlyChartData(transactions, selectedPeriod);
    }
    return [];
  }, [transactions, selectedPeriod]);

  const categoryData = useMemo(() => {
    if (transactions.length > 0) {
      return buildCategoryDistribution(transactions);
    }
    return [];
  }, [transactions]);

  const investigations = useMemo(() => {
    const findings = agentData?.investigation_report?.findings;
    if (Array.isArray(findings) && findings.length > 0) {
      return findings.map((f) => ({
        id: f.transaction_id,
        title: `${f.merchant} — ${f.is_recurring ? "Recurring" : "Flagged"}`,
        description: f.possible_explanation,
        amount: f.amount,
        category: categorizeText(f.merchant),
        confidence: f.confidence_level,
        severity: f.confidence_level,
        evidence: f.supporting_evidence || [],
        action: f.suggested_corrective_action,
        isRecurring: f.is_recurring,
      }));
    }
    return [];
  }, [agentData]);

  const budgets = useMemo(() => {
    const activeLimits = getBudgetLimits();
    const dist = buildCategoryDistribution(transactions);
    const distMap = new Map(dist.map((item) => [item.name, item.value]));
    return Object.entries(activeLimits).map(([name, limit]) => ({
      name,
      spent: distMap.get(name) || 0,
      limit,
    }));
  }, [transactions]);

  const recommendations = useMemo(() => {
    const plan = agentData?.financial_plan;
    const monitoring = agentData?.monitoring_report;
    const items = [];

    if (plan?.selected_strategy) {
      items.push({
        number: "01",
        title: `Selected Strategy: ${plan.selected_strategy.strategy_name}`,
        description:
          plan.selection_reasoning ||
          plan.selected_strategy.specific_actions?.join(" • "),
        impact: `Projected saving: ${money(
          plan.selected_strategy.projected_monthly_savings
        )}`,
      });
    }

    if (Array.isArray(plan?.simulated_scenarios)) {
      plan.simulated_scenarios.forEach((scenario) => {
        if (scenario.strategy_name === plan?.selected_strategy?.strategy_name) {
          return;
        }
        items.push({
          number: String(items.length + 1).padStart(2, "0"),
          title: `${scenario.strategy_name} (Practicality ${scenario.practicality_score}/10)`,
          description: scenario.specific_actions?.join(" • ") || "",
          impact: `Projected saving: ${money(
            scenario.projected_monthly_savings
          )}`,
        });
      });
    }

    if (Array.isArray(monitoring?.adapted_recommendations)) {
      monitoring.adapted_recommendations.forEach((rec) => {
        items.push({
          number: String(items.length + 1).padStart(2, "0"),
          title: `Monitoring (${monitoring.compliance_status})`,
          description: rec,
          impact: `Actual saving: ${money(monitoring.estimated_actual_savings)}`,
        });
      });
    }

    return items;
  }, [agentData]);

  const displayedRecommendations = showAllRecommendations
    ? recommendations
    : recommendations.slice(0, 2);

  const incomeRatio =
    totalIncome > 0
      ? Math.min(100, Math.max(0, Math.round((remainingBalance / totalIncome) * 100)))
      : 0;

  return (
    <main className="min-h-screen bg-[#080F20] text-white">
      {/* Dashboard navigation */}
      <div className="sticky top-0 z-20 border-b border-white/10 bg-[#080F20]/90 px-5 py-4 backdrop-blur-xl sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
              ORGIN / FINANCIAL INTELLIGENCE
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="text-lg font-bold">Your Financial Space</h1>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  backendStatus === "connected"
                    ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-400/30 bg-amber-500/10 text-amber-300"
                }`}
              >
                {backendStatus === "connected"
                  ? `Account: ${summaryData?.account?.bankName || "Connected"} (${transactions.length} tx)`
                  : backendStatus === "no-account"
                    ? "No Account Selected"
                    : backendStatus === "loading"
                      ? "Loading..."
                      : "Backend Offline"}
              </span>
              {hasTransactions && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    agentStatus === "live"
                      ? "border-sky-400/30 bg-sky-500/10 text-sky-300"
                      : "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                  }`}
                >
                  {agentStatus === "live"
                    ? "AI Agent: Live Gemini"
                    : "Calculated from Statement"}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sections.map((section) => {
              const isActive = activeSection === section.id;

              return (
                <button
                  key={section.id}
                  onClick={() => scrollToSection(section.id)}
                  className={`rounded-full border px-3 py-2 text-xs font-medium transition-all duration-300 ${
                    isActive
                      ? "border-sky-400 bg-blue-600 text-white shadow-lg shadow-blue-500/20"
                      : "border-white/10 text-slate-400 hover:border-sky-400/50 hover:bg-blue-500/10 hover:text-sky-300"
                  }`}
                >
                  {section.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1500px] space-y-24 px-5 py-10 sm:px-8 lg:px-10">

        {/* Onboarding / Empty State when no account or no statements uploaded yet */}
        {(!accountId || !hasTransactions || backendError || agentError) && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-400/25 bg-[#142B4D]/60 px-6 py-5 text-sm">
            <div>
              {!accountId && (
                <>
                  <p className="font-semibold text-white">
                    Create an account or upload your bank statement to get started
                  </p>
                  <p className="mt-1 text-xs text-slate-300">
                    Click &ldquo;Set / Create Account&rdquo; in the top header, or go to Upload Statements to create an account and import your CSV, Excel, or PDF statement.
                  </p>
                </>
              )}
              {accountId && !hasTransactions && !backendError && (
                <>
                  <p className="font-semibold text-white">
                    Account connected — upload a bank statement to see calculated insights
                  </p>
                  <p className="mt-1 text-xs text-slate-300">
                    Your account currently has 0 transactions. Upload a statement to calculate income, expenses, charts, budgets, and unusual activity.
                  </p>
                </>
              )}
              {backendError && (
                <p className="text-xs text-amber-200">Backend notice: {backendError}</p>
              )}
              {agentError && (
                <p className="mt-1 text-xs text-amber-200">Agent notice: {agentError}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate("Upload Statements")}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
                >
                  Upload Bank Statement →
                </button>
              )}
              <button
                type="button"
                onClick={loadDashboardData}
                className="rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                Refresh
              </button>
            </div>
          </div>
        )}

        {/* 1. OVERVIEW */}
        <motion.section
          id="overview"
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="scroll-mt-28"
        >
          <div className="mb-10 grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-center">
            <div>
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.25em] text-sky-400">
                Welcome to ORGIN
              </p>
              <h2 className="max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">
                Understand your money.
                <span className="block text-sky-400">
                  Take control of your future.
                </span>
              </h2>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-400">
                Your personal finance investigation dashboard brings
                spending patterns, unusual transactions, budgets, and
                multi-agent AI insights together in one place.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                {hasTransactions ? (
                  <>
                    <button
                      onClick={() => scrollToSection("investigations")}
                      className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500"
                    >
                      Explore investigations →
                    </button>
                    <button
                      type="button"
                      onClick={handleRunLiveAgent}
                      disabled={isRunningLiveAgent}
                      className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-6 py-3 text-sm font-semibold text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-50"
                    >
                      {isRunningLiveAgent
                        ? "Running AI Agents..."
                        : "Run Live AI Investigation ✦"}
                    </button>
                  </>
                ) : (
                  onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate("Upload Statements")}
                      className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500"
                    >
                      {accountId
                        ? "Upload Bank Statement →"
                        : "Create Account / Upload Statement →"}
                    </button>
                  )
                )}
              </div>
            </div>

            <motion.div
              whileHover={{ scale: 1.02 }}
              className="relative overflow-hidden rounded-3xl border border-sky-400/20 bg-gradient-to-br from-[#142B4D] to-[#0B1930] p-7"
            >
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-blue-500/20 blur-3xl" />
              <p className="relative text-sm text-slate-400">
                Net Cash Flow
              </p>
              <h3 className="relative mt-3 text-4xl font-bold">
                {money(remainingBalance)}
              </h3>
              <p className="relative mt-3 text-sm text-sky-300">
                {hasTransactions
                  ? `${summaryData.summary.totalTransactions} transactions analyzed`
                  : "Upload a bank statement to calculate"}
              </p>
              <div className="relative mt-8 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${incomeRatio}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 to-sky-400 transition-all duration-500"
                />
              </div>
              <div className="relative mt-3 flex justify-between text-xs text-slate-400">
                <span>Income {money(totalIncome)}</span>
                <span>Expenses {money(totalExpenses)}</span>
              </div>
            </motion.div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Income"
              value={money(totalIncome)}
              change={
                hasTransactions ? "Calculated from statements" : "No statements yet"
              }
              icon="↗"
              accent="text-emerald-400"
            />
            <StatCard
              label="Total Expenses"
              value={money(totalExpenses)}
              change={
                hasTransactions ? "Calculated from statements" : "No statements yet"
              }
              icon="↘"
              accent="text-rose-400"
            />
            <StatCard
              label="Net Cash Flow"
              value={money(remainingBalance)}
              change="Income minus expenses"
              icon="◈"
              accent="text-sky-400"
            />
            <StatCard
              label="Projected Savings"
              value={money(projectedSavings)}
              change={
                agentData?.financial_plan?.selected_strategy?.strategy_name ||
                "Upload statement to project"
              }
              icon="✦"
              accent="text-amber-400"
            />
          </div>
        </motion.section>

        {/* 2. ANALYTICS */}
        <section id="analytics" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Financial patterns"
            title="Spending Analytics"
            description="Explore how your income and expenses change over time and understand where your money goes."
          />

          {hasTransactions ? (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-slate-400">Income vs expenses</p>
                <select
                  value={selectedPeriod}
                  onChange={(event) => setSelectedPeriod(event.target.value)}
                  className="rounded-xl border border-white/10 bg-[#142B4D] px-4 py-2 text-sm text-white outline-none focus:border-sky-400"
                >
                  <option>6 months</option>
                  <option>Monthly</option>
                  <option>Yearly</option>
                </select>
              </div>

              <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
                <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
                  <h3 className="mb-6 font-semibold">Income and expenses</h3>
                  <div className="h-[320px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyData}>
                        <CartesianGrid stroke="#ffffff12" vertical={false} />
                        <XAxis
                          dataKey="month"
                          stroke="#94A3B8"
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="#94A3B8"
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(value) => `₹${Math.round(value / 1000)}k`}
                        />
                        <Tooltip
                          contentStyle={{
                            background: "#142B4D",
                            border: "1px solid #334155",
                            borderRadius: "12px",
                            color: "#fff",
                          }}
                          formatter={(value) => money(value)}
                        />
                        <Legend />
                        <Bar
                          dataKey="income"
                          name="Income"
                          fill="#38BDF8"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="expenses"
                          name="Expenses"
                          fill="#2563EB"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
                  <h3 className="font-semibold">Expense distribution</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Spending by category
                  </p>
                  <div className="h-[320px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="45%"
                          innerRadius={65}
                          outerRadius={105}
                          paddingAngle={4}
                        >
                          {categoryData.map((entry, index) => (
                            <Cell
                              key={entry.name}
                              fill={chartColors[index % chartColors.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => money(value)}
                          contentStyle={{
                            background: "#142B4D",
                            border: "1px solid #334155",
                            borderRadius: "12px",
                            color: "#fff",
                          }}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.5fr]">
                <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
                  <h3 className="font-semibold">Top Merchants</h3>
                  <div className="mt-4 space-y-3">
                    {(summaryData?.topMerchants || []).length > 0 ? (
                      summaryData.topMerchants.map((m) => (
                        <div
                          key={m.merchant}
                          className="flex items-center justify-between rounded-xl border border-white/5 bg-[#080F20]/50 px-4 py-3 text-sm"
                        >
                          <span className="font-medium text-slate-200">
                            {m.merchant}
                          </span>
                          <span className="font-semibold text-sky-300">
                            {money(m.totalSpent)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400">
                        No merchant spend summary available yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-5">
                  <h3 className="font-semibold">Recent Transactions</h3>
                  <div className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-1">
                    {transactions.slice(0, 8).map((tx) => {
                      const debit = Number(tx.debit || 0);
                      const credit = Number(tx.credit || 0);
                      return (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-4 rounded-xl border border-white/5 bg-[#080F20]/50 px-4 py-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-white">
                              {tx.merchant || tx.description}
                            </p>
                            <p className="text-xs text-slate-400">
                              {String(tx.date || "").slice(0, 10)} ·{" "}
                              {categorizeText(`${tx.merchant || ""} ${tx.description || ""}`)}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 font-semibold ${
                              credit > 0 ? "text-emerald-400" : "text-rose-300"
                            }`}
                          >
                            {credit > 0 ? `+${money(credit)}` : `-${money(debit)}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#142B4D]/40 p-10 text-center">
              <p className="text-sm text-slate-300">
                Upload a bank statement to generate your monthly Income vs. Expenses and Category charts.
              </p>
            </div>
          )}
        </section>

        {/* 3. INVESTIGATIONS */}
        <section id="investigations" className="scroll-mt-28">
          <SectionHeading
            eyebrow="AI investigation center"
            title="Unusual Activity"
            description="Unusual transactions detected from your uploaded bank statements. Click 'Run Live AI Investigation' for deep Gemini root-cause reasoning."
          />

          {investigations.length > 0 ? (
            <>
              <div className="grid gap-4 lg:grid-cols-3">
                {investigations.map((item, index) => (
                  <motion.button
                    key={item.id || item.title}
                    onClick={() =>
                      setSelectedInvestigation(
                        selectedInvestigation === index ? null : index
                      )
                    }
                    whileHover={{ y: -5 }}
                    className={`rounded-2xl border p-5 text-left transition ${
                      selectedInvestigation === index
                        ? "border-sky-400 bg-blue-500/10"
                        : "border-white/10 bg-[#142B4D]/50 hover:border-sky-400/50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-rose-500/10 px-3 py-1 text-xs text-rose-300">
                        {item.severity} confidence
                      </span>
                      <span className="text-sky-400">↗</span>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-400">
                      {item.description}
                    </p>
                    <div className="mt-6 flex items-end justify-between">
                      <div>
                        <p className="text-xs text-slate-500">Amount</p>
                        <p className="mt-1 text-xl font-bold">{money(item.amount)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Category</p>
                        <p className="mt-1 font-semibold text-sky-300">
                          {item.category}
                        </p>
                      </div>
                    </div>
                    <p className="mt-5 text-xs text-sky-300">
                      {selectedInvestigation === index
                        ? "Hide details ↑"
                        : "View investigation details →"}
                    </p>
                  </motion.button>
                ))}
              </div>

              {selectedInvestigation !== null && investigations[selectedInvestigation] && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-5 rounded-2xl border border-sky-400/20 bg-[#142B4D]/70 p-6"
                >
                  <h3 className="text-lg font-semibold text-sky-300">
                    Investigation details
                  </h3>
                  <p className="mt-3 text-sm text-slate-300">
                    {investigations[selectedInvestigation].description}
                  </p>

                  {investigations[selectedInvestigation].evidence?.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Supporting Evidence
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
                        {investigations[selectedInvestigation].evidence.map((ev, i) => (
                          <li key={i}>{ev}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {investigations[selectedInvestigation].action && (
                    <div className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                      <span className="font-semibold">Recommended action: </span>
                      {investigations[selectedInvestigation].action}
                    </div>
                  )}
                </motion.div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#142B4D]/40 p-10 text-center">
              <p className="text-sm text-slate-300">
                No unusual activity yet — upload a bank statement to automatically detect spending spikes.
              </p>
            </div>
          )}
        </section>

        {/* 4. BUDGETS */}
        <section id="budgets" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Budget intelligence"
            title="Your Budget Tracker"
            description="Compare category spending from your uploaded statements against your configured limits."
          />

          {agentData?.financial_plan?.budget_overrun_warnings?.length > 0 && (
            <div className="mb-6 space-y-2">
              {agentData.financial_plan.budget_overrun_warnings.map((warning, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
                >
                  ⚠ {warning}
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {budgets.map((budget, index) => {
              const percentage = Math.round(
                (budget.spent / budget.limit) * 100
              );
              const exceeded = budget.spent > budget.limit;

              return (
                <motion.div
                  key={budget.name}
                  whileHover={{ y: -3 }}
                  className="rounded-2xl border border-white/10 bg-[#142B4D]/50 p-6"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">{budget.name}</h3>
                    <span
                      className={`text-xs ${
                        exceeded ? "text-rose-400" : "text-emerald-400"
                      }`}
                    >
                      {exceeded ? "Limit exceeded" : "Within budget"}
                    </span>
                  </div>
                  <div className="mt-5 flex items-end justify-between">
                    <p className="text-2xl font-bold">
                      {money(budget.spent)}
                    </p>
                    <p className="text-xs text-slate-400">
                      Limit {money(budget.limit)}
                    </p>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{
                        width: `${Math.min(percentage, 100)}%`,
                      }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.8, delay: index * 0.1 }}
                      className={`h-full rounded-full ${
                        exceeded ? "bg-rose-500" : "bg-sky-400"
                      }`}
                    />
                  </div>
                  <p className="mt-3 text-xs text-slate-400">
                    {percentage}% of budget used
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* 5. RECOMMENDATIONS */}
        <section id="recommendations" className="scroll-mt-28">
          <SectionHeading
            eyebrow="Smart financial insights"
            title="AI Recommendations & Monitoring"
            description="Saving strategies calculated from your uploaded statements and refined by the ORGIN Agentic Engine."
          />

          {agentData?.monitoring_report && (
            <div className="mb-6 rounded-2xl border border-sky-400/20 bg-[#142B4D]/60 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-sky-400">
                    Monitoring Agent Report
                  </p>
                  <h3 className="mt-1 text-base font-semibold">
                    Strategy: {agentData.monitoring_report.strategy_evaluated}
                  </h3>
                </div>
                <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                  {agentData.monitoring_report.compliance_status} ·{" "}
                  {agentData.monitoring_report.decision}
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                {agentData.monitoring_report.observed_behavior_summary}
              </p>
            </div>
          )}

          {recommendations.length > 0 ? (
            <>
              <div className="space-y-4">
                {displayedRecommendations.map((item, index) => (
                  <motion.div
                    key={`${item.number}-${item.title}`}
                    initial={{ opacity: 0, x: -15 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: index * 0.1 }}
                    className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-[#142B4D]/50 p-6 sm:flex-row sm:items-center"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 font-bold text-sky-300">
                      {item.number}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold">{item.title}</h3>
                      <p className="mt-2 text-sm leading-6 text-slate-400">
                        {item.description}
                      </p>
                    </div>
                    <p className="whitespace-nowrap text-sm font-semibold text-emerald-300">
                      {item.impact}
                    </p>
                  </motion.div>
                ))}
              </div>

              {recommendations.length > 2 && (
                <button
                  onClick={() =>
                    setShowAllRecommendations(!showAllRecommendations)
                  }
                  className="mt-6 rounded-xl border border-sky-400/30 px-5 py-3 text-sm font-semibold text-sky-300 transition hover:bg-sky-400/10"
                >
                  {showAllRecommendations
                    ? "Show less ↑"
                    : "View all recommendations →"}
                </button>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#142B4D]/40 p-10 text-center">
              <p className="text-sm text-slate-300">
                Upload a bank statement to generate personalized saving recommendations.
              </p>
            </div>
          )}
        </section>

        {/* FOOTER */}
        <footer className="border-t border-white/10 py-8 text-center">
          <p className="text-sm font-semibold tracking-[0.2em] text-sky-400">
            ORGIN
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Agentic Personal Finance Investigator
          </p>
        </footer>
      </div>
    </main>
  );
}

export default Dashboard;
