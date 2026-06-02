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

// GET /report — 기간별 수리 상세 내역 (항목 단위, repairs JOIN visits JOIN motorcycles)
router.get('/report', (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) return res.status(400).json({ error: 'from, to 날짜가 필요합니다.' });

  const rows = db.prepare(`
    SELECT
      v.id         AS visit_id,
      v.visited_at,
      v.mileage,
      v.memo       AS visit_memo,
      m.license_plate,
      m.model_name,
      m.owner_name,
      m.contact,
      r.id         AS repair_id,
      r.repair_item,
      r.cost
    FROM visits v
    JOIN motorcycles m ON v.motorcycle_id = m.id
    JOIN repairs r ON r.visit_id = v.id
    WHERE date(v.visited_at) BETWEEN ? AND ?
    ORDER BY v.visited_at DESC, v.id DESC, r.id ASC
  `).all([from, to]);

  res.json(rows);
});

// GET /report/export — CSV 다운로드 (UTF-8 BOM)
router.get('/report/export', (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) return res.status(400).json({ error: 'from, to 날짜가 필요합니다.' });

  const rows = db.prepare(`
    SELECT
      v.visited_at,
      v.mileage,
      v.memo       AS visit_memo,
      m.license_plate,
      m.model_name,
      m.owner_name,
      m.contact,
      r.repair_item,
      r.cost
    FROM visits v
    JOIN motorcycles m ON v.motorcycle_id = m.id
    JOIN repairs r ON r.visit_id = v.id
    WHERE date(v.visited_at) BETWEEN ? AND ?
    ORDER BY v.visited_at DESC, v.id DESC, r.id ASC
  `).all([from, to]);

  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = '날짜,번호판,모델,소유자,연락처,주행거리,수리항목,금액,메모';
  const lines = rows.map(r => [
    r.visited_at?.slice(0, 10) || '',
    r.license_plate,
    r.model_name,
    r.owner_name,
    r.contact,
    r.mileage ?? '',
    r.repair_item,
    r.cost,
    r.visit_memo || '',
  ].map(escape).join(','));

  const BOM = '﻿';
  const csv = BOM + header + '\n' + lines.join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="repairs-report-${from}-${to}.csv"`);
  res.send(csv);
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
