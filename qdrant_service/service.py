from uuid import UUID
from typing import Any

from qdrant_client.http.models import (
    FieldCondition,
    Filter,
    MatchValue,
    PointStruct,
)
try:
    from .config import COLLECTION_NAME, VECTOR_SIZE
    from .database import get_client
except ImportError:
    from config import COLLECTION_NAME, VECTOR_SIZE
    from database import get_client


def _validate_uuid(value: str, field_name: str) -> str:
    """Validate and return a canonical UUID string."""
    try:
        return str(UUID(str(value)))
    except (ValueError, TypeError, AttributeError) as exc:
        raise ValueError(f"{field_name} must be a valid UUID string: {value}") from exc


def _validate_vector(vector: list[float]) -> list[float]:
    if not isinstance(vector, list) or len(vector) != VECTOR_SIZE:
        raise ValueError(f"vector must be a Python list of exactly {VECTOR_SIZE} floats")
    try:
        values = [float(value) for value in vector]
    except (TypeError, ValueError) as exc:
        raise ValueError("vector must contain only numeric values") from exc
    return values


def _record_to_point(record: dict[str, Any]) -> PointStruct:
    transaction_id = _validate_uuid(record["transaction_id"], "transaction_id")
    user_id = _validate_uuid(record["user_id"], "user_id")
    vector = _validate_vector(record["vector"])

    # Keep relational data in PostgreSQL. Qdrant stores only metadata needed
    # for vector search/results and references back to PostgreSQL.
    payload = {
        "transaction_id": transaction_id,
        "user_id": user_id,
        "description": record.get("description"),
        "merchant": record.get("merchant"),
        "category": record.get("category"),
        "amount": float(record["amount"]) if record.get("amount") is not None else None,
        "date": str(record["date"]) if record.get("date") is not None else None,
    }
    return PointStruct(id=transaction_id, vector=vector, payload=payload)


def insert_transactions(records: list[dict[str, Any]]) -> int:
    """Insert or replace transaction vectors. Returns number of records sent."""
    if not records:
        return 0
    points = [_record_to_point(record) for record in records]
    client = get_client()
    try:
        client.upsert(collection_name=COLLECTION_NAME, points=points, wait=True)
    finally:
        client.close()
    return len(points)


def search_similar_transactions(
    query_vector: list[float],
    user_id: str,
    category: str | None = None,
    limit: int = 10,
) -> list[dict[str, Any]]:
    """Search by vector, always scoped to one user; category is optional."""
    if limit < 1 or limit > 100:
        raise ValueError("limit must be between 1 and 100")

    conditions = [
        FieldCondition(key="user_id", match=MatchValue(value=_validate_uuid(user_id, "user_id")))
    ]
    if category:
        conditions.append(FieldCondition(key="category", match=MatchValue(value=category)))

    client = get_client()
    try:
        hits = client.query_points(
            collection_name=COLLECTION_NAME,
            query=_validate_vector(query_vector),
            query_filter=Filter(must=conditions),
            limit=limit,
            with_payload=True,
        ).points
        return [
            {"transaction_id": str(hit.id), "score": hit.score, "payload": hit.payload}
            for hit in hits
        ]
    finally:
        client.close()


def update_transaction(record: dict[str, Any]) -> None:
    """Update a transaction's vector and payload (upsert semantics)."""
    point = _record_to_point(record)
    client = get_client()
    try:
        client.upsert(collection_name=COLLECTION_NAME, points=[point], wait=True)
    finally:
        client.close()


def delete_transaction(transaction_id: str) -> None:
    """Delete a transaction vector using its PostgreSQL transaction UUID."""
    point_id = _validate_uuid(transaction_id, "transaction_id")
    client = get_client()
    try:
        client.delete(
            collection_name=COLLECTION_NAME,
            points_selector=[point_id],
            wait=True,
        )
    finally:
        client.close()
