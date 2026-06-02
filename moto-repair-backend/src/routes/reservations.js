const express = require('express');
const router = express.Router();
const db = require('../database');

// POST / — 예약 생성 (고객 QR 랜딩에서 호출)
router.post('/', (req, res) => {
  const { motorcycle_id, item, note } = req.body;
  if (!motorcycle_id || !item?.trim()) {
    return res.status(400).json({ error: 'motorcycle_id, item이 필요합니다.' });
  }

  const moto = db.prepare('SELECT id FROM motorcycles WHERE id = ?').get([motorcycle_id]);
  if (!moto) return res.status(404).json({ error: '등록되지 않은 오토바이입니다.' });

  try {
    const result = db.prepare(
      'INSERT INTO reservations (motorcycle_id, item, note) VALUES (?, ?, ?)'
    ).run([motorcycle_id, item.trim(), note?.trim() ?? null]);
    res.status(201).json(db.prepare('SELECT * FROM reservations WHERE id = ?').get([result.lastInsertRowid]));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

// GET / — 목록 (?status= 필터, 없으면 전체)
router.get('/', (req, res) => {
  const { status } = req.query;
  const validStatuses = ['requested', 'in_progress', 'completed', 'cancelled'];

  let sql = `
    SELECT r.*, m.license_plate, m.model_name, m.owner_name, m.contact
    FROM reservations r
    JOIN motorcycles m ON m.id = r.motorcycle_id
  `;
  const params = [];

  if (status && validStatuses.includes(status)) {
    sql += ' WHERE r.status = ?';
    params.push(status);
  }
  sql += ' ORDER BY r.created_at DESC';

  try {
    res.json(params.length ? db.prepare(sql).all(params) : db.prepare(sql).all());
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

// PATCH /:id/status — 상태 변경
router.patch('/:id/status', (req, res) => {
  const { status } = req.body;
  const validStatuses = ['requested', 'in_progress', 'completed', 'cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `status는 ${validStatuses.join(', ')} 중 하나여야 합니다.` });
  }

  const reservation = db.prepare('SELECT * FROM reservations WHERE id = ?').get([req.params.id]);
  if (!reservation) return res.status(404).json({ error: '예약을 찾을 수 없습니다.' });

  try {
    db.prepare(
      "UPDATE reservations SET status=?, updated_at=datetime('now','localtime') WHERE id=?"
    ).run([status, req.params.id]);
    res.json(db.prepare('SELECT * FROM reservations WHERE id = ?').get([req.params.id]));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

module.exports = router;
