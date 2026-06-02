const express = require('express');
const router = express.Router();
const db = require('../database');

router.post('/', (req, res) => {
  const { motorcycle_id, consumable_name, replaced_at, mileage_at_replacement, memo } = req.body;

  if (!motorcycle_id || !consumable_name || !replaced_at || mileage_at_replacement === undefined) {
    return res.status(400).json({
      error: '필수 항목 누락: motorcycle_id, consumable_name, replaced_at, mileage_at_replacement',
    });
  }

  if (!Number.isInteger(Number(mileage_at_replacement)) || Number(mileage_at_replacement) < 0) {
    return res.status(400).json({ error: '교체 주행거리는 0 이상의 정수여야 합니다.' });
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(replaced_at)) {
    return res.status(400).json({ error: '날짜 형식은 YYYY-MM-DD 이어야 합니다.' });
  }

  const motorcycle = db.prepare('SELECT id FROM motorcycles WHERE id = ?').get([motorcycle_id]);
  if (!motorcycle) return res.status(404).json({ error: '등록되지 않은 오토바이입니다.' });

  try {
    const result = db.prepare(
      'INSERT INTO consumables (motorcycle_id, consumable_name, replaced_at, mileage_at_replacement, memo) VALUES (?, ?, ?, ?, ?)'
    ).run([motorcycle_id, consumable_name.trim(), replaced_at, Number(mileage_at_replacement), memo || null]);
    res.status(201).json(db.prepare('SELECT * FROM consumables WHERE id = ?').get([result.lastInsertRowid]));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.get('/motorcycle/:motorcycle_id', (req, res) => {
  const motorcycle = db.prepare('SELECT id FROM motorcycles WHERE id = ?').get([req.params.motorcycle_id]);
  if (!motorcycle) return res.status(404).json({ error: '등록되지 않은 오토바이입니다.' });

  const { name } = req.query;
  let query = 'SELECT * FROM consumables WHERE motorcycle_id = ?';
  const params = [req.params.motorcycle_id];

  if (name) {
    query += ' AND consumable_name LIKE ?';
    params.push(`%${name}%`);
  }

  query += ' ORDER BY replaced_at DESC';
  res.json(db.prepare(query).all(params));
});

router.get('/summary', (req, res) => {
  res.json(db.prepare(`
    SELECT
      m.id AS motorcycle_id,
      m.license_plate,
      m.model_name,
      m.owner_name,
      c.consumable_name,
      c.replaced_at,
      c.mileage_at_replacement
    FROM consumables c
    JOIN motorcycles m ON m.id = c.motorcycle_id
    WHERE c.id IN (
      SELECT MAX(id) FROM consumables GROUP BY motorcycle_id, consumable_name
    )
    ORDER BY m.id, c.consumable_name
  `).all());
});

router.get('/stats', (req, res) => {
  const { from, to, names } = req.query;
  if (!from || !to) return res.status(400).json({ error: '날짜 범위(from, to)가 필요합니다.' });

  const params = [from, to];
  let nameFilter = '';
  if (names) {
    const nameList = names.split(',').map(n => n.trim()).filter(Boolean);
    if (nameList.length > 0) {
      nameFilter = ` AND consumable_name IN (${nameList.map(() => '?').join(',')})`;
      params.push(...nameList);
    }
  }

  try {
    res.json(db.prepare(`
      SELECT replaced_at, consumable_name, COUNT(*) as count
      FROM consumables
      WHERE replaced_at BETWEEN ? AND ?${nameFilter}
      GROUP BY replaced_at, consumable_name
      ORDER BY replaced_at
    `).all(params));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.get('/export', (req, res) => {
  const { from, to, names } = req.query;
  if (!from || !to) return res.status(400).json({ error: '날짜 범위(from, to)가 필요합니다.' });

  const params = [from, to];
  let nameFilter = '';
  if (names) {
    const nameList = names.split(',').map(n => n.trim()).filter(Boolean);
    if (nameList.length > 0) {
      nameFilter = ` AND c.consumable_name IN (${nameList.map(() => '?').join(',')})`;
      params.push(...nameList);
    }
  }

  try {
    const rows = db.prepare(`
      SELECT
        c.replaced_at,
        m.id            AS motorcycle_id,
        m.license_plate,
        m.owner_name,
        m.contact,
        c.consumable_name,
        c.mileage_at_replacement,
        c.memo
      FROM consumables c
      JOIN motorcycles m ON m.id = c.motorcycle_id
      WHERE c.replaced_at BETWEEN ? AND ?${nameFilter}
      ORDER BY c.replaced_at, m.id
    `).all(params);

    const headers = ['교체일', '오토바이ID', '번호판', '소유자', '연락처', '소모품명', '교체주행거리', '메모'];
    const csvRows = rows.map(r =>
      [r.replaced_at, r.motorcycle_id, r.license_plate, r.owner_name, r.contact,
       r.consumable_name, r.mileage_at_replacement, r.memo ?? '']
      .map(v => `"${String(v ?? '').replace(/"/g, '""')}"`)
      .join(',')
    );
    const csv = '﻿' + [headers.join(','), ...csvRows].join('\r\n');

    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="consumables_export.csv"');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.put('/:id', (req, res) => {
  const record = db.prepare('SELECT * FROM consumables WHERE id = ?').get([req.params.id]);
  if (!record) return res.status(404).json({ error: '소모품 기록을 찾을 수 없습니다.' });

  const { consumable_name, replaced_at, mileage_at_replacement } = req.body;

  if (replaced_at && !/^\d{4}-\d{2}-\d{2}$/.test(replaced_at)) {
    return res.status(400).json({ error: '날짜 형식은 YYYY-MM-DD 이어야 합니다.' });
  }

  if (mileage_at_replacement !== undefined && (!Number.isInteger(Number(mileage_at_replacement)) || Number(mileage_at_replacement) < 0)) {
    return res.status(400).json({ error: '교체 주행거리는 0 이상의 정수여야 합니다.' });
  }

  try {
    db.prepare(
      'UPDATE consumables SET consumable_name=?, replaced_at=?, mileage_at_replacement=? WHERE id=?'
    ).run([
      consumable_name?.trim()        ?? record.consumable_name,
      replaced_at                    ?? record.replaced_at,
      mileage_at_replacement !== undefined ? Number(mileage_at_replacement) : record.mileage_at_replacement,
      req.params.id,
    ]);
    res.json(db.prepare('SELECT * FROM consumables WHERE id = ?').get([req.params.id]));
  } catch (err) {
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const record = db.prepare('SELECT * FROM consumables WHERE id = ?').get([req.params.id]);
  if (!record) return res.status(404).json({ error: '소모품 기록을 찾을 수 없습니다.' });

  db.prepare('DELETE FROM consumables WHERE id = ?').run([req.params.id]);
  res.json({ message: '삭제되었습니다.' });
});

module.exports = router;
