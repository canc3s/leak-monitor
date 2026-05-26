from app.validators.base import BaseValidator
from app.schemas.validation import ValidationResultBase
import httpx

class OpenRouterValidator(BaseValidator):
    async def validate(self, token: str) -> ValidationResultBase:
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    "https://openrouter.ai/api/v1/key",
                    headers={"Authorization": f"Bearer {token.strip()}"}
                )

                if response.status_code == 200:
                    data = response.json()
                    key_info = data.get("data", {})
                    label = key_info.get("label", "Unknown Label")

                    meta = {
                        "limit": key_info.get("limit"),
                        "limit_remaining": key_info.get("limit_remaining"),
                        "limit_reset": key_info.get("limit_reset"),
                        "is_free_tier": key_info.get("is_free_tier"),
                        "usage": key_info.get("usage"),
                    }

                    return ValidationResultBase(
                        is_valid=True,
                        identity=label,
                        meta=meta,
                        scopes=[]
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
