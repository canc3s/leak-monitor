import asyncio
from telethon import TelegramClient
from app.core.config import settings

async def main():
    print(f"Authenticating Telegram Session: {settings.TELEGRAM_SESSION_NAME}")
    print(f"API ID: {settings.TELEGRAM_API_ID}")
    
    client = TelegramClient(settings.TELEGRAM_SESSION_NAME, settings.TELEGRAM_API_ID, settings.TELEGRAM_API_HASH)
    
    await client.start()
    print("Authentication successful! Session file created.")
    print(f"You can now restart the backend to use the '{settings.TELEGRAM_SESSION_NAME}.session' file.")
    await client.disconnect()

if __name__ == "__main__":
    asyncio.run(main())
