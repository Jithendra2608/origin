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
