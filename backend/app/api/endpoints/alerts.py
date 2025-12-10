from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List
from app.db.session import get_db
from app.schemas.alert import AlertConfig, AlertConfigCreate, AlertConfigUpdate
from app.db import crud_alert
from app.core.state import state
from app.engine.alert_manager import AlertManager
from app.models.finding import FindingModel

router = APIRouter()

@router.get("/", response_model=List[AlertConfig])
async def read_alerts(skip: int = 0, limit: int = 100, db: AsyncSession = Depends(get_db)):
    alerts = await crud_alert.get_alerts(db, skip=skip, limit=limit)
    return alerts

@router.post("/", response_model=AlertConfig)
async def create_alert(alert: AlertConfigCreate, db: AsyncSession = Depends(get_db)):
    db_alert = await crud_alert.create_alert(db, alert)
    # Reload alerts in manager
    await reload_alerts(db)
    return db_alert

@router.patch("/{alert_id}", response_model=AlertConfig)
async def update_alert(alert_id: int, alert: AlertConfigUpdate, db: AsyncSession = Depends(get_db)):
    db_alert = await crud_alert.update_alert(db, alert_id, alert)
    if not db_alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    await reload_alerts(db)
    return db_alert

@router.delete("/{alert_id}", response_model=AlertConfig)
async def delete_alert(alert_id: int, db: AsyncSession = Depends(get_db)):
    db_alert = await crud_alert.delete_alert(db, alert_id)
    if not db_alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    await reload_alerts(db)
    return db_alert

@router.post("/test")
async def test_alert(alert: AlertConfigCreate):
    """
    Test an alert configuration without saving it.
    """
    manager = AlertManager()
    # Create a dummy finding for testing
    dummy_finding = FindingModel(
        rule_id="test-rule",
        severity="medium",
        source="test",
        description="This is a test alert.",
        match_content="test_secret_123",
        url="http://example.com",
        file_path="/tmp/test",
        organization_id=None
    )
    
    # Create a temporary model instance (not saved to DB)
    from app.models.alert import AlertConfigModel
    temp_alert = AlertConfigModel(
        name=alert.name,
        provider=alert.provider,
        enabled=True,
        config=alert.config,
        filters=alert.filters,
        template=alert.template
    )
    
    try:
        await manager._send_alert(temp_alert, dummy_finding, "Test Org")
        return {"message": "Test alert sent successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

async def reload_alerts(db: AsyncSession):
    """Helper to reload alerts into the global state manager"""
    if state.alert_manager:
        alerts = await crud_alert.get_enabled_alerts(db)
        state.alert_manager.set_alerts(alerts)
