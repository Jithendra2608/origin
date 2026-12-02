# ORIGIN Qdrant Service

A small Python service for storing and searching transaction embeddings in Qdrant.
It accepts embeddings generated elsewhere (for example, by the team's Gemini module).
It does **not** call Gemini or generate embeddings.

## Architecture and ownership

- PostgreSQL remains the source of truth for users, accounts, transactions, budgets and income.
- Qdrant stores 768-dimensional vectors plus lightweight metadata and PostgreSQL IDs.
- Gemini embedding generation remains in the analytics/embedding module.
- This service uses the existing PostgreSQL UUIDs as Qdrant point IDs.

## Requirements

- Docker Desktop / Docker Engine
- Python 3.10+
- An existing Gemini embedding function that returns a list of 768 floats

## 1. Start Qdrant

From this directory:

```bash
docker compose up -d
docker compose ps
```

Qdrant endpoints:
- HTTP API: http://localhost:6333
- Dashboard: http://localhost:6333/dashboard
- gRPC: localhost:6334

Stop it with `docker compose down`. Persistent vector data remains in the Docker volume.
To remove the data too, use `docker compose down -v` (destructive).

## 2. Configure Python

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `.env` if Qdrant is hosted somewhere other than the local Docker setup.
Do not commit `.env` or API keys. The local Docker compose file does not enable authentication;
do not expose its ports publicly without adding suitable network/authentication controls.

## 3. Create the collection

```bash
python collection.py
```

This creates `transaction_embeddings` with vector size `768` and cosine distance.
Running it again is safe: it leaves an existing collection untouched.

## 4. Python function usage

```python
from collection import initialize_collection
from service import (
    insert_transactions,
    search_similar_transactions,
    update_transaction,
    delete_transaction,
)

initialize_collection()

# `embedding` must come from your existing Gemini function:
# embedding = generate_embedding("Swiggy food order")

record = {
    "transaction_id": "71a59444-5611-422a-9957-204b00a4ae3d",
    "user_id": "71a59444-5611-422a-9957-204b00a4ae3d",
    "merchant": "Swiggy",
    "amount": 450.0,
    "category": "Food",
    "description": "Swiggy food order",
    "date": "2026-12-02",
    "vector": embedding,  # list of exactly 768 floats
}

insert_transactions([record])

matches = search_similar_transactions(
    query_vector=embedding,
    user_id=record["user_id"],  # user filter is mandatory
    category="Food",            # optional; use None for all categories
    limit=5,
)

update_transaction({**record, "amount": 475.0})
delete_transaction(record["transaction_id"])
```

`insert_transactions` uses Qdrant upsert: if the transaction UUID already exists,
its vector and payload are replaced. `update_transaction` has the same upsert
behavior. `delete_transaction` deletes the point by transaction UUID.

UUID requirements:
- `transaction_id` must be a valid UUID string and is used directly as the Qdrant point ID.
- `user_id` must be a valid UUID string and is stored in the payload for filtering.
- No custom UUID-to-integer conversion is needed.

The payload includes `transaction_id`, `user_id`, `description`, `merchant`,
`category`, `amount`, and `date`. `description` and `date` are optional at input
time because the current analytics handoff does not list them; include them when
available. PostgreSQL remains the source of truth for full transaction records.

## 5. Run the HTTP API (optional)

```bash
uvicorn api:app --reload --host 127.0.0.1 --port 8001
```

Open http://127.0.0.1:8001/docs for interactive API documentation.

Endpoints:
- `GET /health`
- `POST /transactions` — insert/upsert one or more records
- `POST /search` — vector search filtered by required `user_id` and optional `category`
- `PUT /transactions` — update/upsert one record
- `DELETE /transactions/{transaction_id}` — delete by UUID

The request body for insert/search uses JSON arrays for vectors. The vector must
contain exactly 768 numeric values.

## 6. Connect the analytics module

The intended flow is:

1. Node/Express saves the transaction in PostgreSQL.
2. The existing analytics/embedding module calls `generate_embedding(text)`.
3. It passes the embedding and the exact PostgreSQL transaction/user UUIDs to
   `insert_transactions([record])`, or sends the record to `POST /transactions`.
4. Search callers obtain a query embedding from the existing Gemini function,
   then call `search_similar_transactions(...)`.

For batch processing, use `generate_embeddings(texts)` and pass the resulting
vectors into `prepare_qdrant_data(analytics_data)`, then pass those prepared
records to `insert_transactions(records)`.

Example integration (adjust import paths to match the team's actual module):

```python
from analytics.embedding_module import generate_embedding
from qdrant_service.service import insert_transactions

text = "Swiggy food order"
vector = generate_embedding(text)

record = {
    "transaction_id": postgres_transaction["id"],
    "user_id": postgres_transaction["userId"],
    "description": postgres_transaction["description"],
    "merchant": postgres_transaction["merchant"],
    "category": categorized_transaction["category"],
    "amount": float(postgres_transaction["debit"]),
    "date": str(postgres_transaction["date"]),
    "vector": vector,
}
insert_transactions([record])
```

Do not create new transaction IDs in Qdrant. Reuse the IDs from PostgreSQL.
The Python process needs network access to the Qdrant URL; it does not need a
second PostgreSQL database.

## 7. Notes for team integration

- Confirm whether the team's actual user and transaction IDs are UUIDs. This
  implementation validates UUID strings as agreed. If the database uses a
  different ID format, coordinate before changing this validation.
- The analytics output currently lists `merchant`, `amount`, `category`,
  `confidence`, and `embedding`. `confidence` is not required for vector search;
  it can be added to the payload if the team decides to use it.
- Ensure every inserted record has the exact `transaction_id` and `user_id`
  from PostgreSQL. Do not use a generated or transformed ID.
- For production, consider API authentication, Qdrant API-key configuration,
  retries, structured logging, and a background job/queue for ingestion.
