from github import Github, GithubException, BadCredentialsException
from app.validators.base import BaseValidator
from app.schemas.validation import ValidationResultBase
import asyncio
from concurrent.futures import ThreadPoolExecutor

class GitHubValidator(BaseValidator):
    # Use a thread pool to run synchronous PyGithub calls
    _executor = ThreadPoolExecutor(max_workers=5)

    async def validate(self, token: str) -> ValidationResultBase:
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(self._executor, self._validate_sync, token)

    def _validate_sync(self, token: str) -> ValidationResultBase:
        try:
            g = Github(token)
            # Accessing properties forces API calls
            user = g.get_user()
            login = user.login
            user_id = user.id
            
            # Try to fetch additional info
            email = user.email
            name = user.name
            
            # Scopes are usually in the response headers of the last request
            # PyGithub exposes this via oauth_scopes on the instance
            scopes = g.oauth_scopes or []
            
            # Rate limit info
            rate_limit = g.get_rate_limit().rate
            
            return ValidationResultBase(
                is_valid=True,
                identity=login,
                account_id=str(user_id),
                scopes=scopes,
                meta={
                    "name": name,
                    "email": email,
                    "type": user.type,
                    "rate_limit_remaining": rate_limit.remaining,
                    "rate_limit_limit": rate_limit.limit
                }
            )
        except BadCredentialsException:
            return ValidationResultBase(
                is_valid=False, 
                raw_response="Bad credentials"
            )
        except GithubException as e:
            return ValidationResultBase(
                is_valid=False, 
                raw_response=f"GitHub API Error: {e.status} {e.data}"
            )
        except Exception as e:
            return ValidationResultBase(
                is_valid=False, 
                raw_response=str(e)
            )
