from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Discriminator, Field, StringConstraints, Tag, model_validator

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
OptionalName = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] | None
Role = Literal["eleve", "parent", "professeur", "personnel", "admin"]
Space = Literal["eleve", "parent", "professeur", "vie_scolaire", "direction"]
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
    espace: Space = "eleve"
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


ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Color = Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{3,8}$")]
Comment = Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)]
MessageText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
PollQuestion = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
PollOption = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class LessonSnapshot(ApiModel):
    type: Literal["cours", "retenue"] = "cours"
    debut: datetime
    fin: datetime
    matiere: ShortText | None = None
    professeurs: list[ShortText] = Field(default_factory=list, max_length=10)
    salles: list[ShortText] = Field(default_factory=list, max_length=10)
    groupes: list[ShortText] = Field(default_factory=list, max_length=10)
    annule: bool = False
    statut: ShortText | None = None
    couleur: Color | None = None
    evaluation: bool = False

    @model_validator(mode="after")
    def check_times(self) -> LessonSnapshot:
        if self.fin <= self.debut:
            raise ValueError("La fin du cours doit suivre son début.")
        return self


class DaySnapshot(ApiModel):
    date: date
    cours: list[LessonSnapshot] = Field(default_factory=list, max_length=20)


class PollIn(ApiModel):
    question: PollQuestion
    options: list[PollOption] = Field(min_length=2, max_length=10)
    anonyme: bool = False
    multiple: bool = False
    cloture_a: Annotated[datetime | None, Field(alias="clotureA")] = None

    @model_validator(mode="after")
    def check_poll(self) -> PollIn:
        if len({option.casefold() for option in self.options}) != len(self.options):
            raise ValueError("Les réponses du sondage doivent être différentes.")
        if self.cloture_a is not None:
            if self.cloture_a.tzinfo is None:
                self.cloture_a = self.cloture_a.replace(tzinfo=timezone.utc)
            if self.cloture_a <= datetime.now(timezone.utc):
                raise ValueError("La date de clôture doit être dans le futur.")
        return self


class TextMessageIn(ApiModel):
    type: Literal["texte"] = "texte"
    contenu: MessageText
    mentions: list[Annotated[str, StringConstraints(max_length=120)]] = Field(default_factory=list, max_length=50)
    mention_tous: Annotated[bool, Field(alias="mentionTous")] = False
    reponse_a: Annotated[int | None, Field(alias="reponseA", ge=1)] = None


Base64 = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9+/]*={0,2}$")]


class EnvelopeIn(ApiModel):
    v: Literal[1] = 1
    iv: Annotated[Base64, StringConstraints(min_length=16, max_length=24)]
    donnees: Annotated[Base64, StringConstraints(min_length=4, max_length=160_000)]
    cles: dict[Annotated[str, StringConstraints(max_length=120)], Annotated[int, Field(ge=1)]] = Field(
        min_length=2, max_length=2
    )


class MessageEditIn(ApiModel):
    contenu: MessageText | None = None
    chiffre: EnvelopeIn | None = None

    @model_validator(mode="after")
    def check_one(self) -> MessageEditIn:
        if (self.contenu is None) == (self.chiffre is None):
            raise ValueError("Envoyez soit un texte, soit un message chiffré.")
        return self


class KeyBackupIn(ApiModel):
    sel: Annotated[Base64, StringConstraints(min_length=16, max_length=64)]
    iterations: Annotated[int, Field(ge=100_000, le=10_000_000)]
    iv: Annotated[Base64, StringConstraints(min_length=16, max_length=24)]
    donnees: Annotated[Base64, StringConstraints(min_length=32, max_length=2000)]


class KeyIn(ApiModel):
    cle_publique: Annotated[Base64, StringConstraints(min_length=40, max_length=400), Field(alias="clePublique")]
    sauvegarde: KeyBackupIn


class KeyBackupUpdateIn(ApiModel):
    version: Annotated[int, Field(ge=1)]
    sauvegarde: KeyBackupIn


class ReactionIn(ApiModel):
    emoji: Literal["👍", "❤️", "😂", "😮", "😢", "🙏", "🎉", "🔥"]


class ReportIn(ApiModel):
    cible: Literal["message", "utilisateur"]
    message_id: Annotated[int | None, Field(alias="messageId", ge=1)] = None
    utilisateur_id: Annotated[str | None, Field(alias="utilisateurId", max_length=120)] = None
    motif: Literal["harcelement", "insultes", "contenu_inapproprie", "spam", "autre"]
    details: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] = ""
    extrait: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=500)] = None


class ReportDecisionIn(ApiModel):
    statut: Literal["traite", "rejete"]
    supprimer_message: Annotated[bool, Field(alias="supprimerMessage")] = False


class MuteIn(ApiModel):
    duree: Literal["1h", "8h", "24h", "semaine", "toujours"] | None = None


class LessonMessageIn(ApiModel):
    type: Literal["cours"]
    contenu: Comment = ""
    cours: LessonSnapshot


class TimetableMessageIn(ApiModel):
    type: Literal["emploi_du_temps"]
    contenu: Comment = ""
    jours: list[DaySnapshot] = Field(min_length=1, max_length=7)

    @model_validator(mode="after")
    def check_not_empty(self) -> TimetableMessageIn:
        if not any(day.cours for day in self.jours):
            raise ValueError("L'emploi du temps partagé ne contient aucun cours.")
        return self


class HomeworkSnapshot(ApiModel):
    matiere: ShortText | None = None
    couleur: Color | None = None
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)] = ""
    pour_le: Annotated[date, Field(alias="pourLe")]
    donne_le: Annotated[date | None, Field(alias="donneLe")] = None
    difficulte: Annotated[int, Field(ge=1, le=3)] | None = None
    duree_minutes: Annotated[int | None, Field(alias="dureeMinutes", ge=1, le=1440)] = None


class HomeworkMessageIn(ApiModel):
    type: Literal["devoir"]
    contenu: Comment = ""
    devoir: HomeworkSnapshot


class HomeworkDoneIn(ApiModel):
    id: Annotated[str, StringConstraints(min_length=1, max_length=200)]
    fait: bool


class PollMessageIn(ApiModel):
    type: Literal["sondage"]
    contenu: Comment = ""
    sondage: PollIn


def _message_type(value: Any) -> str:
    if isinstance(value, dict):
        return value.get("type", "texte")
    return getattr(value, "type", "texte")


class EncryptedMessageIn(ApiModel):
    type: Literal["chiffre"]
    contenu: Literal[""] = ""
    chiffre: EnvelopeIn
    reponse_a: Annotated[int | None, Field(alias="reponseA", ge=1)] = None


MessageIn = Annotated[
    Annotated[TextMessageIn, Tag("texte")]
    | Annotated[EncryptedMessageIn, Tag("chiffre")]
    | Annotated[LessonMessageIn, Tag("cours")]
    | Annotated[TimetableMessageIn, Tag("emploi_du_temps")]
    | Annotated[PollMessageIn, Tag("sondage")]
    | Annotated[HomeworkMessageIn, Tag("devoir")],
    Discriminator(_message_type),
]


class PushKeys(ApiModel):
    p256dh: Annotated[str, StringConstraints(min_length=10, max_length=200)]
    auth: Annotated[str, StringConstraints(min_length=8, max_length=100)]


class PushSubscriptionIn(ApiModel):
    endpoint: Annotated[str, StringConstraints(min_length=10, max_length=1000)]
    keys: PushKeys


class PushUnsubscribeIn(ApiModel):
    endpoint: Annotated[str, StringConstraints(min_length=10, max_length=1000)]


class VoteIn(ApiModel):
    options: list[int] = Field(max_length=10)


class DirectConversationIn(ApiModel):
    membre_id: Annotated[Name, Field(alias="membreId")]


class UserIn(ApiModel):
    nom: Name
    role: Role = "eleve"
    classe: OptionalName = None
    fonction: OptionalName = None
    identifiant: OptionalName = None
    enfants: list[str] = Field(default_factory=list, max_length=12)


class UserPatch(ApiModel):
    nom: Name | None = None
    role: Role | None = None
    classe: OptionalName = None
    fonction: OptionalName = None
    identifiant: OptionalName = None
    enfants: list[str] | None = Field(default=None, max_length=12)


class AnnouncementIn(ApiModel):
    titre: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    contenu: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
    groupes: list[str] = Field(min_length=1, max_length=200)


class GroupIn(ApiModel):
    nom: Name
    membres: list[str] = Field(min_length=1)


class GroupPatch(ApiModel):
    nom: OptionalName = None
    membres: list[str] | None = Field(default=None, min_length=1)


class NotificationPrefsIn(ApiModel):
    notes: bool | None = None
    devoirs: bool | None = None
    cours: bool | None = None
    vie_scolaire: bool | None = None
    rappel: bool | None = None
    apercu: bool | None = None
