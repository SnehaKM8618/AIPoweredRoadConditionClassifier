import os
import re
import smtplib
from email.message import EmailMessage

from flask import Flask, jsonify, render_template, request, send_from_directory, session

from services.detection import RoadHazardDetector
from services.storage import HazardRepository


app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "road-hazard-dev-secret")
repository = HazardRepository()
detector = RoadHazardDetector()


SEVERITY_SCORE = {"high": 3, "medium": 2, "low": 1}
SEVERITY_DAMAGE_PERCENT = {"high": 90, "medium": 60, "low": 30}
CONTACT_PATTERN = re.compile(r"(^[^@\s]+@[^@\s]+\.[^@\s]+$)|(^\+?\d{10,15}$)")
OFFICER_CONTACT = {
    "department": os.getenv("GOV_OFFICER_DEPARTMENT", "Road Maintenance Department"),
    "email": os.getenv("GOV_OFFICER_EMAIL", ""),
    "phone": os.getenv("GOV_OFFICER_PHONE", ""),
}


def build_recommendations(hazards):
    located_hazards = [
        hazard
        for hazard in hazards
        if hazard.get("latitude") is not None and hazard.get("longitude") is not None
    ]
    high_risk = [hazard for hazard in located_hazards if hazard.get("severity") == "high"]
    medium_risk = [hazard for hazard in located_hazards if hazard.get("severity") == "medium"]

    recommendations = []
    if high_risk:
        main_hazard = high_risk[0]
        recommendations.append(
            {
                "title": "Avoid high-risk stretch",
                "priority": "high",
                "message": "Choose a nearby alternate road if possible. Multiple severe hazards are reported on this stretch.",
                "latitude": main_hazard.get("latitude"),
                "longitude": main_hazard.get("longitude"),
            }
        )

    if medium_risk:
        main_hazard = medium_risk[0]
        recommendations.append(
            {
                "title": "Use caution route",
                "priority": "medium",
                "message": "This route is usable, but slow down and keep extra braking distance around marked hazards.",
                "latitude": main_hazard.get("latitude"),
                "longitude": main_hazard.get("longitude"),
            }
        )

    if not recommendations:
        recommendations.append(
            {
                "title": "Primary route looks clear",
                "priority": "low",
                "message": "No high-risk GPS hazards are active in the latest records. Continue scanning while driving.",
                "latitude": None,
                "longitude": None,
            }
        )

    top_hazards = sorted(
        located_hazards,
        key=lambda hazard: (
            SEVERITY_SCORE.get(hazard.get("severity"), 0),
            hazard.get("confidence") or 0,
        ),
        reverse=True,
    )[:5]

    return {
        "recommendations": recommendations,
        "watch_points": top_hazards,
        "located_hazard_count": len(located_hazards),
    }


def damage_percent(record):
    confidence = record.get("confidence")
    if isinstance(confidence, (int, float)) and confidence > 0:
        return min(100, max(1, round(confidence * 100)))
    return SEVERITY_DAMAGE_PERCENT.get(record.get("severity"), 50)


def build_report_analytics(reports, hazards):
    submitted = len(reports)
    sent_to_officer = sum(1 for report in reports if report.get("officer_notification_status") == "sent_to_officer")
    saved_for_review = submitted - sent_to_officer
    by_severity = {"high": 0, "medium": 0, "low": 0}
    damage_locations = []

    for report in reports:
        severity = report.get("severity", "medium")
        by_severity[severity] = by_severity.get(severity, 0) + 1
        if report.get("latitude") is not None and report.get("longitude") is not None:
            damage_locations.append(
                {
                    "source": "complaint",
                    "type": report.get("hazard_type", "road-damage"),
                    "severity": severity,
                    "latitude": report.get("latitude"),
                    "longitude": report.get("longitude"),
                    "damage_percent": damage_percent(report),
                }
            )

    for hazard in hazards:
        if hazard.get("latitude") is not None and hazard.get("longitude") is not None:
            damage_locations.append(
                {
                    "source": "detection",
                    "type": hazard.get("label", "road-damage"),
                    "severity": hazard.get("severity", "low"),
                    "latitude": hazard.get("latitude"),
                    "longitude": hazard.get("longitude"),
                    "damage_percent": damage_percent(hazard),
                }
            )

    damage_locations.sort(key=lambda item: item["damage_percent"], reverse=True)
    return {
        "complaints": {
            "submitted": submitted,
            "sent_to_officer": sent_to_officer,
            "saved_for_review": saved_for_review,
        },
        "severity": by_severity,
        "damage_locations": damage_locations,
    }


def current_user():
    user = session.get("user")
    return user if isinstance(user, dict) else None


def notify_government_officer(report):
    officer_email = OFFICER_CONTACT["email"]
    smtp_host = os.getenv("SMTP_HOST")
    smtp_user = os.getenv("SMTP_USER")
    smtp_password = os.getenv("SMTP_PASSWORD")

    if not officer_email or not smtp_host or not smtp_user or not smtp_password:
        return "saved_for_officer_review"

    message = EmailMessage()
    message["Subject"] = "Road damage report submitted"
    message["From"] = smtp_user
    message["To"] = officer_email
    message.set_content(
        "\n".join(
            [
                f"Reporter: {report.get('reporter_contact', 'Unknown')}",
                f"Type: {report.get('hazard_type', 'Road damage')}",
                f"Severity: {report.get('severity', 'Unknown')}",
                f"Location: {report.get('latitude')}, {report.get('longitude')}",
                f"Notes: {report.get('notes', '')}",
            ]
        )
    )

    try:
        smtp_port = int(os.getenv("SMTP_PORT", "587"))
        with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as smtp:
            smtp.starttls()
            smtp.login(smtp_user, smtp_password)
            smtp.send_message(message)
        return "sent_to_officer"
    except Exception:
        return "saved_for_officer_review"


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/favicon.ico")
def favicon():
    return send_from_directory(app.static_folder, "favicon.svg", mimetype="image/svg+xml")


@app.get("/api/health")
def health():
    return jsonify(
        {
            "status": "ok",
            "detector_mode": detector.mode,
            "storage_mode": repository.mode,
            "model_loaded": detector.mode == "yolov8",
            "model_path": detector.model_path,
            "confidence_threshold": detector.conf_threshold,
            "heuristic_fallback": detector.use_model_fallback,
            "speed_breakers_enabled": detector.detect_speed_breakers,
            "officer_department": OFFICER_CONTACT["department"],
            "officer_email_configured": bool(OFFICER_CONTACT["email"]),
            "officer_phone_configured": bool(OFFICER_CONTACT["phone"]),
        }
    )


@app.get("/api/auth/status")
def auth_status():
    return jsonify({"authenticated": bool(current_user()), "user": current_user()})


@app.post("/api/auth/login")
def login():
    payload = request.get_json(silent=True) or {}
    contact = (payload.get("contact") or "").strip()
    name = (payload.get("name") or "").strip()

    if not name:
        return jsonify({"error": "Name is required for login."}), 400

    if not CONTACT_PATTERN.match(contact):
        return jsonify({"error": "Enter a valid email or 10-15 digit mobile number."}), 400

    user = repository.find_or_create_user(contact, name)
    session["user"] = {"id": user["id"], "contact": user["contact"], "name": user.get("name", "")}
    return jsonify({"user": session["user"]})


@app.post("/api/auth/logout")
def logout():
    session.pop("user", None)
    return jsonify({"status": "ok"})


@app.get("/api/hazards")
def get_hazards():
    hazards = repository.list_hazards()
    summary = repository.summary()
    return jsonify({"hazards": hazards, "summary": summary})


@app.get("/api/recommendations")
def get_recommendations():
    hazards = repository.list_hazards()
    return jsonify(build_recommendations(hazards))


@app.get("/api/reports")
def get_reports():
    reports = repository.list_government_reports()
    hazards = repository.list_hazards()
    return jsonify(
        {
            "reports": reports,
            "officer": OFFICER_CONTACT,
            "analytics": build_report_analytics(reports, hazards),
        }
    )


@app.get("/api/reports/my")
def get_my_reports():
    user = current_user()
    if not user:
        return jsonify({"reports": [], "authenticated": False})

    reports = [
        report
        for report in repository.list_government_reports()
        if report.get("reporter_id") == user.get("id")
        or report.get("reporter_contact") == user.get("contact")
    ]
    return jsonify({"reports": reports, "authenticated": True, "user": user})


@app.post("/api/reports")
def create_report():
    user = current_user()
    if not user:
        return jsonify({"error": "Please login with mobile or email before reporting road damage."}), 401

    payload = request.get_json(silent=True) or {}
    image = payload.get("image") if isinstance(payload.get("image"), dict) else None
    report = {
        "reporter_id": user["id"],
        "reporter_contact": user["contact"],
        "reporter_name": user.get("name", ""),
        "hazard_type": (payload.get("hazard_type") or "road-damage").strip(),
        "severity": (payload.get("severity") or "medium").strip(),
        "latitude": payload.get("latitude"),
        "longitude": payload.get("longitude"),
        "notes": (payload.get("notes") or "").strip(),
        "status": "submitted",
        "officer_department": OFFICER_CONTACT["department"],
        "officer_email": OFFICER_CONTACT["email"],
        "officer_phone": OFFICER_CONTACT["phone"],
    }
    if image and image.get("data_url"):
        report["image"] = {
            "name": image.get("name", "road-situation-image"),
            "type": image.get("type", "image/*"),
            "size": image.get("size"),
            "data_url": image.get("data_url"),
            "geotag_latitude": payload.get("latitude"),
            "geotag_longitude": payload.get("longitude"),
        }
    report["officer_notification_status"] = notify_government_officer(report)
    saved = repository.save_government_report(report)
    return jsonify({"report": saved})


@app.post("/api/detect")
def detect():
    payload = request.get_json(silent=True) or {}
    image_data = payload.get("image")
    latitude = payload.get("latitude")
    longitude = payload.get("longitude")

    if not image_data:
        return jsonify({"error": "Missing image payload"}), 400

    detections = detector.detect_from_base64(
        image_data=image_data,
        latitude=latitude,
        longitude=longitude,
    )

    saved = []
    for detection in detections:
        user = current_user()
        if user:
            detection["reported_by"] = user["id"]
            detection["reporter_contact"] = user["contact"]
        saved.append(repository.save_hazard(detection))

    return jsonify({"detections": saved, "count": len(saved)})


if __name__ == "__main__":
    app.run(debug=True)
