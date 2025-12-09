from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    
    # Database
    DATABASE_URL: str = "mysql+aiomysql://leakuser:leakpassword@localhost:3306/leak_monitor"
    
    
    class Config:
        env_file = ".env"

settings = Settings()
