const { Database } = require('node-sqlite3-wasm');
const path = require('path');
const fs   = require('fs');

const DB_PATH  = path.join(__dirname, '..', 'moto_care.db');
const LOCK_DIR = DB_PATH + '.lock';

if (fs.existsSync(LOCK_DIR)) {
  fs.rmSync(LOCK_DIR, { recursive: true, force: true });
  console.warn('[db] 이전 프로세스의 잠금 파일을 제거했습니다.');
}

const db = new Database(DB_PATH);

db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

// ── 테이블 생성 ────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS motorcycles (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    license_plate TEXT    NOT NULL UNIQUE,
    model_name    TEXT    NOT NULL,
    owner_name    TEXT    NOT NULL,
    contact       TEXT    NOT NULL,
    memo          TEXT,
    created_at    DATETIME DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS visits (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    motorcycle_id INTEGER NOT NULL REFERENCES motorcycles(id),
    visited_at    DATETIME DEFAULT (datetime('now','localtime')),
    mileage       INTEGER,
    memo          TEXT,
    created_at    DATETIME DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS repairs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    visit_id    INTEGER NOT NULL REFERENCES visits(id),
    repair_item TEXT    NOT NULL,
    cost        INTEGER NOT NULL CHECK(cost >= 0),
    created_at  DATETIME DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS consumables (
    id                     INTEGER PRIMARY KEY AUTOINCREMENT,
    motorcycle_id          INTEGER NOT NULL REFERENCES motorcycles(id),
    visit_id               INTEGER REFERENCES visits(id),
    consumable_name        TEXT    NOT NULL,
    replaced_at            DATE    NOT NULL,
    mileage_at_replacement INTEGER NOT NULL CHECK(mileage_at_replacement >= 0),
    memo                   TEXT,
    created_at             DATETIME DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS qr_codes (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    motorcycle_id INTEGER REFERENCES motorcycles(id),
    created_at    DATETIME DEFAULT (datetime('now','localtime')),
    linked_at     DATETIME
  );

  CREATE TABLE IF NOT EXISTS repair_items (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL UNIQUE,
    active     INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS reservation_items (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL UNIQUE,
    active     INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS reservations (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    motorcycle_id INTEGER NOT NULL REFERENCES motorcycles(id),
    item          TEXT    NOT NULL,
    note          TEXT,
    status        TEXT    NOT NULL DEFAULT 'requested'
                  CHECK(status IN ('requested','in_progress','completed','cancelled')),
    visit_id      INTEGER REFERENCES visits(id),
    created_at    DATETIME DEFAULT (datetime('now','localtime')),
    updated_at    DATETIME DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS requests (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    type          TEXT    NOT NULL CHECK(type IN ('new_registration','consumable_update')),
    motorcycle_id INTEGER,
    note          TEXT,
    created_at    DATETIME DEFAULT (datetime('now','localtime')),
    resolved      INTEGER  NOT NULL DEFAULT 0
  );
`);

// ── 마이그레이션: 기존 DB에 컬럼이 없는 경우 추가 ──────────────
try { db.exec('ALTER TABLE motorcycles ADD COLUMN memo TEXT'); } catch (_) {}
try { db.exec('ALTER TABLE consumables ADD COLUMN visit_id INTEGER REFERENCES visits(id)'); } catch (_) {}
try { db.exec('ALTER TABLE consumables ADD COLUMN memo TEXT'); } catch (_) {}
try { db.exec('ALTER TABLE reservations ADD COLUMN started_at DATETIME'); } catch (_) {}
try { db.exec('ALTER TABLE reservations ADD COLUMN completed_at DATETIME'); } catch (_) {}

// ── 초기 seed ──────────────────────────────────────────────────
db.exec(`
  INSERT OR IGNORE INTO repair_items (name) VALUES ('엔진오일 교체');
  INSERT OR IGNORE INTO repair_items (name) VALUES ('타이어 교체');
  INSERT OR IGNORE INTO repair_items (name) VALUES ('체인 점검·교체');
  INSERT OR IGNORE INTO repair_items (name) VALUES ('브레이크 점검');
  INSERT OR IGNORE INTO repair_items (name) VALUES ('에어필터 교체');

  INSERT OR IGNORE INTO reservation_items (name) VALUES ('엔진오일');
  INSERT OR IGNORE INTO reservation_items (name) VALUES ('타이어');
  INSERT OR IGNORE INTO reservation_items (name) VALUES ('기타');
`);

module.exports = db;
