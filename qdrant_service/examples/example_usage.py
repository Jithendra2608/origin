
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


if __name__ == "__main__":
    main()
