"""Optional create-only PDF mirror. Local archives remain authoritative."""
import json
import os
from pathlib import Path
import re
import sys
from urllib.parse import quote

import google.auth
from google.auth.transport.requests import AuthorizedSession

issue = json.load(sys.stdin)["id"]
if not re.fullmatch(r"[0-9]{13}-[a-f0-9-]{36}", issue):
    raise ValueError()
bucket = quote(os.environ["PERSONA_NEWS_BUCKET"], safe="")
pdf = Path(__file__).resolve().parents[1] / ".local" / "newspapers" / (issue + ".pdf")
credentials, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/devstorage.read_write"])
with AuthorizedSession(credentials) as session:
    response = session.post(
        "https://storage.googleapis.com/upload/storage/v1/b/" + bucket + "/o",
        params={"uploadType":"media","name":"newspapers/"+pdf.name,"ifGenerationMatch":"0"},
        headers={"Content-Type":"application/pdf"}, data=pdf.read_bytes(), timeout=20, allow_redirects=False
    )
    print(json.dumps({"ok":response.status_code in (200,201)}))
