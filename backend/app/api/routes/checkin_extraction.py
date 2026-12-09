from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.ai.base import (
    AIProviderUnavailableError,
    AIResponseFormatError,
    LLMProviderProtocol,
)
from app.api.dependencies import get_current_user, get_llm_provider
from app.models.user import User
from app.schemas.extraction import (
    CheckInExtractionRequest,
    CheckInExtractionResponse,
)
from app.services.extraction_service import extract_checkin_from_text

router = APIRouter(prefix="/api/v1/checkins", tags=["checkins"])


@router.post("/extract", response_model=CheckInExtractionResponse)
def extract_checkin(
    payload: CheckInExtractionRequest,
    _current_user: Annotated[User, Depends(get_current_user)],
    llm_provider: Annotated[LLMProviderProtocol, Depends(get_llm_provider)],
) -> CheckInExtractionResponse:
    try:
        return extract_checkin_from_text(payload.raw_text, llm_provider)
    except AIProviderUnavailableError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI extraction service is currently unavailable. Please try again shortly.",
        ) from error
    except AIResponseFormatError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not understand the AI response for this note. Please try again or enter details manually.",
        ) from error
