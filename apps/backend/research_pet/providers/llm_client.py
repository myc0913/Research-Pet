"""OpenAI-compatible LLM client with error classification and diagnostics."""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any

logger = logging.getLogger("research_pet")


class ProviderError(Exception):
    """Classified provider failure."""

    def __init__(self, message: str, error_code: str) -> None:
        self.message = message
        self.error_code = error_code
        super().__init__(message)


_PROVIDER_DEFAULT_BASE_URLS: dict[str, str] = {
    "openai": "https://api.openai.com/v1",
    "deepseek": "https://api.deepseek.com/v1",
    "longcat": "https://api.longcat.chat/v1",
}

# Providers known to support response_format json_object.
# DeepSeek API (api.deepseek.com) is OpenAI-compatible and supports json_object.
_PROVIDERS_SUPPORTING_JSON_OBJECT: set[str] = {"openai", "deepseek", "longcat"}


def _resolve_base_url(provider_name: str, base_url: str) -> str:
    if base_url:
        return base_url.rstrip("/")
    return _PROVIDER_DEFAULT_BASE_URLS.get(
        provider_name, "https://api.openai.com/v1"
    )


@dataclass
class ChatResult:
    """Result from a chat completion call including diagnostics."""

    content: str
    finish_reason: str | None = None
    provider_name: str = ""
    model: str = ""
    structured_mode: str = "prompt_only"  # "json_object" | "prompt_only"
    diagnostics: dict = field(default_factory=dict)


def _supports_json_object(provider_name: str) -> bool:
    """Check if a provider is known to support response_format json_object."""
    return provider_name.lower() in _PROVIDERS_SUPPORTING_JSON_OBJECT


async def chat_completion(
    messages: list[dict],
    *,
    model: str,
    api_key: str,
    provider_name: str = "",
    base_url: str = "",
    temperature: float = 0.3,
    max_tokens: int = 2048,
    timeout_seconds: float = 60.0,
    response_format: dict | None = None,
) -> ChatResult:
    """Send a chat completion request and return the message content with diagnostics.

    Args:
        messages: Chat messages list.
        model: Model name.
        api_key: API key.
        provider_name: Provider identifier (openai/deepseek/longcat/custom).
        base_url: Override base URL.
        temperature: Sampling temperature.
        max_tokens: Max completion tokens.
        timeout_seconds: Request timeout.
        response_format: Optional OpenAI response_format dict, e.g.
            {"type": "json_object"}. If None and the provider supports it,
            defaults to {"type": "json_object"} for structured JSON output.

    Returns:
        ChatResult with content, finish_reason, and diagnostics.

    Raises:
        ProviderError: With a classified error_code on failure.
    """
    import openai

    resolved_url = _resolve_base_url(provider_name, base_url)

    # Determine structured output mode
    structured_mode: str
    actual_response_format: dict | None = None

    if response_format is not None:
        # Caller explicitly requested a format
        actual_response_format = response_format
        structured_mode = response_format.get("type", "prompt_only")
    elif _supports_json_object(provider_name):
        # Default: use json_object for known-compatible providers
        actual_response_format = {"type": "json_object"}
        structured_mode = "json_object"
    else:
        structured_mode = "prompt_only"

    diag: dict[str, Any] = {
        "provider_call_attempted": True,
        "provider_name": provider_name,
        "structured_mode": structured_mode,
        "attempted_modes": [structured_mode],
    }

    try:
        client = openai.AsyncOpenAI(
            api_key=api_key,
            base_url=resolved_url,
            timeout=timeout_seconds,
        )

        create_kwargs: dict[str, Any] = {
            "model": model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if actual_response_format is not None:
            create_kwargs["response_format"] = actual_response_format

        response = await client.chat.completions.create(**create_kwargs)

        content = response.choices[0].message.content
        finish_reason = response.choices[0].finish_reason or None

        diag["provider_call_succeeded"] = True
        diag["finish_reason"] = finish_reason

        # Check for truncation hints
        if finish_reason == "length":
            diag["truncation_hint"] = True
        elif finish_reason == "stop":
            diag["truncation_hint"] = False

        if content is None:
            raise ProviderError(
                "LLM returned empty response",
                error_code="provider_response_empty",
            )

        return ChatResult(
            content=content,
            finish_reason=finish_reason,
            provider_name=provider_name,
            model=model,
            structured_mode=structured_mode,
            diagnostics=diag,
        )

    except openai.AuthenticationError as e:
        msg = str(e)
        logger.warning("Provider auth failed: %s", msg[:200])
        diag["provider_call_succeeded"] = False
        diag["error_code"] = "provider_auth_failed"
        raise ProviderError(
            "API key 无效或认证失败，请检查 API Key 是否正确。",
            error_code="provider_auth_failed",
        ) from e

    except openai.APITimeoutError as e:
        logger.warning("Provider timeout: %s", str(e)[:200])
        diag["provider_call_succeeded"] = False
        diag["error_code"] = "provider_timeout"
        raise ProviderError(
            "请求超时，请检查网络连接或稍后重试。",
            error_code="provider_timeout",
        ) from e

    except openai.APIConnectionError as e:
        logger.warning("Provider connection failed: %s", str(e)[:200])
        diag["provider_call_succeeded"] = False
        diag["error_code"] = "provider_connection_failed"
        raise ProviderError(
            "无法连接到 API 服务，请检查 Base URL 和网络连接。",
            error_code="provider_connection_failed",
        ) from e

    except openai.APIStatusError as e:
        msg = str(e)
        logger.warning("Provider API error (status=%s): %s", e.status_code, msg[:200])
        diag["provider_call_succeeded"] = False
        diag["error_code"] = "provider_response_invalid"
        # If json_object was tried and failed, note it
        if structured_mode == "json_object":
            diag["json_object_mode_failed"] = True
        raise ProviderError(
            f"API 返回错误 (HTTP {e.status_code})，请检查配置。",
            error_code="provider_response_invalid",
        ) from e

    except openai.APIError as e:
        msg = str(e)
        logger.warning("Provider error: %s", msg[:200])
        diag["provider_call_succeeded"] = False
        diag["error_code"] = "provider_error"
        raise ProviderError(
            "API 调用失败，请稍后重试。",
            error_code="provider_error",
        ) from e


async def chat_completion_with_repair(
    messages: list[dict],
    *,
    model: str,
    api_key: str,
    provider_name: str = "",
    base_url: str = "",
    temperature: float = 0.3,
    max_tokens: int = 2048,
    timeout_seconds: float = 60.0,
    response_format: dict | None = None,
) -> ChatResult:
    """Like chat_completion, but falls back to prompt-only if json_object fails.

    Used for providers where json_object support is uncertain.
    """
    try:
        return await chat_completion(
            messages=messages,
            model=model,
            api_key=api_key,
            provider_name=provider_name,
            base_url=base_url,
            temperature=temperature,
            max_tokens=max_tokens,
            timeout_seconds=timeout_seconds,
            response_format=response_format,
        )
    except ProviderError as e:
        # If json_object failed, retry without it
        actual_rf = response_format or {"type": "json_object"}
        was_structured = actual_rf.get("type") == "json_object"

        if was_structured and e.error_code in (
            "provider_response_invalid",
            "provider_error",
        ):
            logger.info(
                "json_object mode failed for provider=%s, retrying with prompt_only",
                provider_name,
            )
            return await chat_completion(
                messages=messages,
                model=model,
                api_key=api_key,
                provider_name=provider_name,
                base_url=base_url,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout_seconds=timeout_seconds,
                response_format=None,  # prompt_only fallback
            )
        raise
