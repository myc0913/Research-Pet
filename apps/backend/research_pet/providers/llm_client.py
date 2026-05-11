"""OpenAI-compatible LLM client with error classification."""

from __future__ import annotations

import logging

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


def _resolve_base_url(provider_name: str, base_url: str) -> str:
    if base_url:
        return base_url.rstrip("/")
    return _PROVIDER_DEFAULT_BASE_URLS.get(
        provider_name, "https://api.openai.com/v1"
    )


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
) -> str:
    """Send a chat completion request and return the message content.

    Raises ProviderError with a classified error_code on failure.
    """
    import openai

    resolved_url = _resolve_base_url(provider_name, base_url)

    try:
        client = openai.AsyncOpenAI(
            api_key=api_key,
            base_url=resolved_url,
            timeout=timeout_seconds,
        )

        response = await client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )

        content = response.choices[0].message.content
        if content is None:
            raise ProviderError(
                "LLM returned empty response",
                error_code="provider_response_empty",
            )

        return content

    except openai.AuthenticationError as e:
        msg = str(e)
        logger.warning("Provider auth failed: %s", msg[:200])
        raise ProviderError(
            "API key 无效或认证失败，请检查 API Key 是否正确。",
            error_code="provider_auth_failed",
        ) from e

    except openai.APITimeoutError as e:
        logger.warning("Provider timeout: %s", str(e)[:200])
        raise ProviderError(
            "请求超时，请检查网络连接或稍后重试。",
            error_code="provider_timeout",
        ) from e

    except openai.APIConnectionError as e:
        logger.warning("Provider connection failed: %s", str(e)[:200])
        raise ProviderError(
            "无法连接到 API 服务，请检查 Base URL 和网络连接。",
            error_code="provider_connection_failed",
        ) from e

    except openai.APIStatusError as e:
        msg = str(e)
        logger.warning("Provider API error (status=%s): %s", e.status_code, msg[:200])
        raise ProviderError(
            f"API 返回错误 (HTTP {e.status_code})，请检查配置。",
            error_code="provider_response_invalid",
        ) from e

    except openai.APIError as e:
        msg = str(e)
        logger.warning("Provider error: %s", msg[:200])
        raise ProviderError(
            "API 调用失败，请稍后重试。",
            error_code="provider_error",
        ) from e
