import os
from dotenv import load_dotenv

load_dotenv()

QDRANT_URL = os.getenv("QDRANT_URL", "http://localhost:6333")
QDRANT_API_KEY = os.getenv("QDRANT_API_KEY") or None
COLLECTION_NAME = os.getenv("QDRANT_COLLECTION", "transaction_embeddings")
VECTOR_SIZE = int(os.getenv("VECTOR_SIZE", "768"))

if VECTOR_SIZE != 768:
    raise ValueError("ORIGIN expects VECTOR_SIZE=768.")
