const express = require('express');
const router = express.Router();
const db = require('../database');

router.post('/', (req, res) => {
  const { motorcycle_id, mileage, memo, visited_at } = req.body;

  if (!motorcycle_id) {
    return res.status(400).json({ error: '필수 항목 누락: motorcycle_id' });
  }

  const motorcycle = db.prepare('SELECT id FROM motorcycles WHERE id = ?').get([motorcycle_id]);
  if (!motorcycle) return res.status(404).json({ error: '등록되지 않은 오토바이입니다.' });

  if (mileage !== undefined && mileage !== null && (!Number.isInteger(Number(mileage)) || Number(mileage) < 0)) {
    return res.status(400).json({ error: '주행거리는 0 이상의 정수여야 합니다.' });
  }

  try {
    const result = db.prepare(
      'INSERT INTO visits (motorcycle_id, mileage, memo, visited_at) VALUES (?, ?, ?, ?)'
    ).run([motorcycle_id, mileage ?? null, memo?.trim() ?? null, visited_at ?? null]);
    res.status(201).json(db.prepare('SELECT * FROM visits WHERE id = ?').get([result.lastInsertRowid]));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

// POST /full — 수리 시작 통합 저장 (visit + repairs + consumables, 예약 연결)
router.post('/full', (req, res) => {
  const { motorcycle_id, mileage, memo, reservation_id, repairs = [], consumables = [] } = req.body;

  if (!motorcycle_id) return res.status(400).json({ error: 'motorcycle_id가 필요합니다.' });

  if (!db.prepare('SELECT id FROM motorcycles WHERE id = ?').get([motorcycle_id])) {
    return res.status(404).json({ error: '등록되지 않은 오토바이입니다.' });
  }

  if (reservation_id && !db.prepare('SELECT id FROM reservations WHERE id = ?').get([reservation_id])) {
    return res.status(404).json({ error: '예약을 찾을 수 없습니다.' });
  }

  for (const r of repairs) {
    if (!r.repair_item || r.cost === undefined) {
      return res.status(400).json({ error: '수리 항목에 repair_item, cost가 필요합니다.' });
    }
    if (!Number.isInteger(Number(r.cost)) || Number(r.cost) < 0) {
      return res.status(400).json({ error: '비용은 0 이상 정수여야 합니다.' });
    }
  }

  for (const c of consumables) {
    if (!c.consumable_name || !c.replaced_at || c.mileage_at_replacement === undefined) {
      return res.status(400).json({ error: '소모품 항목에 consumable_name, replaced_at, mileage_at_replacement가 필요합니다.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.replaced_at)) {
      return res.status(400).json({ error: '날짜 형식은 YYYY-MM-DD이어야 합니다.' });
    }
    if (!Number.isInteger(Number(c.mileage_at_replacement)) || Number(c.mileage_at_replacement) < 0) {
      return res.status(400).json({ error: '교체 주행거리는 0 이상 정수여야 합니다.' });
    }
  }

  try {
    db.exec('BEGIN');

    const visitResult = db.prepare(
      'INSERT INTO visits (motorcycle_id, mileage, memo) VALUES (?, ?, ?)'
    ).run([motorcycle_id, mileage ?? null, memo?.trim() ?? null]);
    const visitId = visitResult.lastInsertRowid;

    const repairStmt = db.prepare('INSERT INTO repairs (visit_id, repair_item, cost) VALUES (?, ?, ?)');
    const insertedRepairs = repairs.map(r => {
      const result = repairStmt.run([visitId, r.repair_item.trim(), Number(r.cost)]);
      return db.prepare('SELECT * FROM repairs WHERE id = ?').get([result.lastInsertRowid]);
    });

    const consumableStmt = db.prepare(
      'INSERT INTO consumables (motorcycle_id, visit_id, consumable_name, replaced_at, mileage_at_replacement, memo) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insertedConsumables = consumables.map(c => {
      const result = consumableStmt.run([
        motorcycle_id, visitId, c.consumable_name.trim(), c.replaced_at,
        Number(c.mileage_at_replacement), c.memo?.trim() ?? null,
      ]);
      return db.prepare('SELECT * FROM consumables WHERE id = ?').get([result.lastInsertRowid]);
    });

    if (reservation_id) {
      // visit_id 만 연결. status 변경은 예약 리스트의 "수리 완료" 버튼에서 명시적으로 처리.
      db.prepare(
        "UPDATE reservations SET visit_id=?, updated_at=datetime('now','localtime') WHERE id=?"
      ).run([visitId, reservation_id]);
    }

    db.exec('COMMIT');

    const visit = db.prepare('SELECT * FROM visits WHERE id = ?').get([visitId]);
    res.status(201).json({ visit, repairs: insertedRepairs, consumables: insertedConsumables });
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch (_) {}
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.get('/motorcycle/:motorcycle_id', (req, res) => {
  const motorcycle = db.prepare('SELECT id FROM motorcycles WHERE id = ?').get([req.params.motorcycle_id]);
  if (!motorcycle) return res.status(404).json({ error: '등록되지 않은 오토바이입니다.' });

  res.json(db.prepare(
    'SELECT * FROM visits WHERE motorcycle_id = ? ORDER BY visited_at DESC'
  ).all([req.params.motorcycle_id]));
});

router.get('/:id', (req, res) => {
  const visit = db.prepare('SELECT * FROM visits WHERE id = ?').get([req.params.id]);
  if (!visit) return res.status(404).json({ error: '방문 기록을 찾을 수 없습니다.' });
  res.json(visit);
});

router.put('/:id', (req, res) => {
  const visit = db.prepare('SELECT * FROM visits WHERE id = ?').get([req.params.id]);
  if (!visit) return res.status(404).json({ error: '방문 기록을 찾을 수 없습니다.' });

  const { mileage, memo, visited_at } = req.body;

  if (mileage !== undefined && mileage !== null && (!Number.isInteger(Number(mileage)) || Number(mileage) < 0)) {
    return res.status(400).json({ error: '주행거리는 0 이상의 정수여야 합니다.' });
  }

  try {
    db.prepare('UPDATE visits SET mileage=?, memo=?, visited_at=? WHERE id=?').run([
      mileage     ?? visit.mileage,
      memo        !== undefined ? memo?.trim() : visit.memo,
      visited_at  ?? visit.visited_at,
      req.params.id,
    ]);
    res.json(db.prepare('SELECT * FROM visits WHERE id = ?').get([req.params.id]));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

module.exports = router;
