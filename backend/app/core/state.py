from typing import Optional, Any

class AppState:
    def __init__(self):
        self.monitor_manager: Optional[Any] = None
        # Components used by monitors
        self.matcher: Optional[Any] = None
        self.organization_matcher: Optional[Any] = None
        self.alert_manager: Optional[Any] = None
        
        # Deprecated: Individual monitors should be accessed via monitor_manager
        # Keeping them for now if any legacy code accesses them directly, 
        # but ideally we should remove them.
        self.github_monitor: Optional[Any] = None
        self.telegram_monitor: Optional[Any] = None
        self.pypi_monitor: Optional[Any] = None
        self.npm_monitor: Optional[Any] = None
        self.pastebin_monitor: Optional[Any] = None

# Global instance
state = AppState()
