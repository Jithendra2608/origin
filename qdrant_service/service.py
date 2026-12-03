
from uuid import UUID

from qdrant_client.models import PointStruct, Filter, FieldCondition, MatchValue

from config import COLLECTION_NAME, VECTOR_SIZE
from database import get_qdrant_client


def validate_uuid(value, field_name):
    """Validate and return a canonical UUID string."""
    try:
        return str(UUID(str(value)))
    except (ValueError, TypeError, AttributeError):
        raise ValueError(f"{field_name} must be a valid UUID")


def validate_vector(vector):
    """Validate a 768-dimensional embedding."""
    if not isinstance(vector, list):
        raise ValueError("Vector must be a list")

    if len(vector) != VECTOR_SIZE:
        raise ValueError(f"Vector must contain exactly {VECTOR_SIZE} values")

    if not all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in vector):
        raise ValueError("Vector must contain only numbers")

    return [float(x) for x in vector]


def insert_transactions(records):
    """Insert or update multiple transaction vectors."""
    client = get_qdrant_client()
    points = []

    for record in records:
        transaction_id = validate_uuid(record["transaction_id"], "transaction_id")
        user_id = validate_uuid(record["user_id"], "user_id")
        vector = validate_vector(record["vector"])

        payload = {
            "transaction_id": transaction_id,
            "user_id": user_id,
            "description": record.get("description"),
            "merchant": record.get("merchant"),
            "category": record.get("category"),
            "amount": record.get("amount"),
            "date": record.get("date"),
        }

        points.append(
            PointStruct(
                id=transaction_id,
                vector=vector,
                payload=payload
            )
        )

    if points:
        return client.upsert(
            collection_name=COLLECTION_NAME,
            points=points,
            wait=True
        )

    return None


def search_similar_transactions(query_vector, user_id, category=None, limit=10):
    """Search similar transactions belonging to a specific user."""
    client = get_qdrant_client()
    user_id = validate_uuid(user_id, "user_id")
    query_vector = validate_vector(query_vector)

    conditions = [
        FieldCondition(
            key="user_id",
            match=MatchValue(value=user_id)
        )
    ]

    if category:
        conditions.append(
            FieldCondition(
                key="category",
                match=MatchValue(value=category)
            )
        )

    return client.query_points(
        collection_name=COLLECTION_NAME,
        query=query_vector,
        query_filter=Filter(must=conditions),
        limit=limit,
        with_payload=True
    )


def update_transaction(record):
    """Update a transaction vector and its payload."""
    return insert_transactions([record])


def delete_transaction(transaction_id):
    """Delete a transaction vector using its PostgreSQL UUID."""
    client = get_qdrant_client()
    transaction_id = validate_uuid(transaction_id, "transaction_id")

    return client.delete(
        collection_name=COLLECTION_NAME,
        points_selector=[transaction_id],
        wait=True
    )

