from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List, Optional
from app.models.organization import OrganizationModel
from app.schemas.organization import OrganizationCreate, OrganizationUpdate

async def get_organization(session: AsyncSession, organization_id: int) -> Optional[OrganizationModel]:
    result = await session.execute(select(OrganizationModel).where(OrganizationModel.id == organization_id))
    return result.scalars().first()

async def get_organization_by_name(session: AsyncSession, name: str) -> Optional[OrganizationModel]:
    result = await session.execute(select(OrganizationModel).where(OrganizationModel.name == name))
    return result.scalars().first()

async def get_organizations(session: AsyncSession, skip: int = 0, limit: int = 100) -> List[OrganizationModel]:
    result = await session.execute(select(OrganizationModel).offset(skip).limit(limit))
    return result.scalars().all()

async def create_organization(session: AsyncSession, organization: OrganizationCreate) -> OrganizationModel:
    db_org = OrganizationModel(
        name=organization.name,
        pattern=organization.pattern,
        description=organization.description
    )
    session.add(db_org)
    await session.commit()
    await session.refresh(db_org)
    return db_org

async def update_organization(session: AsyncSession, organization_id: int, organization: OrganizationUpdate) -> Optional[OrganizationModel]:
    db_org = await get_organization(session, organization_id)
    if not db_org:
        return None
    
    update_data = organization.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_org, key, value)
        
    await session.commit()
    await session.refresh(db_org)
    return db_org

async def delete_organization(session: AsyncSession, organization_id: int) -> bool:
    db_org = await get_organization(session, organization_id)
    if not db_org:
        return False
        
    await session.delete(db_org)
    await session.commit()
    return True
