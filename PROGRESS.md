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

### ✅ 최종 완료 (2026-06-02)
- 1단계(DB), 2단계(백엔드 API), 3단계(프론트엔드) 전 단계 완료
- 미해결 사항 없음

### 추가 작업 (2026-06-05) — 태블릿 QR 스캔 + 수리 현황 + 예약 메뉴 정리
- **[백엔드] `POST /api/qr-codes/:id/scan`** 엔드포인트 신설 (`qr-codes.js`)
  - QR → 차량 조회 → in_progress 예약 반환(중복 방지) / requested→in_progress 전환 / 신규 생성 후 in_progress
  - '현장 방문' 예약 자동 생성 (단골 예약 없이 스캔한 경우)
- **[프론트엔드] `html5-qrcode` 라이브러리 설치** (npm)
  - Html5Qrcode 저수준 API 사용 — 후면 카메라 우선, fps:10, qrbox:260px
  - HTTPS/localhost 제약 코드 주석으로 명시 (LAN HTTP에서 카메라 불가)
- **[신규] `QrScan.jsx`** (`/scan`)
  - 카메라 가능 → 스캔 화면. 불가 → 안내 메시지(딱딱한 차단 아닌 안내 톤)
  - QR 인식 성공 → `scanQr(qrId)` → `/repairs/start/:motoId?reservation_id=:resId` 이동
  - 미연결 QR → 오류 메시지 + 다시 스캔 버튼
- **[신규] `RepairStatus.jsx`** (`/repair-status`)
  - 탭 2개: [수리중(in_progress)] [완료(completed)]
  - 수리중 행: [수리 입력] → RepairStart 이동 + [수리 완료] → completed 전환
  - 완료 행: 완료 시각 + visit_id 있으면 [추가 수리] 버튼
  - 5초 폴링, 최신순 정렬
- **[수정] `Reservations.jsx`** — 탭 3개로 축소
  - 제거: '수리중', '완료' 탭 (상태 변경 액션 포함)
  - 유지: [전체] [요청] [취소]
  - in_progress/completed 행은 "수리 현황에서 관리" 안내 텍스트로 대체
- **[수정] `RepairStart.jsx`** — 저장 후 이동 경로
  - reservation_id 있을 때: `/reservations` → `/repair-status` (tab: 'in_progress')
- **[수정] `Layout.jsx`** — 사이드바 메뉴 추가
  - "📷 QR 스캔" (`/scan`) — 맨 위 추가
  - "🔧 수리 현황" (`/repair-status`) — QR 스캔 바로 아래
- **[수정] `App.jsx`** — `/scan`, `/repair-status` 라우트 추가
- **[수정] `api.js`** — `scanQr(qrId)` 추가
- 빌드 확인: `npm run build` 성공 (853 modules transformed)

### 추가 작업 (2026-06-05) — QR URL을 현재 접속 주소 기준으로 수정
- **[신규] `src/utils/qr.js`** — QR URL 공통 유틸
  - `buildQrUrl(qrCodeId)` → `${window.location.origin}/qr/${id}` (동기, 순수 함수)
  - `generateQrDataUrl(qrCodeId, options)` → QRCode.toDataURL 래퍼
  - /api/server-info IP를 더 이상 QR URL에 사용하지 않음
  - ngrok(https), LAN(http://192.168.x.x:3000), localhost 어느 환경에서도 접속 주소 자동 반영
- **[수정] `vite.config.js`** — `/qr` 프록시 추가 (dev 서버에서도 QR 랜딩 페이지 정상 동작)
- **[수정] `QrModal.jsx`** — resolveServerIp + 구 buildQrUrl 제거, utils/qr.js 재내보내기로 단순화
- **[수정] `QrCodes.jsx`** — serverIp state / getServerInfo 제거, buildQrUrl/generateQrDataUrl 사용
- **[수정] `MotorcycleDetail.jsx`** — serverIp state / getServerInfo 제거, buildQrUrl/generateQrDataUrl 사용
- 빌드 확인: `npm run build` 성공 (855 modules)

### 추가 작업 (2026-06-07) — 사이드바 햄버거 토글
- **[CSS] `topbar`** 고정 바(48px) 신설 — 햄버거 버튼(☰) + 사이드바 닫힘 시 앱 타이틀 표시
- **[CSS] `.sidebar`** — `top: 48px`, `height: calc(100vh - 48px)`, `transition: transform 0.25s ease`
- **[CSS] `.sidebar.sidebar-closed`** — `transform: translateX(-220px)` (좌측으로 슬라이드 아웃)
- **[CSS] `.main-content`** — `transition: margin-left 0.25s ease`
- **[CSS] `.main-content.sidebar-closed`** — `margin-left: 0` (본문이 전체 폭 차지)
- **[CSS] `.layout`** — `padding-top: 48px` (topbar 공간 확보)
- **[CSS] 모바일 미디어 쿼리 (≤767px)** — 본문 `margin-left: 0` 고정, `.sidebar-overlay` 표시 (반투명 어두운 배경, z-index 89)
- **[JSX] `Layout.jsx`** — `open` 상태 추가
  - 마운트 시 `window.innerWidth < 768` 이면 `setOpen(false)` (모바일 기본 닫힘)
  - resize 이벤트: 브레이크포인트 횡단 시 자동 조정
  - 각 NavLink에 `onClick={closeOnMobile}` — 모바일에서 메뉴 선택 시 자동 닫힘
  - 오버레이 클릭 시 닫힘
- 빌드 확인: `npm run build` 성공 (855 modules)

### 버그 수정 (2026-06-07) — QrScan 하얀 화면 버그
- **원인**: `ScannerView` cleanup에서 `qr.stop()` 이중 호출 → html5-qrcode 내부 DOM 조작이 React 렌더링과 충돌 → uncaught error → ErrorBoundary 없어 앱 크래시 → 하얀 화면
- **[1] `ScannerView` cleanup 수정** — `doneRef.current === true`(콜백에서 이미 stop 완료)이면 cleanup에서 `qr.stop()` 재호출 스킵 (이중 stop·DOM 충돌 방지)
- **[2] 콜백 내 `mountedRef.current` 재확인** — `await qr.stop()` 완료 후에도 마운트 여부 확인 후 `onFound` 호출
- **[3] `QrScan`에 `mountedRef` 추가** — navigate 이후 언마운트된 컴포넌트에서 setState 호출 방지
- **[4] API 응답 구조 검증** — `result.motorcycle_id` / `result.reservation.id` 없으면 에러 처리 (navigate URL 오염 방지)
- **[5] 에러 메시지 개선** — `err?.message` fallback 추가, retry 시 msg 초기화
- **[6] 처리 중 안내 텍스트 개선** — "QR 확인 중... 잠시만 기다려 주세요." 명시
- 빌드 확인: `npm run build` 성공 (855 modules)

### 추가 작업 (2026-06-05) — QR URL 점검 + DB 초기화 + 더미 재생성
- **[1] QR URL 전수 점검 결과**: 모든 위치에서 window.location.origin 기반 확인됨 (추가 수정 없음)
  - utils/qr.js: buildQrUrl() ✅ / QrCodes.jsx ✅ / MotorcycleDetail.jsx ✅ / QrModal.jsx ✅
  - qr-landing.js(SSR): DB에 URL 저장 없음, QR ID만 파라미터로 사용 ✅
  - getServerInfo는 api.js에 함수 정의만 남고 React 컴포넌트에서 더 이상 import 안 함 ✅
- **[2] DB 초기화 + 더미 재생성** (moto_care.db 삭제 → 서버 재시작 → seed_dummy.js 갱신/실행)
  - seed_dummy.js 재작성: in_progress 5건 보장, started_at/completed_at 컬럼 처리 추가
  - 최종 DB 현황: 오토바이 100대, QR 100개(전부 연결), 방문 250건, 수리내역 499건, 소모품 109건, 예약 26건
  - 예약 상태별: requested 5건, in_progress 5건, completed 13건, cancelled 3건
  - 연락처: 010-XXXX-XXXX 형식으로 생성 (fmtPhone 표시 정상 동작)

### 추가 작업 (2026-06-02)
- **작업1 완료**: `seed_dummy.js` 생성 및 실행 완료
  - 오토바이 +100대 (총 103대), QR +100개 (총 112개)
  - 방문 +250건, 수리내역 +496건 (~500 목표), 소모품 +116건, 예약 +29건
- **작업2 완료**: QrCodes.jsx 하단에 전체 QR 목록 테이블 추가 (필터+페이지네이션)
- **작업3 완료**: MotorcycleDetail QR 섹션에 실제 QR 이미지 렌더링 + 다운로드/인쇄 버튼
- **작업4 완료**: ConsumableSummary 그래프 개선
- **예약 시스템 개선 완료** (2026-06-02)
  - [1] DB: reservations에 started_at, completed_at 마이그레이션 (기존 데이터 보존)
  - [1] 수리 시작 시 in_progress + started_at 기록. visits/full은 status 변경 안 함.
  - [1] 수리 완료 버튼으로 completed + completed_at 명시적 처리
  - [2] POST /api/reservations 중복 차단: 같은 차에 active 예약 있으면 409
  - [3] 예약 성공 응답에 pending_count 포함, QR 랜딩 페이지에 "N건 진행 예정" 문구
  - [3] QR 랜딩 SSR 로드 시 이미 active 예약이면 버튼 비활성화
  - [4] Layout 5초 폴링 활용, 새 예약 감지 시 우측 하단 토스트(6초 자동 소멸)
  - [5] Reservations.jsx 상태별 액션: requested→[수리 시작][취소], in_progress→[수리 완료][취소]
  - [일자별][누적] 토글 탭 추가
  - 기간별 X축 집계 단위 자동 조정 (≤35일→일별 / ≤100일→주별 / 초과→월별, 프론트엔드 집계)
  - X축 라벨 단위별 포맷 (YYYY-MM / MM/DD)
  - 데이터 포인트 많을 때 점 숨김, 기존 필터·CSV 연동 유지

### 추가 작업 (2026-06-03) — 입력 자동 포맷 + 필수 검증
- **공통 유틸**: `src/utils/format.js` 신규 생성
  - `fmtPhone(raw)` — 숫자 추출 후 000-0000-0000 포맷 (기존 하이픈 데이터도 정규화)
  - `onPhoneChange(raw)` — onChange용 (숫자만 허용 후 즉시 포맷)
  - `isValidPhone(val)` — 하이픈 제거 후 11자리 여부
  - `fmtNum(val)` — 정수 천 단위 콤마 표시
  - `onNumChange(raw)` — onChange용 (숫자만 허용 후 콤마 포맷)
  - `parseNum(val)` — 콤마 제거 → 정수 (저장용, 빈값→undefined)
- **MotorcycleRegister.jsx**: 연락처 자동 하이픈 + 4개 필드 필수 검증
  - 필수: 번호판·모델명·소유자·연락처 / 연락처 11자리 형식 검증
  - submit 시도 후 빈 필드 빨간 테두리 + 필드별 에러 메시지 표시
  - 수정 시 에러 실시간 갱신 (submitted 후 live validation)
- **RepairStart.jsx**: 비용·주행거리·소모품주행거리 콤마 포맷
  - type="number" → type="text" inputMode="numeric" 변경
  - 저장 시 parseNum()으로 정수 변환 후 전송
  - isExtra 로드 시 마지막 주행거리도 fmtNum()으로 포맷
- **MotorcycleList.jsx**: 연락처 표시에 fmtPhone() 적용
- **MotorcycleDetail.jsx**: 연락처 표시에 fmtPhone() 적용

### 추가 작업 (2026-06-03) — QR 선택 드롭다운 (등록·상세 화면)
- **[1] MotorcycleRegister.jsx** — 등록 화면에 QR 선택 추가
  - 메모 아래 "연결할 QR (선택)" 항목 추가
  - 클릭 시 `GET /api/qr-codes?linked=0` 즉시 조회 → 최대 5개 드롭다운 표시 (초과분은 "외 N개" 안내)
  - 항목 선택 시 "QR #N 선택됨 + 취소" 표시 / 직접 ID 타이핑도 가능
  - 미연결 QR 0개 시: "발급된 미연결 QR이 없습니다. QR 발급 메뉴에서 만들 수 있어요" 안내
  - 등록 후: 차량 생성 → `PATCH /api/qr-codes/:id/link` 순서로 처리
  - QR 없이 등록 정상 진행, QR 연결 409 충돌 시 경고 메시지 3초 후 상세 이동
- **[2] MotorcycleDetail.jsx** — QrSection 드롭다운 개선
  - 기존 숫자 직접 입력 칸 → `QrPickerInput` 컴포넌트로 교체
  - 포커스 시 미연결 QR 목록 즉시 조회·표시 / 직접 타이핑 여전히 가능
  - 연결 시도 → 409(이미 연결됨) 등 에러는 빨간 안내 블록으로 즉시 표시
  - 연결된 QR 표시·해제는 기존 그대로 유지
- **[3] 정합성**: 드롭다운은 열 때마다 새로 조회 → 경합 연결은 서버 409로 차단

### 추가 작업 (2026-06-03) — 3종 기능 추가
- **[1] 추가 수리 폼 기본값** (RepairStart.jsx, api.js)
  - `?extra=1` 모드 진입 시 해당 오토바이의 가장 최근 visit 주행거리를 기본값으로 채움
  - 메모 입력칸 기본값: "추가 수리" (직원 수정 가능)
  - 수리항목/소모품 행은 빈 상태 유지
  - api.js: `getVisitsByMotorcycle(id)` 추가

- **[2] 시스템 설정 마스터 — 토글 + 진짜 삭제** (Settings.jsx, repair-items.js, reservation-items.js, api.js)
  - 백엔드: `PATCH /:id/toggle` 추가 (active 0↔1 전환), `DELETE /:id` → 행 완전 삭제로 변경
  - 프론트: 상태 칸을 ON/OFF 토글 버튼으로 교체 (초록=활성, 회색=비활성, 즉시 반영)
  - [삭제] 버튼: window.confirm 경고 후 DB에서 완전히 제거 → 목록에서 즉시 제거
  - **테스트 결과**: 삭제 후 같은 이름 재추가 → UNIQUE 충돌 없이 성공 ✅
  - api.js: `toggleRepairItem(id)`, `toggleReservationItem(id)` 추가

- **[3] 수리 상세 내역 메뉴 신설** (RepairsReport.jsx, repairs.js, Layout.jsx, App.jsx, api.js)
  - 사이드바: 소모품 현황 바로 아래 "📋 수리 상세 내역" → `/repairs-report`
  - 기간 프리셋: [1주일][1달][3달][1년] + 직접 날짜 범위
  - 테이블: 날짜/번호판/모델/소유자/연락처/주행거리/수리항목/금액/메모 (항목 단위 1행)
  - 하단 합계: 총 수리 건수(distinct visit), 총 금액 합계
  - CSV 다운로드: UTF-8 BOM 포함, 큰따옴표 이스케이프 처리
  - 백엔드: `GET /api/repairs/report?from&to`, `GET /api/repairs/report/export?from&to`
  - api.js: `getRepairsReport(from, to)`, `getRepairsReportExport(from, to)` 추가

### 추가 작업 (2026-06-02) — UX 개선 3종
- **[1] QR 목록 행 클릭 → 오토바이 상세 이동** (QrCodes.jsx)
  - 연결된 QR 행 클릭 시 `/motorcycles/:id`로 이동 (cursor: pointer)
  - 미연결 QR 행은 클릭 비활성, opacity 0.55로 시각적 표시 (cursor: default)
- **[2] 수리 저장 후 이동 경로 분기** (RepairStart.jsx)
  - reservation_id 있음: 저장 후 `/reservations` + state `{ filter: 'in_progress' }` → 수리중 탭
  - reservation_id 없음: 저장 후 `/motorcycles` (오토바이 목록)
  - isExtra 모드(`?extra=1`): 추가 수리 입력임을 알리는 노란 배너 표시 (차량 정보 포함)
  - Reservations.jsx: `useLocation().state?.filter`로 초기 탭 지정 수신
- **[3] 완료 예약 추가 수리 + 방문이력 항목 삭제** (Reservations.jsx, MotorcycleDetail.jsx, api.js)
  - Reservations.jsx: 완료 + visit_id 있는 예약에 [✏️ 추가 수리] 버튼 → `/repairs/start/:moto_id?extra=1`
  - api.js: `deleteRepair(id)` 추가 (DELETE /api/repairs/:id, 이미 백엔드에 존재)
  - MotorcycleDetail.jsx: VisitCard에 수리항목/소모품별 [삭제] 버튼 추가
    - `window.confirm` 확인 후 삭제, 삭제 후 자동 페이지 리로드 → 누적 수리비 즉시 반영
  - FILTERS에 '취소' 탭 추가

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
- [x] `POST /api/motorcycles` — 등록, 번호판 중복 409
- [x] `GET /api/motorcycles/:id` — 단건
- [x] `GET /api/motorcycles/:id/history` — motorcycle + qr_codes + visits(repairs+consumables) + reservations
- [x] `PUT /api/motorcycles/:id` — 부분 수정
- [x] `DELETE /api/motorcycles/:id` — 트랜잭션: repairs→consumables→visits→reservations→qr_codes(unlink)→motorcycle

**qr-codes**
- [x] `POST /api/qr-codes/batch` — 빈 QR N개 생성 `{count}`
- [x] `GET /api/qr-codes` — 목록, `?linked=0|1`
- [x] `GET /api/qr-codes/:id` — 단건 + 연결 차량
- [x] `PATCH /api/qr-codes/:id/link` — `{motorcycle_id}` 연결, 이미 연결된 QR 409
- [x] `PATCH /api/qr-codes/:id/unlink` — 연결 해제
- [x] `DELETE /api/qr-codes/:id` — QR 폐기

**visits**
- [x] `POST /api/visits` — 방문 단독 등록
- [x] `POST /api/visits/full` — 통합저장 (visit+repairs+consumables, 예약 연결, 트랜잭션)
- [x] `GET /api/visits/motorcycle/:mid` — 특정 차 방문 목록

**repairs**
- [x] `POST /api/repairs/batch` — `{visit_id, items:[{repair_item, cost}]}`
- [x] `GET /api/repairs/visit/:vid` — 방문별 수리 목록 + total_cost

**consumables**
- [x] `GET /api/consumables/motorcycle/:mid` — 특정 차 소모품 목록
- [x] `GET /api/consumables/summary` — 차량×소모품 최신 1건
- [x] `GET /api/consumables/stats` — 기간별 집계 `?from&to&names`
- [x] `GET /api/consumables/export` — CSV `?from&to&names`
- [x] `PUT /api/consumables/:id` — 수정
- [x] `DELETE /api/consumables/:id` — 삭제

**reservations**
- [x] `POST /api/reservations` — 예약 생성 (고객 QR에서 호출)
- [x] `GET /api/reservations` — 목록, `?status=requested` 기본
- [x] `PATCH /api/reservations/:id/status` — 상태 변경

**repair-items / reservation-items**
- [x] `GET /api/repair-items` + `GET /api/reservation-items`
- [x] `POST /api/repair-items` + `POST /api/reservation-items`
- [x] `DELETE /api/repair-items/:id` + `DELETE /api/reservation-items/:id` (소프트)

**기타**
- [x] `GET /api/server-info` — LAN IPv4 반환
- [x] `GET /health` — `{status:'ok'}`
- [x] `GET /qr/:qrId` — SSR (연결/미연결 분기 HTML)

---

## 3단계: 프론트엔드

> 기준 파일 위치: `moto-repair-dashboard/src/`

### 컴포넌트 & 페이지

| 파일 | 상태 | 설명 |
|------|------|------|
| `components/Layout.jsx` | [x] 수정 | 사이드바 메뉴 v2, 예약 뱃지 N (5초 폴링) |
| `pages/MotorcycleList.jsx` | [x] 수정 | 목록·검색·삭제 |
| `pages/MotorcycleRegister.jsx` | [x] 수정 | 신규 등록 (memo 필드 추가) |
| `pages/MotorcycleDetail.jsx` | [x] 수정 | 상세+이력+**QR 연결**+**수리 시작** |
| `pages/RepairStart.jsx` | [x] 신규 | 수리 시작 통합 입력 (주행거리+수리항목드롭다운+소모품) |
| `pages/Reservations.jsx` | [x] 수정 | 예약 리스트, 상태 처리, 수리 시작 진입 |
| `pages/ConsumableSummary.jsx` | [x] 수정 | 소모품 현황 (기간 필터·그래프·CSV) |
| `pages/QrCodes.jsx` | [x] 신규 | 빈 QR 묶음 발급·QR 이미지 출력·인쇄 |
| `pages/Settings.jsx` | [x] 신규 | 수리항목/예약항목 마스터 CRUD |

### 기타 프론트엔드

| 파일 | 상태 | 설명 |
|------|------|------|
| `api.js` | [x] 수정 | 신규 엔드포인트 함수 추가 |
| `App.jsx` | [x] 수정 | 라우팅 v2 (신규 경로 추가) |

### 화면 기능 체크리스트

**사이드바 (Layout)**
- [x] 메뉴: 오토바이 목록 / 오토바이 등록 / 예약 요청 [N] / 소모품 현황 / QR 발급 / 시스템 설정
- [x] 예약 뱃지: `GET /api/reservations?status=requested` 5초 폴링

**오토바이 목록 (`/motorcycles`)**
- [x] 목록 테이블 (번호판·모델·소유자·등록일)
- [x] 검색 (`?q=`)
- [x] 행 클릭 → 상세로 이동
- [x] 삭제 버튼 (확인 다이얼로그)

**오토바이 등록 (`/motorcycles/register`)**
- [x] 번호판·모델명·소유자·연락처·메모 입력
- [x] 중복 번호판 에러 표시

**오토바이 상세 (`/motorcycles/:id`)**
- [x] 차량 정보 + 수정 인라인
- [x] 연결된 QR 코드 목록 + **QR 연결** 버튼 (미연결 QR ID 입력)
- [x] 방문 이력 (방문일·주행거리·수리항목·비용·소모품)
- [x] **수리 시작** 버튼 → `/repairs/start/:id`

**수리 시작 (`/repairs/start/:id`)**
- [x] 주행거리·메모 입력
- [x] 수리항목 행 추가/삭제 (드롭다운: `GET /api/repair-items` + 비용)
- [x] 소모품 행 추가/삭제 (소모품명·교체일·교체주행거리·메모)
- [x] 저장 → `POST /api/visits/full`
- [x] 예약에서 진입 시 `reservation_id` 포함

**예약 요청 (`/reservations`)**
- [x] 예약 목록 (차량·항목·요청시각·상태)
- [x] 상태 필터 (전체/요청/진행/완료)
- [x] 상태 변경 버튼 (requested→in_progress→completed)
- [x] "수리 시작" 버튼 → RepairStart에 reservation_id 전달

**소모품 현황 (`/consumables`)**
- [x] 차량×소모품별 최신 교체 요약 테이블
- [x] 기간 필터 (하루/일주일/한달/일년)
- [x] 교체 건수 그래프 (Recharts)
- [x] CSV 내보내기

**QR 발급 (`/qr-codes`)**
- [x] 장 수 입력 → `POST /api/qr-codes/batch`
- [x] 생성된 QR 이미지 격자 표시 (qrcode 라이브러리)
- [x] 인쇄 버튼

**시스템 설정 (`/settings`)**
- [x] 수리항목 마스터 목록 + 추가 + 소프트 삭제
- [x] 예약항목 마스터 목록 + 추가 + 소프트 삭제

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

---

## 최종 요약 (완료: 2026-06-02)

### 완료 항목
- **1단계 DB**: `moto_care.db` v2 스키마 8테이블 + 마이그레이션 + seed
- **2단계 백엔드**: 9개 라우터 + SSR QR 랜딩페이지 + `app.js` 통합
- **3단계 프론트엔드**: 9개 페이지 + Layout + api.js + App.jsx 전체 구현

### 미해결 사항
- 없음. 모든 체크리스트 항목 완료.
- 참고: v1 `requests` 테이블과 `requests.js` 라우터는 의도적으로 유지됨 (v1 데이터 보존).

### 실행 방법

**백엔드 서버 (포트 3000)**
```bash
cd "moto-repair-backend"
npm install        # 최초 1회
node src/app.js
```

**프론트엔드 개발 서버 (포트 5173)**
```bash
cd "moto-repair-dashboard"
npm install        # 최초 1회
npm run dev
```

### 확인 URL

| 항목 | URL |
|------|-----|
| 대시보드 (프론트) | http://localhost:5173 |
| 오토바이 목록 | http://localhost:5173/motorcycles |
| 예약 요청 | http://localhost:5173/reservations |
| QR 발급 | http://localhost:5173/qr-codes |
| 시스템 설정 | http://localhost:5173/settings |
| 백엔드 헬스 | http://localhost:3000/health |
| QR 랜딩 (예시) | http://localhost:3000/qr/1 |
| 서버 IP 확인 | http://localhost:3000/api/server-info |
