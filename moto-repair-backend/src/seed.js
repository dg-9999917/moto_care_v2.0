const db = require('./database');

console.log('샘플 데이터 삽입 시작...');

db.exec('BEGIN');
db.prepare('DELETE FROM consumables').run([]);
db.prepare('DELETE FROM repairs').run([]);
db.prepare('DELETE FROM visits').run([]);
db.prepare('DELETE FROM motorcycles').run([]);
try { db.exec("DELETE FROM sqlite_sequence WHERE name IN ('motorcycles','visits','repairs','consumables')"); } catch (_) {}
db.exec('COMMIT');

const insertMoto = db.prepare(
  'INSERT INTO motorcycles (license_plate, model_name, owner_name, contact) VALUES (?, ?, ?, ?)'
);
const m1 = insertMoto.run(['서울12가3456', 'Honda CB500F',   '김민준', '010-1234-5678']);
const m2 = insertMoto.run(['경기34나7890', 'Yamaha MT-07',   '이서연', '010-9876-5432']);
const m3 = insertMoto.run(['부산56다1234', 'Kawasaki Z400',  '박지호', '010-5555-7777']);

const insertVisit = db.prepare(
  'INSERT INTO visits (motorcycle_id, visited_at, mileage, memo) VALUES (?, ?, ?, ?)'
);
const v1 = insertVisit.run([m1.lastInsertRowid, '2026-04-10 10:30:00', 15200, '엔진오일 교체 요청']);
const v2 = insertVisit.run([m1.lastInsertRowid, '2026-05-01 14:00:00', 16800, '이상 소음 점검']);
const v3 = insertVisit.run([m2.lastInsertRowid, '2026-05-05 11:00:00', 8300,  '정기 점검']);
const v4 = insertVisit.run([m3.lastInsertRowid, '2026-05-15 09:30:00', 3100,  '타이어 교체 요청']);

const insertRepair = db.prepare('INSERT INTO repairs (visit_id, repair_item, cost) VALUES (?, ?, ?)');
insertRepair.run([v1.lastInsertRowid, '엔진오일 교체',       35000]);
insertRepair.run([v1.lastInsertRowid, '오일필터 교체',       12000]);
insertRepair.run([v2.lastInsertRowid, '체인 텐션 조정',      15000]);
insertRepair.run([v2.lastInsertRowid, '브레이크 패드 점검',   8000]);
insertRepair.run([v3.lastInsertRowid, '에어필터 청소',        20000]);
insertRepair.run([v3.lastInsertRowid, '타이어 공기압 조정',    5000]);
insertRepair.run([v4.lastInsertRowid, '앞 타이어 교체',      120000]);
insertRepair.run([v4.lastInsertRowid, '뒤 타이어 교체',      130000]);

const insertConsumable = db.prepare(
  'INSERT INTO consumables (motorcycle_id, consumable_name, replaced_at, mileage_at_replacement) VALUES (?, ?, ?, ?)'
);
insertConsumable.run([m1.lastInsertRowid, '엔진오일',    '2026-04-10', 15200]);
insertConsumable.run([m1.lastInsertRowid, '오일필터',    '2026-04-10', 15200]);
insertConsumable.run([m1.lastInsertRowid, '엔진오일',    '2026-02-15', 13500]);
insertConsumable.run([m2.lastInsertRowid, '에어필터',    '2026-05-05', 8300]);
insertConsumable.run([m2.lastInsertRowid, '점화플러그',  '2026-03-20', 7100]);
insertConsumable.run([m3.lastInsertRowid, '앞 타이어',   '2026-05-15', 3100]);
insertConsumable.run([m3.lastInsertRowid, '뒤 타이어',   '2026-05-15', 3100]);

console.log('샘플 데이터 삽입 완료!');
console.log('  오토바이: 3대, 방문: 4건, 수리: 8건, 소모품: 7건');
