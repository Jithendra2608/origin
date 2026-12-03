from typing import Any
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

try:
    from .collection import initialize_collection
    from .service import (
        insert_transactions,
        search_similar_transactions,
        update_transaction,
        delete_transaction,
    )
except ImportError:
    from collection import initialize_collection
    from service import (
        insert_transactions,
        search_similar_transactions,
        update_transaction,
        delete_transaction,
    )

app = FastAPI(title="ORIGIN Qdrant Service", version="1.0.0")


class TransactionVector(BaseModel):
    transaction_id: str
    user_id: str
    vector: list[float]
    merchant: str | None = None
    amount: float | None = None
    category: str | None = None
    description: str | None = None
    date: str | None = None


class InsertRequest(BaseModel):
    records: list[TransactionVector]


class SearchRequest(BaseModel):
    user_id: str
    vector: list[float]
    category: str | None = None
    limit: int = Field(default=10, ge=1, le=100)


@app.on_event("startup")
def startup() -> None:
    initialize_collection()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "origin-qdrant"}


@app.post("/transactions")
def insert(request: InsertRequest) -> dict[str, int]:
    try:
        count = insert_transactions([record.model_dump() for record in request.records])
        return {"inserted_or_updated": count}
    except (ValueError, KeyError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/search")
def search(request: SearchRequest) -> dict[str, Any]:
    try:
        results = search_similar_transactions(
            query_vector=request.vector,
            user_id=request.user_id,
            category=request.category,
            limit=request.limit,
        )
        return {"results": results}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.put("/transactions")
def update(request: TransactionVector) -> dict[str, str]:
    try:
        update_transaction(request.model_dump())
        return {"status": "updated"}
    except (ValueError, KeyError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.delete("/transactions/{transaction_id}")
def delete(transaction_id: str) -> dict[str, str]:
    try:
        delete_transaction(transaction_id)
        return {"status": "deleted"}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
