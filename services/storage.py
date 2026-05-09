import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

try:
    from pymongo import MongoClient
except Exception:  # pragma: no cover - optional dependency
    MongoClient = None


class HazardRepository:
    def __init__(self):
        self.project_root = Path(__file__).resolve().parent.parent
        self.data_dir = self.project_root / "data"
        self.data_dir.mkdir(exist_ok=True)
        self.data_file = self.data_dir / "hazards.json"
        self.users_file = self.data_dir / "users.json"
        self.reports_file = self.data_dir / "government_reports.json"
        self.mode = "json"
        self.collection = None
        self.users_collection = None
        self.reports_collection = None

        mongo_uri = os.getenv("MONGODB_URI")
        if MongoClient and mongo_uri:
            try:
                client = MongoClient(mongo_uri, serverSelectionTimeoutMS=1000)
                database = client[os.getenv("MONGODB_DB", "road_hazards")]
                self.collection = database[os.getenv("MONGODB_COLLECTION", "hazards")]
                self.users_collection = database[os.getenv("MONGODB_USERS_COLLECTION", "users")]
                self.reports_collection = database[os.getenv("MONGODB_REPORTS_COLLECTION", "government_reports")]
                client.admin.command("ping")
                self.mode = "mongodb"
            except Exception:
                self.collection = None
                self.users_collection = None
                self.reports_collection = None

    def save_hazard(self, record):
        enriched = dict(record)
        enriched["id"] = str(uuid.uuid4())

        if self.collection is not None:
            self.collection.insert_one(enriched)
            return enriched

        items = self._read_json()
        items.append(enriched)
        self.data_file.write_text(json.dumps(items, indent=2), encoding="utf-8")
        return enriched

    def list_hazards(self):
        if self.collection is not None:
            records = list(self.collection.find({}, {"_id": 0}).sort("timestamp", -1))
            return records
        return list(reversed(self._read_json()))

    def find_or_create_user(self, contact, name=""):
        normalized_contact = contact.strip().lower()
        now = datetime.now(timezone.utc).isoformat()

        if self.users_collection is not None:
            user = self.users_collection.find_one({"contact": normalized_contact}, {"_id": 0})
            if user:
                self.users_collection.update_one(
                    {"id": user["id"]},
                    {"$set": {"last_login_at": now, "name": name.strip() or user.get("name", "")}},
                )
                user["last_login_at"] = now
                if name.strip():
                    user["name"] = name.strip()
                return user

            user = {
                "id": str(uuid.uuid4()),
                "contact": normalized_contact,
                "name": name.strip(),
                "created_at": now,
                "last_login_at": now,
            }
            self.users_collection.insert_one(user)
            return user

        users = self._read_file(self.users_file)
        for user in users:
            if user.get("contact") == normalized_contact:
                user["last_login_at"] = now
                if name.strip():
                    user["name"] = name.strip()
                self._write_file(self.users_file, users)
                return user

        user = {
            "id": str(uuid.uuid4()),
            "contact": normalized_contact,
            "name": name.strip(),
            "created_at": now,
            "last_login_at": now,
        }
        users.append(user)
        self._write_file(self.users_file, users)
        return user

    def save_government_report(self, report):
        enriched = dict(report)
        enriched["id"] = str(uuid.uuid4())
        enriched["created_at"] = datetime.now(timezone.utc).isoformat()

        if self.reports_collection is not None:
            self.reports_collection.insert_one(enriched)
            return enriched

        reports = self._read_file(self.reports_file)
        reports.append(enriched)
        self._write_file(self.reports_file, reports)
        return enriched

    def list_government_reports(self):
        if self.reports_collection is not None:
            return list(self.reports_collection.find({}, {"_id": 0}).sort("created_at", -1))
        return list(reversed(self._read_file(self.reports_file)))

    def summary(self):
        records = self.list_hazards()
        by_severity = {"low": 0, "medium": 0, "high": 0}

        for record in records:
            by_severity[record.get("severity", "low")] = by_severity.get(record.get("severity", "low"), 0) + 1

        return {
            "total": len(records),
            "high_risk": by_severity.get("high", 0),
            "medium_risk": by_severity.get("medium", 0),
            "low_risk": by_severity.get("low", 0),
        }

    def _read_json(self):
        return self._read_file(self.data_file)

    @staticmethod
    def _read_file(path):
        if not path.exists():
            return []
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            return []

    @staticmethod
    def _write_file(path, records):
        path.write_text(json.dumps(records, indent=2), encoding="utf-8")
