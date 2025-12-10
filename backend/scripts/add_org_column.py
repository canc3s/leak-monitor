import asyncio
import sys
import os

# Add backend directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db.session import engine
from sqlalchemy import text

async def add_column():
    async with engine.begin() as conn:
        try:
            await conn.execute(text("ALTER TABLE findings ADD COLUMN organization_id INTEGER NULL"))
            await conn.execute(text("CREATE INDEX ix_findings_organization_id ON findings (organization_id)"))
            print("Successfully added organization_id column and index.")
        except Exception as e:
            print(f"Error adding column (might already exist): {e}")

if __name__ == "__main__":
    asyncio.run(add_column())
