from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from app.db.session import get_db
from app.schemas.allowlist import GlobalAllowlist, GlobalAllowlistCreate, GlobalAllowlistUpdate
from app.db import crud_allowlist
from app.core.state import state

router = APIRouter()

@router.get("/", response_model=List[GlobalAllowlist])
async def read_allowlists(
    skip: int = 0,
    limit: int = 10000,
    type: Optional[str] = Query(None, description="Filter by allowlist type (path, regex, stopword)"),
    rule_id: Optional[str] = Query(None, description="Filter by rule_id"),
    db: AsyncSession = Depends(get_db)
):
    """
    Retrieve global allowlists.
    """
    allowlists = await crud_allowlist.get_allowlists(db, skip=skip, limit=limit, type_filter=type, rule_id_filter=rule_id)
    return allowlists

@router.post("/", response_model=GlobalAllowlist)
async def create_allowlist(
    allowlist: GlobalAllowlistCreate,
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new global allowlist.
    """
    created = await crud_allowlist.create_allowlist(db, allowlist)
    # Refresh matcher state to include new allowlist
    await state.matcher.load_global_allowlists(db)
    return created

@router.put("/{allowlist_id}", response_model=GlobalAllowlist)
async def update_allowlist(
    allowlist_id: int,
    allowlist: GlobalAllowlistUpdate,
    db: AsyncSession = Depends(get_db)
):
    """
    Update a global allowlist.
    """
    updated = await crud_allowlist.update_allowlist(db, allowlist_id, allowlist)
    if not updated:
        raise HTTPException(status_code=404, detail="Allowlist not found")
    # Refresh matcher state
    await state.matcher.load_global_allowlists(db)
    return updated

@router.delete("/{allowlist_id}")
async def delete_allowlist(
    allowlist_id: int,
    db: AsyncSession = Depends(get_db)
):
    """
    Delete a global allowlist.
    """
    await crud_allowlist.delete_allowlist(db, allowlist_id)
    await state.matcher.load_global_allowlists(db)
    return {"status": "success"}
