from typing import Optional
from app.validators.base import BaseValidator
from app.validators.github import GitHubValidator
from app.validators.openai import OpenAIValidator
from app.validators.openrouter import OpenRouterValidator
from app.validators.email import EmailValidator

_email_validator = EmailValidator()

# Map specific rule IDs to validators for precise matching
VALIDATOR_MAP = {
    "github-pat": GitHubValidator(),
    "github-oauth": GitHubValidator(),
    "github-fine-grained-pat": GitHubValidator(),
    "openai-api-key": OpenAIValidator(),
    "openrouter-api-key": OpenRouterValidator(),
    "smtp-credentials": _email_validator,
    "pop3-credentials": _email_validator,
    "imap-credentials": _email_validator,
}

def get_validator(validator_id: str) -> Optional[BaseValidator]:
    """
    Get a validator instance by exact validator_id (usually matches rule_id)
    or by fuzzy matching.
    """
    if validator_id in VALIDATOR_MAP:
        return VALIDATOR_MAP[validator_id]

    # Fuzzy fallback
    vid = validator_id.lower()
    if "github" in vid:
        return VALIDATOR_MAP["github-pat"]
    if "openai" in vid:
        return VALIDATOR_MAP["openai-api-key"]
    if "openrouter" in vid:
        return VALIDATOR_MAP["openrouter-api-key"]
    if any(p in vid for p in ("smtp", "pop3", "imap", "email")):
        return _email_validator

    return None

def get_supported_validators():
    return [
        {"id": "github", "name": "GitHub Validator", "description": "Validates GitHub PATs and OAuth tokens"},
        {"id": "openai", "name": "OpenAI Validator", "description": "Validates OpenAI API Keys"},
        {"id": "openrouter", "name": "OpenRouter Validator", "description": "Validates OpenRouter API Keys"},
        {"id": "email", "name": "Email Validator", "description": "Validates SMTP/POP3/IMAP credentials via URI (e.g. smtp://user:pass@host:587) or JSON"},
    ]
