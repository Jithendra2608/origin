
from qdrant_client.models import VectorParams, Distance

from config import COLLECTION_NAME, VECTOR_SIZE
from database import get_qdrant_client


def create_collection():
    """Create the collection if it does not already exist."""

    client = get_qdrant_client()

    collections = client.get_collections().collections

    existing_names = [collection.name for collection in collections]

    if COLLECTION_NAME not in existing_names:
        client.create_collection(
            collection_name=COLLECTION_NAME,
            vectors_config=VectorParams(
                size=VECTOR_SIZE,
                distance=Distance.COSINE
            )
        )
        print(f"Collection '{COLLECTION_NAME}' created successfully.")
    else:
        print(f"Collection '{COLLECTION_NAME}' already exists.")

