# ORGIN – Agentic Personal Finance Investigator
**Project Report** | **Group:** Maharshi | **Domain:** FinTech (Financial Technology)

---

## 1. Problem Statement
Individuals frequently transact across multiple categories—food, shopping, transportation, entertainment, subscriptions, utilities, and education—yet struggle to understand *where* their money goes, *why* unexpected expenses occur, and *what* corrective actions to take. Conventional expense-tracking apps passively categorize transactions and display static summaries; they do not investigate root causes behind spending spikes, detect stealth subscription price hikes, simulate realistic saving plans, or adapt recommendations over time.

**ORGIN (Agentic Personal Finance Investigator)** solves this by transforming personal expense tracking into an autonomous, explainable investigation workflow. Given uploaded bank statements (`.csv`, `.xlsx`/`.xls`, `.pdf`) and user budgets, ORGIN ingests and deduplicates transactions, detects anomalies and recurring charges, investigates *why* flagged expenses occurred using historical context, simulates and selects a practical saving strategy, and continuously monitors new transactions to adapt recommendations with minimal human intervention.

---

## 2. System Architecture & Workflow
ORGIN is implemented as a modular 4-part architecture connecting a React dashboard, a Node.js/PostgreSQL ingestion backend, a Python analytics engine, and a FastAPI + LangGraph multi-agent reasoning engine:

```mermaid
flowchart LR
    U["User (Browser)"] --> FE["Frontend: React 19 + Vite\n(finance-dashboard)"]
    FE -->|"/api/transactions/*"| BE["Backend: Express 5 + Prisma 7\n(backend :3000)"]
    BE <-->|"SQL / Transactions"| DB[("PostgreSQL")]
    FE -->|"/api/agent/*"| AG["Agent Engine: FastAPI + LangGraph\n(orgin_agent_engine :8000)"]
    AN["Analytics Engine: Python\n(analytics_engine)"] -.->|"Categorization, Anomaly &\nRecurring Rules"| AG

    subgraph LG["LangGraph Multi-Agent Orchestrator"]
        direction TB
        INV["1. Expense Investigation Agent\n(Root Cause + Evidence)"] --> PLN["2. Financial Planning & Simulation\n(3 Scenarios + Best Strategy)"]
        PLN -->|"if new_incoming_transactions"| MON["3. Monitoring & Adaptation Agent\n(Compliance + Revised Advice)"]
    end
    AG --> LG
```

**End-to-End Workflow:**
1. **Data Ingestion (`backend/`):** Users upload CSV, Excel, or PDF bank statements via `POST /api/transactions/upload`. Files are parsed, normalized, validated, deduplicated via SHA-256 fingerprints, and stored in PostgreSQL (`User`, `Account`, `Category`, `Transaction`, `Budget`, `InvestigationReport`, `AuditLog`).
2. **Transaction Analytics (`analytics_engine/`):** Categorizes merchants, detects large-transaction spikes, duplicates, and category surges, identifies weekly/monthly recurring payments and price hikes, and computes budget utilization.
3. **Agentic Investigation, Planning & Monitoring (`orgin_agent_engine/`):** A 3-node LangGraph workflow (`orchestrator.py`) invokes Gemini models with structured Pydantic outputs (`InvestigationReport` → `FinancialPlan` → conditional `MonitoringReport`).
4. **Interactive Dashboard (`finance-dashboard/`):** Displays KPIs, monthly Income vs. Expenses bar charts, category Expense Distribution pie charts, Top Merchants, Recent Transactions, Budget Tracker, AI Recommendations, and an interactive Investigation Feed (`Pending` / `Reviewed` / `Dismissed`).

---

## 3. Team Contributions (Group: Maharshi — 25% Equal Split)

| Member | GitHub / Author | Assigned Module | Key Contributions & Deliverables |
| --- | --- | --- | --- |
| **Member 1** | Pranav (`pranavvv1777`) | **Transaction Processing & Database** (`backend/`) | Express 5 server, Prisma 7 PostgreSQL schema & migrations, CSV/Excel/PDF parsers (`csvParser.js`, `excelParser.js`, `pdfParser.js`), normalization, validation, SHA-256 deduplication, and transaction CRUD/filter/summary REST APIs. |
| **Member 2** | Kandepalli Sathwik (`sathwik-ace-69`) | **Transaction Categorization & Financial Analysis** (`analytics_engine/`) | Rule-based merchant categorizer (`categorizer.py`), large-transaction/duplicate/category-spike detector (`anomaly_detector.py`), weekly/monthly recurring payment & price-hike detector (`recurring_detector.py`), and budget analyzer (`budget_analyzer.py`). |
| **Member 3** | Jithendra / Jitendra Sangu (`Jithendra2608`) | **Agentic AI & Financial Planning** (`orgin_agent_engine/`) | LangGraph 3-agent orchestrator (`orchestrator.py`), Investigation, Planning, and Monitoring agents, Pydantic structured schemas (`schemas.py`), 10-model Gemini auto-fallback (`llm_config.py`), and FastAPI endpoints (`/health`, `/api/agent/demo`, `/api/agent/investigate`). |
| **Member 4** | Santhosh Chevuri (`SanthoshChevuri-444`) | **Frontend & System Integration** (`finance-dashboard/`) | React 19 + Tailwind + Recharts + Motion UI (`Dashboard.jsx`, `UploadStatements.jsx`, `InvestigationFeed.jsx`), Vite API proxy (`vite.config.js`), API & analytics client (`services/api.js`), Account ID state management, and full frontend–backend–agent integration. |

---

## 4. Guardrails, Edge Cases & Failure Handling

- **File Upload & Parsing Guardrails (`backend/`):** `multer` enforces a **5 MB** file-size cap and restricts uploads to `.csv`, `.xlsx`, `.xls`, and `.pdf`. Missing `accountId` returns `400`, missing accounts return `404`, and temporary files are always cleaned up in a `finally` block (`fs.unlink`).
- **Data Integrity & Deduplication (`backend/`):** `normalizeTransactions.js` and `validateTransactions.js` isolate malformed dates, non-numeric/negative amounts, or empty descriptions into `invalidTransactions` without aborting valid rows. `deduplicateTransactions.js` computes a SHA-256 `fingerprint` (`date|description|debit|credit`) backed by PostgreSQL `@@unique([accountId, fingerprint])` (`P2002` handling) to prevent duplicate imports.
- **Analytics Edge-Case Guards (`analytics_engine/`):** Guards against division by zero (`average_amount == 0`, `limit > 0`), requires at least 2 historical records before classifying recurring intervals, enforces a 20% amount-variation threshold, and assigns `"Other"` (`confidence: 0.3`) for unrecognized merchants.
- **LLM & Agentic Guardrails (`orgin_agent_engine/`):**
  - **Structured Output:** Enforces Pydantic schemas (`InvestigationReport`, `FinancialPlan`, `MonitoringReport`) via `.with_structured_output(...)` to eliminate malformed JSON.
  - **Model Resilience:** `llm_config.py` cycles through **10 Gemini models** across 2 retry rounds with a 25-second timeout per call.
  - **Non-Accusatory & Human-in-the-Loop Safety:** Sets `clarification_needed: true` only when historical evidence is insufficient; never assumes fraud or executes autonomous money transfers/cancellations without user approval.
  - **Conditional Execution:** `should_monitor` skips the Monitoring node when `new_incoming_transactions` is empty.
- **Frontend Resilience (`finance-dashboard/`):** Pre-validates file extensions in the browser, displays actionable error banners on failed requests, and falls back to sample data when PostgreSQL/backend or the agent service is offline.

---

## 5. Evaluation Results & Metrics

### End-to-End Agentic Pipeline Results (`mock_data.json` → `final_agent_output.json`)
1. **Expense Investigation Agent:** Correctly investigated both flagged anomalies with **High** confidence:
   - `tx_901` (**Swiggy ₹2,500**): Identified as a one-time spending spike vs. historical ₹220, ₹580, and ₹310 food orders; suggested checking for a group/bulk order and setting a per-order limit.
   - `tx_902` (**Netflix India ₹649**): Identified as a recurring stealth subscription price hike (`is_recurring: true`) from the historical ₹499 rate; suggested reviewing/downgrading the plan tier.
2. **Financial Planning & Simulation Agent:** Computed exact budget overruns (**Food: +₹1,850**, **Subscriptions: +₹499**) and simulated 3 distinct strategies:
   - *Conservative Adjustments:* ₹1,200/mo projected savings (Practicality: **8/10**)
   - *Balanced Optimization (Selected):* ₹1,850/mo projected savings (Practicality: **7/10**)
   - *Aggressive Austerity:* ₹3,500/mo projected savings (Practicality: **4/10**)
3. **Monitoring & Adaptation Agent:** Evaluated 4 incoming transactions (`Swiggy ₹240`, `Zomato ₹290`, `Netflix India -₹150`, `Myntra ₹1,800`), classified compliance as **Partially Compliant**, estimated **₹1,400** in actual savings, and output **Revise Strategy** (adding a ₹1,000/week Shopping cap to offset the Myntra spike).

### Measured System Metrics

| Evaluation Dimension | Observed Result |
| --- | --- |
| **Anomaly Investigation Coverage** | **2 / 2** flagged anomalies explained with exact historical dates & amounts (**100% High confidence**) |
| **Budget Overrun Detection** | **2 / 2** over-budget categories flagged with exact INR overrun amounts |
| **Strategy Simulation Diversity** | **3** distinct scenarios simulated per run (Practicality scores 4–8/10; savings ₹1,200–₹3,500/mo) |
| **Monitoring & Adaptation Accuracy** | **4 / 4** incoming transactions evaluated; detected off-track Shopping spike and triggered `Revise Strategy` |
| **Routine Human Interventions** | **0** interventions required across Investigation → Planning → Monitoring |
| **Frontend Build & Static Quality** | `eslint .` (**0 errors**); `vite build` (**160 ms**, 825 modules transformed) |
| **Agent API Availability** | `GET /health` and `GET /api/agent/demo` verified returning **HTTP 200 OK** |

---

## 6. Test Set Coverage
- **Benchmark Dataset (`orgin_agent_engine/mock_data.json`):** Models user `usr_101` (₹45,000 monthly income) across 3 budget categories (`Food`, `Subscriptions`, `Shopping`—covering both exceeded and within-limit budgets), 2 flagged anomalies (one-time food spike + recurring subscription price hike), 5 historical baseline records, and 4 incoming monitoring transactions including a **negative refund/downgrade (`-₹150`)** and a **cross-category spike (`Myntra ₹1,800`)**.
- **Ingestion & Edge-Case Scenarios Covered:** Multi-format parsing (`.csv`, `.xlsx`/`.xls`, `.pdf`), mixed date formats (`DD-MM-YYYY`, `YYYY-MM-DD`, Excel serial dates), invalid calendar dates, comma-formatted amounts, missing descriptions, intra-file & database duplicate fingerprints, oversized/unsupported files, missing `accountId` (`400`/`404`), and offline-service UI fallback.
