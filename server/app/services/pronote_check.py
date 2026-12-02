from __future__ import annotations

import socket
import time
from dataclasses import dataclass
from urllib.parse import urlparse

import requests

INFO_PATH = "InfoMobileApp.json?id=0D264427-EEFC-4810-A9E9-346942A862A4"
PUBLIC_IP_URL = "https://am.i.mullvad.net/json"


@dataclass
class Step:
    name: str
    ok: bool
    detail: str


def pronote_url(target: str) -> str:
    target = target.strip()
    if "://" not in target:
        return f"https://{target.lower()}.index-education.net/pronote/"
    return target if target.endswith("/") else target + "/"


def _public_ip(timeout: float) -> Step:
    try:
        data = requests.get(PUBLIC_IP_URL, timeout=timeout).json()
    except (requests.RequestException, ValueError) as exc:
        return Step("IP publique", False, f"inconnue ({type(exc).__name__})")
    vpn = " · sortie VPN Mullvad" if data.get("mullvad_exit_ip") else ""
    return Step("IP publique", True, f"{data.get('ip')} ({data.get('country')}, {data.get('organization')}){vpn}")


def run(target: str, timeout: float = 10.0) -> list[Step]:
    url = pronote_url(target)
    host = urlparse(url).hostname or ""
    steps = [_public_ip(timeout)]
    try:
        address = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)[0][4][0]
    except socket.gaierror as exc:
        return [*steps, Step("DNS", False, f"{host} introuvable ({exc})")]
    steps.append(Step("DNS", True, f"{host} -> {address}"))
    started = time.monotonic()
    try:
        with socket.create_connection((address, 443), timeout=timeout):
            pass
    except OSError as exc:
        return [*steps, Step("Connexion TCP 443", False, f"échec après {time.monotonic() - started:.1f} s ({exc})")]
    steps.append(Step("Connexion TCP 443", True, f"{(time.monotonic() - started) * 1000:.0f} ms"))
    try:
        response = requests.get(url + INFO_PATH, timeout=timeout)
    except requests.RequestException as exc:
        return [*steps, Step("PRONOTE", False, f"{type(exc).__name__}: {exc}")]
    if response.status_code != 200:
        return [*steps, Step("PRONOTE", False, f"HTTP {response.status_code}")]
    try:
        info = response.json()
    except ValueError:
        return [*steps, Step("PRONOTE", False, "réponse qui n'est pas du JSON (pas un serveur PRONOTE ?)")]
    name = (info.get("CAS") or {}).get("nomEtab") or info.get("nomEtab") or "?"
    version = ".".join(str(part) for part in info.get("version", []))
    return [*steps, Step("PRONOTE", True, f"{name} · version {version}")]
