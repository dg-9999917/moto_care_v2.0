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

  // 중복 예약 차단: 같은 차에 requested 또는 in_progress 예약이 이미 있으면 409
  const active = db.prepare(
    "SELECT id FROM reservations WHERE motorcycle_id = ? AND status IN ('requested','in_progress')"
  ).get([motorcycle_id]);
  if (active) {
    return res.status(409).json({
      error: '이미 접수된 예약이 있습니다. 완료 후 다시 요청해 주세요.',
    });
  }

  try {
    const result = db.prepare(
      'INSERT INTO reservations (motorcycle_id, item, note) VALUES (?, ?, ?)'
    ).run([motorcycle_id, item.trim(), note?.trim() ?? null]);

    const reservation = db.prepare('SELECT * FROM reservations WHERE id = ?').get([result.lastInsertRowid]);

    // 전체 미완료 건수 (requested + in_progress)
    const pending_count = db.prepare(
      "SELECT COUNT(*) as c FROM reservations WHERE status IN ('requested','in_progress')"
    ).get([]).c;

    res.status(201).json({ ...reservation, pending_count });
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

// PATCH /:id/status — 상태 변경 (in_progress→started_at, completed→completed_at)
router.patch('/:id/status', (req, res) => {
  const { status } = req.body;
  const validStatuses = ['requested', 'in_progress', 'completed', 'cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `status는 ${validStatuses.join(', ')} 중 하나여야 합니다.` });
  }

  const reservation = db.prepare('SELECT * FROM reservations WHERE id = ?').get([req.params.id]);
  if (!reservation) return res.status(404).json({ error: '예약을 찾을 수 없습니다.' });

  let sql;
  if (status === 'in_progress') {
    sql = "UPDATE reservations SET status=?, started_at=datetime('now','localtime'), updated_at=datetime('now','localtime') WHERE id=?";
  } else if (status === 'completed') {
    sql = "UPDATE reservations SET status=?, completed_at=datetime('now','localtime'), updated_at=datetime('now','localtime') WHERE id=?";
  } else {
    sql = "UPDATE reservations SET status=?, updated_at=datetime('now','localtime') WHERE id=?";
  }

  try {
    db.prepare(sql).run([status, req.params.id]);
    res.json(db.prepare('SELECT * FROM reservations WHERE id = ?').get([req.params.id]));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

module.exports = router;
