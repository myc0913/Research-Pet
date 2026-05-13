"""Provider test connection service."""

from __future__ import annotations

import logging
import time

from research_pet.providers.llm_client import ProviderError, chat_completion
from research_pet.schemas.provider import ProviderTestRequest, ProviderTestResponse

logger = logging.getLogger("research_pet")


async def test_provider(request: ProviderTestRequest) -> ProviderTestResponse:
    """Test a provider connection with a trivial chat completion."""
    start = time.perf_counter()

    try:
        result = await chat_completion(
            messages=[{"role": "user", "content": "Hi"}],
            model=request.model,
            api_key=request.api_key,
            provider_name=request.provider_name,
            base_url=request.base_url,
            max_tokens=32,
            timeout_seconds=30.0,
        )
        latency_ms = (time.perf_counter() - start) * 1000
        return ProviderTestResponse(
            success=True,
            message="连接成功！API 服务正常响应。",
            model=request.model,
            latency_ms=round(latency_ms, 1),
        )
    except ProviderError as e:
        latency_ms = (time.perf_counter() - start) * 1000
        logger.warning(
            "Provider test failed: provider=%s model=%s error=%s",
            request.provider_name, request.model, e.error_code,
        )
        return ProviderTestResponse(
            success=False,
            message=e.message,
            model=request.model,
            latency_ms=round(latency_ms, 1),
            error_code=e.error_code,
        )
