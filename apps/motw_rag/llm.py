"""Every OpenAI call the app makes."""

from collections.abc import Iterator
from functools import lru_cache
from typing import TypeVar

import openai
from pydantic import BaseModel

from config import CHAT_MODEL, EMBED_MODEL, OPENAI_API_KEY
from errors import AppError

T = TypeVar("T", bound=BaseModel)


@lru_cache
def client() -> openai.OpenAI:
    if not OPENAI_API_KEY:
        raise AppError("OPENAI_API_KEY is not set. Add it to .env.", "no_api_key")
    return openai.OpenAI(api_key=OPENAI_API_KEY)


def embed(texts: list[str]) -> tuple[list[list[float]], int]:
    try:
        res = client().embeddings.create(model=EMBED_MODEL, input=texts)
    except openai.OpenAIError as exc:
        raise AppError(f"OpenAI embedding failed: {exc}", "openai", 502) from exc
    return [d.embedding for d in res.data], res.usage.total_tokens


def stream(prompt: str) -> Iterator[str | int]:
    """Yields text as it arrives, then the total tokens used as an int."""
    try:
        chunks = client().chat.completions.create(
            model=CHAT_MODEL,
            messages=[{"role": "user", "content": prompt}],
            stream=True,
            stream_options={"include_usage": True},
        )
        for chunk in chunks:
            if chunk.choices and chunk.choices[0].delta.content:
                yield chunk.choices[0].delta.content
            if chunk.usage:
                yield chunk.usage.total_tokens
    except openai.OpenAIError as exc:
        raise AppError(f"OpenAI request failed: {exc}", "openai", 502) from exc


def structured(prompt: str, schema: type[T]) -> tuple[T, int]:
    """A reply that is guaranteed to match `schema`, and the tokens it used."""
    try:
        res = client().chat.completions.parse(
            model=CHAT_MODEL,
            messages=[{"role": "user", "content": prompt}],
            response_format=schema,
        )
    except openai.OpenAIError as exc:
        raise AppError(f"OpenAI request failed: {exc}", "openai", 502) from exc
    message = res.choices[0].message
    if message.parsed is None:
        raise AppError(f"The model declined: {message.refusal or 'empty reply'}", "refused", 502)
    return message.parsed, res.usage.total_tokens
