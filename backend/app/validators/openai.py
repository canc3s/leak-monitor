from app.validators.base import BaseValidator
from app.schemas.validation import ValidationResultBase
import httpx

class OpenAIValidator(BaseValidator):
    async def validate(self, token: str) -> ValidationResultBase:
        try:
            async with httpx.AsyncClient() as client:
                # Use list models endpoint to verify key
                response = await client.get(
                    "https://api.openai.com/v1/models",
                    headers={"Authorization": f"Bearer {token}"}
                )
                
                if response.status_code == 200:
                    data = response.json()
                    # Extract Organization ID if available in headers
                    org_id = response.headers.get("openai-organization")
                    
                    return ValidationResultBase(
                        is_valid=True,
                        identity=f"Org: {org_id}" if org_id else "Valid API Key",
                        account_id=org_id,
                        meta={
                            "models_count": len(data.get("data", [])),
                            "processing_time": response.headers.get("openai-processing-ms")
                        }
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
