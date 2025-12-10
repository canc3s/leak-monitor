import asyncio
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db.session import engine
from sqlalchemy import text

async def check_schema():
    async with engine.connect() as conn:
        result = await conn.execute(text("DESCRIBE findings"))
        columns = result.fetchall()
        print("Columns in findings table:")
        for col in columns:
            print(col)

if __name__ == "__main__":
    asyncio.run(check_schema())
