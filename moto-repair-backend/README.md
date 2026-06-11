# moto-repair-backend

오토바이 수리점 관리 시스템 MVP — Node.js + Express + SQLite

---

## 빠른 시작

```bash
# 1. 의존성 설치
npm install

# 2. 샘플 데이터 삽입 (선택)
npm run seed

# 3. 서버 실행
npm start
# 개발 모드 (파일 변경 시 자동 재시작)
npm run dev
```

서버: `http://localhost:3000`  
포트 변경: `PORT=4000 npm start`

---

## API 엔드포인트

### 오토바이 (`/api/motorcycles`)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| `POST`   | `/api/motorcycles`          | 오토바이 등록 |
| `GET`    | `/api/motorcycles`          | 전체 목록 조회 |
| `GET`    | `/api/motorcycles/:id`      | 단건 조회 |
| `GET`    | `/api/motorcycles/:id/history` | 전체 이력 조회 (방문+수리+소모품) |
| `PUT`    | `/api/motorcycles/:id`      | 정보 수정 |

**등록 요청 예시**
```json
POST /api/motorcycles
{
  "license_plate": "서울12가3456",
  "model_name": "Honda CB500F",
  "owner_name": "김민준",
  "contact": "010-1234-5678"
}
```

---

### 방문 기록 (`/api/visits`)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| `POST`   | `/api/visits`                        | 방문 기록 저장 (QR 스캔) |
| `GET`    | `/api/visits/motorcycle/:motorcycle_id` | 오토바이별 방문 기록 조회 |
| `GET`    | `/api/visits/:id`                    | 단건 조회 |
| `PUT`    | `/api/visits/:id`                    | 수정 |

**저장 요청 예시**
```json
POST /api/visits
{
  "motorcycle_id": 1,
  "mileage": 16800,
  "memo": "이상 소음 점검",
  "visited_at": "2026-05-01 14:00:00"
}
```
`visited_at` 생략 시 현재 시각 자동 저장

---

### 수리 내역 (`/api/repairs`)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| `POST`   | `/api/repairs`              | 수리 내역 단건 저장 |
| `POST`   | `/api/repairs/batch`        | 수리 내역 일괄 저장 |
| `GET`    | `/api/repairs/visit/:visit_id` | 방문별 수리 내역 조회 (합계 포함) |
| `PUT`    | `/api/repairs/:id`          | 수정 |
| `DELETE` | `/api/repairs/:id`          | 삭제 |

**일괄 저장 요청 예시**
```json
POST /api/repairs/batch
{
  "visit_id": 1,
  "items": [
    { "repair_item": "엔진오일 교체", "cost": 35000 },
    { "repair_item": "오일필터 교체", "cost": 12000 }
  ]
}
```

---

### 소모품 교체 기록 (`/api/consumables`)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| `POST`   | `/api/consumables`                          | 소모품 교체 기록 저장 |
| `GET`    | `/api/consumables/motorcycle/:motorcycle_id` | 오토바이별 교체 이력 조회 |
| `GET`    | `/api/consumables/summary`                  | 전체 오토바이 소모품 최근 교체 현황 |
| `PUT`    | `/api/consumables/:id`                      | 수정 |
| `DELETE` | `/api/consumables/:id`                      | 삭제 |

**저장 요청 예시**
```json
POST /api/consumables
{
  "motorcycle_id": 1,
  "consumable_name": "엔진오일",
  "replaced_at": "2026-05-21",
  "mileage_at_replacement": 17500
}
```

---

## 에러 응답 형식

```json
{ "error": "에러 메시지" }
```

| 상태 코드 | 의미 |
|-----------|------|
| 400 | 요청 데이터 오류 (필수 항목 누락, 형식 오류) |
| 404 | 리소스 없음 |
| 409 | 중복 (번호판 중복 등) |
| 500 | 서버 내부 오류 |

---

## 주의사항

**`seed` 실행 중 "database is locked" 오류가 나면:**  
서버를 먼저 종료한 뒤 `*.db.lock` 디렉토리를 삭제하고 다시 실행하세요.

```bash
# Windows PowerShell
Remove-Item *.db.lock -Recurse -Force
# 또는 파일 탐색기에서 moto_repair.db.lock 폴더 삭제
```

---

## 프로젝트 구조

```
moto-repair-backend/
├── package.json
├── moto_repair.db        # SQLite DB (실행 후 자동 생성)
├── README.md
└── src/
    ├── app.js            # Express 앱 진입점
    ├── database.js       # DB 연결 및 스키마 초기화
    ├── seed.js           # 샘플 데이터 삽입 스크립트
    └── routes/
        ├── motorcycles.js
        ├── visits.js
        ├── repairs.js
        └── consumables.js
```
