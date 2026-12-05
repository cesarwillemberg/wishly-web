"""Seeds data the HTTP API cannot create offline (items need a reachable store URL to be scraped).

Run with the API's own Python from the API directory:  python seed.py <operation> '<json>'
It reads WISHLY_DB, so it writes to the same SQLite file the test API uses.
"""

import json
import os
import sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.getcwd())

from app import db  # noqa: E402


def insert_items(payload: dict) -> list[dict]:
    created = []
    for index, fields in enumerate(payload["items"]):
        name = fields["name"]
        row = {
            "url": fields.get("url") or f"https://loja.example/{name.lower().replace(' ', '-')}-{index}",
            "name": name,
            "price": fields.get("price"),
            "currency": fields.get("currency", "BRL"),
            "status": fields.get("status", "ok"),
            "priority": fields.get("priority", "quero"),
            "added_by": payload.get("added_by"),
        }
        item = db.insert_item(payload["list_id"], row)
        created.append({"id": item["id"], "name": item["name"]})
    return created


def update_item(payload: dict) -> dict:
    db.update_item(payload["id"], payload["fields"])
    return {}


def add_prices(payload: dict) -> dict:
    now = datetime.now(timezone.utc)
    prices = payload["prices"]
    with db.connect() as conn:
        for index, price in enumerate(prices):
            stamp = (now - timedelta(days=(len(prices) - index) * 3)).isoformat()
            conn.execute(
                "INSERT INTO price_history (id, item_id, price, currency, checked_at) VALUES (?, ?, ?, ?, ?)",
                (f"e2e-{payload['item_id']}-{index}", payload["item_id"], price, "BRL", stamp),
            )
    return {}


def add_notification(payload: dict) -> dict:
    db.add_notification(
        payload["user_id"],
        "price_drop",
        payload["title"],
        payload["body"],
        item_id=payload.get("item_id"),
        list_id=payload.get("list_id"),
    )
    return {}


def create_legacy_user(payload: dict) -> dict:
    """An account from before the sign-up asked for CPF and address: confirmed, with no profile."""
    from app.auth import hash_password

    user = db.register_user(payload["email"], hash_password(payload["password"]), profile={"display_name": payload.get("name")})
    return {"id": user["id"]}


def expire_codes(payload: dict) -> dict:
    """Makes the account's confirmation codes expire at `expired` (an ISO time in the past ends them now)."""
    with db.connect() as conn:
        conn.execute("UPDATE email_codes SET expires_at = ? WHERE user_id = ?", (payload["expired"], payload["user_id"]))
    return {}

def age_codes(payload: dict) -> dict:
    """Makes the account's codes look `seconds` old, so a re-send is allowed without waiting a minute."""
    older = (datetime.now(timezone.utc) - timedelta(seconds=payload["seconds"])).isoformat()
    with db.connect() as conn:
        conn.execute("UPDATE email_codes SET created_at = ? WHERE user_id = ?", (older, payload["user_id"]))
    return {}

def set_plan(payload: dict) -> dict:
    """Puts an account on Wishly Plus for `days` (a negative number means Plus already ran out), without Stripe."""
    days = payload.get("days", 30)
    until = (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()
    ended = None if days > 0 else until
    with db.connect() as conn:
        conn.execute(
            "UPDATE users SET plus_status = ?, plus_until = ?, plus_ended_at = ? WHERE id = ?",
            ("active" if days > 0 else "canceled", until, ended, payload["user_id"]),
        )
    return {}


def click_count(payload: dict) -> dict:
    """How many product-link clicks the API stored for a store domain and an origin."""
    with db.connect() as conn:
        row = conn.execute(
            "SELECT COUNT(*) AS n FROM outbound_clicks WHERE domain = ? AND source = ?",
            (payload["domain"], payload["source"]),
        ).fetchone()
    return {"count": int(row["n"])}


def event_starts(payload: dict) -> dict:
    """Moves an event's date (a secret Santa group's `event_at`), for example into the past."""
    with db.connect() as conn:
        conn.execute("UPDATE events SET starts_at = ? WHERE id = ?", (payload["starts_at"], payload["id"]))
    return {}


OPERATIONS = {
    "event_starts": event_starts,
    "click_count": click_count,
    "set_plan": set_plan,
    "items": insert_items,
    "update_item": update_item,
    "prices": add_prices,
    "notification": add_notification,
    "legacy_user": create_legacy_user,
    "expire_codes": expire_codes,
    "age_codes": age_codes,
}

if __name__ == "__main__":
    result = OPERATIONS[sys.argv[1]](json.loads(sys.argv[2]))
    print(json.dumps(result))
