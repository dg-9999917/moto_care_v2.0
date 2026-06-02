const express = require('express');
const router = express.Router();
const db = require('../database');

// POST /batch — 빈 QR N개 생성
router.post('/batch', (req, res) => {
  const count = Number(req.body.count);
  if (!Number.isInteger(count) || count < 1) {
    return res.status(400).json({ error: 'count는 1 이상의 정수여야 합니다.' });
  }
  const n = Math.min(count, 200);

  try {
    db.exec('BEGIN');
    const stmt = db.prepare('INSERT INTO qr_codes (motorcycle_id) VALUES (NULL)');
    const created = [];
    for (let i = 0; i < n; i++) {
      const r = stmt.run([]);
      created.push(db.prepare('SELECT * FROM qr_codes WHERE id = ?').get([r.lastInsertRowid]));
    }
    db.exec('COMMIT');
    res.status(201).json(created);
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch (_) {}
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

// GET / — QR 목록 (?linked=0|1)
router.get('/', (req, res) => {
  const { linked } = req.query;
  let sql = `
    SELECT q.*, m.license_plate, m.model_name, m.owner_name
    FROM qr_codes q
    LEFT JOIN motorcycles m ON m.id = q.motorcycle_id
  `;
  if (linked === '0') sql += ' WHERE q.motorcycle_id IS NULL';
  else if (linked === '1') sql += ' WHERE q.motorcycle_id IS NOT NULL';
  sql += ' ORDER BY q.id DESC';
  res.json(db.prepare(sql).all());
});

// GET /:id — 단건 + 연결 차량
router.get('/:id', (req, res) => {
  const qr = db.prepare(`
    SELECT q.*, m.license_plate, m.model_name, m.owner_name, m.contact
    FROM qr_codes q
    LEFT JOIN motorcycles m ON m.id = q.motorcycle_id
    WHERE q.id = ?
  `).get([req.params.id]);
  if (!qr) return res.status(404).json({ error: 'QR 코드를 찾을 수 없습니다.' });
  res.json(qr);
});

// PATCH /:id/link — 차량 연결
router.patch('/:id/link', (req, res) => {
  const { motorcycle_id } = req.body;
  if (!motorcycle_id) return res.status(400).json({ error: 'motorcycle_id가 필요합니다.' });

  const qr = db.prepare('SELECT * FROM qr_codes WHERE id = ?').get([req.params.id]);
  if (!qr) return res.status(404).json({ error: 'QR 코드를 찾을 수 없습니다.' });
  if (qr.motorcycle_id !== null) {
    return res.status(409).json({ error: '이미 연결된 QR입니다. 먼저 연결을 해제해주세요.' });
  }

  const moto = db.prepare('SELECT id FROM motorcycles WHERE id = ?').get([motorcycle_id]);
  if (!moto) return res.status(404).json({ error: '등록되지 않은 오토바이입니다.' });

  try {
    db.prepare(
      "UPDATE qr_codes SET motorcycle_id=?, linked_at=datetime('now','localtime') WHERE id=?"
    ).run([motorcycle_id, req.params.id]);
    res.json(db.prepare('SELECT * FROM qr_codes WHERE id = ?').get([req.params.id]));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

// PATCH /:id/unlink — 연결 해제
router.patch('/:id/unlink', (req, res) => {
  const qr = db.prepare('SELECT * FROM qr_codes WHERE id = ?').get([req.params.id]);
  if (!qr) return res.status(404).json({ error: 'QR 코드를 찾을 수 없습니다.' });

  db.prepare('UPDATE qr_codes SET motorcycle_id=NULL, linked_at=NULL WHERE id=?').run([req.params.id]);
  res.json(db.prepare('SELECT * FROM qr_codes WHERE id = ?').get([req.params.id]));
});

// DELETE /:id — QR 폐기
router.delete('/:id', (req, res) => {
  const qr = db.prepare('SELECT * FROM qr_codes WHERE id = ?').get([req.params.id]);
  if (!qr) return res.status(404).json({ error: 'QR 코드를 찾을 수 없습니다.' });

  db.prepare('DELETE FROM qr_codes WHERE id = ?').run([req.params.id]);
  res.json({ message: '삭제되었습니다.' });
});

module.exports = router;
