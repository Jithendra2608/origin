
from qdrant_service.service import (
    insert_transactions,
    update_transaction,
    delete_transaction,
)
from analytics_engine.embedding_service import (
    generate_embedding,
    generate_embeddings,
)


def prepare_qdrant_data(transactions):
    """
    Prepare categorized transactions and insert their embeddings
    into the existing Qdrant collection.
    """

    if not isinstance(transactions, list):
        raise TypeError("transactions must be a list")

    if not transactions:
        print("No transactions to insert into Qdrant.")
        return 0

    required_fields = [
        "transaction_id",
        "user_id",
        "merchant",
        "amount",
        "category",
    ]

    descriptions = []

    for index, transaction in enumerate(transactions):

        if not isinstance(transaction, dict):
            raise TypeError(
                f"Transaction at index {index} must be a dictionary"
            )

        for field in required_fields:
            if field not in transaction:
                raise ValueError(
                    f"Missing field '{field}' in transaction {index}"
                )

        description = transaction.get("description") or (
            f"Payment of {transaction['amount']} "
            f"at {transaction['merchant']} "
            f"under {transaction['category']}"
        )

        descriptions.append(description)

    # Reuse existing embeddings whenever all transactions have them.
    if all("embedding" in tx for tx in transactions):
        vectors = [tx["embedding"] for tx in transactions]

    elif all("vector" in tx for tx in transactions):
        vectors = [tx["vector"] for tx in transactions]

    else:
        vectors = generate_embeddings(descriptions)

    if len(vectors) != len(transactions):
        raise ValueError(
            "Number of embeddings does not match number of transactions"
        )

    records = []

    for transaction, description, vector in zip(
        transactions,
        descriptions,
        vectors
    ):

        records.append({
            "transaction_id": transaction["transaction_id"],
            "user_id": transaction["user_id"],
            "merchant": transaction["merchant"],
            "amount": transaction["amount"],
            "category": transaction["category"],
            "description": description,
            "date": transaction.get("date"),
            "vector": vector,
        })

    # Use the existing Qdrant service. No duplicate CRUD implementation.
    inserted_count = insert_transactions(records)

    print(f"Successfully synchronized {inserted_count} transactions.")

    return inserted_count


def sync_updated_transaction(transaction):
    """
    Regenerate the embedding and update an existing Qdrant point.
    Call this when the transaction's embedded text changes.
    """

    description = transaction.get("description") or (
        f"Payment of {transaction['amount']} "
        f"at {transaction['merchant']} "
        f"under {transaction['category']}"
    )

    vector = generate_embedding(description)

    record = {
        "transaction_id": transaction["transaction_id"],
        "user_id": transaction["user_id"],
        "merchant": transaction["merchant"],
        "amount": transaction["amount"],
        "category": transaction["category"],
        "description": description,
        "date": transaction.get("date"),
        "vector": vector,
    }

    update_transaction(record)

    print("Transaction embedding updated successfully.")


def sync_deleted_transaction(transaction_id):
    """
    Delete the transaction embedding from Qdrant.
    """

    delete_transaction(transaction_id)

    print("Transaction embedding deleted successfully.")
