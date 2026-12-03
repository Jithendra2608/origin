from qdrant_client import QdrantClient

try:
    from .config import QDRANT_URL, QDRANT_API_KEY
except ImportError:
    from config import QDRANT_URL, QDRANT_API_KEY


def get_qdrant_client() -> QdrantClient:
    """Create a Qdrant client using environment-based configuration."""

    if QDRANT_API_KEY:
        return QdrantClient(
            url=QDRANT_URL,
            api_key=QDRANT_API_KEY
        )

    return QdrantClient(url=QDRANT_URL)


def get_client() -> QdrantClient:
    """Compatibility wrapper for existing imports."""
    return get_qdrant_client()

from qdrant_client import QdrantClient

from .config import QDRANT_URL, QDRANT_API_KEY


def get_qdrant_client():
    """Create a Qdrant client using environment-based configuration."""

    if QDRANT_API_KEY:
        return QdrantClient(
            url=QDRANT_URL,
            api_key=QDRANT_API_KEY
        )

    return QdrantClient(url=QDRANT_URL)

from qdrant_client import QdrantClient
try:
    from .config import QDRANT_URL, QDRANT_API_KEY
except ImportError:
    from config import QDRANT_URL, QDRANT_API_KEY

def get_client() -> QdrantClient:
    """Create a Qdrant client using environment-based configuration."""
    return QdrantClient(url=QDRANT_URL, api_key=QDRANT_API_KEY)

