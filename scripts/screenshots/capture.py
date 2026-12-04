import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "http://localhost:8080"
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)

ACCOUNTS = {
    "eleve": ("camille.bernard", "lycee2026"),
    "admin": ("admin.lycee", "admin2026"),
    "parent": ("parent.bernard", "parent2026"),
}

DESKTOP = {"viewport": {"width": 1440, "height": 900}, "device_scale_factor": 1.5}
MOBILE = {
    "viewport": {"width": 390, "height": 844},
    "device_scale_factor": 3,
    "is_mobile": True,
    "has_touch": True,
}

SHOTS = [
    ("landing", None, "/", DESKTOP, "light"),
    ("landing-sombre", None, "/", DESKTOP, "dark"),
    ("aujourdhui", "eleve", "/aujourdhui", DESKTOP, "light"),
    ("messagerie", "eleve", "/messagerie/terminale-g3", DESKTOP, "light"),
    ("messagerie-sombre", "eleve", "/messagerie/terminale-g3", DESKTOP, "dark"),
    ("notes", "eleve", "/notes", DESKTOP, "light"),
    ("emploi-du-temps", "eleve", "/emploi-du-temps", DESKTOP, "light"),
    ("vie-scolaire", "eleve", "/vie-scolaire", DESKTOP, "light"),
    ("confidentialite", "eleve", "/confidentialite", DESKTOP, "light"),
    ("parent", "parent", "/aujourdhui", DESKTOP, "light"),
    ("admin", "admin", "/administration", DESKTOP, "light"),
    ("admin-journal", "admin", "/administration/journal", DESKTOP, "light"),
    ("mobile-aujourdhui", "eleve", "/aujourdhui", MOBILE, "light"),
    ("mobile-conversation", "eleve", "/messagerie/terminale-g3", MOBILE, "light"),
    ("mobile-notes", "eleve", "/notes", MOBILE, "dark"),
]

PREPARE = """
([theme]) => {
  localStorage.setItem("chatnote:theme", JSON.stringify(theme));
  for (const id of ["girard-maths", "cdi", "vie-scolaire"]) {
    localStorage.setItem(`chatnote:e2ee:invitation:${id}`, "1");
  }
  const later = JSON.stringify(Date.now() + 365 * 86400000);
  localStorage.setItem("chatnote:prompt:push", later);
  localStorage.setItem("chatnote:prompt:install", later);
}
"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", headless=True)
    for name, account, path, device, theme in SHOTS:
        context = browser.new_context(**device, color_scheme=theme, locale="fr-FR")
        page = context.new_page()
        page.goto(BASE + "/")
        page.evaluate(PREPARE, [theme])
        if account:
            identifiant, secret = ACCOUNTS[account]
            response = context.request.post(
                BASE + "/api/auth/login", data={"mode": "demo", "identifiant": identifiant, "motDePasse": secret}
            )
            assert response.ok, response.text()
        page.goto(BASE + path)
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(1800)
        page.screenshot(path=str(OUT / f"{name}.png"), animations="disabled")
        print("ok", name)
        context.close()
    browser.close()
