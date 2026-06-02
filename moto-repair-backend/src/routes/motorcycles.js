const express = require('express');
const router = express.Router();
const db = require('../database');

router.post('/', (req, res) => {
  const { license_plate, model_name, owner_name, contact, memo } = req.body;

  if (!license_plate || !model_name || !owner_name || !contact) {
    return res.status(400).json({ error: '필수 항목 누락: license_plate, model_name, owner_name, contact' });
  }

  try {
    const result = db.prepare(
      'INSERT INTO motorcycles (license_plate, model_name, owner_name, contact, memo) VALUES (?, ?, ?, ?, ?)'
    ).run([license_plate.trim(), model_name.trim(), owner_name.trim(), contact.trim(), memo?.trim() ?? null]);
    res.status(201).json(db.prepare('SELECT * FROM motorcycles WHERE id = ?').get([result.lastInsertRowid]));
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: '이미 등록된 번호판입니다.' });
    }
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.get('/', (req, res) => {
  const q = req.query.q?.trim();
  if (q) {
    const like = `%${q}%`;
    return res.json(db.prepare(
      'SELECT * FROM motorcycles WHERE license_plate LIKE ? OR model_name LIKE ? OR owner_name LIKE ? OR contact LIKE ? ORDER BY created_at DESC'
    ).all([like, like, like, like]));
  }
  res.json(db.prepare('SELECT * FROM motorcycles ORDER BY created_at DESC').all());
});

router.get('/:id', (req, res) => {
  const motorcycle = db.prepare('SELECT * FROM motorcycles WHERE id = ?').get([req.params.id]);
  if (!motorcycle) return res.status(404).json({ error: '오토바이를 찾을 수 없습니다.' });
  res.json(motorcycle);
});

router.get('/:id/history', (req, res) => {
  const motorcycle = db.prepare('SELECT * FROM motorcycles WHERE id = ?').get([req.params.id]);
  if (!motorcycle) return res.status(404).json({ error: '오토바이를 찾을 수 없습니다.' });

  const qr_codes = db.prepare(
    'SELECT id, motorcycle_id, created_at, linked_at FROM qr_codes WHERE motorcycle_id = ? ORDER BY id'
  ).all([req.params.id]);

  const visits = db.prepare(
    'SELECT * FROM visits WHERE motorcycle_id = ? ORDER BY visited_at DESC'
  ).all([req.params.id]);

  const visitsWithDetails = visits.map(visit => ({
    ...visit,
    repairs: db.prepare('SELECT * FROM repairs WHERE visit_id = ? ORDER BY id').all([visit.id]),
    consumables: db.prepare('SELECT * FROM consumables WHERE visit_id = ? ORDER BY id').all([visit.id]),
  }));

  const reservations = db.prepare(
    'SELECT * FROM reservations WHERE motorcycle_id = ? ORDER BY created_at DESC'
  ).all([req.params.id]);

  res.json({ motorcycle, qr_codes, visits: visitsWithDetails, reservations });
});

router.put('/:id', (req, res) => {
  const motorcycle = db.prepare('SELECT * FROM motorcycles WHERE id = ?').get([req.params.id]);
  if (!motorcycle) return res.status(404).json({ error: '오토바이를 찾을 수 없습니다.' });

  const { license_plate, model_name, owner_name, contact, memo } = req.body;
  const updated = {
    license_plate: license_plate?.trim() ?? motorcycle.license_plate,
    model_name:    model_name?.trim()    ?? motorcycle.model_name,
    owner_name:    owner_name?.trim()    ?? motorcycle.owner_name,
    contact:       contact?.trim()       ?? motorcycle.contact,
    memo:          memo !== undefined ? (memo?.trim() ?? null) : motorcycle.memo,
  };

  try {
    db.prepare(
      'UPDATE motorcycles SET license_plate=?, model_name=?, owner_name=?, contact=?, memo=? WHERE id=?'
    ).run([updated.license_plate, updated.model_name, updated.owner_name, updated.contact, updated.memo, req.params.id]);
    res.json(db.prepare('SELECT * FROM motorcycles WHERE id = ?').get([req.params.id]));
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: '이미 등록된 번호판입니다.' });
    }
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const motorcycle = db.prepare('SELECT * FROM motorcycles WHERE id = ?').get([req.params.id]);
  if (!motorcycle) return res.status(404).json({ error: '오토바이를 찾을 수 없습니다.' });

  try {
    db.exec('BEGIN');
    db.prepare(
      'DELETE FROM repairs WHERE visit_id IN (SELECT id FROM visits WHERE motorcycle_id = ?)'
    ).run([req.params.id]);
    db.prepare('DELETE FROM consumables WHERE motorcycle_id = ?').run([req.params.id]);
    db.prepare('DELETE FROM visits WHERE motorcycle_id = ?').run([req.params.id]);
    db.prepare('DELETE FROM reservations WHERE motorcycle_id = ?').run([req.params.id]);
    db.prepare(
      'UPDATE qr_codes SET motorcycle_id=NULL, linked_at=NULL WHERE motorcycle_id = ?'
    ).run([req.params.id]);
    db.prepare('DELETE FROM motorcycles WHERE id = ?').run([req.params.id]);
    db.exec('COMMIT');
    res.json({ message: '삭제되었습니다.' });
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch (_) {}
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

module.exports = router;
