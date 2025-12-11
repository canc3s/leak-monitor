import asyncio
import os
import sys

# Add backend directory to path
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))

from app.db.session import engine
from sqlalchemy import text

async def migrate():
    async with engine.begin() as conn:
        print("Starting migration...")
        
        # 1. Add save_context to rules table
        try:
            print("Adding save_context column to rules table...")
            await conn.execute(text("ALTER TABLE rules ADD COLUMN save_context BOOLEAN DEFAULT FALSE"))
            print("Column added successfully.")
        except Exception as e:
            print(f"Column might already exist: {e}")

        # 2. Create finding_contexts table
        try:
            print("Creating finding_contexts table...")
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS finding_contexts (
                    id INTEGER PRIMARY KEY AUTO_INCREMENT,
                    finding_id INTEGER NOT NULL,
                    context TEXT NOT NULL,
                    UNIQUE KEY ix_finding_contexts_finding_id (finding_id),
                    FOREIGN KEY (finding_id) REFERENCES findings(id) ON DELETE CASCADE
                )
            """))
            print("Table created successfully.")
        except Exception as e:
            print(f"Error creating table: {e}")

        print("Migration completed.")

if __name__ == "__main__":
    asyncio.run(migrate())
