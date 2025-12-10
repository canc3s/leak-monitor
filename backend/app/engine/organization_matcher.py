import re
from typing import List, Optional, Dict
from app.schemas.organization import Organization

class OrganizationMatcher:
    def __init__(self, organizations: List[Organization]):
        self.organizations = organizations
        self.patterns = {}
        self._compile_patterns()

    def _compile_patterns(self):
        for org in self.organizations:
            try:
                self.patterns[org.id] = re.compile(org.pattern, re.IGNORECASE)
            except re.error as e:
                print(f"Invalid regex for organization {org.name}: {e}")

    def match(self, content: str) -> Optional[int]:
        """
        Match content against organization patterns.
        Returns the ID of the first matching organization, or None.
        """
        for org_id, pattern in self.patterns.items():
            if pattern.search(content):
                return org_id
        return None
