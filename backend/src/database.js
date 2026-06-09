// Uses the built-in node:sqlite module (Node.js >= 22.5)
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs   = require('fs');
require('dotenv').config();

const dbPath = process.env.DB_PATH || './data/tracker.db';
const dir    = path.dirname(dbPath);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const db = new DatabaseSync(dbPath);

db.exec(`PRAGMA journal_mode = WAL`);
db.exec(`PRAGMA foreign_keys = ON`);

db.exec(`
  CREATE TABLE IF NOT EXISTS app_config (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bluetooth_devices (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    identifier TEXT NOT NULL UNIQUE,
    active     INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS measurements (
    id                  TEXT PRIMARY KEY,
    user_id             TEXT NOT NULL,
    bluetooth_device_id TEXT NOT NULL,
    timestamp           TEXT NOT NULL,
    latitude            REAL NOT NULL,
    longitude           REAL NOT NULL,
    measurement_type    TEXT NOT NULL CHECK(measurement_type IN ('start','data','end')),
    received_at         TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (bluetooth_device_id) REFERENCES bluetooth_devices(id)
  );

  CREATE INDEX IF NOT EXISTS idx_measurements_user   ON measurements(user_id);
  CREATE INDEX IF NOT EXISTS idx_measurements_device ON measurements(bluetooth_device_id);
  CREATE INDEX IF NOT EXISTS idx_measurements_ts     ON measurements(timestamp);
`);

// Seed default config
const collectionInterval   = process.env.DEFAULT_COLLECTION_INTERVAL   || '10';
const transmissionInterval = process.env.DEFAULT_TRANSMISSION_INTERVAL || '0';

db.prepare(`INSERT OR IGNORE INTO app_config(key,value) VALUES (?,?)`).run('collection_interval',   collectionInterval);
db.prepare(`INSERT OR IGNORE INTO app_config(key,value) VALUES (?,?)`).run('transmission_interval', transmissionInterval);

module.exports = db;
