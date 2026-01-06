from abc import ABC, abstractmethod
from app.schemas.validation import ValidationResultBase

class BaseValidator(ABC):
    @abstractmethod
    async def validate(self, token: str) -> ValidationResultBase:
        """
        Validates the token and returns a ValidationResultBase object.
        """
        pass
