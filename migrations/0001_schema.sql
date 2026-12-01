CREATE TABLE owners(email TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE sessions(token TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE events(id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, venue TEXT NOT NULL, starts TEXT NOT NULL, price INTEGER NOT NULL, positions INTEGER NOT NULL, bank TEXT NOT NULL, account TEXT NOT NULL, holder TEXT NOT NULL, invite_code TEXT, event_type TEXT NOT NULL DEFAULT 'Mini Soccer', venue_link TEXT NOT NULL DEFAULT '', is_public INTEGER NOT NULL DEFAULT 0, keeper_price INTEGER);
CREATE UNIQUE INDEX events_invite_code ON events(invite_code);
CREATE TABLE guests(id TEXT PRIMARY KEY, event TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, sender TEXT NOT NULL, status TEXT NOT NULL, teammates TEXT NOT NULL DEFAULT '[]', proof_key TEXT, proof_name TEXT, proof_type TEXT);
CREATE INDEX guests_event ON guests(event);
CREATE INDEX events_owner ON events(owner);
