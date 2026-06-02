const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  res.json(db.prepare(`
    SELECT r.id, r.type, r.motorcycle_id, r.note, r.created_at,
           m.license_plate, m.model_name, m.owner_name
    FROM requests r
    LEFT JOIN motorcycles m ON m.id = r.motorcycle_id
    WHERE r.resolved = 0
    ORDER BY r.created_at DESC
  `).all());
});

router.post('/', (req, res) => {
  const { type, motorcycle_id, note } = req.body;
  if (!type || !['new_registration', 'consumable_update'].includes(type)) {
    return res.status(400).json({ error: '유효하지 않은 요청 종류입니다.' });
  }
  try {
    const result = db.prepare(
      'INSERT INTO requests (type, motorcycle_id, note) VALUES (?, ?, ?)'
    ).run([type, motorcycle_id || null, note || null]);
    res.status(201).json({ id: result.lastInsertRowid, type, motorcycle_id, note });
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.patch('/:id', (req, res) => {
  const record = db.prepare('SELECT id FROM requests WHERE id = ?').get([req.params.id]);
  if (!record) return res.status(404).json({ error: '요청을 찾을 수 없습니다.' });
  db.prepare('UPDATE requests SET resolved = 1 WHERE id = ?').run([req.params.id]);
  res.json({ message: '처리완료되었습니다.' });
});

module.exports = router;
