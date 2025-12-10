from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List

from app.db.session import get_db
from app.schemas.organization import Organization, OrganizationCreate, OrganizationUpdate
from app.db import crud_organization

router = APIRouter()

@router.post("/", response_model=Organization)
async def create_organization(organization: OrganizationCreate, db: AsyncSession = Depends(get_db)):
    db_org = await crud_organization.get_organization_by_name(db, name=organization.name)
    if db_org:
        raise HTTPException(status_code=400, detail="Organization already exists")
    return await crud_organization.create_organization(db, organization)

@router.get("/", response_model=List[Organization])
async def read_organizations(skip: int = 0, limit: int = 100, db: AsyncSession = Depends(get_db)):
    return await crud_organization.get_organizations(db, skip=skip, limit=limit)

@router.get("/{organization_id}", response_model=Organization)
async def read_organization(organization_id: int, db: AsyncSession = Depends(get_db)):
    db_org = await crud_organization.get_organization(db, organization_id=organization_id)
    if not db_org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return db_org

@router.patch("/{organization_id}", response_model=Organization)
async def update_organization(organization_id: int, organization: OrganizationUpdate, db: AsyncSession = Depends(get_db)):
    db_org = await crud_organization.update_organization(db, organization_id, organization)
    if not db_org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return db_org

@router.delete("/{organization_id}")
async def delete_organization(organization_id: int, db: AsyncSession = Depends(get_db)):
    success = await crud_organization.delete_organization(db, organization_id)
    if not success:
        raise HTTPException(status_code=404, detail="Organization not found")
    return {"ok": True}
