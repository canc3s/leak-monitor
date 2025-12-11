from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete, func
from app.models.rule import RuleModel
from app.schemas.rule import Rule
from typing import List, Optional

async def get_rules(session: AsyncSession, skip: int = 0, limit: int = 1000) -> List[RuleModel]:
    result = await session.execute(select(RuleModel).offset(skip).limit(limit))
    return result.scalars().all()

async def get_all_enabled_rules(session: AsyncSession) -> List[RuleModel]:
    result = await session.execute(select(RuleModel).where(RuleModel.is_enabled == True))
    return result.scalars().all()

async def get_rule(session: AsyncSession, rule_id: str) -> Optional[RuleModel]:
    result = await session.execute(select(RuleModel).where(RuleModel.id == rule_id))
    return result.scalar_one_or_none()

async def create_rule(session: AsyncSession, rule: Rule) -> RuleModel:
    db_rule = RuleModel(
        id=rule.id,
        description=rule.description,
        regex=rule.regex,
        keywords=rule.keywords,
        entropy=rule.entropy if rule.entropy is not None else 0.0,
        secret_group=rule.secretGroup if rule.secretGroup is not None else 0,
        path=rule.path if rule.path is not None else "",
        allowlists=[al.dict() for al in rule.allowlists],
        tags=rule.tags,
        severity=rule.severity,
        is_enabled=rule.is_enabled,
        save_context=rule.save_context,
        source=rule.source
    )
    session.add(db_rule)
    await session.commit()
    await session.refresh(db_rule)
    return db_rule

async def update_rule(session: AsyncSession, rule_id: str, rule_data: dict) -> Optional[RuleModel]:
    stmt = update(RuleModel).where(RuleModel.id == rule_id).values(**rule_data).execution_options(synchronize_session="fetch")
    await session.execute(stmt)
    await session.commit()
    return await get_rule(session, rule_id)

async def delete_rule(session: AsyncSession, rule_id: str):
    stmt = delete(RuleModel).where(RuleModel.id == rule_id)
    await session.execute(stmt)
    await session.commit()

async def sync_rules_from_list(session: AsyncSession, rules: List[Rule], source: str = "gitleaks"):
    """
    Sync rules from a list (e.g. parsed from TOML).
    Only adds NEW rules. Does not overwrite existing ones to preserve custom edits.
    """
    count = 0
    detected = len(rules)
    for rule in rules:
        existing = await get_rule(session, rule.id)
        if not existing:
            rule.source = source
            await create_rule(session, rule)
            count += 1
    return detected, count
