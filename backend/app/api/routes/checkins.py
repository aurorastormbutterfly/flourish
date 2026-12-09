from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.checkin import (
    CheckInCreate,
    CheckInListResponse,
    CheckInResponse,
)
from app.services.checkin_merge import CheckInConflictError
from app.services.checkin_service import (
    delete_checkin,
    get_suggested_cycle_day,
    list_checkins,
    save_checkin,
)

router = APIRouter(prefix="/api/v1/checkins", tags=["checkins"])

# --- Structured check-in CRUD ---


@router.post(
    "",
    response_model=CheckInResponse,
    status_code=status.HTTP_201_CREATED,
)
def log_checkin(
    payload: CheckInCreate,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> CheckInResponse | JSONResponse:
    try:
        checkin, was_created = save_checkin(
            db, current_user.id, payload, source=payload.source
        )
    except CheckInConflictError as error:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={
                "detail": "Some fields already have values for this day. Confirm whether to replace them.",
                "conflicts": [conflict.model_dump() for conflict in error.conflicts],
            },
        )

    response.status_code = (
        status.HTTP_201_CREATED if was_created else status.HTTP_200_OK
    )
    return CheckInResponse.model_validate(checkin)


@router.get("", response_model=CheckInListResponse)
def get_checkins(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> CheckInListResponse:
    items = list_checkins(db, current_user.id, limit=limit)
    suggested_cycle_day = get_suggested_cycle_day(db, current_user.id)
    return CheckInListResponse(
        items=[CheckInResponse.model_validate(item) for item in items],
        suggested_cycle_day=suggested_cycle_day,
    )


@router.delete("/{checkin_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_checkin(
    checkin_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> Response:
    deleted = delete_checkin(db, current_user.id, checkin_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Check-in not found",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
