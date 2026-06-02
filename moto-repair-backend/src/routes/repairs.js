const express = require('express');
const router = express.Router();
const db = require('../database');

router.post('/', (req, res) => {
  const { visit_id, repair_item, cost } = req.body;

  if (!visit_id || !repair_item || cost === undefined) {
    return res.status(400).json({ error: '필수 항목 누락: visit_id, repair_item, cost' });
  }

  if (!Number.isInteger(Number(cost)) || Number(cost) < 0) {
    return res.status(400).json({ error: '비용은 0 이상의 정수여야 합니다.' });
  }

  const visit = db.prepare('SELECT id FROM visits WHERE id = ?').get([visit_id]);
  if (!visit) return res.status(404).json({ error: '방문 기록을 찾을 수 없습니다.' });

  try {
    const result = db.prepare(
      'INSERT INTO repairs (visit_id, repair_item, cost) VALUES (?, ?, ?)'
    ).run([visit_id, repair_item.trim(), Number(cost)]);
    res.status(201).json(db.prepare('SELECT * FROM repairs WHERE id = ?').get([result.lastInsertRowid]));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.post('/batch', (req, res) => {
  const { visit_id, items } = req.body;

  if (!visit_id || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: '필수 항목 누락: visit_id, items (배열)' });
  }

  const visit = db.prepare('SELECT id FROM visits WHERE id = ?').get([visit_id]);
  if (!visit) return res.status(404).json({ error: '방문 기록을 찾을 수 없습니다.' });

  for (const item of items) {
    if (!item.repair_item || item.cost === undefined) {
      return res.status(400).json({ error: '각 항목에 repair_item, cost가 필요합니다.' });
    }
    if (!Number.isInteger(Number(item.cost)) || Number(item.cost) < 0) {
      return res.status(400).json({ error: `비용 오류: "${item.repair_item}" 항목의 비용이 유효하지 않습니다.` });
    }
  }

  try {
    const stmt = db.prepare('INSERT INTO repairs (visit_id, repair_item, cost) VALUES (?, ?, ?)');
    db.exec('BEGIN');
    let inserted;
    try {
      inserted = items.map(r => {
        const result = stmt.run([visit_id, r.repair_item.trim(), Number(r.cost)]);
        return db.prepare('SELECT * FROM repairs WHERE id = ?').get([result.lastInsertRowid]);
      });
      db.exec('COMMIT');
    } catch (innerErr) {
      db.exec('ROLLBACK');
      throw innerErr;
    }
    res.status(201).json(inserted);
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.get('/visit/:visit_id', (req, res) => {
  const visit = db.prepare('SELECT id FROM visits WHERE id = ?').get([req.params.visit_id]);
  if (!visit) return res.status(404).json({ error: '방문 기록을 찾을 수 없습니다.' });

  const repairs = db.prepare(
    'SELECT * FROM repairs WHERE visit_id = ? ORDER BY created_at'
  ).all([req.params.visit_id]);
  const total = repairs.reduce((sum, r) => sum + r.cost, 0);
  res.json({ repairs, total_cost: total });
});

router.put('/:id', (req, res) => {
  const repair = db.prepare('SELECT * FROM repairs WHERE id = ?').get([req.params.id]);
  if (!repair) return res.status(404).json({ error: '수리 내역을 찾을 수 없습니다.' });

  const { repair_item, cost } = req.body;

  if (cost !== undefined && (!Number.isInteger(Number(cost)) || Number(cost) < 0)) {
    return res.status(400).json({ error: '비용은 0 이상의 정수여야 합니다.' });
  }

  try {
    db.prepare('UPDATE repairs SET repair_item=?, cost=? WHERE id=?').run([
      repair_item?.trim() ?? repair.repair_item,
      cost !== undefined ? Number(cost) : repair.cost,
      req.params.id,
    ]);
    res.json(db.prepare('SELECT * FROM repairs WHERE id = ?').get([req.params.id]));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const repair = db.prepare('SELECT * FROM repairs WHERE id = ?').get([req.params.id]);
  if (!repair) return res.status(404).json({ error: '수리 내역을 찾을 수 없습니다.' });

  db.prepare('DELETE FROM repairs WHERE id = ?').run([req.params.id]);
  res.json({ message: '삭제되었습니다.' });
});

module.exports = router;
