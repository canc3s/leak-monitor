from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError
from sqlalchemy import select
from app.models.finding import FindingModel
from app.models.finding_context import FindingContextModel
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
        content_hash=content_hash,
        organization_id=finding_data.get('organization_id') or 0
    )

    # 3. Try Insert
    try:
        session.add(finding)
        await session.commit()
        await session.refresh(finding)

        # 4. Save Context if available
        if finding_data.get('context'):
            from app.models.finding_context import FindingContextModel
            context_entry = FindingContextModel(
                finding_id=finding.id,
                context=finding_data['context']
            )
            session.add(context_entry)
            await session.commit()

        return finding
    except IntegrityError:
        await session.rollback()
        return None  # Duplicate detected by DB constraint
    except Exception:
        await session.rollback()
        raise

async def update_finding_status(session: AsyncSession, finding_id: int, status: str):
    stmt = select(FindingModel).where(FindingModel.id == finding_id)
    result = await session.execute(stmt)
    finding = result.scalar_one_or_none()
    
    if finding:
        finding.status = status
        await session.commit()
        await session.refresh(finding)
        return finding
    return None

async def delete_finding(session: AsyncSession, finding_id: int):
    stmt = select(FindingModel).where(FindingModel.id == finding_id)
    result = await session.execute(stmt)
    finding = result.scalar_one_or_none()
    
    if finding:
        await session.delete(finding)
        await session.commit()
        return True
    return False

async def delete_findings(session: AsyncSession, finding_ids: list[int]):
    # Use delete statement for bulk deletion
    from sqlalchemy import delete
    stmt = delete(FindingModel).where(FindingModel.id.in_(finding_ids))
    await session.execute(stmt)
    await session.commit()
    return True

async def delete_findings_by_rule(session: AsyncSession, rule_id: str):
    from sqlalchemy import delete
    stmt = delete(FindingModel).where(FindingModel.rule_id == rule_id)
    result = await session.execute(stmt)
    await session.commit()
    return result.rowcount
