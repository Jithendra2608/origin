
import json
import sys
from pathlib import Path

# Make the project root available for imports.
PROJECT_ROOT = Path(__file__).resolve().parents[1]

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from categorizer import categorize_transaction

from embedding_service import generate_embedding

from anomaly_detector import (
    detect_large_transactions,
    detect_duplicates,
    detect_category_spikes,
)

from recurring_detector import detect_recurring_payments

from budget_analyzer import analyze_budgets

from prepare_qdrant_data import prepare_qdrant_data


def run_analytics(data=None, sync_qdrant=False):
    """
    Run the complete transaction analytics pipeline.

    Args:
        data: Transaction data supplied by the backend.
              If None, mock_data.json is used.
        sync_qdrant: Whether to insert embeddings into Qdrant.
                     Enable only when real PostgreSQL UUIDs are supplied.
    """

    # Load mock data when no backend data is supplied.
    if data is None:

        data_path = (
            PROJECT_ROOT
            / "orgin_agent_engine"
            / "mock_data.json"
        )

        with open(data_path, "r") as file:
            data = json.load(file)

    # Validate the main input structure.
    required_fields = [
        "user_id",
        "flagged_anomalies",
        "historical_context",
        "budgets",
    ]

    for field in required_fields:
        if field not in data:
            raise ValueError(f"Missing input field: {field}")

    user_id = data["user_id"]

    transactions = data["flagged_anomalies"]
    history = data["historical_context"]

    categorized = []

    # ---------------------------------------
    # 1. TRANSACTION CATEGORIZATION
    # ---------------------------------------

    for transaction in transactions:

        description = transaction.get("description") or (
            f"Payment of {transaction['amount']} "
            f"at {transaction['merchant']}"
        )

        # Generate Gemini embedding.
        vector = generate_embedding(description)

        # Categorize using the existing categorizer.
        result = categorize_transaction(description, vector)

        categorized.append({
            "transaction_id": transaction["transaction_id"],
            "user_id": user_id,
            "merchant": transaction["merchant"],
            "amount": transaction["amount"],
            "category": result["category"],
            "confidence": result["confidence"],
            "description": description,
            "date": transaction.get("date"),
            "embedding": vector,
        })

    # ---------------------------------------
    # 2. ANOMALY DETECTION
    # ---------------------------------------

    anomalies = {

        "large_transactions": detect_large_transactions(
            transactions,
            history,
        ),

        "duplicates": detect_duplicates(transactions),

        "category_spikes": detect_category_spikes(
            transactions,
            history,
        ),
    }

    # ---------------------------------------
    # 3. RECURRING PAYMENT DETECTION
    # ---------------------------------------

    recurring = detect_recurring_payments(
        transactions,
        history,
    )

    # ---------------------------------------
    # 4. BUDGET ANALYSIS
    # ---------------------------------------

    budgets = analyze_budgets(data["budgets"])

    # ---------------------------------------
    # 5. BUILD ANALYTICS RESULT
    # ---------------------------------------

    result = {
        "user_id": user_id,

        "budgets": data["budgets"],

        "flagged_anomalies": transactions,

        "historical_context": history,

        "new_incoming_transactions": data.get(
            "new_incoming_transactions",
            [],
        ),

        "categorized_transactions": categorized,

        "anomalies": anomalies,

        "recurring_payments": recurring,

        "budget_analytics": budgets,

        "qdrant_inserted": 0,
    }

    # ---------------------------------------
    # 6. QDRANT SYNCHRONIZATION
    # ---------------------------------------

    if sync_qdrant:

        inserted_count = prepare_qdrant_data(categorized)

        result["qdrant_inserted"] = inserted_count

    return result


# ---------------------------------------
# RUN LOCALLY
# ---------------------------------------

if __name__ == "__main__":

    # Mock data contains placeholder IDs, so Qdrant
    # synchronization is disabled for this local run.
    result = run_analytics(sync_qdrant=False)

    print(json.dumps(result, indent=4, default=str))
