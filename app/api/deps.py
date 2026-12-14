from collections.abc import Callable
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlmodel import Session

from app.core.db import get_session
from app.core.security import decode_token
from app.models.tables import User

bearer = HTTPBearer(auto_error=False)
SessionDep = Annotated[Session, Depends(get_session)]


def user_from_token(token: str, session: Session) -> User:
    try:
        claims = decode_token(token)
    except jwt.PyJWTError as e:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid_token") from e
    user = session.get(User, int(claims["sub"]))
    if not user or user.role != claims.get("role"):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid_token")
    return user


def current_user(
    session: SessionDep,
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> User:
    if creds is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "missing_token")
    return user_from_token(creds.credentials, session)


def require_role(*roles: str) -> Callable[[User], User]:
    def dep(user: Annotated[User, Depends(current_user)]) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "forbidden_role")
        return user

    return dep


CurrentUser = Annotated[User, Depends(current_user)]
PayerUser = Annotated[User, Depends(require_role("user"))]
GuardianUser = Annotated[User, Depends(require_role("guardian"))]
AnalystUser = Annotated[User, Depends(require_role("analyst"))]
