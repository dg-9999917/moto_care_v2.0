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
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 19);
}
const randDate = (daysAgo = 365) => randDatetime(daysAgo).slice(0, 10);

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
const SURNAMES  = ['김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권'];
const FIRSTS    = ['민준','서준','도윤','예준','시우','주원','하준','지호','준서','준우',
                   '지유','서연','서윤','지민','수아','하은','나은','예은','지은','채원'];
const CON_NAMES = ['엔진오일','타이어(앞)','타이어(뒤)','에어필터',
                   '브레이크패드(앞)','브레이크패드(뒤)','체인','스파크플러그'];

// ── 번호판 고유값 생성 ────────────────────────────────────────────
function buildPlates(n) {
  const list = [];
  outer: for (const r of REGIONS) {
    for (const h of HANGULS) {
      for (let n2 = 10; n2 <= 99; n2++) {
        for (let n4 = 1000; n4 <= 9999; n4 += 7) {
          list.push(`${r}${String(n2).padStart(2,'0')}${h}${n4}`);
          if (list.length >= n) break outer;
        }
      }
    }
  }
  return list;
}

// ── 0. DB 현황 출력 (시드 전) ─────────────────────────────────────
function counts() {
  return ['motorcycles','qr_codes','visits','repairs','consumables','reservations']
    .reduce((o, t) => { o[t] = db.prepare(`SELECT COUNT(*) as c FROM ${t}`).get([]).c; return o; }, {});
}

console.log('=== 시드 전 현황 ===');
const before = counts();
Object.entries(before).forEach(([k, v]) => console.log(`  ${k.padEnd(14)}: ${v}`));

// ── 1. repair_items / reservation_items 마스터 확인 ──────────────
const repairNames = db.prepare('SELECT name FROM repair_items WHERE active=1').all().map(r => r.name);
if (repairNames.length === 0) {
  console.error('\n❌ repair_items 없음. 먼저 "node src/app.js" 를 실행해 스키마+시드를 초기화하세요.');
  process.exit(1);
}
console.log(`\nrepair_items(${repairNames.length}): ${repairNames.join(', ')}`);

// ── 2. 오토바이 100대 ─────────────────────────────────────────────
console.log('\n[1] 오토바이 100대 삽입 중...');

const existingPlates = new Set(
  db.prepare('SELECT license_plate FROM motorcycles').all().map(r => r.license_plate)
);
const plates = buildPlates(5000).filter(p => !existingPlates.has(p));
if (plates.length < 100) {
  console.error('번호판 후보 부족. DB 상태를 확인하세요.'); process.exit(1);
}

const stmtMoto = db.prepare(
  'INSERT INTO motorcycles (license_plate, model_name, owner_name, contact, created_at) VALUES (?,?,?,?,?)'
);
const motoIds = [];

db.exec('BEGIN');
try {
  for (let i = 0; i < 100; i++) {
    const plate   = plates[i];
    const model   = rand(MODELS);
    const owner   = rand(SURNAMES) + rand(FIRSTS);
    // 010-XXXX-XXXX 형식 (fmtPhone 포맷에 맞춤)
    const contact = `010-${randInt(1000,9999)}-${randInt(1000,9999)}`;
    const ts      = randDatetime(500);
    motoIds.push(stmtMoto.run([plate, model, owner, contact, ts]).lastInsertRowid);
  }
  db.exec('COMMIT');
} catch (e) { db.exec('ROLLBACK'); console.error(e.message); process.exit(1); }
console.log(`  → ${motoIds.length}대`);

// ── 3. QR 코드: 100대 전부 각각 1개 연결 ─────────────────────────
// QR 행에는 IP/URL 저장 없음. 연결(motorcycle_id, linked_at)만.
console.log('[2] QR 코드 100개 생성 중...');

const stmtQr = db.prepare(
  'INSERT INTO qr_codes (motorcycle_id, linked_at, created_at) VALUES (?,?,?)'
);
const qrIdByMoto = {};

db.exec('BEGIN');
try {
  for (const motoId of motoIds) {
    const ts = randDatetime(400);
    const r  = stmtQr.run([motoId, ts, ts]);
    qrIdByMoto[motoId] = r.lastInsertRowid;
  }
  db.exec('COMMIT');
} catch (e) { db.exec('ROLLBACK'); console.error(e.message); process.exit(1); }
console.log(`  → ${Object.keys(qrIdByMoto).length}개`);

// ── 4. visits + repairs (~500건) + consumables ────────────────────
console.log('[3] 방문/수리/소모품 삽입 중 (목표: 수리내역 ~500건)...');

const stmtVisit = db.prepare(
  'INSERT INTO visits (motorcycle_id, visited_at, mileage, memo, created_at) VALUES (?,?,?,NULL,?)'
);
const stmtRepair = db.prepare(
  'INSERT INTO repairs (visit_id, repair_item, cost, created_at) VALUES (?,?,?,?)'
);
const stmtCon = db.prepare(
  'INSERT INTO consumables (motorcycle_id, visit_id, consumable_name, replaced_at, mileage_at_replacement, created_at) VALUES (?,?,?,?,?,?)'
);

// 100대에 250 visits 분배 → 평균 2.5회/대
const visitAlloc = new Array(100).fill(0);
for (let i = 0; i < 250; i++) visitAlloc[i % 100]++;
// Fisher-Yates 셔플로 불균등 분배
for (let i = 99; i > 0; i--) {
  const j = randInt(0, i);
  [visitAlloc[i], visitAlloc[j]] = [visitAlloc[j], visitAlloc[i]];
}

let visitCount = 0, repairCount = 0, conCount = 0;

db.exec('BEGIN');
try {
  for (let mi = 0; mi < motoIds.length; mi++) {
    const motoId   = motoIds[mi];
    const nVisits  = visitAlloc[mi];
    for (let vi = 0; vi < nVisits; vi++) {
      const mileage   = randInt(500, 80000);
      const visitedAt = randDatetime(365);
      const visitId   = stmtVisit.run([motoId, visitedAt, mileage, visitedAt]).lastInsertRowid;
      visitCount++;

      // 수리 1~3개 (같은 항목 중복 제거)
      const nRep = randInt(1, 3);
      const used = new Set();
      for (let ri = 0; ri < nRep; ri++) {
        let item, t = 0;
        do { item = rand(repairNames); t++; } while (used.has(item) && t < 20);
        used.add(item);
        const cost = randInt(0, 20) * 5000;  // 0 ~ 100,000원 (5,000원 단위)
        stmtRepair.run([visitId, item, cost, visitedAt]);
        repairCount++;
      }

      // 소모품: 35% 확률 1~2개
      if (Math.random() < 0.35) {
        const nCon = randInt(1, 2);
        const usedC = new Set();
        for (let ci = 0; ci < nCon; ci++) {
          let cname, t = 0;
          do { cname = rand(CON_NAMES); t++; } while (usedC.has(cname) && t < 20);
          usedC.add(cname);
          stmtCon.run([motoId, visitId, cname, visitedAt.slice(0,10), mileage, visitedAt]);
          conCount++;
        }
      }
    }
  }
  db.exec('COMMIT');
} catch (e) { db.exec('ROLLBACK'); console.error(e.message); process.exit(1); }
console.log(`  → 방문 ${visitCount}건, 수리내역 ${repairCount}건, 소모품 ${conCount}건`);

// ── 5. reservations 20~30건 ───────────────────────────────────────
// 상태 구성: requested 5건, in_progress 5건(수리 현황 테스트용), completed 다수, cancelled 일부
console.log('[4] 예약 삽입 중...');

const stmtRes = db.prepare(`
  INSERT INTO reservations
    (motorcycle_id, item, status, created_at, updated_at, started_at, completed_at)
  VALUES (?,?,?,?,?,?,?)
`);

const RES_ITEMS  = ['엔진오일','타이어','기타'];
const targetRes  = randInt(20, 28);

// 상태 풀: requested×5, in_progress×5, completed×나머지 대부분, cancelled×2~3
const statusPool = [
  ...Array(5).fill('requested'),
  ...Array(5).fill('in_progress'),
  ...Array(3).fill('cancelled'),
];
// 나머지는 completed로 채움
while (statusPool.length < targetRes) statusPool.push('completed');
// 셔플
for (let i = statusPool.length - 1; i > 0; i--) {
  const j = randInt(0, i);
  [statusPool[i], statusPool[j]] = [statusPool[j], statusPool[i]];
}

// 중복 차량 예약 방지: active(requested+in_progress) 중인 motorcycle_id 추적
const activeMotos = new Set();
let resCount = 0;

db.exec('BEGIN');
try {
  for (let i = 0; i < targetRes; i++) {
    const status = statusPool[i] || 'completed';

    // active 상태는 같은 차에 중복 불가
    let motoId;
    let attempts = 0;
    do {
      motoId = rand(motoIds);
      attempts++;
    } while ((status === 'requested' || status === 'in_progress') && activeMotos.has(motoId) && attempts < 50);

    if ((status === 'requested' || status === 'in_progress') && activeMotos.has(motoId)) continue;

    const item      = rand(RES_ITEMS);
    const createdAt = randDatetime(60);   // 최근 60일

    let startedAt   = null;
    let completedAt = null;

    if (status === 'in_progress' || status === 'completed') {
      // started_at = created_at 이후 ~24시간 내
      const startMs = new Date(createdAt.replace(' ', 'T') + 'Z').getTime() + randInt(0, 86400000);
      startedAt = new Date(startMs).toISOString().replace('T', ' ').slice(0, 19);
    }
    if (status === 'completed') {
      // completed_at = started_at 이후 ~2시간 내
      const compMs = new Date(startedAt.replace(' ', 'T') + 'Z').getTime() + randInt(1800000, 7200000);
      completedAt = new Date(compMs).toISOString().replace('T', ' ').slice(0, 19);
    }

    stmtRes.run([motoId, item, status, createdAt, createdAt, startedAt, completedAt]);
    resCount++;

    if (status === 'requested' || status === 'in_progress') activeMotos.add(motoId);
  }
  db.exec('COMMIT');
} catch (e) { db.exec('ROLLBACK'); console.error(e.message); process.exit(1); }
console.log(`  → ${resCount}건`);

// ── 최종 현황 ────────────────────────────────────────────────────
const after = counts();
console.log('\n=== 최종 DB 현황 ===');
for (const [k, v] of Object.entries(after)) {
  const diff = v - before[k];
  console.log(`  ${k.padEnd(14)}: ${v.toString().padStart(4)} (+${diff})`);
}

// 상태별 예약 현황
const resStats = db.prepare(
  "SELECT status, COUNT(*) as c FROM reservations GROUP BY status ORDER BY status"
).all();
console.log('\n예약 상태별:');
resStats.forEach(r => console.log(`  ${r.status.padEnd(12)}: ${r.c}건`));

console.log('\n✅ 더미 데이터 삽입 완료');
