const express = require('express');
const router = express.Router();
const db = require('../database');

// GET / — 활성 목록 (?all=1이면 숨김 포함)
router.get('/', (req, res) => {
  const sql = req.query.all === '1'
    ? 'SELECT * FROM reservation_items ORDER BY id'
    : 'SELECT * FROM reservation_items WHERE active = 1 ORDER BY id';
  res.json(db.prepare(sql).all());
});

// POST / — 항목 추가
router.post('/', (req, res) => {
  const name = req.body.name?.trim();
  if (!name) return res.status(400).json({ error: '항목명이 필요합니다.' });

  try {
    const result = db.prepare('INSERT INTO reservation_items (name) VALUES (?)').run([name]);
    res.status(201).json(db.prepare('SELECT * FROM reservation_items WHERE id = ?').get([result.lastInsertRowid]));
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: '이미 존재하는 항목입니다.' });
    }
    res.status(500).json({ error: '서버 오류', detail: err.message });
  }
});

// DELETE /:id — 소프트 삭제 (active=0)
router.delete('/:id', (req, res) => {
  const item = db.prepare('SELECT * FROM reservation_items WHERE id = ?').get([req.params.id]);
  if (!item) return res.status(404).json({ error: '항목을 찾을 수 없습니다.' });

  db.prepare('UPDATE reservation_items SET active = 0 WHERE id = ?').run([req.params.id]);
  res.json({ message: '비활성화되었습니다.' });
});

module.exports = router;
