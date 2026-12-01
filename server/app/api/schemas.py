from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
OptionalName = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] | None
Role = Literal["eleve", "personnel", "admin"]
LoginMode = Literal["demo", "identifiants", "ent", "qrcode"]
PronoteUrl = Annotated[str, StringConstraints(strip_whitespace=True, min_length=4, max_length=300)]
Secret = Annotated[str, StringConstraints(min_length=1, max_length=200)]

REQUIRED_FIELDS = {
    "demo": ("identifiant", "mot_de_passe"),
    "identifiants": ("url", "identifiant", "mot_de_passe"),
    "ent": ("url", "identifiant", "mot_de_passe"),
    "qrcode": ("qr", "pin"),
}


class ApiModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")


class LoginIn(ApiModel):
    mode: LoginMode = "demo"
    url: PronoteUrl | None = None
    identifiant: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] | None = None
    mot_de_passe: Annotated[Secret | None, Field(alias="motDePasse")] = None
    qr: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=4000)] | None = None
    pin: Annotated[str, StringConstraints(pattern=r"^\d{4}$")] | None = None

    @model_validator(mode="after")
    def check_mode_fields(self) -> LoginIn:
        missing = [name for name in REQUIRED_FIELDS[self.mode] if getattr(self, name) is None]
        if missing:
            raise ValueError(f"Champs manquants pour ce mode de connexion : {', '.join(missing)}.")
        return self


class ResolveIn(ApiModel):
    url: PronoteUrl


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
