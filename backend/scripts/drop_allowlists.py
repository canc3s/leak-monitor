import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text

DATABASE_URL = "mysql+aiomysql://leakuser:leakpassword@db:3306/leak_monitor"

async def drop_table():
    engine = create_async_engine(DATABASE_URL, echo=True)
    async with engine.begin() as conn:
        await conn.execute(text("DROP TABLE IF EXISTS global_allowlists"))
    print("Table global_allowlists dropped.")

if __name__ == "__main__":
    asyncio.run(drop_table())
