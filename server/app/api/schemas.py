from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
OptionalName = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] | None
Role = Literal["eleve", "personnel", "admin"]


class ApiModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")


class LoginIn(ApiModel):
    identifiant: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
    mot_de_passe: Annotated[str, StringConstraints(min_length=1, max_length=200), Field(alias="motDePasse")]


class MessageIn(ApiModel):
    contenu: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]


class DirectConversationIn(ApiModel):
    membre_id: Annotated[Name, Field(alias="membreId")]


class UserIn(ApiModel):
    nom: Name
    role: Role = "eleve"
    classe: OptionalName = None
    fonction: OptionalName = None
    identifiant: OptionalName = None


class UserPatch(ApiModel):
    nom: Name | None = None
    role: Role | None = None
    classe: OptionalName = None
    fonction: OptionalName = None
    identifiant: OptionalName = None


class GroupIn(ApiModel):
    nom: Name
    membres: list[str] = Field(min_length=1)


class GroupPatch(ApiModel):
    nom: OptionalName = None
    membres: list[str] | None = Field(default=None, min_length=1)
