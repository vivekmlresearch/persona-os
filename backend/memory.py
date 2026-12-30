"""Local single-user memory. Only explicit facts are embedded. History is append-only."""
from datetime import datetime, date
import json
import os
from pathlib import Path
import re
import sqlite3
import struct
import sys
import uuid

ROOT = Path(__file__).resolve().parents[1] / ".local"
MODEL = ROOT / "embeddings"
PROJECT = os.getenv("PERSONA_MEMORY_PROJECT", "")
PROFILE = ("name", "role", "goals", "preferences")


def connect():
    ROOT.mkdir(mode=0o700, exist_ok=True)
    db = sqlite3.connect(ROOT / "memory.sqlite3", timeout=5)
    db.row_factory = sqlite3.Row
    db.executescript("""
      PRAGMA journal_mode=WAL;
      PRAGMA secure_delete=ON;
      CREATE TABLE IF NOT EXISTS profile(id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS facts(id TEXT PRIMARY KEY, text TEXT UNIQUE NOT NULL, created TEXT, embedding BLOB);
      CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT, stamp TEXT, thread TEXT,
         turn TEXT, kind TEXT, model TEXT, text TEXT, UNIQUE(turn,kind));
      CREATE INDEX IF NOT EXISTS timeline ON audit(day,seq);
      CREATE INDEX IF NOT EXISTS conversation ON audit(thread,seq);
      CREATE TABLE IF NOT EXISTS evaluations(seq INTEGER PRIMARY KEY AUTOINCREMENT,turn TEXT UNIQUE, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS activity(seq INTEGER PRIMARY KEY AUTOINCREMENT, stamp TEXT NOT NULL, category TEXT, label TEXT, status TEXT, payload TEXT);
      CREATE TRIGGER IF NOT EXISTS preserve_activity BEFORE UPDATE ON activity BEGIN SELECT RAISE(ABORT,'append only'); END;
      CREATE TRIGGER IF NOT EXISTS retain_activity BEFORE DELETE ON activity BEGIN SELECT RAISE(ABORT,'append only'); END;
      CREATE TRIGGER IF NOT EXISTS no_edit BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'append only'); END;
      CREATE TRIGGER IF NOT EXISTS no_erase BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'append only'); END;
    """)
    return db


def valid(value, size):
    if not isinstance(value, str) or len(value) > size:
        raise ValueError()
    return value.strip()


def profile(db):
    row = db.execute("SELECT data FROM profile").fetchone()
    return json.loads(row[0]) if row else {}


def vector(db):
    if not (MODEL / "model.safetensors").is_file():
        return None
    try:
        import sqlite_vec
        from model2vec_rs import StaticModel
        db.enable_load_extension(True)
        try:
            sqlite_vec.load(db)
        finally:
            db.enable_load_extension(False)
        model = StaticModel.from_pretrained(str(MODEL))
        return lambda text: struct.pack("<256f", *model.encode([text])[0])
    except Exception:
        return None


def recall(db, text):
    count = db.execute("SELECT count(*) FROM facts").fetchone()[0]
    if not count:
        return [], "Empty"
    embed = vector(db)
    if embed:
        for row in db.execute("SELECT id,text FROM facts WHERE embedding IS NULL"):
            db.execute("UPDATE facts SET embedding=? WHERE id=?", (embed(row["text"]), row["id"]))
        rows = db.execute("""SELECT text, 1-vec_distance_cosine(embedding,?) AS score
          FROM facts WHERE score >= 0.25 ORDER BY score DESC,created DESC LIMIT 5""", (embed(text),))
        return [r["text"] for r in rows], "Model2Vec · SQLite Vec"
    words = set(re.findall(r"\w{3,}", text.casefold()))
    ranked = sorted(((len(words.intersection(re.findall(r"\w+", r[0].casefold()))), r[0])
                     for r in db.execute("SELECT text FROM facts")), reverse=True)
    return [s for n, s in ranked if n][:5], "Keyword fallback"


def operate(db, data):
    op = data["op"]
    now = datetime.now().astimezone().isoformat(timespec="seconds")
    day = date.fromisoformat(data.get("day") or now[:10]).isoformat()
    def record(category,label,status,payload):
        db.execute("INSERT INTO activity(stamp,category,label,status,payload) VALUES(?,?,?,?,?)",
                   (now,category,label,status,json.dumps(payload)))
    if op == "record":
        record(data["category"],data["label"],data["status"],data["payload"])
        return {"ok": True}
    if op == "activity":
        if data.get("seq"):
            row=db.execute("SELECT * FROM activity WHERE seq=?", (int(data["seq"]),)).fetchone()
            return dict(row) | {"payload":json.loads(row["payload"])}
        rows=list(db.execute("SELECT seq,stamp,category,label,status FROM activity WHERE seq<? ORDER BY seq DESC LIMIT 26",
                             (int(data.get("before") or 9223372036854775807),)))
        return {"rows":[dict(r) for r in rows[:25]],"older":rows[24]["seq"] if len(rows)>25 else None}
    if op == "event":
        db.execute("INSERT INTO audit(day,stamp,thread,turn,kind,model,text) VALUES(?,?,?,?,?,?,?)",
                   (now[:10], now, data["thread"], data["turn"], data["kind"], data["model"], data["text"]))
        if data.get("metrics"):
            db.execute("INSERT INTO evaluations(turn,data) VALUES(?,?)",
                       (data["turn"],json.dumps(dict(data["metrics"],stamp=now))))
        if data["kind"]!="user":
            stats=data.get("metrics") or {}
            record("Playground",data["model"],stats.get("status",data["kind"]),
                   {"thread":data["thread"],"turn":data["turn"],"metrics":stats,"response":data["text"]})
        return {"ok": True}
    if op == "metrics":
        rows = []
        for row in db.execute("""SELECT u.text AS question, u.stamp AS started,
                a.kind, a.text, a.model, a.stamp, e.data
                FROM audit a JOIN audit u ON a.turn=u.turn AND u.kind='user'
                LEFT JOIN evaluations e ON e.turn=a.turn
                WHERE a.kind IN ('assistant','error')
                AND u.text!='Approve delivery of reviewed Gmail digest'
                ORDER BY a.seq DESC LIMIT 3"""):
            if row["data"]:
                rows.append(json.loads(row["data"]))
                continue
            elapsed = datetime.fromisoformat(row["stamp"])-datetime.fromisoformat(row["started"])
            usage = {}
            try:
                parsed = json.loads(row["text"].splitlines()[-1])
                if isinstance(parsed, dict):
                    usage = {k:parsed[k] for k in ("input","output") if type(parsed.get(k)) is int}
            except (ValueError, IndexError):
                pass
            rows.append(dict(question=row["question"][:90], model=row["model"], stamp=row["stamp"],
                ms=round(elapsed.total_seconds()*1000), legacy=True,
                status="Failed" if row["kind"]=="error" else
                "Review" if re.search("cannot fulfill|knowledge cutoff|do not have access",row["text"],re.I) else "Recorded", **usage))
        return {"rows":rows}
    if op == "profile":
        values = {k: valid(data["profile"].get(k, ""), 500) for k in PROFILE}
        db.execute("INSERT OR REPLACE INTO profile VALUES(1,?)", (json.dumps(values),))
        record("Memory","Profile updated","Saved",{"fields":[k for k in PROFILE if values[k]]})
    elif op == "remember":
        text = valid(data["text"], 1000)
        if not text:
            raise ValueError()
        db.execute("INSERT OR IGNORE INTO facts(id,text,created) VALUES(?,?,?)", (str(uuid.uuid4()), text, now))
        record("Memory","Long-term memory","Saved",{})
    elif op == "forget":
        db.execute("DELETE FROM facts WHERE id=?", (valid(data["id"], 36),))
        record("Memory","Long-term memory","Forgotten",{"id":data["id"]})
    elif op in ("recall", "context"):
        facts, method = recall(db, valid(data["text"], 2000))
        result = {"facts": facts, "method": method}
        if op == "context":
            result["profile"] = profile(db)
            pairs = db.execute("""SELECT u.text AS question,a.text AS answer FROM audit u JOIN audit a
               ON u.turn=a.turn AND a.kind='assistant' WHERE u.kind='user' AND u.thread=?
               AND lower(ltrim(u.text)) NOT LIKE 'remember:%' AND lower(ltrim(u.text)) NOT LIKE 'recall:%'
               ORDER BY u.seq DESC LIMIT 4""", (data["thread"],))
            result["recent"] = [[r[0][:500],r[1][:900]] for r in pairs][::-1]
        return result
    elif op == "backup":
        if not re.fullmatch(r"[a-z][a-z0-9-]{4,28}[a-z0-9]", PROJECT):
            raise ValueError()
        from google.cloud import firestore
        client = firestore.Client(project=PROJECT)
        root = client.collection("persona_memory").document()
        root.create(dict(profile=profile(db), created=now, day=day, status="incomplete"), retry=None, timeout=6)
        for name, cursor in [
            ("facts",db.execute("SELECT id,text,created FROM facts")),
            ("audit",db.execute("SELECT * FROM audit WHERE day=?",(day,)))]:
            while batch_rows := cursor.fetchmany(8):
                batch = client.batch()
                for row in batch_rows:
                    batch.set(root.collection(name).document(str(row[0])), dict(row))
                batch.commit(retry=None,timeout=10)
        root.update({"status":"complete"}, retry=None, timeout=6)
        return {"snapshot": root.id}
    elif op != "view":
        raise ValueError()
    before = int(data.get("before") or 9223372036854775807)
    rows = list(db.execute("SELECT * FROM audit WHERE day=? AND seq<? ORDER BY seq DESC LIMIT 31", (day,before)))
    return {"profile":profile(db), "facts":[dict(r) for r in db.execute(
            "SELECT id,text,created FROM facts ORDER BY rowid DESC")],
            "day": day, "project":PROJECT, "history":[dict(r) for r in rows[:30][::-1]],
            "older":rows[29]["seq"] if len(rows)>30 else None,
            "days":[r[0] for r in db.execute("SELECT DISTINCT day FROM audit ORDER BY day DESC LIMIT 90")]}


if __name__ == "__main__":
    with connect() as connection:
        result = operate(connection, json.load(sys.stdin))
    print(json.dumps(result))
