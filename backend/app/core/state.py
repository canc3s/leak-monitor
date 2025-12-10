from typing import Optional, Any

class AppState:
    def __init__(self):
        self.github_monitor: Optional[Any] = None
        self.telegram_monitor: Optional[Any] = None
        self.pypi_monitor: Optional[Any] = None
        self.npm_monitor: Optional[Any] = None
        self.pastebin_monitor: Optional[Any] = None
        self.matcher: Optional[Any] = None

# Global instance
state = AppState()
