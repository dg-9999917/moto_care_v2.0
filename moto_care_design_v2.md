# 오토바이 정비소 관리 시스템 — 설계 문서 v2

> 이 문서는 v1(백업본) 이후 논의로 확정된 결정을 모두 반영한 **구현용 명세**입니다.
> 클로드 코드는 이 문서를 기준으로 DB 스키마와 API를 구현하면 됩니다.

---

## 0. v1에서 바뀐 핵심 (변경 요약)

| 항목 | v1 | v2 (현재) |
|------|----|-----------|
| "요청(requests)"의 정의 | 고객이 QR로 보내는 소모품/신규등록 요청 | **폐기.** 예약(고객)과 수리(직원)로 분리 |
| 예약(reservations) | 없음 | **신설.** 고객이 QR 스캔으로 수리 예약 |
| QR 스캔 주체 | 고객 | 고객 (예약 전용) |
| 직원의 수리 진입 | QR 또는 대시보드 | **대시보드 전용** (오토바이 리스트 → 선택 → 수리 시작) |
| QR 식별 | `/qr/{motorcycle_id}` | **`/qr/{qr_code_id}`** — QR을 별도 테이블로 분리 |
| 빈 QR 선발급 | 빈 오토바이 행 생성 | **`qr_codes` 테이블에 미연결 QR 생성** 후 나중에 차량 연결 |
| 수리항목 입력 | 자유 입력 | **드롭다운** (마스터 `repair_items`, 설정에서 관리) |
| 소모품 입력 | 독립 화면 | **수리 시작 화면에 통합** |
| 예약 항목 | 없음 | 고객용 **드롭다운**(엔진오일/타이어/기타) |
| 인증 | 내부망 오픈 | 동일 (인증 없음) |

**용어 정의 (혼동 방지)**
- **예약(reservation)**: 오토바이 소유자(고객)가 차에 붙은 QR을 스캔해 미리 정비를 요청하는 것. 상태가 요청→진행→완료로 흐름.
- **수리(visit + repair)**: 직원이 대시보드에서 실제 정비를 시작·기록하는 것. QR과 무관, 대시보드에서만 진입.
- **QR**: 정비 이력이 있는 단골 차량에만 부착. 고객 예약 전용 입구.

---

## 1. 핵심 개념

### 1-1. 예약과 수리는 별개

```
[고객 세계]                          [직원 세계]
QR 스캔 → 예약 요청   ──알림──>   예약 요청 리스트
                                      │ (입고 확인)
                                      ▼
                                  수리 시작 (방문+수리+소모품)
```

두 세계가 만나는 지점은 **예약 알림 → 예약 리스트**, 단 하나.
직원은 절대 QR을 폰으로 찍지 않는다. 항상 대시보드에서 차를 선택해 진입한다.

### 1-2. QR 운용 원칙

- QR은 **정비소에서 한 번이라도 수리한 차**에만 부착한다. 길거리 무작위 배포 없음.
- 빈 QR 스티커는 **미리 방수·제작해 묶음으로 보관**(물리적 재고)한다.
- 차를 수리한 뒤, 빈 QR 한 장을 그 차에 **연결**(상세 화면의 "QR 연결" 버튼)하고 부착한다.
- 연결되지 않은 QR을 스캔하면 **미등록 안내 화면**을 보여주고 예약을 막는다(안전장치).

---

## 2. 아키텍처 & 기술 스택

단일 Node.js Express 서버(:3000)가 REST API, 고객용 QR 랜딩(SSR), React 정적 파일을 함께 서빙.

```
┌──────────────────────────────────────────────┐
│            Node.js Express :3000               │
│  /api/*            → REST API                  │
│  /qr/:qrId         → 고객용 랜딩 (SSR HTML)    │
│  /api/server-info  → LAN IP 반환               │
│  /* (정적)         → React SPA (dist/)         │
└───────────┬───────────────────────┬───────────┘
       moto_care.db (SQLite WAL)   React Dashboard (Vite)
```

| 영역 | 기술 |
|------|------|
| 런타임 / 백엔드 | Node.js + Express |
| DB | SQLite (WAL 모드) |
| 프론트엔드 | React 18 + Vite + React Router v6 |
| 차트 | Recharts |
| QR 생성 | qrcode (npm) |

접근:
- 직원: 내부망 PC/태블릿 → `http://{고정IP}:3000/`
- 고객: 스마트폰 QR 스캔 → `http://{고정IP}:3000/qr/{qrId}`

호스트 IP는 라우터 DHCP 고정 예약으로 고정. `/api/server-info`로 동적 조회해 QR URL을 조립.

---

## 3. 페이지 & 라우팅

### 3-1. 고객용 (QR 진입, SSR)

| 경로 | 화면 | 설명 |
|------|------|------|
| `/qr/:qrId` | 예약 요청 / 미등록 안내 | QR 조회 결과에 따라 분기 |

- **연결된 QR** → 차량 정보 표시 + 정비항목 드롭다운 + "예약 요청 보내기"
- **미연결/삭제된 QR** → "아직 등록되지 않은 차량입니다" + 정비소 전화 버튼 (예약 불가)

### 3-2. 직원 대시보드 (React SPA)

| 경로 | 컴포넌트 | 설명 |
|------|----------|------|
| `/` | redirect | `/motorcycles`로 |
| `/motorcycles` | MotorcycleList | 오토바이 목록·검색·삭제 |
| `/motorcycles/register` | MotorcycleRegister | 신규 등록 |
| `/motorcycles/:id` | MotorcycleDetail | 상세·이력·**QR 연결**·**수리 시작** |
| `/reservations` | Reservations | 예약 요청 리스트, 진행/완료 처리 |
| `/consumables` | ConsumableSummary | 소모품 현황 (기간 필터·그래프·CSV) |
| `/qr-codes` | QrCodes | **빈 QR 묶음 발급·출력** |
| `/settings` | Settings | 수리항목/예약항목 마스터 관리 |

### 3-3. 사이드바 (Layout)

```
🏍  오토바이 목록     → /motorcycles
➕ 오토바이 등록     → /motorcycles/register
📋 예약 요청 [N]     → /reservations   (N=미처리 예약, 5초 폴링)
📊 소모품 현황       → /consumables
🏷  QR 발급          → /qr-codes
⚙  시스템 설정       → /settings
```

> "수리 시작"은 별도 메뉴가 아니라 **오토바이 상세 화면 안의 동작**이다.
> 소모품 입력은 별도 메뉴가 아니라 **수리 시작 안에 통합**돼 있다.

---

## 4. DB 스키마

> SQLite. 모든 `created_at`은 `datetime('now','localtime')` 기본값. 외래키 ON.

### 4-1. motorcycles (오토바이)

```sql
CREATE TABLE motorcycles (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  license_plate TEXT NOT NULL UNIQUE,   -- 번호판
  model_name    TEXT NOT NULL,          -- 모델명
  owner_name    TEXT NOT NULL,          -- 소유자
  contact       TEXT NOT NULL,          -- 연락처
  memo          TEXT,                   -- 메모 (nullable)
  created_at    DATETIME DEFAULT (datetime('now','localtime'))
);
```
- v1과 달리 "빈 오토바이" 상태는 두지 않는다. 모든 motorcycles 행은 실제 등록 차량이다.

### 4-2. qr_codes (QR — 신설, 오토바이와 분리)

```sql
CREATE TABLE qr_codes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,   -- QR URL에 들어가는 번호
  motorcycle_id INTEGER REFERENCES motorcycles(id),  -- NULL=미연결(빈 QR)
  created_at    DATETIME DEFAULT (datetime('now','localtime')),
  linked_at     DATETIME                             -- 차량 연결 시각 (nullable)
);
```
- 빈 QR 발급: `motorcycle_id = NULL`인 행을 N개 생성.
- QR 연결: 상세 화면에서 `motorcycle_id`를 채우고 `linked_at` 기록.
- QR URL: `http://{고정IP}:3000/qr/{qr_codes.id}`
- 한 차량은 보통 QR 1장이지만, 스키마상 여러 장 연결도 허용(스티커 분실 재발급 등).

### 4-3. visits (방문 = 수리 1회)

```sql
CREATE TABLE visits (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  motorcycle_id INTEGER NOT NULL REFERENCES motorcycles(id),
  visited_at    DATETIME DEFAULT (datetime('now','localtime')),
  mileage       INTEGER,                -- 방문 시 주행거리 (nullable)
  memo          TEXT,
  created_at    DATETIME DEFAULT (datetime('now','localtime'))
);
```

### 4-4. repairs (수리 항목)

```sql
CREATE TABLE repairs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  visit_id    INTEGER NOT NULL REFERENCES visits(id),
  repair_item TEXT NOT NULL,            -- 선택된 수리항목명 (드롭다운에서)
  cost        INTEGER NOT NULL CHECK(cost >= 0),
  created_at  DATETIME DEFAULT (datetime('now','localtime'))
);
```
- `repair_item`은 `repair_items` 마스터에서 고른 **이름을 문자열로 저장**한다.
  마스터에서 항목이 삭제돼도 과거 수리 이력은 보존된다.

### 4-5. consumables (소모품 교체)

```sql
CREATE TABLE consumables (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  motorcycle_id          INTEGER NOT NULL REFERENCES motorcycles(id),
  visit_id               INTEGER REFERENCES visits(id),  -- 수리 시작에서 입력 시 연결
  consumable_name        TEXT NOT NULL,                  -- 소모품명
  replaced_at            DATE NOT NULL,                  -- 교체일 YYYY-MM-DD
  mileage_at_replacement INTEGER NOT NULL CHECK(mileage_at_replacement >= 0),
  memo                   TEXT,
  created_at             DATETIME DEFAULT (datetime('now','localtime'))
);
```
- 소모품 입력은 수리 시작 화면에 통합돼 있으므로 보통 `visit_id`가 채워진다.
- `motorcycle_id`는 조회 편의를 위해 비정규화(현황 페이지 쿼리 단순화).

### 4-6. repair_items (수리항목 마스터 — 신설)

```sql
CREATE TABLE repair_items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL UNIQUE,      -- 예: 엔진오일 교체, 체인 점검
  active     INTEGER NOT NULL DEFAULT 1,-- 1=사용, 0=숨김(소프트 삭제)
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);
```
- 시스템 설정에서 추가/삭제. 삭제는 `active=0` 소프트 삭제(드롭다운에서만 숨김).

### 4-7. reservation_items (예약항목 마스터 — 고객용)

```sql
CREATE TABLE reservation_items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL UNIQUE,      -- 예: 엔진오일, 타이어
  active     INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);
```
- 고객이 보는 예약 드롭다운 목록. 직원용 `repair_items`와 **분리**(고객은 쉬운 말).
- "기타"는 마스터와 무관하게 항상 표시되는 내장 옵션.
- (단순화를 원하면 이 테이블 없이 엔진오일/타이어/기타를 코드에 고정해도 됨.)

### 4-8. reservations (예약 — 신설, v1 requests 대체)

```sql
CREATE TABLE reservations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  motorcycle_id INTEGER NOT NULL REFERENCES motorcycles(id),
  item          TEXT NOT NULL,          -- 선택 항목명 (엔진오일/타이어/기타)
  note          TEXT,                   -- 증상/요청사항 (다음 버전)
  status        TEXT NOT NULL DEFAULT 'requested'
                CHECK(status IN ('requested','in_progress','completed','cancelled')),
  visit_id      INTEGER REFERENCES visits(id),  -- 수리 시작 시 연결 (nullable)
  created_at    DATETIME DEFAULT (datetime('now','localtime')),
  updated_at    DATETIME DEFAULT (datetime('now','localtime'))
);
```
- 예약은 연결된(=등록된) 차량만 생성 가능하므로 `motorcycle_id` NOT NULL.
- 상태 흐름: `requested`(요청) → `in_progress`(진행) → `completed`(완료). `cancelled`는 취소.
- 사이드바 뱃지 N = `status='requested'` 건수.

### 4-9. 관계도

```
motorcycles ─┬─< qr_codes        (1:N, 보통 1:1)
             ├─< visits ──< repairs
             │         └──< consumables
             ├─< consumables     (직접 참조, 비정규화)
             └─< reservations ──> visits (예약→수리 연결)

repair_items        (독립 마스터, repairs는 이름만 복사)
reservation_items   (독립 마스터, reservations는 이름만 복사)
```

---

## 5. API 명세

### 5-1. 오토바이 `/api/motorcycles`

| 메서드 | 경로 | 설명 |
|--------|------|------|
| POST | `/` | 등록 `{license_plate, model_name, owner_name, contact, memo?}` → 201 |
| GET | `/` | 목록 (검색 `?q=`), created_at DESC |
| GET | `/:id` | 단건 |
| GET | `/:id/history` | 방문+수리+소모품 전체 이력 |
| PUT | `/:id` | 수정 (부분) |
| DELETE | `/:id` | 삭제 (연관 트랜잭션, 아래 규칙 참고) |

`GET /:id/history` 응답:
```json
{
  "motorcycle": { },
  "qr_codes": [ { "id": 7, "linked_at": "..." } ],
  "visits": [ { "id":1, "visited_at":"...", "mileage":12000,
                "repairs":[ {"repair_item":"엔진오일 교체","cost":35000} ],
                "consumables":[ {"consumable_name":"엔진오일","replaced_at":"2026-06-01"} ] } ],
  "reservations": [ { "id":3, "item":"타이어", "status":"completed" } ]
}
```

### 5-2. QR `/api/qr-codes`

| 메서드 | 경로 | 설명 |
|--------|------|------|
| POST | `/batch` | 빈 QR N개 생성 `{count}` → 생성된 `[{id}, ...]` (출력용) |
| GET | `/` | QR 목록 (연결/미연결 필터 `?linked=0\|1`) |
| GET | `/:id` | 단건 (연결 차량 포함) |
| PATCH | `/:id/link` | 차량 연결 `{motorcycle_id}` → motorcycle_id·linked_at 설정 |
| PATCH | `/:id/unlink` | 연결 해제 (스티커 분실 등) |
| DELETE | `/:id` | QR 폐기 |

### 5-3. 방문/수리 `/api/visits`, `/api/repairs`

| 메서드 | 경로 | 설명 |
|--------|------|------|
| POST | `/api/visits` | 방문 등록 `{motorcycle_id, mileage?, memo?, visited_at?}` |
| POST | `/api/visits/full` | **수리 시작 통합 저장** (아래 참고) |
| GET | `/api/visits/motorcycle/:mid` | 특정 차 방문 목록 |
| POST | `/api/repairs/batch` | 수리 일괄 `{visit_id, items:[{repair_item, cost}]}` |
| GET | `/api/repairs/visit/:vid` | 방문별 수리 목록 + total_cost |

**`POST /api/visits/full`** — 수리 시작 화면의 "저장"이 호출하는 통합 엔드포인트. 한 트랜잭션으로 처리:
```json
{
  "motorcycle_id": 42,
  "mileage": 12500,
  "memo": "정기점검",
  "reservation_id": 3,            // 예약에서 시작한 경우 (nullable)
  "repairs":     [ {"repair_item":"엔진오일 교체","cost":35000} ],
  "consumables": [ {"consumable_name":"엔진오일","replaced_at":"2026-06-02","mileage_at_replacement":12500,"memo":null} ]
}
```
→ visit 1건 + repairs N건 + consumables N건 생성, `reservation_id`가 있으면 해당 예약 `status='completed'`, `visit_id` 연결. 전부 성공 또는 전부 롤백.

### 5-4. 소모품 `/api/consumables`

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/motorcycle/:mid` | 특정 차 소모품 목록 (`?name=` 필터) |
| GET | `/summary` | 차량×소모품별 최신 1건 (MAX(id)) |
| GET | `/stats` | 기간별 교체 건수 집계 `?from&to&names` (그래프용) |
| GET | `/export` | CSV용 상세 `?from&to&names` |
| PUT | `/:id` | 수정 |
| DELETE | `/:id` | 삭제 |

`/stats` 기간 프리셋: 하루 / 일주일 / 한달 / 일년 (프론트에서 from·to 계산).

### 5-5. 예약 `/api/reservations`

| 메서드 | 경로 | 설명 |
|--------|------|------|
| POST | `/` | **예약 생성 (고객 QR에서 호출)** `{motorcycle_id, item, note?}` → 201 |
| GET | `/` | 목록 (`?status=requested` 기본). motorcycles JOIN |
| PATCH | `/:id/status` | 상태 변경 `{status}` (requested→in_progress→completed) |

- `GET /?status=requested`가 사이드바 뱃지·예약 리스트의 폴링 대상.

### 5-6. 마스터 `/api/repair-items`, `/api/reservation-items`

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/` | 활성 목록 (`?all=1`이면 숨김 포함) |
| POST | `/` | 추가 `{name}` |
| DELETE | `/:id` | 소프트 삭제 (`active=0`) |

### 5-7. 기타

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/server-info` | `{ip}` LAN IPv4 |
| GET | `/health` | `{status:'ok'}` |
| GET | `/qr/:qrId` | 고객용 랜딩 SSR (분기는 §6) |

---

## 6. QR 운용 상세

### 6-1. 빈 QR 발급 → 부착 → 스캔 (전체 흐름)

```
1. [QR 발급 화면]  "10장 생성" → POST /api/qr-codes/batch {count:10}
                    → 미연결 QR 10개 생성, 각 QR 이미지(URL=/qr/{id}) 출력·인쇄
                    → 방수 처리해 보관 (물리적 재고)

2. [신규 차 입고]   직원이 오토바이 등록 → 수리 시작 (대시보드)

3. [QR 연결]        오토바이 상세 → "QR 연결" 버튼
                    → 부착할 빈 QR의 번호 입력/선택
                    → PATCH /api/qr-codes/{id}/link {motorcycle_id}
                    → 스티커를 차에 부착

4. [고객 재방문]    붙은 QR 스캔 → /qr/{id} → 예약 요청
```

### 6-2. `/qr/:qrId` 랜딩 분기 (SSR)

```
GET /qr/:qrId
  qr = SELECT * FROM qr_codes WHERE id=:qrId
  ├─ qr 없음 또는 motorcycle_id IS NULL → [미등록 안내 화면]
  │     "아직 등록되지 않은 차량입니다" + 정비소 전화 버튼 (예약 불가)
  └─ 연결됨 → moto 조회 → [예약 요청 화면]
        차량 정보 표시 + 정비항목 드롭다운(reservation_items + 기타)
        "예약 요청 보내기" → POST /api/reservations {motorcycle_id, item}
        제출 후 버튼 비활성화(중복 방지) → 완료 안내
```

### 6-3. IP 변경 대응

- 라우터 DHCP 고정 예약으로 IP 고정(1회 설정).
- 부득이하게 변경 시: 서버 재시작 후 `/api/server-info`가 새 IP 반환 → QR 발급 화면에서 재출력 → 스티커 교체.

---

## 7. 주요 흐름 정리

### 7-1. 예약 → 수리 연결

```
고객 예약(requested) → 예약 리스트에 뜸(뱃지 N)
  → 차 입고 → 직원이 예약 클릭 → "수리 시작"
  → 수리 시작 화면 진입 (reservation_id 들고 감)
  → 저장 시 POST /api/visits/full {reservation_id, ...}
  → 예약 status='completed' + visit 연결
```

### 7-2. 수리 시작 화면(통합 입력)

오토바이 상세 또는 예약 리스트에서 진입. 한 화면에서:
1. 주행거리, 방문 메모
2. 수리 항목 추가 (행마다: **수리항목 드롭다운** + 비용) — 여러 개
3. 소모품 추가 (행마다: 소모품명 + 교체일 + 교체주행거리 + 메모) — 여러 개
4. [저장] → `POST /api/visits/full` 한 번에 트랜잭션 저장

수리항목 드롭다운 옵션 = `GET /api/repair-items` (active만).

---

## 8. 비즈니스 규칙

| 규칙 | 내용 |
|------|------|
| 번호판 유일성 | UNIQUE, 중복 시 409 |
| 오토바이 삭제 | 트랜잭션: repairs → consumables → visits → reservations → qr_codes(unlink 또는 삭제) → motorcycle |
| QR 연결 | 미연결 QR만 연결 가능. 이미 연결된 QR 재연결 시 409 |
| 예약 생성 조건 | 연결된(등록) 차량만. 미연결 QR은 예약 불가 |
| 예약 상태 | requested → in_progress → completed (행 삭제 안 함, 이력 보존) |
| 수리 통합 저장 | visit+repairs+consumables 전부 성공 또는 전부 롤백 |
| 폴링 | 예약 리스트·사이드바 뱃지 5초 간격 (status='requested') |
| 마스터 삭제 | repair_items·reservation_items는 소프트 삭제(active=0), 과거 이력 보존 |
| 수리항목 저장 | 마스터 이름을 문자열로 복사 저장 (마스터 변경과 독립) |
| 비용/주행거리 | 0 이상 정수만 |
| 날짜 형식 | replaced_at은 YYYY-MM-DD |

---

## 9. 남은 미결정 / 추후 항목

| 항목 | 현재 처리 | 비고 |
|------|-----------|------|
| 예약 시 희망 날짜·연락처·증상 입력 | 미구현 (항목 드롭다운만) | 다음 버전. `reservations.note` 컬럼은 미리 둠 |
| 예약항목 ↔ 수리항목 통합 | 분리 운영 | 단순화 원하면 한 마스터로 합칠 수 있음 |
| 소모품명 마스터화 | 자유 입력 | 필요 시 마스터 테이블 추가 |
| 직원 인증 | 없음(내부망) | 필요 시 express-basic-auth |
| 예약 폴링 뱃지 상한 | 미정 | `99+` 표기 등 |
| QR 1차량 다중 연결 | 스키마 허용 | UI 정책 추후 |

---

*문서 끝. 이 명세 기준으로 구현하다가 화면을 봐야 결정되는 부분이 나오면 그 지점에서 모킹으로 확정.*
