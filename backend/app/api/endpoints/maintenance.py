from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from app.db.session import get_db
from app.schemas.maintenance import ExportData, ImportResult
from app.models.rule import RuleModel
from app.models.organization import OrganizationModel
from app.models.alert import AlertConfigModel
from app.models.config import GitHubConfigModel, TelegramConfigModel, GitLabTokenModel, GitLabSettingsModel
from app.models.allowlist import GlobalAllowlistModel
from app.schemas.allowlist import GlobalAllowlistCreate
from app.db.crud_rules import create_rule
from app.db.crud_allowlist import create_allowlist
import json

router = APIRouter()

@router.get("/export", response_model=ExportData)
async def export_config(
    rules: bool = True,
    organizations: bool = True,
    alerts: bool = True,
    settings: bool = True,
    allowlists: bool = True,
    db: AsyncSession = Depends(get_db)
):
    """Export system configuration with optional filtering."""
    
    export_data = ExportData()
    
    # Fetch Rules
    if rules:
        export_data.rules = (await db.execute(select(RuleModel))).scalars().all()
    
    # Fetch Organizations
    if organizations:
        export_data.organizations = (await db.execute(select(OrganizationModel))).scalars().all()
    
    # Fetch Alerts
    if alerts:
        export_data.alerts = (await db.execute(select(AlertConfigModel))).scalars().all()
    
    if settings:
        # Fetch GitHub Tokens
        export_data.github_tokens = (await db.execute(select(GitHubConfigModel))).scalars().all()
        
        # Fetch GitLab Tokens
        export_data.gitlab_tokens = (await db.execute(select(GitLabTokenModel))).scalars().all()
        
        # Fetch GitLab Settings
        export_data.gitlab_settings = (await db.execute(select(GitLabSettingsModel))).scalars().first()
        
        # Fetch Telegram Config
        export_data.telegram_config = (await db.execute(select(TelegramConfigModel))).scalars().first()
        
    # Fetch Allowlists
    if allowlists:
        export_data.allowlists = (await db.execute(select(GlobalAllowlistModel))).scalars().all()
    
    return export_data

@router.post("/import", response_model=ImportResult)
async def import_config(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db)
):
    """Import system configuration from JSON file."""
    try:
        content = await file.read()
        data = json.loads(content)
        import_data = ExportData(**data)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid JSON file: {str(e)}")
        
    result = ImportResult()
    
    # Import Rules (Upsert)
    for rule in import_data.rules:
        existing = await db.get(RuleModel, rule.id)
        if existing:
            # Manual update with mapping and defaults
            existing.description = rule.description
            existing.regex = rule.regex
            existing.keywords = rule.keywords
            existing.entropy = rule.entropy if rule.entropy is not None else 0.0
            existing.secret_group = rule.secretGroup if rule.secretGroup is not None else 0
            existing.path = rule.path if rule.path is not None else ""
            existing.allowlists = [al.dict() for al in rule.allowlists]
            existing.tags = rule.tags
            existing.severity = rule.severity
            existing.is_enabled = rule.is_enabled
            existing.save_context = rule.save_context
            existing.source = rule.source
        else:
            await create_rule(db, rule)
        result.rules_count += 1
        
    # Import Organizations (Upsert by Name)
    for org in import_data.organizations:
        stmt = select(OrganizationModel).where(OrganizationModel.name == org.name)
        existing = (await db.execute(stmt)).scalars().first()
        if existing:
            existing.pattern = org.pattern
            existing.description = org.description
        else:
            db.add(OrganizationModel(name=org.name, pattern=org.pattern, description=org.description))
        result.organizations_count += 1
        
    # Import Alerts (Upsert by Name)
    for alert in import_data.alerts:
        stmt = select(AlertConfigModel).where(AlertConfigModel.name == alert.name)
        existing = (await db.execute(stmt)).scalars().first()
        if existing:
            for key, value in alert.dict(exclude={'id'}).items():
                setattr(existing, key, value)
        else:
            db.add(AlertConfigModel(**alert.dict(exclude={'id'})))
        result.alerts_count += 1
        
    # Import GitHub Tokens (Upsert by Token)
    for token in import_data.github_tokens:
        stmt = select(GitHubConfigModel).where(GitHubConfigModel.token == token.token)
        existing = (await db.execute(stmt)).scalars().first()
        if existing:
            existing.description = token.description
            existing.is_active = token.is_active
        else:
            db.add(GitHubConfigModel(**token.dict(exclude={'id', 'created_at', 'last_used'})))
        result.github_tokens_count += 1
            
    # Import GitLab Tokens (Upsert by Token)
    for token in import_data.gitlab_tokens:
        stmt = select(GitLabTokenModel).where(GitLabTokenModel.token == token.token)
        existing = (await db.execute(stmt)).scalars().first()
        if existing:
            existing.description = token.description
            existing.is_active = token.is_active
        else:
            db.add(GitLabTokenModel(**token.dict(exclude={'id', 'created_at'})))
        result.gitlab_tokens_count += 1
            
    # Import GitLab Settings
    if import_data.gitlab_settings:
        await db.execute(delete(GitLabSettingsModel))
        db.add(GitLabSettingsModel(**import_data.gitlab_settings.dict(exclude={'id'})))
        result.settings_updated = True

    # Import Telegram Config
    if import_data.telegram_config:
        await db.execute(delete(TelegramConfigModel))
        db.add(TelegramConfigModel(**import_data.telegram_config.dict(exclude={'id'})))
        result.settings_updated = True
        
    # Import Allowlists (Upsert by Type and Value)
    for allowlist in import_data.allowlists:
        # Check if exists
        stmt = select(GlobalAllowlistModel).where(
            GlobalAllowlistModel.type == allowlist.type,
            GlobalAllowlistModel.value == allowlist.value,
            GlobalAllowlistModel.rule_id == allowlist.rule_id
        )
        existing = (await db.execute(stmt)).scalars().first()
        
        if existing:
            existing.description = allowlist.description
            existing.is_enabled = allowlist.is_enabled
        else:
            # We can use create_allowlist but it commits. Let's add to session directly to commit once at end.
            # But create_allowlist expects schema.
            # Let's just create model directly.
            db.add(GlobalAllowlistModel(
                type=allowlist.type,
                value=allowlist.value,
                rule_id=allowlist.rule_id,
                description=allowlist.description,
                is_enabled=allowlist.is_enabled
            ))
        result.allowlists_count += 1
        
    await db.commit()
    return result
