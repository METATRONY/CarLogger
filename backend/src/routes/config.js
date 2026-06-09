const { Router } = require('express');
const db = require('../database');

const router = Router();

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM app_config').all();
  const config = Object.fromEntries(rows.map(r => [r.key, Number(r.value)]));
  res.json(config);
});

router.patch('/', (req, res) => {
  const allowed = ['collection_interval', 'transmission_interval'];
  const upsert  = db.prepare(
    `INSERT INTO app_config(key,value) VALUES (?,?)
     ON CONFLICT(key) DO UPDATE SET value=excluded.value`
  );

  try {
    db.exec('BEGIN');
    for (const [key, value] of Object.entries(req.body)) {
      if (!allowed.includes(key)) continue;
      const n = Number(value);
      if (isNaN(n) || n < 0) throw new Error(`Invalid value for ${key}`);
      upsert.run(key, String(n));
    }
    db.exec('COMMIT');
    const rows = db.prepare('SELECT key, value FROM app_config').all();
    res.json(Object.fromEntries(rows.map(r => [r.key, Number(r.value)])));
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
