from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.db.session import get_db
from typing import List
from app.models.validation import FindingValidationModel
from app.schemas.validation import VerifyRequest, ValidationResult, ValidationResultBase
from app.validators.registry import get_validator, get_supported_validators
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

@router.get("/list")
async def list_validators():
    return get_supported_validators()

@router.post("/verify")
async def verify_credential(request: VerifyRequest, db: AsyncSession = Depends(get_db)):
    validator = get_validator(request.validator_id)
    if not validator:
        raise HTTPException(status_code=400, detail=f"Validator {request.validator_id} not found")
    
    result = await validator.validate(request.secret)
    
    # Save to DB if valid
    if result.is_valid:
        db_obj = FindingValidationModel(
            finding_id=request.finding_id or 0,
            validator_id=request.validator_id,
            is_valid=result.is_valid,
            identity=result.identity,
            account_id=result.account_id,
            scopes=result.scopes,
            meta=result.meta,
            secret=request.secret, # Save the secret
            raw_response=result.raw_response or "" # Ensure not null
        )
        db.add(db_obj)
        await db.commit()
    
    return result

@router.get("/results", response_model=List[ValidationResult])
async def get_validation_results(db: AsyncSession = Depends(get_db)):
    stmt = select(FindingValidationModel).where(FindingValidationModel.is_valid == True).order_by(FindingValidationModel.validation_time.desc())
    result = await db.execute(stmt)
    return result.scalars().all()

@router.delete("/results/batch")
async def delete_validation_results_batch(ids: List[int] = Body(...), db: AsyncSession = Depends(get_db)):
    stmt = select(FindingValidationModel).where(FindingValidationModel.id.in_(ids))
    result = await db.execute(stmt)
    validations = result.scalars().all()

    for v in validations:
        await db.delete(v)

    await db.commit()
    return {"status": "success", "count": len(validations)}

@router.delete("/results/{id}")
async def delete_validation_result(id: int, db: AsyncSession = Depends(get_db)):
    stmt = select(FindingValidationModel).where(FindingValidationModel.id == id)
    result = await db.execute(stmt)
    validation = result.scalar_one_or_none()
    if not validation:
        raise HTTPException(status_code=404, detail="Validation result not found")

    await db.delete(validation)
    await db.commit()
    return {"status": "success"}
