from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.db.session import get_db
from app.models.finding import FindingModel
from app.db import crud
from pydantic import BaseModel

router = APIRouter()

from typing import Optional
from sqlalchemy import or_

@router.get("")
async def get_findings(
    skip: int = 0, 
    limit: int = 100, 
    search: Optional[str] = None,
    severity: Optional[str] = None,
    source: Optional[str] = None,
    rule_id: Optional[str] = None,
    status: Optional[str] = None,
    organization_id: Optional[int] = None,
    db: AsyncSession = Depends(get_db)
):
    print("DEBUG: Entering get_findings")
    
    # Base Query
    base_query = select(FindingModel)
    
    # Filters
    filters = []
    if rule_id:
        filters.append(FindingModel.rule_id == rule_id)
    
    if severity:
        filters.append(FindingModel.severity == severity)
    
    if source:
        filters.append(FindingModel.source == source)
    
    if status:
        if status == 'new':
            filters.append(or_(
                FindingModel.status == 'new',
                FindingModel.status.is_(None), 
                FindingModel.status == ''
            ))
        elif status != 'all':
            filters.append(FindingModel.status == status)
    
    if organization_id:
        filters.append(FindingModel.organization_id == organization_id)
        
    if search:
        search_filter = or_(
            FindingModel.description.ilike(f"%{search}%"),
            FindingModel.rule_id.ilike(f"%{search}%"),
            FindingModel.file_path.ilike(f"%{search}%"),
            FindingModel.match_content.ilike(f"%{search}%")
        )
        filters.append(search_filter)

    # Apply filters
    if filters:
        base_query = base_query.where(*filters)

    # Count Query
    count_stmt = select(func.count()).select_from(base_query.subquery())
    total_count = (await db.execute(count_stmt)).scalar_one()

    # Data Query
    from sqlalchemy.orm import selectinload
    data_query = base_query.order_by(FindingModel.timestamp.desc()) \
                    .options(selectinload(FindingModel.context_data)) \
                    .offset(skip).limit(limit)
                    
    print("DEBUG: Executing query")
    result = await db.execute(data_query)
    findings = result.scalars().all()
    
    return {
        "items": [{
            "id": f.id,
            "rule_id": f.rule_id,
            "description": f.description,
            "severity": f.severity,
            "match": f.match_content,
            "file_path": f.file_path,
            "url": f.url,
            "timestamp": f.timestamp,
            "source": f.source,
            "status": f.status,
            "organization_id": f.organization_id,
            "context": f.context_data.context if f.context_data else None
        } for f in findings],
        "total": total_count,
        "page": (skip // limit) + 1,
        "size": limit,
        "pages": (total_count + limit - 1) // limit
    }

@router.get("/stats")
async def get_findings_stats(db: AsyncSession = Depends(get_db)):
    query = select(FindingModel.rule_id, func.count(FindingModel.id).label("count")).group_by(FindingModel.rule_id).order_by(func.count(FindingModel.id).desc())
    result = await db.execute(query)
    stats = result.all()
    return [{"rule_id": s.rule_id, "count": s.count} for s in stats]

@router.get("/stats/organizations")
async def get_organization_stats(db: AsyncSession = Depends(get_db)):
    # Join with OrganizationModel to get names if needed, but for now just IDs is fine or we can do a join
    # Let's do a join to get names
    from app.models.organization import OrganizationModel
    
    query = select(
        OrganizationModel.name, 
        func.count(FindingModel.id).label("count")
    ).join(
        OrganizationModel, 
        FindingModel.organization_id == OrganizationModel.id
    ).group_by(
        OrganizationModel.name
    ).order_by(
        func.count(FindingModel.id).desc()
    )
    
    result = await db.execute(query)
    stats = result.all()
    return [{"name": s.name, "count": s.count} for s in stats]

@router.get("/stats/sources")
async def get_source_stats(db: AsyncSession = Depends(get_db)):
    query = select(
        FindingModel.source, 
        func.count(FindingModel.id).label("count")
    ).group_by(
        FindingModel.source
    ).order_by(
        func.count(FindingModel.id).desc()
    )
    
    result = await db.execute(query)
    stats = result.all()
    return [{"source": s.source, "count": s.count} for s in stats]

class FindingUpdate(BaseModel):
    status: str

@router.patch("/{finding_id}")
async def update_finding(finding_id: int, update: FindingUpdate, db: AsyncSession = Depends(get_db)):
    finding = await crud.update_finding_status(db, finding_id, update.status)
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")
    return finding

@router.delete("/{finding_id}")
async def delete_finding(finding_id: int, db: AsyncSession = Depends(get_db)):
    success = await crud.delete_finding(db, finding_id)
    if not success:
        raise HTTPException(status_code=404, detail="Finding not found")
    return {"message": "Finding deleted"}

class DeleteFindingsRequest(BaseModel):
    ids: list[int]

@router.delete("")
async def delete_findings(request: DeleteFindingsRequest, db: AsyncSession = Depends(get_db)):
    await crud.delete_findings(db, request.ids)
    return {"message": f"Deleted {len(request.ids)} findings"}

@router.delete("/by-rule/{rule_id}")
async def delete_findings_by_rule(rule_id: str, db: AsyncSession = Depends(get_db)):
    count = await crud.delete_findings_by_rule(db, rule_id)
    return {"message": f"Deleted {count} findings for rule {rule_id}"}
