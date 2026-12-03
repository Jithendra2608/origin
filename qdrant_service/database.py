from qdrant_client import QdrantClient
try:
    from .config import QDRANT_URL, QDRANT_API_KEY
except ImportError:
    from config import QDRANT_URL, QDRANT_API_KEY

def get_client() -> QdrantClient:
    """Create a Qdrant client using environment-based configuration."""
    return QdrantClient(url=QDRANT_URL, api_key=QDRANT_API_KEY)
