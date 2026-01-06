from app.validators.base import BaseValidator
from app.schemas.validation import ValidationResultBase
import httpx

class OpenRouterValidator(BaseValidator):
    async def validate(self, token: str) -> ValidationResultBase:
        try:
            async with httpx.AsyncClient() as client:
                # OpenRouter provides an endpoint specifically for checking key status
                # https://openrouter.ai/docs#get-key-info
                response = await client.get(
                    "https://openrouter.ai/api/v1/auth/key",
                    headers={"Authorization": f"Bearer {token}"}
                )
                
                if response.status_code == 200:
                    data = response.json()
                    # Response format: { "data": { "label": "...", "usage": ..., "limit": ..., "is_free_tier": ... } }
                    key_info = data.get("data", {})
                    label = key_info.get("label", "Unknown Label")
                    
                    meta = {
                        "usage": key_info.get("usage"),
                        "limit": key_info.get("limit"),
                        "is_free_tier": key_info.get("is_free_tier")
                    }

                    return ValidationResultBase(
                        is_valid=True,
                        identity=f"Key Label: {label}",
                        account_id=None, # OpenRouter keys don't strictly have an account ID in this response, usually tied to user
                        meta=meta,
                        scopes=[] # Scopes not explicitly returned
                    )
                elif response.status_code == 401:
                    return ValidationResultBase(
                        is_valid=False,
                        raw_response="Invalid API Key (401 Unauthorized)"
                    )
                else:
                    return ValidationResultBase(
                        is_valid=False,
                        raw_response=f"API Error {response.status_code}: {response.text}"
                    )
        except Exception as e:
            return ValidationResultBase(
                is_valid=False,
                raw_response=str(e)
            )
