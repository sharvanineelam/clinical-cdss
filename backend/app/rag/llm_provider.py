"""LLM Provider abstraction for Clinical CDSS.

Supports local Ollama and OpenAI-compatible API providers via LangChain,
with fast liveness verification and structured fallback handling when LLM is unavailable.
"""

import logging
import os
from typing import Any, Dict, Optional, Union
import httpx

try:
    from app.config import settings
except ImportError:
    class _SettingsFallback:
        LLM_PROVIDER = "ollama"
        LLM_BASE_URL = "http://localhost:11434"
        LLM_MODEL = "llama3"
    settings = _SettingsFallback()

logger = logging.getLogger(__name__)

FALLBACK_RESPONSE: Dict[str, Any] = {
    "status": "llm_unavailable",
    "message": (
        "LLM service is not available. Clinical analysis requires a running LLM. "
        "Please configure an Ollama instance or OpenAI-compatible API."
    ),
    "fallback_used": True
}


class LLMProvider:
    """Manages LLM communication and provides fallback responses when offline."""

    def __init__(
        self,
        provider: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
        api_key: Optional[str] = None,
    ):
        self.provider = (provider or getattr(settings, "LLM_PROVIDER", "ollama")).lower()
        self.base_url = (base_url or getattr(settings, "LLM_BASE_URL", "http://localhost:11434")).rstrip("/")
        self.model = model or getattr(settings, "LLM_MODEL", "llama3")
        self.api_key = api_key or os.getenv("LLM_API_KEY", "no-key")
        self._chat_model = None
        self._init_client()

    def _init_client(self) -> None:
        """Initialize the LangChain chat client based on provider."""
        try:
            if self.provider == "ollama":
                try:
                    from langchain_community.chat_models import ChatOllama
                    self._chat_model = ChatOllama(
                        base_url=self.base_url,
                        model=self.model,
                        temperature=0.1,
                        timeout=30.0
                    )
                except Exception as exc:
                    logger.warning(f"Could not initialize ChatOllama: {exc}")
                    self._chat_model = None

            elif self.provider in ("openai_compatible", "openai"):
                try:
                    from langchain_community.chat_models import ChatOpenAI
                    self._chat_model = ChatOpenAI(
                        openai_api_base=self.base_url,
                        model_name=self.model,
                        openai_api_key=self.api_key,
                        temperature=0.1,
                        timeout=30.0
                    )
                except Exception as exc:
                    logger.warning(f"Could not initialize ChatOpenAI: {exc}")
                    self._chat_model = None
            else:
                logger.warning(f"Unknown LLM provider: {self.provider}")
                self._chat_model = None
        except Exception as exc:
            logger.warning(f"LLM initialization encountered error: {exc}")
            self._chat_model = None

    def is_available(self) -> bool:
        """Check if the LLM provider service is reachable via HTTP."""
        try:
            with httpx.Client(timeout=2.0) as client:
                if self.provider == "ollama":
                    # Ollama exposes /api/tags or /api/version
                    resp = client.get(f"{self.base_url}/api/tags")
                    return resp.status_code == 200
                elif self.provider in ("openai_compatible", "openai"):
                    # OpenAI endpoints typically respond to /v1/models or root
                    headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
                    resp = client.get(f"{self.base_url}/v1/models", headers=headers)
                    return resp.status_code in (200, 401, 403)
                else:
                    resp = client.get(self.base_url)
                    return resp.status_code < 500
        except Exception:
            return False

    def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None
    ) -> Union[str, Dict[str, Any]]:
        """Send prompt to LLM and return text response or structured fallback.

        Args:
            prompt: User/query prompt text.
            system_prompt: Optional system instruction.

        Returns:
            String response if LLM executed, or structured fallback dictionary
            if LLM is unavailable.
        """
        # First check availability without hanging
        if not self.is_available():
            logger.info("LLM is currently unavailable; returning structured fallback response.")
            return dict(FALLBACK_RESPONSE)

        # Attempt invocation through LangChain chat model
        if self._chat_model is not None:
            try:
                from langchain_core.messages import HumanMessage, SystemMessage
                messages = []
                if system_prompt:
                    messages.append(SystemMessage(content=system_prompt))
                messages.append(HumanMessage(content=prompt))

                response = self._chat_model.invoke(messages)
                if response and hasattr(response, "content") and response.content:
                    return str(response.content).strip()
            except Exception as exc:
                logger.warning(f"LangChain chat invocation failed: {exc}. Trying direct HTTP API.")

        # Fallback to direct HTTP API if LangChain client encountered an issue
        try:
            return self._generate_http_direct(prompt, system_prompt)
        except Exception as exc:
            logger.error(f"Direct HTTP generation failed: {exc}")
            return dict(FALLBACK_RESPONSE)

    def _generate_http_direct(self, prompt: str, system_prompt: Optional[str] = None) -> Union[str, Dict[str, Any]]:
        """Direct REST fallback for Ollama or OpenAI-compatible endpoints."""
        with httpx.Client(timeout=30.0) as client:
            if self.provider == "ollama":
                payload = {
                    "model": self.model,
                    "prompt": prompt,
                    "system": system_prompt or "",
                    "stream": False,
                    "options": {"temperature": 0.1}
                }
                res = client.post(f"{self.base_url}/api/generate", json=payload)
                if res.status_code == 200:
                    data = res.json()
                    return str(data.get("response", "")).strip()
            elif self.provider in ("openai_compatible", "openai"):
                headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
                messages = []
                if system_prompt:
                    messages.append({"role": "system", "content": system_prompt})
                messages.append({"role": "user", "content": prompt})
                payload = {
                    "model": self.model,
                    "messages": messages,
                    "temperature": 0.1
                }
                res = client.post(f"{self.base_url}/v1/chat/completions", json=payload, headers=headers)
                if res.status_code == 200:
                    data = res.json()
                    choices = data.get("choices", [])
                    if choices:
                        return str(choices[0].get("message", {}).get("content", "")).strip()

        return dict(FALLBACK_RESPONSE)

    def get_status(self) -> Dict[str, Any]:
        """Return provider configuration and real-time connectivity status."""
        available = self.is_available()
        return {
            "provider": self.provider,
            "base_url": self.base_url,
            "model": self.model,
            "available": available,
            "status": "operational" if available else "offline"
        }


# Singleton pattern
_llm_provider: Optional[LLMProvider] = None


def get_llm_provider(force_reload: bool = False) -> LLMProvider:
    """Return the global LLMProvider singleton instance."""
    global _llm_provider
    if _llm_provider is None or force_reload:
        _llm_provider = LLMProvider()
    return _llm_provider
