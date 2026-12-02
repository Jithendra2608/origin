
import json
import sys
from pathlib import Path
from uuid import UUID

from langchain_core.prompts import ChatPromptTemplate
from schemas import InvestigationReport
from llm_config import get_structured_chain


# Make the project root accessible for shared services.
PROJECT_ROOT = Path(__file__).resolve().parents[1]

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


def retrieve_similar_transactions(data: dict) -> list:
    """
    Retrieve semantically similar transactions from Qdrant.
    Uses the same Gemini embedding configuration as the analytics engine.
    """

    user_id = data.get("user_id")

    if not user_id:
        print("Semantic search skipped: user_id is missing.")
        return []

    # Mock IDs such as usr_101 are not PostgreSQL UUIDs.
    # Skip Qdrant search without interrupting the investigation.
    try:
        UUID(str(user_id))
    except (ValueError, TypeError, AttributeError):
        print("Semantic search skipped: mock user ID is not a valid UUID.")
        return []

    try:
        from analytics_engine.embedding_service import generate_embedding
        from qdrant_service.service import search_similar_transactions

        anomalies = data.get("flagged_anomalies", [])
        results = []
        seen_ids = set()

        for transaction in anomalies:
            merchant = transaction.get("merchant", "Unknown merchant")
            amount = transaction.get("amount", 0)
            category = transaction.get("category", "")
            reason = transaction.get("anomaly_reason", "")

            query = (
                f"Transaction at {merchant}, amount {amount}, "
                f"category {category}. {reason}"
            )

            vector = generate_embedding(query)

            matches = search_similar_transactions(
                query_vector=vector,
                user_id=str(user_id),
                category=category or None,
                limit=5
            )

            for match in matches:
                transaction_id = match["transaction_id"]

                if transaction_id not in seen_ids:
                    seen_ids.add(transaction_id)

                    results.append({
                        "transaction_id": transaction_id,
                        "similarity_score": match["score"],
                        "transaction": match["payload"]
                    })

        print(
            f"Semantic search retrieved {len(results)} "
            "similar transactions."
        )

        return results

    except Exception as exc:
        print(f"Semantic search unavailable: {exc}")
        return []


def run_expense_investigation(data: dict) -> InvestigationReport:
    """
    Investigate flagged expenses using transaction history,
    analytics results, and semantically similar Qdrant records.
    """

    system_prompt = """You are the Expense Investigation Agent for ORGIN,
an AI Personal Finance Investigator.

Your job is to investigate WHY flagged unusual transactions occurred
using historical context, analytics, and semantically similar transactions.

For every flagged transaction in flagged_anomalies:

1. Compare merchant, amount, and date against historical context and budgets.
2. Determine whether it is a one-time spike, recurring payment,
   or subscription price hike.
3. Explain findings using exact dates and amounts from available evidence.
4. Assign confidence: High, Medium, or Low.
5. Set clarification_needed to True only if historical data provides
   zero useful clues.
6. Suggest a concrete corrective action.

Use Additional Analytics Results and Semantically Retrieved Transactions.

Important:
- Consider detected large transactions and duplicates.
- Consider category spending spikes.
- Consider recurring payment patterns.
- Consider Gemini transaction categories and confidence scores.
- Consider budget utilization and spending status.
- Cross-check retrieved transactions against original history.
- Similarity scores indicate relevance, not proof.
- Do not treat predictions as confirmed evidence.
- Do not invent dates, amounts, or historical patterns.
"""

    prompt = ChatPromptTemplate.from_messages([
        ("system", system_prompt),
        ("human", """Investigate the following flagged anomalies.

Budgets: {budgets}

Flagged Anomalies: {anomalies}

Historical Transactions: {history}

Additional Analytics Results: {analytics}

Semantically Retrieved Transactions: {similar_transactions}""")
    ])

    chain = get_structured_chain(prompt, InvestigationReport)

    analytics = data.get("transaction_analytics", {})

    analytics_summary = {
        "categorized_transactions": [
            {
                "transaction_id": item.get("transaction_id"),
                "merchant": item.get("merchant"),
                "amount": item.get("amount"),
                "category": item.get("category"),
                "confidence": item.get("confidence")
            }
            for item in analytics.get("categorized_transactions", [])
        ],
        "anomalies": analytics.get("anomalies", {}),
        "recurring_payments": analytics.get("recurring_payments", []),
        "budget_analytics": analytics.get("budget_analytics", {})
    }

    # Retrieve similar transactions before invoking the investigation LLM.
    similar_transactions = retrieve_similar_transactions(data)

    result = chain.invoke({
        "budgets": json.dumps(
            data.get("budgets", {}), indent=2
        ),
        "anomalies": json.dumps(
            data.get("flagged_anomalies", []), indent=2
        ),
        "history": json.dumps(
            data.get("historical_context", []), indent=2
        ),
        "analytics": json.dumps(
            analytics_summary, indent=2
        ),
        "similar_transactions": json.dumps(
            similar_transactions, indent=2
        )
    })

    return result


if __name__ == "__main__":

    mock_data_path = Path(__file__).resolve().parent / "mock_data.json"

    with open(mock_data_path, "r") as f:
        mock_data = json.load(f)

    print("Running Expense Investigation Agent...")

    report = run_expense_investigation(mock_data)

    print("\nInvestigation Complete!\n")
    print(json.dumps(report.model_dump(), indent=2))
