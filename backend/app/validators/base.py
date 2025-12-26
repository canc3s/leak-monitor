from abc import ABC, abstractmethod
from typing import Tuple, Optional

class BaseValidator(ABC):
    @abstractmethod
    def validate(self, token: str) -> Tuple[bool, Optional[str]]:
        """
        Validates the given token.
        Returns a tuple (is_valid, error_message).
        """
        pass
