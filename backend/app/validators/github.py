from github import Github, GithubException, BadCredentialsException
from app.validators.base import BaseValidator
from typing import Tuple, Optional

class GitHubValidator(BaseValidator):
    def validate(self, token: str) -> Tuple[bool, Optional[str]]:
        try:
            g = Github(token)
            # Try to access the authenticated user to verify the token
            user = g.get_user()
            # Accessing a property forces the API call
            login = user.login
            return True, None
        except BadCredentialsException:
            return False, "Invalid GitHub token: Bad credentials"
        except GithubException as e:
            # Handle other GitHub exceptions (rate limit, etc.)
            # For validation purposes, if we can't verify it, we might consider it invalid or just return the error.
            # But specifically for "Bad credentials", we know it's invalid.
            return False, f"GitHub validation failed: {str(e)}"
        except Exception as e:
            return False, f"An unexpected error occurred: {str(e)}"
