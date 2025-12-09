from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError
from app.models.finding import FindingModel
import hashlib
import time

async def create_finding(session: AsyncSession, finding_data: dict):
    """
    Create a new finding using hash-based deduplication.
    """
    # 1. Compute Hash
    unique_string = f"{finding_data['rule_id']}|{finding_data['url']}|{finding_data['match_content']}"
    content_hash = hashlib.sha256(unique_string.encode('utf-8')).hexdigest()

    # 2. Prepare Object
    finding = FindingModel(
        rule_id=finding_data['rule_id'],
        description=finding_data.get('description'),
        severity=finding_data.get('severity', 'medium'),
        match_content=finding_data['match_content'],
        file_path=finding_data.get('file_path'),
        url=finding_data['url'],
        source=finding_data.get('source', 'unknown'),
        status="new",
        timestamp=time.time(),
        content_hash=content_hash
    )

    # 3. Try Insert
    try:
        session.add(finding)
        await session.commit()
        await session.refresh(finding)
        return finding
    except IntegrityError:
        await session.rollback()
        return None # Duplicate detected by DB constraint
