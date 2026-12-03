import os

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from postgrest import APIError
from supabase import Client, create_client

load_dotenv()

app = Flask(__name__)

supabase_url = os.environ.get("SUPABASE_URL")
supabase_key = os.environ.get("SUPABASE_PUBLISHABLE_KEY")
supabase: Client | None = (
    create_client(supabase_url, supabase_key)
    if supabase_url and supabase_key
    else None
)


@app.after_request
def add_cors_headers(response):
    """Allow browser clients on any origin to call this API."""
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    return response


@app.route("/", methods=["GET"])
def index():
    return jsonify({"message": "Campus Connect API", "endpoints": [
        "/api/events",
        "/api/events/<id>",
        "/api/registrations",
        "/api/me/registrations?user_id=<user_id>",
        "/api/events/<id>/registrations",
    ]})


@app.errorhandler(APIError)
def handle_database_error(error):
    # A duplicate registration is reported as HTTP 409 when the database has
    # a unique constraint on (user_id, event_id).
    code = getattr(error, "code", None)
    if code == "23505":
        return jsonify({"error": "User is already registered for this event."}), 409
    app.logger.exception("Supabase request failed")
    return jsonify({"error": "Database request failed."}), 500


def get_supabase():
    if supabase is None:
        return None, (jsonify({"error": "Supabase is not configured. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY."}), 503)
    return supabase, None


@app.route("/api/events", methods=["GET"])
def list_events():
    db, error_response = get_supabase()
    if error_response:
        return error_response
    response = db.table("events").select("id, organizer_id, capacity, status, title").execute()
    return jsonify({"events": response.data})


@app.route("/api/events/<event_id>", methods=["GET"])
def get_event(event_id):
    db, error_response = get_supabase()
    if error_response:
        return error_response
    response = (
        db.table("events")
        .select("id, organizer_id, capacity, status, title")
        .eq("id", event_id)
        .limit(1)
        .execute()
    )
    if not response.data:
        return jsonify({"error": "Event not found."}), 404
    return jsonify({"event": response.data[0]})


@app.route("/api/registrations", methods=["POST"])
def create_registration():
    db, error_response = get_supabase()
    if error_response:
        return error_response
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object."}), 400

    user_id = payload.get("user_id")
    event_id = payload.get("event_id")
    if not user_id or not event_id:
        return jsonify({"error": "Both user_id and event_id are required."}), 400

    # Check for an existing row to provide a clear 409 response. The database
    # should also enforce UNIQUE (user_id, event_id) to protect concurrent calls.
    existing = (
        db.table("registrations")
        .select("id")
        .eq("user_id", user_id)
        .eq("event_id", event_id)
        .limit(1)
        .execute()
    )
    if existing.data:
        return jsonify({"error": "User is already registered for this event."}), 409

    event_response = (
        db.table("events")
        .select("id, capacity")
        .eq("id", event_id)
        .limit(1)
        .execute()
    )
    if not event_response.data:
        return jsonify({"error": "Event not found."}), 404

    event = event_response.data[0]
    if event.get("capacity") is not None:
        registrations = (
            db.table("registrations")
            .select("id", count="exact")
            .eq("event_id", event_id)
            .execute()
        )
        if (registrations.count or 0) >= event["capacity"]:
            return jsonify({"error": "Event is full."}), 409

    created = (
        db.table("registrations")
        .insert({"user_id": user_id, "event_id": event_id})
        .execute()
    )
    return jsonify({"registration": created.data[0]}), 201


@app.route("/api/me/registrations", methods=["GET"])
def list_user_registrations():
    db, error_response = get_supabase()
    if error_response:
        return error_response
    user_id = request.args.get("user_id")
    if not user_id:
        return jsonify({"error": "user_id query parameter is required."}), 400
    response = (
        db.table("registrations")
        .select("id, user_id, event_id, created_at")
        .eq("user_id", user_id)
        .execute()
    )
    return jsonify({"registrations": response.data})


@app.route("/api/events/<event_id>/registrations", methods=["GET"])
def list_event_registrations(event_id):
    db, error_response = get_supabase()
    if error_response:
        return error_response
    response = (
        db.table("registrations")
        .select("id, user_id, event_id, created_at")
        .eq("event_id", event_id)
        .execute()
    )
    return jsonify({"registrations": response.data})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5000")), debug=False)
