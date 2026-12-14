import time

from fastapi import APIRouter, Request

from app.core.config import settings
from app.core.security import limiter
from app.ml.scanner import scan
from app.models.schemas import ScanIn

router = APIRouter(prefix="/api/v1", tags=["scanner"])


@router.post("/scan-message")
@limiter.limit(lambda: settings.rate_limit)
def scan_message(request: Request, body: ScanIn) -> dict:
    """No login needed and nothing is stored: the message text is analysed and discarded."""
    t0 = time.perf_counter()
    result = scan(body.text)
    result["processing_ms"] = round((time.perf_counter() - t0) * 1000, 2)
    return result
