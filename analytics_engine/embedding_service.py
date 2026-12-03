
import math
from typing import Sequence

from google import genai
from google.genai import types
from google.genai.errors import APIError
from dotenv import load_dotenv
from pathlib import Path

try:
    from qdrant_service.config import VECTOR_SIZE
except ImportError:
    from config import VECTOR_SIZE

# Load the project's root .env file
PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")

MODEL_NAME = "gemini-embedding-2"
OUTPUT_DIMENSION = VECTOR_SIZE

if OUTPUT_DIMENSION != 768:
    raise ValueError("Expected embedding dimension of 768.")

api_key = __import__("os").getenv("GEMINI_API_KEY")

if not api_key:
    raise RuntimeError("GEMINI_API_KEY is missing from the project .env file.")

client = genai.Client(api_key=api_key)


def _validate_text(text: str) -> str:
    if not isinstance(text, str):
        raise TypeError("Embedding input must be a string.")

    text = text.strip()

    if not text:
        raise ValueError("Embedding input cannot be empty.")

    return text


def _validate_vector(vector: Sequence[float]) -> list[float]:
    values = [float(value) for value in vector]

    if len(values) != OUTPUT_DIMENSION:
        raise ValueError(
            f"Expected {OUTPUT_DIMENSION} dimensions, received {len(values)}."
        )

    if not all(math.isfinite(value) for value in values):
        raise ValueError("Embedding contains invalid numeric values.")

    return values


def generate_embedding(text: str) -> list[float]:
    """Generate one 768-dimensional Gemini embedding."""
    text = _validate_text(text)

    try:
        response = client.models.embed_content(
            model=MODEL_NAME,
            contents=text,
            config=types.EmbedContentConfig(
                output_dimensionality=OUTPUT_DIMENSION
            ),
        )

        if not response.embeddings:
            raise RuntimeError("Gemini returned no embedding.")

        return _validate_vector(response.embeddings[0].values)

    except APIError as exc:
        raise RuntimeError(f"Gemini embedding API failed: {exc}") from exc

def generate_embeddings(texts: list[str]) -> list[list[float]]:
    """Generate embeddings individually while preserving input order."""
    if not isinstance(texts, list):
        raise TypeError("texts must be a list of strings.")

    if not texts:
        return []

    validated_texts = [_validate_text(text) for text in texts]
    vectors = []

    for index, text in enumerate(validated_texts):
        try:
            vector = generate_embedding(text)
            vectors.append(vector)
        except Exception as exc:
            raise RuntimeError(
                f"Failed to generate embedding for item at index {index}: {exc}"
            ) from exc

    return vectors
