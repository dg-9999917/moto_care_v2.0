'use strict';
const { Database } = require('node-sqlite3-wasm');
const path = require('path');
const fs   = require('fs');

const DB_PATH  = path.join(__dirname, '..', 'moto_care.db');
const LOCK_DIR = DB_PATH + '.lock';
if (fs.existsSync(LOCK_DIR)) fs.rmSync(LOCK_DIR, { recursive: true, force: true });

const db = new Database(DB_PATH);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

// ── 랜덤 헬퍼 ─────────────────────────────────────────────────────
const rand    = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function randDatetime(daysAgo = 365) {
  const ms = Date.now() - randInt(0, daysAgo) * 86400000 - randInt(0, 86400000);
  const d  = new Date(ms);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}
const randDateStr = (daysAgo = 365) => randDatetime(daysAgo).slice(0, 10);

// ── 데이터 소스 ───────────────────────────────────────────────────
const REGIONS  = ['서울','경기','인천','부산','대구','광주','대전','울산','경남','전남'];
const HANGULS  = ['가','나','다','라','마','바','사','아','자','차'];
const MODELS   = [
  'Honda CB500F','Honda CB500X','Honda CBR650R','Honda Forza 350',
  'Yamaha MT-07','Yamaha MT-09','Yamaha YZF-R3','Yamaha XMAX 300',
  'Kawasaki Z650','Kawasaki Ninja 400','Kawasaki Z900','Kawasaki Versys 650',
  'Suzuki GSX-S750','Suzuki V-Strom 650','Suzuki Burgman 400',
  'BMW G310R','BMW F800GS','KTM 390 Duke','KTM 790 Adventure',
  'Royal Enfield Meteor 350','Benelli TRK 502',
];
const SURNAMES = ['김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권'];
const FIRSTS   = ['민준','서준','도윤','예준','시우','주원','하준','지호','준서','준우',
                  '지유','서연','서윤','지민','수아','하은','나은','예은','지은','채원'];
const CON_NAMES = ['엔진오일','타이어(앞)','타이어(뒤)','에어필터',
                   '브레이크패드(앞)','브레이크패드(뒤)','체인','스파크플러그'];
const RES_ITEMS = ['엔진오일','타이어','기타'];
const STATUSES  = ['requested','requested','in_progress','completed','completed','cancelled'];

// ── 번호판 후보 생성 (중복 없는 고유값) ─────────────────────────
function buildPlateCandidates(n) {
  const list = [];
  for (let r = 0; r < REGIONS.length; r++) {
    for (let h = 0; h < HANGULS.length; h++) {
      for (let n2 = 10; n2 <= 99; n2++) {
        for (let n4 = 1000; n4 <= 9999; n4 += 7) {
          list.push(`${REGIONS[r]}${String(n2).padStart(2,'0')}${HANGULS[h]}${n4}`);
          if (list.length >= n) return list;
        }
      }
    }
  }
  return list;
}

// ── 기존 DB 현황 ─────────────────────────────────────────────────
const before = {
  motorcycles:  db.prepare('SELECT COUNT(*) as c FROM motorcycles').get([]).c,
  qr_codes:     db.prepare('SELECT COUNT(*) as c FROM qr_codes').get([]).c,
  visits:       db.prepare('SELECT COUNT(*) as c FROM visits').get([]).c,
  repairs:      db.prepare('SELECT COUNT(*) as c FROM repairs').get([]).c,
  consumables:  db.prepare('SELECT COUNT(*) as c FROM consumables').get([]).c,
  reservations: db.prepare('SELECT COUNT(*) as c FROM reservations').get([]).c,
};
console.log('=== 기존 현황 ===');
Object.entries(before).forEach(([k, v]) => console.log(`  ${k.padEnd(14)}: ${v}`));

const existingPlates = new Set(
  db.prepare('SELECT license_plate FROM motorcycles').all().map(r => r.license_plate)
);

// ── 1. 오토바이 100개 추가 ────────────────────────────────────────
console.log('\n[1] 오토바이 100개 추가 중...');

const candidates = buildPlateCandidates(5000).filter(p => !existingPlates.has(p));
if (candidates.length < 100) {
  console.error('번호판 후보가 부족합니다. DB를 확인하세요.'); process.exit(1);
}

const stmtMoto = db.prepare(
  'INSERT INTO motorcycles (license_plate, model_name, owner_name, contact, created_at) VALUES (?,?,?,?,?)'
);
const newMotoIds = [];

db.exec('BEGIN');
try {
  for (let i = 0; i < 100; i++) {
    const plate   = candidates[i];
    const model   = rand(MODELS);
    const owner   = rand(SURNAMES) + rand(FIRSTS);
    const contact = `010-${randInt(1000,9999)}-${randInt(1000,9999)}`;
    const ts      = randDatetime(500);
    const res     = stmtMoto.run([plate, model, owner, contact, ts]);
    newMotoIds.push(res.lastInsertRowid);
  }
  db.exec('COMMIT');
} catch (e) {
  db.exec('ROLLBACK');
  console.error('오토바이 삽입 실패:', e.message); process.exit(1);
}
console.log(`  → ${newMotoIds.length}대 추가됨`);

// ── 2. QR 코드: 새 오토바이마다 1개씩 연결 ──────────────────────
console.log('[2] QR 코드 100개 생성 중...');

const stmtQr = db.prepare(
  'INSERT INTO qr_codes (motorcycle_id, linked_at, created_at) VALUES (?,?,?)'
);

db.exec('BEGIN');
try {
  for (const motoId of newMotoIds) {
    const ts = randDatetime(400);
    stmtQr.run([motoId, ts, ts]);
  }
  db.exec('COMMIT');
} catch (e) {
  db.exec('ROLLBACK');
  console.error('QR 삽입 실패:', e.message); process.exit(1);
}
console.log(`  → ${newMotoIds.length}개 추가됨`);

// ── 3. repair_items 조회 ─────────────────────────────────────────
const repairNames = db.prepare('SELECT name FROM repair_items WHERE active=1').all().map(r => r.name);
if (repairNames.length === 0) {
  console.error('repair_items 없음. node src/app.js 를 먼저 실행해 seed 데이터를 넣어주세요.');
  process.exit(1);
}

// ── 4. visits + repairs (~500 수리내역) + consumables ────────────
console.log('[3] 방문/수리/소모품 추가 중 (목표: 수리내역 ~500건)...');

const stmtVisit = db.prepare(
  'INSERT INTO visits (motorcycle_id, visited_at, mileage, memo, created_at) VALUES (?,?,?,NULL,?)'
);
const stmtRepair = db.prepare(
  'INSERT INTO repairs (visit_id, repair_item, cost, created_at) VALUES (?,?,?,?)'
);
const stmtCon = db.prepare(
  'INSERT INTO consumables (motorcycle_id, visit_id, consumable_name, replaced_at, mileage_at_replacement, created_at) VALUES (?,?,?,?,?,?)'
);

// 방문마다 평균 수리 2건 → 250 visits → ~500 repairs
const TARGET_VISITS = 250;
// 각 오토바이에 방문 분배 (무작위 가중치로 불균등 분배)
const visitPerMoto = new Array(100).fill(0);
for (let i = 0; i < TARGET_VISITS; i++) visitPerMoto[i % 100]++;
// 셔플로 어떤 차는 많이, 어떤 차는 적게
for (let i = 99; i > 0; i--) {
  const j = randInt(0, i);
  [visitPerMoto[i], visitPerMoto[j]] = [visitPerMoto[j], visitPerMoto[i]];
}

let visitCount = 0, repairCount = 0, conCount = 0;

db.exec('BEGIN');
try {
  for (let mi = 0; mi < newMotoIds.length; mi++) {
    const motoId = newMotoIds[mi];
    const numVisits = visitPerMoto[mi];
    for (let vi = 0; vi < numVisits; vi++) {
      const mileage   = randInt(500, 80000);
      const visitedAt = randDatetime(365);
      const vRes      = stmtVisit.run([motoId, visitedAt, mileage, visitedAt]);
      const visitId   = vRes.lastInsertRowid;
      visitCount++;

      // repairs 1~3개 (중복 항목 피하기)
      const numRep = randInt(1, 3);
      const usedRep = new Set();
      for (let ri = 0; ri < numRep; ri++) {
        let item, attempts = 0;
        do { item = rand(repairNames); attempts++; } while (usedRep.has(item) && attempts < 20);
        usedRep.add(item);
        const cost = randInt(0, 20) * 5000;  // 0 ~ 100,000 (5,000원 단위)
        stmtRepair.run([visitId, item, cost, visitedAt]);
        repairCount++;
      }

      // consumables: 35% 확률로 1~2개
      if (Math.random() < 0.35) {
        const numCon = randInt(1, 2);
        const usedCon = new Set();
        for (let ci = 0; ci < numCon; ci++) {
          let cname, attempts = 0;
          do { cname = rand(CON_NAMES); attempts++; } while (usedCon.has(cname) && attempts < 20);
          usedCon.add(cname);
          const dateStr = visitedAt.slice(0, 10);
          stmtCon.run([motoId, visitId, cname, dateStr, mileage, visitedAt]);
          conCount++;
        }
      }
    }
  }
  db.exec('COMMIT');
} catch (e) {
  db.exec('ROLLBACK');
  console.error('visits/repairs/consumables 삽입 실패:', e.message); process.exit(1);
}
console.log(`  → 방문 ${visitCount}건, 수리내역 ${repairCount}건, 소모품 ${conCount}건 추가`);

// ── 5. reservations: 20~30건 ─────────────────────────────────────
console.log('[4] 예약 20~30건 추가 중...');

const stmtRes = db.prepare(
  'INSERT INTO reservations (motorcycle_id, item, status, created_at, updated_at) VALUES (?,?,?,?,?)'
);
const resTarget = randInt(20, 30);
let resCount = 0;

db.exec('BEGIN');
try {
  for (let i = 0; i < resTarget; i++) {
    const motoId = rand(newMotoIds);
    const item   = rand(RES_ITEMS);
    const status = rand(STATUSES);
    const ts     = randDatetime(60);  // 최근 60일
    stmtRes.run([motoId, item, status, ts, ts]);
    resCount++;
  }
  db.exec('COMMIT');
} catch (e) {
  db.exec('ROLLBACK');
  console.error('reservations 삽입 실패:', e.message); process.exit(1);
}
console.log(`  → ${resCount}건 추가`);

// ── 최종 현황 출력 ────────────────────────────────────────────────
const after = {
  motorcycles:  db.prepare('SELECT COUNT(*) as c FROM motorcycles').get([]).c,
  qr_codes:     db.prepare('SELECT COUNT(*) as c FROM qr_codes').get([]).c,
  visits:       db.prepare('SELECT COUNT(*) as c FROM visits').get([]).c,
  repairs:      db.prepare('SELECT COUNT(*) as c FROM repairs').get([]).c,
  consumables:  db.prepare('SELECT COUNT(*) as c FROM consumables').get([]).c,
  reservations: db.prepare('SELECT COUNT(*) as c FROM reservations').get([]).c,
};
console.log('\n=== 최종 DB 현황 ===');
Object.entries(after).forEach(([k, v]) => {
  const diff = v - before[k];
  console.log(`  ${k.padEnd(14)}: ${v} (+${diff})`);
});
console.log('\n✅ 더미 데이터 삽입 완료');
