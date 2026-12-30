"""Bounded notes reads. Cloud availability never changes the local write target."""
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import uuid

ROOT = Path(__file__).resolve().parents[1] / ".local"


def cloud(project, probe=False):
    if not re.fullmatch(r"[a-z][a-z0-9-]{4,28}[a-z0-9]", project):
        return "Configuration error", []
    try:
        import google.auth
        from google.auth.transport.requests import AuthorizedSession
        from google.auth.exceptions import DefaultCredentialsError, RefreshError
    except ImportError:
        return "Install cloud dependencies", []
    try:
        credentials, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/datastore"])
        url = f"https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents/persona_notes"
        with AuthorizedSession(credentials) as session:
            response = session.get(url, params={"pageSize": 1 if probe else 50, "orderBy": "updatedAt desc",
                "mask.fieldPaths": ["title", "body"]}, timeout=4, allow_redirects=False)
            if response.status_code in (401, 403):
                return "Access denied", []
            if response.status_code != 200:
                return "Unavailable", []
            docs = response.json().get("documents", [])
            def field(doc, name):
                return doc["fields"][name]["stringValue"]
            return "Connected", [[field(d, "title")[:240], field(d, "body")[:8000]] for d in docs]
    except (DefaultCredentialsError, RefreshError):
        return "Credentials unavailable", []
    except Exception:
        return "Unavailable", []


def local(root, note=None):
    root.mkdir(mode=0o700, exist_ok=True)
    db = sqlite3.connect(root / "persona.sqlite3", timeout=2)
    try:
        with db:
            db.execute("""CREATE TABLE IF NOT EXISTS persona_notes (
              id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL,
              updatedAt TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL)""")
            if note:
                db.execute("INSERT INTO persona_notes(id,title,body) VALUES(?,?,?)",
                           (str(uuid.uuid4()), note[0], note[1]))
            return db.execute("""SELECT substr(title,1,240),substr(body,1,8000)
                FROM persona_notes ORDER BY updatedAt DESC,rowid DESC LIMIT 50""").fetchall()
    finally:
        db.close()


def lookup(action, project, root, note=None):
    status, rows = ("Not configured", [])
    if action in ("auto", "probe") and project:
        status, rows = cloud(project, action == "probe")
        if status == "Connected":
            return dict(cloud=status, source="Firestore", rows=rows)
    return dict(cloud=status, source="SQLite", rows=local(root, note))


if __name__ == "__main__":
    data = json.load(sys.stdin)
    print(json.dumps(lookup(data["action"], os.getenv("PERSONA_FIRESTORE_PROJECT"), ROOT, data.get("note"))))
