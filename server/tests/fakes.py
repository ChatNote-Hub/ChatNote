from __future__ import annotations

import json
import socket
from dataclasses import dataclass, field
from datetime import datetime

import pytest
import upnote

from app.services import pronote

INSTANCE_URL = "https://0000000a.index-education.net/pronote/"
QR_CODE = json.dumps(
    {"avecPageConnexion": False, "jeton": "AB" * 16, "login": "CD" * 16, "url": INSTANCE_URL + "mobile.eleve.html"}
)
PASSWORD = "secret"
PIN = "1234"


@dataclass
class FakePronote:
    calls: list[tuple] = field(default_factory=list)
    cas_url: str | None = None
    reachable: bool = True
    dns_missing: bool = False
    current_token: str = "TOKEN-1"
    classe: str | None = "Seconde 2"
    attachment_type: str = "application/pdf"
    attachment_data: bytes = b"%PDF-1.4 sujet"
    attachment_error: Exception | None = None
    workspace_type: int = 6
    children: list = field(default_factory=list)
    grades: list = field(default_factory=list)
    homework_ids: list = field(default_factory=lambda: ["42#abc"])
    homework_done: bool = False
    lesson_canceled: bool = True
    presence_ids: list = field(default_factory=lambda: ["a1"])

    def instance(self, source: str, timeout: float = 15.0) -> upnote.Instance:
        self.calls.append(("instance", source))
        if self.dns_missing:
            raise pronote.requests.ConnectionError(socket.gaierror(-2, "Name or service not known"))
        if not self.reachable:
            raise pronote.requests.ConnectionError("down")
        cas = upnote.CAS(url=self.cas_url, token="t") if self.cas_url else None
        return upnote.Instance(
            source=upnote.Instance.clean_url(source),
            workspaces=[upnote.Workspace(delegated=False, url="mobile.eleve.html", name="Espace Élèves", type=6)],
            version=[2026, 2, 7],
            cas=cas,
            name="LYCÉE DE TEST",
        )

    def login(self, url: str, username: str, password: str, workspace_type: int) -> object:
        self.calls.append(("login", url, username))
        self.workspace_type = int(workspace_type)
        if password != PASSWORD:
            raise upnote.UpNoteError("Unable to retrieve the final AES key. Credentials are probably incorrect.")
        return object()

    def login_ent(self, url: str, username: str, password: str) -> object:
        self.calls.append(("login_ent", url, username))
        if password != PASSWORD:
            raise upnote.EntLoginError("rejected")
        return object()

    def login_qrcode(self, qr_code: str, pin: str, device_uuid: str):
        self.calls.append(("login_qrcode", pin))
        if pin != PIN:
            raise upnote.QrCodeError("Wrong PIN, or the QR code is corrupted.")
        url = json.loads(qr_code)["url"]
        return object(), upnote.MobileToken(
            url=url, username="jdupont", token=self.current_token, device_uuid=device_uuid
        )

    def login_token(self, url: str, username: str, token: str, device_uuid: str):
        self.calls.append(("login_token", username, token, device_uuid))
        if not self.reachable:
            raise pronote.requests.ConnectionError("down")
        if token != self.current_token:
            raise upnote.UpNoteError("Unable to retrieve the final AES key. Credentials are probably incorrect.")
        number = int(self.current_token.rsplit("-", 1)[1]) + 1
        self.current_token = f"TOKEN-{number}"
        return object(), upnote.MobileToken(
            url=url, username=username, token=self.current_token, device_uuid=device_uuid
        )

    def get_user(self, session: object) -> upnote.User:
        if self.workspace_type == 7:
            return upnote.User(
                full_name="DUPONT Claire",
                resource=upnote.Resource(kind=3, id="parent-1"),
                raw={
                    "ressource": {
                        "listeRessources": [
                            {"label": label, "id": ref, "G": 4, "classeDEleve": {"label": classe}}
                            for label, ref, classe in self.children
                        ]
                    }
                },
            )
        resource: dict = {"classeDEleve": {"label": self.classe}} if self.classe else {}
        resource["listeOngletsPourPeriodes"] = [
            {
                "G": 198,
                "listePeriodes": [{"label": "Trimestre 1", "id": "t1", "G": 2}],
                "periodeParDefaut": {"label": "Trimestre 1", "id": "t1"},
            },
            {
                "G": 19,
                "listePeriodes": [{"label": "Trimestre 1", "id": "p1", "G": 2}],
                "periodeParDefaut": {"label": "Trimestre 1", "id": "p1"},
            },
        ]
        return upnote.User(
            full_name="DUPONT Jean",
            resource=upnote.Resource(kind=4, id="abc"),
            raw={"ressource": resource},
        )

    def get_presence(self, session: object, period, start, end, member=None):
        self.calls.append(("presence", period.id, member.id if member else None))
        return upnote.Presence(
            period=period,
            events=[
                upnote.Event(
                    id=event_id,
                    kind="absence",
                    start=datetime(2026, 9, 8, 8),
                    end=datetime(2026, 9, 8, 12),
                    justified=False,
                    settled=False,
                    reasons=["MALADIE"],
                    hours="4h00",
                )
                for event_id in self.presence_ids
            ],
            summaries=[upnote.Summary(kind="absence", total=3, unjustified=1, hours="12h00")],
        )

    def get_menus(self, session: object, day):
        self.calls.append(("menus", day))
        dish = upnote.Dish(name="Lasagnes", labels=["Fait maison"])
        return [upnote.MenuDay(day=day, meals=[upnote.Meal(kind="midi", courses=[upnote.Course("Plat", [dish])])])]

    def get_grades(self, session: object, period, member=None):
        self.calls.append(("grades", period.id, member.id if member else None))
        value = upnote.GradeValue
        return upnote.GradesOverview(
            period=period,
            grades=[
                upnote.Grade(
                    id=grade_id,
                    subject="MATHEMATIQUES",
                    color="#3e6fa6",
                    date=None,
                    value=value(score),
                    out_of=20.0,
                    coefficient=1.0,
                    average=value(11.0),
                    minimum=value(4.0),
                    maximum=value(18.0),
                    comment=comment,
                )
                for grade_id, score, comment in self.grades
            ],
            subjects=[],
            overall=value(14.0),
            overall_class=value(12.0),
        )

    def get_timetable(self, session: object, resource: upnote.Resource, *, start: datetime, end: datetime) -> list:
        self.calls.append(("timetable", start, end, resource.id))
        return [
            upnote.Lesson(
                start=start.replace(hour=8),
                end=start.replace(hour=9),
                subject="Physique",
                teachers=["M. Curie"],
                staff=[],
                rooms=["L1"],
                groups=[],
                canceled=self.lesson_canceled,
                status="Prof. absent" if self.lesson_canceled else None,
            )
        ]

    def get_homework(self, session: object, start, end, member: upnote.Resource | None = None) -> list:
        self.calls.append(("homework", start, end) if member is None else ("homework", start, end, member.id))
        return [
            upnote.Homework(
                id=homework_id,
                subject="MATHEMATIQUES",
                color="#3e6fa6",
                description="Exercices 12 et 13",
                description_html="<p>Exercices 12 et 13</p>",
                due_date=start,
                given_date=None,
                done=self.homework_done,
                difficulty=2,
                duration_minutes=30,
                attachments=[
                    upnote.HomeworkAttachment(id="1", name="Cours", kind="link", url="https://example.org/cours"),
                    upnote.HomeworkAttachment(id="2", name="Piège", kind="link", url="javascript:alert(1)"),
                    upnote.HomeworkAttachment(id="3", name="../fiche.pdf", kind="file"),
                ],
            )
            for homework_id in self.homework_ids
        ]

    def fetch_attachment(self, session: object, attachment, *, max_bytes: int):
        self.calls.append(("fetch_attachment", attachment.id, max_bytes))
        if self.attachment_error is not None:
            raise self.attachment_error
        return upnote.AttachmentContent(
            name=attachment.name, content_type=self.attachment_type, data=self.attachment_data
        )

    def set_homework_done(self, session: object, homework_id: str, done: bool) -> None:
        self.calls.append(("homework_done", homework_id, done))

    def find_instances(self, latitude: float, longitude: float, timeout: float = 10.0) -> list:
        self.calls.append(("geoloc", latitude, longitude))
        if not self.reachable:
            raise pronote.requests.ConnectionError("down")
        return [
            upnote.GeoInstance(
                url=INSTANCE_URL,
                name="LYCÉE DE TEST",
                postal_code="86000",
                latitude=latitude,
                longitude=longitude,
                distance_m=120.0,
            )
        ]

    def install(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr(pronote.upnote.Instance, "create_from_url", staticmethod(self.instance))
        for name in (
            "login",
            "login_ent",
            "login_qrcode",
            "login_token",
            "get_user",
            "get_timetable",
            "get_homework",
            "get_grades",
            "get_presence",
            "get_menus",
            "set_homework_done",
            "fetch_attachment",
            "find_instances",
        ):
            monkeypatch.setattr(pronote.upnote, name, getattr(self, name))
