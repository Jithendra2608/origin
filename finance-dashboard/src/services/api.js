const BACKEND_BASE = (import.meta.env.VITE_BACKEND_URL || "").replace(/\/$/, "");
const AGENT_BASE = (import.meta.env.VITE_AGENT_URL || "").replace(/\/$/, "");

async function parseJsonResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : { message: await response.text() };

  if (!response.ok) {
    const errorMessage =
      data?.error || data?.detail || data?.message || `Request failed (${response.status})`;
    const error = new Error(errorMessage);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

// ---------------- Backend Auth, Account & Transaction APIs (Port 3000) ----------------

const AUTH_USER_KEY = "orgin_auth_user";

export function getAuthUser() {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuthUser(user) {
  try {
    if (user) {
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(AUTH_USER_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthUser() {
  saveAuthUser(null);
}

export async function registerUser(payload) {
  const response = await fetch(`${BACKEND_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(response);
}

export async function loginUser(payload) {
  const response = await fetch(`${BACKEND_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(response);
}

export async function fetchAccounts(userId) {
  const qs = userId ? `?userId=${encodeURIComponent(userId)}` : "";
  const response = await fetch(`${BACKEND_BASE}/api/accounts${qs}`);
  return parseJsonResponse(response);
}

export async function createAccount(payload) {
  const response = await fetch(`${BACKEND_BASE}/api/accounts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(response);
}

export async function uploadStatement(accountId, file) {
  const formData = new FormData();
  formData.append("statement", file);
  formData.append("accountId", accountId);

  const response = await fetch(`${BACKEND_BASE}/api/transactions/upload`, {
    method: "POST",
    body: formData,
  });

  return parseJsonResponse(response);
}

export async function fetchTransactions(accountId) {
  const response = await fetch(
    `${BACKEND_BASE}/api/transactions/${encodeURIComponent(accountId)}`
  );
  return parseJsonResponse(response);
}

export async function filterTransactions(accountId, params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  });

  const qs = query.toString();
  const url = `${BACKEND_BASE}/api/transactions/${encodeURIComponent(accountId)}/filter${
    qs ? `?${qs}` : ""
  }`;
  const response = await fetch(url);
  return parseJsonResponse(response);
}

export async function fetchTransactionSummary(accountId) {
  const response = await fetch(
    `${BACKEND_BASE}/api/transactions/${encodeURIComponent(accountId)}/summary`
  );
  return parseJsonResponse(response);
}

export async function createTransaction(accountId, payload) {
  const response = await fetch(
    `${BACKEND_BASE}/api/transactions/${encodeURIComponent(accountId)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );
  return parseJsonResponse(response);
}

export async function updateTransaction(accountId, transactionId, payload) {
  const response = await fetch(
    `${BACKEND_BASE}/api/transactions/${encodeURIComponent(accountId)}/${encodeURIComponent(
      transactionId
    )}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );
  return parseJsonResponse(response);
}

export async function deleteTransaction(accountId, transactionId) {
  const response = await fetch(
    `${BACKEND_BASE}/api/transactions/${encodeURIComponent(accountId)}/${encodeURIComponent(
      transactionId
    )}`,
    {
      method: "DELETE",
    }
  );
  return parseJsonResponse(response);
}

// ---------------- Backend Budgets & Reports APIs (Port 3000) ----------------

export async function fetchBudgets(userId) {
  const response = await fetch(
    `${BACKEND_BASE}/api/budgets?userId=${encodeURIComponent(userId)}`
  );
  return parseJsonResponse(response);
}

export async function saveBudgetDb(userId, categoryName, amount) {
  const response = await fetch(`${BACKEND_BASE}/api/budgets`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, categoryName, amount }),
  });
  return parseJsonResponse(response);
}

export async function resetBudgetsDb(userId) {
  const response = await fetch(`${BACKEND_BASE}/api/budgets/reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  return parseJsonResponse(response);
}

export async function fetchReports(userId) {
  const response = await fetch(
    `${BACKEND_BASE}/api/reports?userId=${encodeURIComponent(userId)}`
  );
  return parseJsonResponse(response);
}

export async function saveReport(userId, title, reportData) {
  const response = await fetch(`${BACKEND_BASE}/api/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, title, reportData }),
  });
  return parseJsonResponse(response);
}

export async function updateReportStatusDb(reportId, transactionId, status) {
  const response = await fetch(
    `${BACKEND_BASE}/api/reports/${encodeURIComponent(reportId)}/status`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactionId, status }),
    }
  );
  return parseJsonResponse(response);
}

// ---------------- Agent Engine APIs (Port 8000) ----------------

export async function checkAgentHealth() {
  const response = await fetch(`${AGENT_BASE}/health`);
  return parseJsonResponse(response);
}

export async function fetchAgentDemo() {
  const response = await fetch(`${AGENT_BASE}/api/agent/demo`);
  return parseJsonResponse(response);
}

export async function runAgentInvestigation(payload) {
  const response = await fetch(`${AGENT_BASE}/api/agent/investigate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(response);
}

// ---------------- Analytics & Transformation Helpers ----------------

const CATEGORY_RULES = {
  Food: ["swiggy", "zomato", "restaurant", "food", "cafe", "dining"],
  Shopping: ["amazon", "flipkart", "myntra", "shopping", "mall", "store"],
  Transportation: ["uber", "ola", "rapido", "petrol", "fuel", "metro", "irctc"],
  Subscriptions: ["netflix", "spotify", "prime video", "hotstar", "youtube", "icloud"],
  Entertainment: ["movie", "cinema", "bookmyshow", "pvr", "inox"],
  Utilities: ["electricity", "water bill", "broadband", "recharge", "wifi", "jio", "airtel"],
  Education: ["college", "course", "udemy", "books", "tuition"],
};

export function categorizeText(text = "") {
  const lower = String(text).toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_RULES)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return category;
    }
  }
  return "Other";
}

export function buildMonthlyChartData(transactions = [], period = "6 months") {
  if (!transactions.length) return [];

  const buckets = new Map();
  transactions.forEach((tx) => {
    const dateObj = new Date(tx.date);
    if (Number.isNaN(dateObj.getTime())) return;

    const year = dateObj.getUTCFullYear();
    const monthIndex = dateObj.getUTCMonth();
    const sortKey =
      period === "Yearly"
        ? `${year}`
        : `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    const label =
      period === "Yearly"
        ? `${year}`
        : dateObj.toLocaleString("en-US", { month: "short", timeZone: "UTC" });

    if (!buckets.has(sortKey)) {
      buckets.set(sortKey, { sortKey, month: label, income: 0, expenses: 0 });
    }
    const entry = buckets.get(sortKey);
    entry.income += Number(tx.credit || 0);
    entry.expenses += Number(tx.debit || 0);
  });

  const sorted = Array.from(buckets.values()).sort((a, b) =>
    a.sortKey.localeCompare(b.sortKey)
  );

  if (period === "Monthly") {
    return sorted.slice(-1);
  }
  if (period === "6 months") {
    return sorted.slice(-6);
  }
  return sorted;
}

export function buildCategoryDistribution(transactions = []) {
  const totals = new Map();

  transactions.forEach((tx) => {
    const debit = Number(tx.debit || 0);
    if (debit <= 0) return;
    const category = categorizeText(`${tx.merchant || ""} ${tx.description || ""}`);
    totals.set(category, (totals.get(category) || 0) + debit);
  });

  return Array.from(totals.entries())
    .map(([name, value]) => ({ name, value: Math.round(value) }))
    .sort((a, b) => b.value - a.value);
}

export const DEFAULT_CATEGORY_LIMITS = {
  Food: 15000,
  Shopping: 10000,
  Subscriptions: 2000,
  Transportation: 9000,
  Entertainment: 7000,
  Utilities: 8000,
};

const BUDGET_LIMITS_KEY = "orgin_budget_limits";
const USER_SETTINGS_KEY = "orgin_user_settings";

export const DEFAULT_USER_SETTINGS = {
  displayName: "Santhosh",
  currency: "INR",
  monthlyIncome: 45000,
};

export function getBudgetLimits() {
  try {
    const raw = localStorage.getItem(BUDGET_LIMITS_KEY);
    if (!raw) return { ...DEFAULT_CATEGORY_LIMITS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_CATEGORY_LIMITS, ...parsed };
  } catch {
    return { ...DEFAULT_CATEGORY_LIMITS };
  }
}

export function saveBudgetLimits(limits) {
  try {
    localStorage.setItem(BUDGET_LIMITS_KEY, JSON.stringify(limits));
  } catch {
    // Ignore storage errors
  }
}

export function resetBudgetLimits() {
  try {
    localStorage.removeItem(BUDGET_LIMITS_KEY);
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_CATEGORY_LIMITS };
}

export function getUserSettings() {
  try {
    const raw = localStorage.getItem(USER_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    return { ...DEFAULT_USER_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

export function saveUserSettings(settings) {
  try {
    localStorage.setItem(USER_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export async function checkBackendHealth() {
  const response = await fetch(`${BACKEND_BASE}/api/transactions/health-check-probe`).catch(
    () => null
  );
  return response;
}

export function buildAgentPayloadFromTransactions(
  accountId,
  transactions = [],
  summary = null,
  userId = null
) {
  const debits = transactions.filter((tx) => Number(tx.debit || 0) > 0);
  const categoryTotals = {};
  const merchantHistory = new Map();

  debits.forEach((tx) => {
    const amount = Number(tx.debit || 0);
    const merchant = tx.merchant || tx.description || "Unknown";
    const category = categorizeText(`${merchant} ${tx.description || ""}`);
    categoryTotals[category] = (categoryTotals[category] || 0) + amount;

    const key = merchant.toLowerCase();
    if (!merchantHistory.has(key)) {
      merchantHistory.set(key, []);
    }
    merchantHistory.get(key).push(amount);
  });

  const activeLimits = getBudgetLimits();
  const budgets = {};
  Object.entries(activeLimits).forEach(([category, monthlyLimit]) => {
    budgets[category] = {
      monthly_limit: monthlyLimit,
      weekly_limit: Math.round(monthlyLimit / 4),
      current_spent: Math.round(categoryTotals[category] || 0),
    };
  });

  const allAmounts = debits.map((tx) => Number(tx.debit || 0));
  const globalAvg =
    allAmounts.length > 0
      ? allAmounts.reduce((sum, v) => sum + v, 0) / allAmounts.length
      : 0;

  const flaggedAnomalies = [];
  const historicalContext = [];

  debits.forEach((tx) => {
    const amount = Number(tx.debit || 0);
    const merchant = tx.merchant || tx.description || "Unknown";
    const category = categorizeText(`${merchant} ${tx.description || ""}`);
    const date = String(tx.date || "").slice(0, 10);
    const mAmounts = merchantHistory.get(merchant.toLowerCase()) || [amount];
    const mAvg = mAmounts.reduce((s, v) => s + v, 0) / mAmounts.length;

    const isSpike =
      (mAmounts.length > 1 && amount > mAvg * 1.8) ||
      (globalAvg > 0 && amount > globalAvg * 2.2);

    if (isSpike && flaggedAnomalies.length < 5) {
      flaggedAnomalies.push({
        transaction_id: tx.id,
        date,
        merchant,
        category,
        amount,
        anomaly_reason: `Unusually high transaction compared to average (₹${Math.round(
          mAmounts.length > 1 ? mAvg : globalAvg
        )})`,
      });
    } else if (historicalContext.length < 25) {
      historicalContext.push({
        date,
        merchant,
        category,
        amount,
      });
    }
  });

  if (flaggedAnomalies.length === 0 && debits.length > 0) {
    const largest = [...debits].sort(
      (a, b) => Number(b.debit || 0) - Number(a.debit || 0)
    )[0];
    const merchant = largest.merchant || largest.description || "Unknown";
    flaggedAnomalies.push({
      transaction_id: largest.id,
      date: String(largest.date || "").slice(0, 10),
      merchant,
      category: categorizeText(`${merchant} ${largest.description || ""}`),
      amount: Number(largest.debit || 0),
      anomaly_reason: "Highest recent expense in uploaded statement",
    });
  }

  return {
    user_id: userId,
    account_id: accountId,
    monthly_income: Number(summary?.totalReceived || 45000),
    budgets,
    flagged_anomalies: flaggedAnomalies,
    historical_context: historicalContext,
    transactions,
    new_incoming_transactions: [],
  };
}

export function buildLocalInsightsFromTransactions(
  accountId,
  transactions = [],
  summary = null
) {
  const payload = buildAgentPayloadFromTransactions(accountId, transactions, summary);

  const findings = payload.flagged_anomalies.map((item) => {
    const sameMerchantHistory = payload.historical_context.filter(
      (h) => h.merchant.toLowerCase() === item.merchant.toLowerCase()
    );
    const evidence =
      sameMerchantHistory.length > 0
        ? sameMerchantHistory
            .slice(0, 3)
            .map(
              (h) =>
                `${h.merchant} transaction of ₹${Number(h.amount).toLocaleString("en-IN")} on ${h.date}`
            )
        : [`Calculated from ${transactions.length} uploaded transactions in ${item.category} category.`];

    return {
      transaction_id: item.transaction_id || `tx-${item.date}-${item.amount}`,
      merchant: item.merchant,
      amount: item.amount,
      is_recurring: false,
      possible_explanation: item.anomaly_reason,
      supporting_evidence: evidence,
      confidence_level: sameMerchantHistory.length > 0 ? "High" : "Medium",
      clarification_needed: false,
      clarification_question: "",
      suggested_corrective_action: `Review this ${item.category} expense of ₹${Number(
        item.amount
      ).toLocaleString("en-IN")} against your ${item.category} budget.`,
    };
  });

  const overrunWarnings = [];
  let totalOverrun = 0;
  Object.entries(payload.budgets).forEach(([category, b]) => {
    if (b.current_spent > b.monthly_limit) {
      const over = b.current_spent - b.monthly_limit;
      totalOverrun += over;
      overrunWarnings.push(
        `${category} category has exceeded the monthly limit by ₹${over.toLocaleString("en-IN")}`
      );
    }
  });

  const topSpendCategory = Object.entries(payload.budgets).sort(
    (a, b) => b[1].current_spent - a[1].current_spent
  )[0];
  const topCatName = topSpendCategory ? topSpendCategory[0] : "Spending";
  const topCatSpent = topSpendCategory ? topSpendCategory[1].current_spent : 0;
  const conservativeSave = Math.round((totalOverrun || topCatSpent * 0.1) || 0);
  const balancedSave = Math.round((totalOverrun * 1.2 || topCatSpent * 0.2) || 0);

  return {
    user_id: payload.user_id,
    investigation_report: { findings },
    financial_plan: {
      budget_overrun_warnings: overrunWarnings,
      simulated_scenarios: [
        {
          strategy_name: "Conservative Adjustments",
          target_categories: [topCatName],
          specific_actions: [
            `Cap ${topCatName} spending to stay within your monthly budget`,
          ],
          projected_monthly_savings: conservativeSave,
          practicality_score: 8,
        },
        {
          strategy_name: "Balanced Optimization",
          target_categories: [topCatName],
          specific_actions: [
            `Reduce discretionary ${topCatName} expenses by 20% based on uploaded statement totals`,
          ],
          projected_monthly_savings: balancedSave,
          practicality_score: 7,
        },
      ],
      selected_strategy: {
        strategy_name: "Balanced Optimization",
        target_categories: [topCatName],
        specific_actions: [
          `Reduce discretionary ${topCatName} expenses by 20% based on uploaded statement totals`,
        ],
        projected_monthly_savings: balancedSave,
        practicality_score: 7,
      },
      selection_reasoning:
        overrunWarnings.length > 0
          ? `Addresses ${overrunWarnings.length} budget overrun(s) calculated from your uploaded statement.`
          : `Calculated from your uploaded statement's highest spending category (${topCatName}: ₹${topCatSpent.toLocaleString("en-IN")}).`,
    },
    monitoring_report: null,
  };
}
