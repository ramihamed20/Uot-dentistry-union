import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

def now(): return datetime.now(timezone.utc).isoformat(timespec="microseconds")
def expires(days=0, minutes=0): return (datetime.now(timezone.utc) + timedelta(days=days, minutes=minutes)).isoformat(timespec="microseconds")
def token(): return secrets.token_urlsafe(32)
def digest(value): return hashlib.sha256(value.encode("utf-8")).hexdigest()
def uid(): return secrets.token_hex(16)
def hash_password(value):
    salt = secrets.token_hex(16)
    result = hashlib.pbkdf2_hmac("sha256", value.encode(), bytes.fromhex(salt), 600_000).hex()
    return f"pbkdf2-sha256$600000${salt}${result}"
def verify_password(value, encoded):
    try:
        method, count, salt, expected = encoded.split("$")
        if method != "pbkdf2-sha256" or int(count) != 600_000: return False
        actual = hashlib.pbkdf2_hmac("sha256", value.encode(), bytes.fromhex(salt), int(count)).hex()
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError, AttributeError): return False
# Single fixed-cost fallback avoids a fast nonexistent-user path.
DUMMY_HASH = hash_password("not-a-real-password")
