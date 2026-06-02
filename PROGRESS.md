# 오토바이 정비소 관리 시스템 — v2 구현 진행 현황

> **규칙**: 각 단계 완료 시 해당 `[ ]`를 `[x]`로 바꾸고,
> "지금까지 한 것 / 다음에 할 것 / 현재 막힌 점" 섹션을 갱신한다.
> 세션이 끊겨도 이 파일만 보고 이어서 작업할 수 있어야 한다.

---

## 현재 상태

### 지금까지 한 것
- 설계 문서 `moto_care_design_v2.md` 분석 완료
- v1 코드 구조 파악 완료 (backend/frontend 폴더, 기존 테이블 4+1개)
- PROGRESS.md 작성 (구현 계획 확정)
- **1단계 완료**: `database.js` v2 스키마 8테이블 생성 + 마이그레이션 + seed 확인
- **2단계 완료**: 백엔드 API 라우터 전체 구현 + 통합 테스트 통과

### 다음에 할 것
- **3단계 시작**: 프론트엔드 React 화면 전체 구현
  - 수정: Layout, MotorcycleList, MotorcycleRegister, MotorcycleDetail, Reservations, ConsumableSummary, api.js, App.jsx
  - 신규: RepairStart, QrCodes, Settings

### 현재 막힌 점
- `GET /api/reservations` 기본 동작: 스펙은 `?status=requested` 기본이라고 했으나, 쿼리 파라미터 없으면 전체 반환으로 구현함 (프론트가 명시적으로 필터 전달). 필요 시 기본값을 'requested'로 바꿀 수 있음.
- `GET /:id/history` consumables: 각 visit에 내장(visit_id 기준). v1에서 standalone으로 입력된 소모품(visit_id=NULL)은 `/api/consumables/motorcycle/:id`로 별도 조회 가능.

---

## 1단계: DB 스키마

> 파일: `moto-repair-backend/src/database.js`
> DB 파일명: `moto_care.db` (v1의 `moto_repair.db` 대체)

### 신규 생성 테이블 (v1에 없음)
- [x] `qr_codes` — QR과 오토바이 분리, 미연결 QR 지원
- [x] `repair_items` — 수리항목 마스터 (드롭다운용, 소프트 삭제)
- [x] `reservation_items` — 예약항목 마스터 (고객용 드롭다운)
- [x] `reservations` — 예약 (v1 `requests` 대체, status 4단계)

### 기존 테이블 마이그레이션 (v1 → v2)
- [x] `motorcycles` — `memo TEXT` 컬럼 추가
- [x] `consumables` — `visit_id INTEGER REFERENCES visits(id)` 컬럼 추가
- [x] `visits` — 구조 동일, 변경 없음 ✓
- [x] `repairs` — 구조 동일, 변경 없음 ✓

### 기타
- [x] WAL 모드 + FOREIGN KEYS ON 유지
- [x] 초기 seed 데이터: `repair_items` 기본값 5개, `reservation_items` 기본값 3개(엔진오일/타이어/기타)
- [x] v1 `requests` 테이블 — 마이그레이션 시 그대로 유지(데이터 보존), 신규 코드는 무시

---

## 2단계: 백엔드 API

> 기준 파일 위치: `moto-repair-backend/src/`

### 라우터 파일

| 파일 | 상태 | 설명 |
|------|------|------|
| `routes/motorcycles.js` | [x] 수정 | GET(목록/단건/history), POST, PUT, DELETE(트랜잭션) |
| `routes/qr-codes.js` | [x] 신규 | POST /batch, GET, GET/:id, PATCH/:id/link, PATCH/:id/unlink, DELETE |
| `routes/visits.js` | [x] 수정 | POST /, **POST /full (통합저장, 트랜잭션)**, GET /motorcycle/:mid |
| `routes/repairs.js` | [x] 수정 | POST /batch, GET /visit/:vid |
| `routes/consumables.js` | [x] 수정 | GET /motorcycle/:mid, GET /summary, GET /stats, GET /export(CSV), PUT/:id, DELETE/:id |
| `routes/reservations.js` | [x] 신규 | POST /, GET (?status=), PATCH /:id/status |
| `routes/repair-items.js` | [x] 신규 | GET (?all=1), POST, DELETE /:id (소프트) |
| `routes/reservation-items.js` | [x] 신규 | GET (?all=1), POST, DELETE /:id (소프트) |
| `routes/server-info.js` | [x] 신규 | GET → {ip} LAN IPv4 |

### SSR & 앱 진입점

| 파일 | 상태 | 설명 |
|------|------|------|
| `qr-landing.js` | [x] 신규 | GET /qr/:qrId — 연결/미연결 분기 SSR HTML |
| `app.js` | [x] 수정 | 신규 라우터 등록, /qr/:qrId 핸들러 등록, /health 추가 |

### 엔드포인트 체크리스트

**motorcycles**
- [x] `GET /api/motorcycles` — 목록, `?q=` 검색, created_at DESC
- [ ] `POST /api/motorcycles` — 등록, 번호판 중복 409
- [ ] `GET /api/motorcycles/:id` — 단건
- [ ] `GET /api/motorcycles/:id/history` — motorcycle + qr_codes + visits(repairs+consumables) + reservations
- [ ] `PUT /api/motorcycles/:id` — 부분 수정
- [ ] `DELETE /api/motorcycles/:id` — 트랜잭션: repairs→consumables→visits→reservations→qr_codes(unlink)→motorcycle

**qr-codes**
- [ ] `POST /api/qr-codes/batch` — 빈 QR N개 생성 `{count}`
- [ ] `GET /api/qr-codes` — 목록, `?linked=0|1`
- [ ] `GET /api/qr-codes/:id` — 단건 + 연결 차량
- [ ] `PATCH /api/qr-codes/:id/link` — `{motorcycle_id}` 연결, 이미 연결된 QR 409
- [ ] `PATCH /api/qr-codes/:id/unlink` — 연결 해제
- [ ] `DELETE /api/qr-codes/:id` — QR 폐기

**visits**
- [ ] `POST /api/visits` — 방문 단독 등록
- [ ] `POST /api/visits/full` — 통합저장 (visit+repairs+consumables, 예약 연결, 트랜잭션)
- [ ] `GET /api/visits/motorcycle/:mid` — 특정 차 방문 목록

**repairs**
- [ ] `POST /api/repairs/batch` — `{visit_id, items:[{repair_item, cost}]}`
- [ ] `GET /api/repairs/visit/:vid` — 방문별 수리 목록 + total_cost

**consumables**
- [ ] `GET /api/consumables/motorcycle/:mid` — 특정 차 소모품 목록
- [ ] `GET /api/consumables/summary` — 차량×소모품 최신 1건
- [ ] `GET /api/consumables/stats` — 기간별 집계 `?from&to&names`
- [ ] `GET /api/consumables/export` — CSV `?from&to&names`
- [ ] `PUT /api/consumables/:id` — 수정
- [ ] `DELETE /api/consumables/:id` — 삭제

**reservations**
- [ ] `POST /api/reservations` — 예약 생성 (고객 QR에서 호출)
- [ ] `GET /api/reservations` — 목록, `?status=requested` 기본
- [ ] `PATCH /api/reservations/:id/status` — 상태 변경

**repair-items / reservation-items**
- [ ] `GET /api/repair-items` + `GET /api/reservation-items`
- [ ] `POST /api/repair-items` + `POST /api/reservation-items`
- [ ] `DELETE /api/repair-items/:id` + `DELETE /api/reservation-items/:id` (소프트)

**기타**
- [ ] `GET /api/server-info` — LAN IPv4 반환
- [ ] `GET /health` — `{status:'ok'}`
- [ ] `GET /qr/:qrId` — SSR (연결/미연결 분기 HTML)

---

## 3단계: 프론트엔드

> 기준 파일 위치: `moto-repair-dashboard/src/`

### 컴포넌트 & 페이지

| 파일 | 상태 | 설명 |
|------|------|------|
| `components/Layout.jsx` | [ ] 수정 | 사이드바 메뉴 v2, 예약 뱃지 N (5초 폴링) |
| `pages/MotorcycleList.jsx` | [ ] 수정 | 목록·검색·삭제 |
| `pages/MotorcycleRegister.jsx` | [ ] 수정 | 신규 등록 (memo 필드 추가) |
| `pages/MotorcycleDetail.jsx` | [ ] 수정 | 상세+이력+**QR 연결**+**수리 시작** |
| `pages/RepairStart.jsx` | [ ] 신규 | 수리 시작 통합 입력 (주행거리+수리항목드롭다운+소모품) |
| `pages/Reservations.jsx` | [ ] 수정 | 예약 리스트, 상태 처리, 수리 시작 진입 |
| `pages/ConsumableSummary.jsx` | [ ] 수정 | 소모품 현황 (기간 필터·그래프·CSV) |
| `pages/QrCodes.jsx` | [ ] 신규 | 빈 QR 묶음 발급·QR 이미지 출력·인쇄 |
| `pages/Settings.jsx` | [ ] 신규 | 수리항목/예약항목 마스터 CRUD |

### 기타 프론트엔드

| 파일 | 상태 | 설명 |
|------|------|------|
| `api.js` | [ ] 수정 | 신규 엔드포인트 함수 추가 |
| `App.jsx` | [ ] 수정 | 라우팅 v2 (신규 경로 추가) |

### 화면 기능 체크리스트

**사이드바 (Layout)**
- [ ] 메뉴: 오토바이 목록 / 오토바이 등록 / 예약 요청 [N] / 소모품 현황 / QR 발급 / 시스템 설정
- [ ] 예약 뱃지: `GET /api/reservations?status=requested` 5초 폴링

**오토바이 목록 (`/motorcycles`)**
- [ ] 목록 테이블 (번호판·모델·소유자·등록일)
- [ ] 검색 (`?q=`)
- [ ] 행 클릭 → 상세로 이동
- [ ] 삭제 버튼 (확인 다이얼로그)

**오토바이 등록 (`/motorcycles/register`)**
- [ ] 번호판·모델명·소유자·연락처·메모 입력
- [ ] 중복 번호판 에러 표시

**오토바이 상세 (`/motorcycles/:id`)**
- [ ] 차량 정보 + 수정 인라인
- [ ] 연결된 QR 코드 목록 + **QR 연결** 버튼 (미연결 QR ID 입력)
- [ ] 방문 이력 (방문일·주행거리·수리항목·비용·소모품)
- [ ] **수리 시작** 버튼 → `/repairs/start/:id`

**수리 시작 (`/repairs/start/:id`)**
- [ ] 주행거리·메모 입력
- [ ] 수리항목 행 추가/삭제 (드롭다운: `GET /api/repair-items` + 비용)
- [ ] 소모품 행 추가/삭제 (소모품명·교체일·교체주행거리·메모)
- [ ] 저장 → `POST /api/visits/full`
- [ ] 예약에서 진입 시 `reservation_id` 포함

**예약 요청 (`/reservations`)**
- [ ] 예약 목록 (차량·항목·요청시각·상태)
- [ ] 상태 필터 (전체/요청/진행/완료)
- [ ] 상태 변경 버튼 (requested→in_progress→completed)
- [ ] "수리 시작" 버튼 → RepairStart에 reservation_id 전달

**소모품 현황 (`/consumables`)**
- [ ] 차량×소모품별 최신 교체 요약 테이블
- [ ] 기간 필터 (하루/일주일/한달/일년)
- [ ] 교체 건수 그래프 (Recharts)
- [ ] CSV 내보내기

**QR 발급 (`/qr-codes`)**
- [ ] 장 수 입력 → `POST /api/qr-codes/batch`
- [ ] 생성된 QR 이미지 격자 표시 (qrcode 라이브러리)
- [ ] 인쇄 버튼

**시스템 설정 (`/settings`)**
- [ ] 수리항목 마스터 목록 + 추가 + 소프트 삭제
- [ ] 예약항목 마스터 목록 + 추가 + 소프트 삭제

---

## 폴더 구조 (v2 최종)

```
moto care _v1.1/
├── PROGRESS.md                          ← 이 파일
├── moto_care_design_v2.md
├── start.js
│
├── moto-repair-backend/
│   ├── package.json
│   ├── moto_care.db                     ← (런타임 생성, v2)
│   └── src/
│       ├── app.js                       ← [수정] 라우터 등록 + /qr/:qrId
│       ├── database.js                  ← [수정] v2 스키마 8테이블
│       ├── qr-landing.js                ← [신규] SSR 핸들러
│       └── routes/
│           ├── motorcycles.js           ← [수정]
│           ├── qr-codes.js              ← [신규]
│           ├── visits.js                ← [수정]
│           ├── repairs.js               ← [수정]
│           ├── consumables.js           ← [수정]
│           ├── reservations.js          ← [신규]
│           ├── repair-items.js          ← [신규]
│           ├── reservation-items.js     ← [신규]
│           ├── server-info.js           ← [신규]
│           └── requests.js              ← [유지, 미사용]
│
└── moto-repair-dashboard/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx                      ← [수정] 라우팅 v2
        ├── api.js                       ← [수정] 신규 API 함수
        ├── index.css
        ├── components/
        │   ├── Layout.jsx               ← [수정] 사이드바 v2 + 폴링
        │   └── QrModal.jsx              ← [유지 또는 제거]
        └── pages/
            ├── MotorcycleList.jsx       ← [수정]
            ├── MotorcycleRegister.jsx   ← [수정]
            ├── MotorcycleDetail.jsx     ← [수정] QR연결 + 수리시작
            ├── RepairStart.jsx          ← [신규] 수리 통합 입력
            ├── Reservations.jsx         ← [수정] v1 Requests 대체
            ├── ConsumableSummary.jsx    ← [수정]
            ├── ConsumableManage.jsx     ← [제거 예정] 수리시작에 통합됨
            ├── QrCodes.jsx              ← [신규] QR 발급·출력
            └── Settings.jsx             ← [신규] 마스터 관리
```

---

## 단계별 순서

```
1단계 (DB)  →  2단계 (Backend)  →  3단계 (Frontend)
    ↓               ↓                    ↓
database.js    app.js + routes/     App.jsx + pages/
(8테이블)      (9라우터 + SSR)      (9화면 + Layout)
```

- 각 단계는 독립적으로 테스트 가능
- 2단계 완료 후 `curl` 또는 Postman으로 API 검증
- 3단계에서 Vite dev server + 백엔드 동시 구동해 화면 확인

---

## v1 → v2 주요 변경 요약 (참고)

| v1 파일 | v2 처리 |
|---------|---------|
| `requests.js` 라우터 | 미사용 유지 (데이터 보존) |
| `pages/Requests.jsx` | `Reservations.jsx`로 교체 |
| `pages/ConsumableManage.jsx` | RepairStart 통합으로 제거 |
| `components/QrModal.jsx` | MotorcycleDetail QR연결로 통합 |
| DB `requests` 테이블 | 그대로 유지, v2는 `reservations` 사용 |
| DB `motorcycles` | `memo` 컬럼 추가 마이그레이션 |
| DB `consumables` | `visit_id` 컬럼 추가 마이그레이션 |
