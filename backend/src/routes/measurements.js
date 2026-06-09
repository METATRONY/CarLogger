const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../database');

const router = Router();

function validateMeasurement(m) {
  if (!m.user_id)                                       return 'user_id is required';
  if (!m.bluetooth_device_id)                           return 'bluetooth_device_id is required';
  if (!m.timestamp)                                     return 'timestamp is required';
  if (m.latitude  == null)                              return 'latitude is required';
  if (m.longitude == null)                              return 'longitude is required';
  if (!['start','data','end'].includes(m.measurement_type))
    return "measurement_type must be 'start', 'data', or 'end'";
  return null;
}

const insertOne = db.prepare(`
  INSERT INTO measurements(id, user_id, bluetooth_device_id, timestamp, latitude, longitude, measurement_type)
  VALUES (?,?,?,?,?,?,?)
`);

const findDevice = db.prepare(
  `SELECT id FROM bluetooth_devices WHERE id = ? AND active = 1`
);

// POST /measurements  — single measurement or array
router.post('/', (req, res) => {
  const items  = Array.isArray(req.body) ? req.body : [req.body];
  const results = [];
  const errors  = [];

  db.exec('BEGIN');
  try {
    for (const item of items) {
      const err = validateMeasurement(item);
      if (err) { errors.push({ item, error: err }); continue; }

      const device = findDevice.get(item.bluetooth_device_id);
      if (!device) {
        errors.push({ item, error: 'bluetooth_device_id not found or inactive' });
        continue;
      }

      const id = uuidv4();
      insertOne.run(id, item.user_id, item.bluetooth_device_id,
        item.timestamp, item.latitude, item.longitude, item.measurement_type);
      results.push(id);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }

  if (results.length === 0 && errors.length > 0) {
    return res.status(400).json({ inserted: 0, errors });
  }

  // Emit live via Socket.io
  const io = req.app.get('io');
  if (io) {
    const getOne = db.prepare('SELECT * FROM measurements WHERE id = ?');
    results.forEach(id => io.emit('measurement', getOne.get(id)));
  }

  res.status(201).json({ inserted: results.length, ids: results, errors });
});

// GET /measurements  — query with optional filters
router.get('/', (req, res) => {
  const { user_id, device_id, from, to, type, limit = 500, offset = 0 } = req.query;
  let sql = 'SELECT * FROM measurements WHERE 1=1';
  const params = [];

  if (user_id)   { sql += ' AND user_id = ?';              params.push(user_id); }
  if (device_id) { sql += ' AND bluetooth_device_id = ?';  params.push(device_id); }
  if (from)      { sql += ' AND timestamp >= ?';           params.push(from); }
  if (to)        { sql += ' AND timestamp <= ?';           params.push(to); }
  if (type)      { sql += ' AND measurement_type = ?';     params.push(type); }

  sql += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
  params.push(Number(limit), Number(offset));

  res.json(db.prepare(sql).all(...params));
});

module.exports = router;
