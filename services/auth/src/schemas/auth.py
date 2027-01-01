from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, StringConstraints, model_validator
from pydantic_core import PydanticCustomError

from src.password_policy import password_problem

Username = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_-]+$"
    ),
]


class RegisterRequest(BaseModel):
    username: Username
    email: EmailStr
    # Pas de strip sur le mot de passe : les espaces font partie du secret.
    password: str

    @model_validator(mode="after")
    def check_password(self) -> "RegisterRequest":
        problem = password_problem(self.password, self.username, self.email)
        if problem:
            raise PydanticCustomError("weak_password", "{problem}", {"problem": problem})
        return self


class UsernameRequest(BaseModel):
    username: Username


class LoginRequest(BaseModel):
    # Username or email; 254 is the longest valid email address.
    username: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=254)]
    password: Annotated[str, StringConstraints(min_length=1, max_length=128)]


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: str
    created_at: datetime


class SessionOut(BaseModel):
    user: UserOut | None = None
    # Secondes avant expiration : le site renouvelle la session juste avant.
    expires_in: int = 0
    # Un autre onglet vient de renouveler la session : il suffit de redemander.
    retry: bool = False
