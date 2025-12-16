from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db
from app.schemas.rule import Rule
from app.db import crud_rules, crud_allowlist
from app.engine.loader import load_rules_from_toml
from app.schemas.allowlist import GlobalAllowlistCreate
import httpx
import os
import tempfile
from app.core.state import state

from app.models.allowlist import GlobalAllowlistModel
from sqlalchemy import select

router = APIRouter()


@router.get("", response_model=list[Rule])
async def read_rules(skip: int = 0, limit: int = 10000, db: AsyncSession = Depends(get_db)):
    rules = await crud_rules.get_rules(db, skip=skip, limit=limit)
    # Convert DB models to Pydantic schemas
    return [Rule.from_orm(r) for r in rules]

@router.post("", response_model=Rule)
async def create_rule(rule: Rule, db: AsyncSession = Depends(get_db)):
    existing = await crud_rules.get_rule(db, rule.id)
    if existing:
        raise HTTPException(status_code=400, detail="Rule already exists")
    new_rule = await crud_rules.create_rule(db, rule)
    
    # Refresh Matcher
    active_rules_models = await crud_rules.get_all_enabled_rules(db)
    active_rules = [Rule.from_orm(r) for r in active_rules_models]
    if state.matcher:
        state.matcher.update_rules(active_rules)
        
    return new_rule

@router.put("/{rule_id}", response_model=Rule)
async def update_rule(rule_id: str, rule_in: Rule, db: AsyncSession = Depends(get_db)):
    # Convert Pydantic model to dict, excluding unset fields if partial update is intended
    # But here we probably replace the whole rule or at least what's sent.
    # Since frontend sends the whole object, we can use dict().
    rule_data = rule_in.dict()
    
    # Map Pydantic fields to SQLAlchemy columns
    if "secretGroup" in rule_data:
        rule_data["secret_group"] = rule_data.pop("secretGroup")
        
    updated = await crud_rules.update_rule(db, rule_id, rule_data)
    if not updated:
        raise HTTPException(status_code=404, detail="Rule not found")
    
    # Refresh Matcher
    active_rules_models = await crud_rules.get_all_enabled_rules(db)
    active_rules = [Rule.from_orm(r) for r in active_rules_models]
    if state.matcher:
        state.matcher.update_rules(active_rules)
        
    return Rule.from_orm(updated)

@router.delete("/{rule_id}")
async def delete_rule(rule_id: str, db: AsyncSession = Depends(get_db)):
    existing = await crud_rules.get_rule(db, rule_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Rule not found")
        
    await crud_rules.delete_rule(db, rule_id)
    
    # Refresh Matcher
    active_rules_models = await crud_rules.get_all_enabled_rules(db)
    active_rules = [Rule.from_orm(r) for r in active_rules_models]
    if state.matcher:
        state.matcher.update_rules(active_rules)
        
    return {"message": "Rule deleted successfully"}

@router.post("/sync")
async def sync_rules(url: str = "https://raw.githubusercontent.com/gitleaks/gitleaks/master/config/gitleaks.toml", db: AsyncSession = Depends(get_db)):
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(url)
            resp.raise_for_status()
            
        # Save to temp file to reuse loader
        with tempfile.NamedTemporaryFile(delete=False, suffix=".toml") as tmp:
            tmp.write(resp.content)
            tmp_path = tmp.name
            
        rules, global_allowlist = load_rules_from_toml(tmp_path)
        os.remove(tmp_path)
        
        detected, added_count = await crud_rules.sync_rules_from_list(db, rules, source="gitleaks")
        
        # Sync Global Allowlists
        allowlist_added_count = 0
        if global_allowlist:
            # Paths
            # Paths
            for path in global_allowlist.paths:
                # Upsert check
                stmt = select(GlobalAllowlistModel).where(
                    GlobalAllowlistModel.type == "path",
                    GlobalAllowlistModel.value == path,
                    GlobalAllowlistModel.rule_id == None
                )
                existing = (await db.execute(stmt)).scalars().first()
                
                if not existing:
                    await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                        type="path",
                        value=path,
                        description="Synced from Gitleaks",
                        is_enabled=True
                    ))
                    allowlist_added_count += 1

            # Regexes
            for regex in global_allowlist.regexes:
                # Upsert check
                stmt = select(GlobalAllowlistModel).where(
                    GlobalAllowlistModel.type == "regex",
                    GlobalAllowlistModel.value == regex,
                    GlobalAllowlistModel.rule_id == None
                )
                existing = (await db.execute(stmt)).scalars().first()
                
                if not existing:
                    await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                        type="regex",
                        value=regex,
                        description="Synced from Gitleaks",
                        is_enabled=True
                    ))
                    allowlist_added_count += 1
                
            # Stopwords
            for stopword in global_allowlist.stopwords:
                # Upsert check
                stmt = select(GlobalAllowlistModel).where(
                    GlobalAllowlistModel.type == "stopword",
                    GlobalAllowlistModel.value == stopword,
                    GlobalAllowlistModel.rule_id == None
                )
                existing = (await db.execute(stmt)).scalars().first()
                
                if not existing:
                    await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                        type="stopword",
                        value=stopword,
                        description="Synced from Gitleaks",
                        is_enabled=True
                    ))
                    allowlist_added_count += 1

        # Sync Rule-Specific Allowlists
        for rule in rules:
            for al in rule.allowlists:
                # Paths
                for path in al.paths:
                    stmt = select(GlobalAllowlistModel).where(
                        GlobalAllowlistModel.type == "path",
                        GlobalAllowlistModel.value == path,
                        GlobalAllowlistModel.rule_id == rule.id
                    )
                    existing = (await db.execute(stmt)).scalars().first()
                    if not existing:
                        await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                            type="path",
                            value=path,
                            rule_id=rule.id,
                            description=f"From Rule: {rule.id}",
                            is_enabled=True
                        ))
                        allowlist_added_count += 1
                
                # Regexes
                for regex in al.regexes:
                    stmt = select(GlobalAllowlistModel).where(
                        GlobalAllowlistModel.type == "regex",
                        GlobalAllowlistModel.value == regex,
                        GlobalAllowlistModel.rule_id == rule.id
                    )
                    existing = (await db.execute(stmt)).scalars().first()
                    if not existing:
                        await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                            type="regex",
                            value=regex,
                            rule_id=rule.id,
                            description=f"From Rule: {rule.id}",
                            is_enabled=True
                        ))
                        allowlist_added_count += 1

                # Stopwords
                for stopword in al.stopwords:
                    stmt = select(GlobalAllowlistModel).where(
                        GlobalAllowlistModel.type == "stopword",
                        GlobalAllowlistModel.value == stopword,
                        GlobalAllowlistModel.rule_id == rule.id
                    )
                    existing = (await db.execute(stmt)).scalars().first()
                    if not existing:
                        await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                            type="stopword",
                            value=stopword,
                            rule_id=rule.id,
                            description=f"From Rule: {rule.id}",
                            is_enabled=True
                        ))
                        allowlist_added_count += 1
        
        # Refresh Matcher (Rules + Allowlists)
        active_rules_models = await crud_rules.get_all_enabled_rules(db)
        active_rules = [Rule.from_orm(r) for r in active_rules_models]
        if state.matcher:
            state.matcher.update_rules(active_rules)
            await state.matcher.load_global_allowlists(db)
            
        return {"message": "Sync completed", "detected": detected, "added_rules": added_count, "added_allowlists": allowlist_added_count}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Sync failed: {str(e)}")

@router.post("/seed")
async def seed_local_rules(db: AsyncSession = Depends(get_db)):
    """Seed DB with local gitleaks.toml"""
    try:
        rules, global_allowlist = load_rules_from_toml("gitleaks.toml")
        detected, added_count = await crud_rules.sync_rules_from_list(db, rules, source="local")
        
        # Sync Global Allowlists
        allowlist_added_count = 0
        if global_allowlist:
            for path in global_allowlist.paths:
                # Upsert check
                stmt = select(GlobalAllowlistModel).where(
                    GlobalAllowlistModel.type == "path",
                    GlobalAllowlistModel.value == path,
                    GlobalAllowlistModel.rule_id == None
                )
                existing = (await db.execute(stmt)).scalars().first()
                
                if not existing:
                    await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                        type="path",
                        value=path,
                        description="Seeded from local Gitleaks config",
                        is_enabled=True
                    ))
                    allowlist_added_count += 1
            for regex in global_allowlist.regexes:
                # Upsert check
                stmt = select(GlobalAllowlistModel).where(
                    GlobalAllowlistModel.type == "regex",
                    GlobalAllowlistModel.value == regex,
                    GlobalAllowlistModel.rule_id == None
                )
                existing = (await db.execute(stmt)).scalars().first()
                
                if not existing:
                    await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                        type="regex",
                        value=regex,
                        description="Seeded from local Gitleaks config",
                        is_enabled=True
                    ))
                    allowlist_added_count += 1
            for stopword in global_allowlist.stopwords:
                # Upsert check
                stmt = select(GlobalAllowlistModel).where(
                    GlobalAllowlistModel.type == "stopword",
                    GlobalAllowlistModel.value == stopword,
                    GlobalAllowlistModel.rule_id == None
                )
                existing = (await db.execute(stmt)).scalars().first()
                
                if not existing:
                    await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                        type="stopword",
                        value=stopword,
                        description="Seeded from local Gitleaks config",
                        is_enabled=True
                    ))
                    allowlist_added_count += 1

        # Sync Rule-Specific Allowlists
        for rule in rules:
            for al in rule.allowlists:
                # Paths
                for path in al.paths:
                    stmt = select(GlobalAllowlistModel).where(
                        GlobalAllowlistModel.type == "path",
                        GlobalAllowlistModel.value == path,
                        GlobalAllowlistModel.rule_id == rule.id
                    )
                    existing = (await db.execute(stmt)).scalars().first()
                    if not existing:
                        await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                            type="path",
                            value=path,
                            rule_id=rule.id,
                            description=f"From Rule: {rule.id}",
                            is_enabled=True
                        ))
                        allowlist_added_count += 1
                
                # Regexes
                for regex in al.regexes:
                    stmt = select(GlobalAllowlistModel).where(
                        GlobalAllowlistModel.type == "regex",
                        GlobalAllowlistModel.value == regex,
                        GlobalAllowlistModel.rule_id == rule.id
                    )
                    existing = (await db.execute(stmt)).scalars().first()
                    if not existing:
                        await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                            type="regex",
                            value=regex,
                            rule_id=rule.id,
                            description=f"From Rule: {rule.id}",
                            is_enabled=True
                        ))
                        allowlist_added_count += 1

                # Stopwords
                for stopword in al.stopwords:
                    stmt = select(GlobalAllowlistModel).where(
                        GlobalAllowlistModel.type == "stopword",
                        GlobalAllowlistModel.value == stopword,
                        GlobalAllowlistModel.rule_id == rule.id
                    )
                    existing = (await db.execute(stmt)).scalars().first()
                    if not existing:
                        await crud_allowlist.create_allowlist(db, GlobalAllowlistCreate(
                            type="stopword",
                            value=stopword,
                            rule_id=rule.id,
                            description=f"From Rule: {rule.id}",
                            is_enabled=True
                        ))
                        allowlist_added_count += 1
        
        # Refresh Matcher
        active_rules_models = await crud_rules.get_all_enabled_rules(db)
        active_rules = [Rule.from_orm(r) for r in active_rules_models]
        if state.matcher:
            state.matcher.update_rules(active_rules)
            await state.matcher.load_global_allowlists(db)
            
        return {"message": "Seed completed", "detected": detected, "added_rules": added_count, "added_allowlists": allowlist_added_count}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Seed failed: {str(e)}")
