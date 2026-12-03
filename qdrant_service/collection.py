from qdrant_client.http.models import Distance, VectorParams
try:
    from .config import COLLECTION_NAME, VECTOR_SIZE
    from .database import get_client
except ImportError:
    from config import COLLECTION_NAME, VECTOR_SIZE
    from database import get_client

def initialize_collection() -> None:
    """Create the collection if it does not already exist."""
    client = get_client()
    if not client.collection_exists(COLLECTION_NAME):
        client.create_collection(
            collection_name=COLLECTION_NAME,
            vectors_config=VectorParams(size=VECTOR_SIZE, distance=Distance.COSINE),
        )
    client.close()

if __name__ == "__main__":
    initialize_collection()
    print(f"Collection ready: {COLLECTION_NAME}")
