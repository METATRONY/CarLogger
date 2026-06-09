const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../database');

const router = Router();

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM bluetooth_devices WHERE active=1 ORDER BY name').all());
});

router.get('/all', (req, res) => {
  res.json(db.prepare('SELECT * FROM bluetooth_devices ORDER BY active DESC, name').all());
});

router.post('/', (req, res) => {
  const { name, identifier } = req.body;
  if (!name || !identifier)
    return res.status(400).json({ error: 'name and identifier are required' });

  const id = uuidv4();
  try {
    db.prepare(
      `INSERT INTO bluetooth_devices(id,name,identifier) VALUES (?,?,?)`
    ).run(id, name.trim(), identifier.trim());
    res.status(201).json(db.prepare('SELECT * FROM bluetooth_devices WHERE id=?').get(id));
  } catch (err) {
    if (err.message.includes('UNIQUE'))
      return res.status(409).json({ error: 'A device with that identifier already exists' });
    throw err;
  }
});

router.patch('/:id', (req, res) => {
  const device = db.prepare('SELECT * FROM bluetooth_devices WHERE id=?').get(req.params.id);
  if (!device) return res.status(404).json({ error: 'Device not found' });

  const { name, active } = req.body;
  db.prepare(`UPDATE bluetooth_devices SET name=?, active=? WHERE id=?`).run(
    name   !== undefined ? name.trim()       : device.name,
    active !== undefined ? (active ? 1 : 0)  : device.active,
    req.params.id
  );
  res.json(db.prepare('SELECT * FROM bluetooth_devices WHERE id=?').get(req.params.id));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM bluetooth_devices WHERE id=?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Device not found' });
  res.status(204).end();
});

module.exports = router;
