from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    
    # Database
    DATABASE_URL: str = "mysql+aiomysql://leakuser:leakpassword@localhost:3306/leak_monitor"
    
    # Scanning Limits
    MAX_FILE_SIZE_BYTES: int = 1024 * 1024 # 1MB
    CONTEXT_CHARS: int = 250
    
    # Monitor Intervals (seconds)
    MONITOR_INTERVAL_GITHUB: int = 60
    GITHUB_REQUEST_DELAY: float = 0.6 # Seconds between requests to respect rate limit (5000/hr)
    MONITOR_INTERVAL_GITLAB: int = 60
    MONITOR_INTERVAL_PASTEBIN: int = 60
    MONITOR_INTERVAL_PYPI: int = 300
    MONITOR_INTERVAL_NPM: int = 300
    
    class Config:
        env_file = ".env"

settings = Settings()
