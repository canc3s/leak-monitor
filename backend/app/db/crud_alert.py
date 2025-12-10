from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from app.models.alert import AlertConfigModel
from app.schemas.alert import AlertConfigCreate, AlertConfigUpdate

async def get_alert(db: AsyncSession, alert_id: int):
    result = await db.execute(select(AlertConfigModel).where(AlertConfigModel.id == alert_id))
    return result.scalars().first()

async def get_alerts(db: AsyncSession, skip: int = 0, limit: int = 100):
    result = await db.execute(select(AlertConfigModel).offset(skip).limit(limit))
    return result.scalars().all()

async def get_enabled_alerts(db: AsyncSession):
    result = await db.execute(select(AlertConfigModel).where(AlertConfigModel.enabled == True))
    return result.scalars().all()

async def create_alert(db: AsyncSession, alert: AlertConfigCreate):
    db_alert = AlertConfigModel(
        name=alert.name,
        provider=alert.provider,
        enabled=alert.enabled,
        config=alert.config,
        filters=alert.filters,
        template=alert.template
    )
    db.add(db_alert)
    await db.commit()
    await db.refresh(db_alert)
    return db_alert

async def update_alert(db: AsyncSession, alert_id: int, alert_update: AlertConfigUpdate):
    db_alert = await get_alert(db, alert_id)
    if not db_alert:
        return None
    
    update_data = alert_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_alert, key, value)
    
    await db.commit()
    await db.refresh(db_alert)
    return db_alert

async def delete_alert(db: AsyncSession, alert_id: int):
    db_alert = await get_alert(db, alert_id)
    if db_alert:
        await db.delete(db_alert)
        await db.commit()
    return db_alert
