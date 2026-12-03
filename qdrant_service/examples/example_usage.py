
"""
Example: pass in an embedding created by the team's Gemini module.
"""

from service import (
    insert_transactions,
    search_similar_transactions,
    update_transaction,
    delete_transaction,
)


def main():
    # Replace this placeholder with the actual Gemini embedding.
    sample_vector = [0.01] * 768

    user_id = "550e8400-e29b-41d4-a716-446655440001"
    transaction_id = "550e8400-e29b-41d4-a716-446655440000"

    record = {
        "transaction_id": transaction_id,
        "user_id": user_id,
        "merchant": "Amazon",
        "amount": 1500,
        "category": "Shopping",
        "description": "Amazon online purchase",
        "vector": sample_vector,
    }

    # Insert
    print("Inserting transaction...")
    print(insert_transactions([record]))

    # Search
    print("\nSearching similar transactions...")
    results = search_similar_transactions(
        sample_vector,
        user_id,
        category="Shopping",
    )
    print(results)

    # Update
    print("\nUpdating transaction...")
    updated_record = {
        **record,
        "merchant": "Amazon Updated",
        "amount": 2000,
        "description": "Updated Amazon purchase",
        "vector": [0.02] * 768,
    }
    print(update_transaction(updated_record))

    # Delete
    print("\nDeleting transaction...")
    print(delete_transaction(transaction_id))

"""Example: pass in an embedding created by the team's Gemini module."""

try:
    from qdrant_service.collection import initialize_collection
    from qdrant_service.service import insert_transactions, search_similar_transactions
except ImportError:
    from collection import initialize_collection
    from service import insert_transactions, search_similar_transactions

# Replace this import with the actual path in your teammate's module.
# from analytics.embeddings import generate_embedding

def main():
    initialize_collection()

    # In real integration:
    # vector = generate_embedding("Swiggy food order")
    # Here we assume `vector` is already generated and has 768 float values.
    vector = [0.01] * 768  # Demo placeholder only; not a real Gemini embedding.

    record = {
        "transaction_id": "71a59444-5611-422a-9957-204b00a4ae3d",
        "user_id": "71a59444-5611-422a-9957-204b00a4ae3d",
        "merchant": "Swiggy",
        "amount": 450.0,
        "category": "Food",
        "description": "Swiggy food order",
        "date": "2026-12-02",
        "vector": vector,
    }

    insert_transactions([record])

    results = search_similar_transactions(
        query_vector=vector,
        user_id=record["user_id"],
        category="Food",  # Use None to search all categories for this user.
        limit=5,
    )
    for result in results:
        print(result["transaction_id"], result["score"], result["payload"])


if __name__ == "__main__":
    main()
