"""Small DB adapter: PostgreSQL in production, SQLite only for local tests."""
import os
import sqlite3
from contextlib import contextmanager

DATABASE_URL = os.getenv("DATABASE_URL", "")
SQLITE_PATH = os.getenv("SQLITE_PATH", "union-dev.sqlite3")
PRODUCTION = os.getenv("APP_ENV", "development") == "production"
if PRODUCTION and not DATABASE_URL.startswith(("postgresql://", "postgres://")):
    raise RuntimeError("Production requires DATABASE_URL pointed at PostgreSQL.")

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, login TEXT NOT NULL UNIQUE, name TEXT NOT NULL, student_id TEXT UNIQUE,
 password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('student','member','admin')),
 department TEXT NOT NULL DEFAULT '', can_reply INTEGER NOT NULL DEFAULT 0 CHECK(can_reply IN (0,1)),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), created TEXT NOT NULL, bio TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS invites (
 token_hash TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('student','member')),
 student_id TEXT, department TEXT NOT NULL DEFAULT '', expires TEXT NOT NULL,
 used_by TEXT REFERENCES users(id), issued_by TEXT NOT NULL REFERENCES users(id), created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), csrf TEXT NOT NULL,
 expires TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (
 key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS posts (
 id TEXT PRIMARY KEY, author_id TEXT NOT NULL REFERENCES users(id), category TEXT NOT NULL
 CHECK(category IN ('official','general','clinical','event','proposal')), title TEXT NOT NULL,
 body TEXT NOT NULL, created TEXT NOT NULL, pinned INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS comments (
 id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
 author_id TEXT NOT NULL REFERENCES users(id), body TEXT NOT NULL, created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS likes (
 post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id),
 PRIMARY KEY(post_id,user_id)
);
CREATE TABLE IF NOT EXISTS poll_options (
 id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, label TEXT NOT NULL,
 UNIQUE(post_id,id)
);
CREATE TABLE IF NOT EXISTS poll_votes (
 post_id TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), option_id TEXT NOT NULL,
 PRIMARY KEY(post_id,user_id), FOREIGN KEY(post_id,option_id) REFERENCES poll_options(post_id,id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS tickets (
 id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id), subject TEXT NOT NULL,
 body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','answered','closed')),
 created TEXT NOT NULL, attachment_name TEXT, attachment_type TEXT, attachment_data BYTEA
);
CREATE TABLE IF NOT EXISTS ticket_replies (
 id TEXT PRIMARY KEY, ticket_id TEXT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
 author_id TEXT NOT NULL REFERENCES users(id), body TEXT NOT NULL, created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
 id TEXT PRIMARY KEY, sender_id TEXT NOT NULL REFERENCES users(id), recipient_id TEXT REFERENCES users(id),
 room TEXT, body TEXT NOT NULL, created TEXT NOT NULL, read_at TEXT,
 CHECK((recipient_id IS NULL AND room IS NOT NULL) OR (recipient_id IS NOT NULL AND room IS NULL))
);
CREATE TABLE IF NOT EXISTS activities (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), author_id TEXT NOT NULL REFERENCES users(id),
 title TEXT NOT NULL, hours INTEGER NOT NULL CHECK(hours BETWEEN 1 AND 1000), created TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL, created TEXT NOT NULL, read_at TEXT
);
CREATE TABLE IF NOT EXISTS audit (
 id TEXT PRIMARY KEY, actor_id TEXT NOT NULL REFERENCES users(id), action TEXT NOT NULL, target TEXT NOT NULL, created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_posts_created ON posts(created);
CREATE INDEX IF NOT EXISTS ix_comments_post ON comments(post_id,created);
CREATE INDEX IF NOT EXISTS ix_ticket_owner ON tickets(owner_id,created);
CREATE INDEX IF NOT EXISTS ix_messages_recipient ON messages(recipient_id,created);
CREATE INDEX IF NOT EXISTS ix_messages_sender ON messages(sender_id,created);
CREATE INDEX IF NOT EXISTS ix_notifications_user ON notifications(user_id,created);
CREATE INDEX IF NOT EXISTS ix_sessions_expiry ON sessions(expires);
"""
class DB:
    def __init__(self, conn, pg): self.conn, self.pg = conn, pg
    def execute(self, sql, args=()):
        return self.conn.execute(sql.replace("?", "%s") if self.pg else sql, args)
    def one(self, sql, args=()):
        row = self.execute(sql, args).fetchone()
        return dict(row) if row else None
    def all(self, sql, args=()):
        return [dict(row) for row in self.execute(sql, args).fetchall()]
    def locking(self, sql): return sql + (" FOR UPDATE" if self.pg else "")

@contextmanager
def db(write=False):
    pg = bool(DATABASE_URL)
    if pg:
        import psycopg
        from psycopg.rows import dict_row
        conn = psycopg.connect(DATABASE_URL, row_factory=dict_row, connect_timeout=5)
    else:
        conn = sqlite3.connect(SQLITE_PATH, timeout=10)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
    try:
        if not pg and write: conn.execute("BEGIN IMMEDIATE")
        yield DB(conn, pg)
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally: conn.close()

def init_db():
    with db(True) as conn:
        if conn.pg: conn.execute("SELECT pg_advisory_xact_lock(74029137)")
        for sql in SCHEMA.split(";"):
            if sql.strip(): conn.execute(sql)

def is_conflict(exc):
    if isinstance(exc, sqlite3.IntegrityError): return True
    return getattr(exc, "sqlstate", None) == "23505"
