# 오토바이 수리점 관리 시스템 - 실행 가이드

## 프로젝트 구조

```
mvp_v0.0.1/
├── moto-repair-backend/      # Express.js 백엔드 서버 (포트 3000)
│   ├── src/
│   │   ├── app.js            # 메인 서버 파일 (정적 파일 서빙 포함)
│   │   ├── database.js       # SQLite 데이터베이스 설정
│   │   ├── seed.js           # 초기 데이터 입력
│   │   └── routes/           # API 라우터 (motorcycles, visits, repairs, ...)
│   └── package.json
├── moto-repair-dashboard/    # React + Vite 프론트엔드
│   ├── src/                  # 소스 코드
│   ├── dist/                 # 빌드 결과물 (백엔드가 이 폴더를 정적으로 서빙)
│   └── package.json
├── start.md                  # 이 파일
└── start.txt                 # 동일 내용 (텍스트 버전)
```

백엔드가 프론트엔드의 `dist` 폴더를 정적 파일로 서빙하므로, 서버 하나로 전체 앱이 동작합니다.

---

## 다른 PC에서 처음 설치할 때

### 1단계: 필요한 프로그램 설치

아래 두 프로그램을 먼저 설치합니다. 이미 설치되어 있으면 건너뜁니다.

| 프로그램 | 설치 주소 | 권장 버전 |
|---------|----------|----------|
| **Node.js** | https://nodejs.org/ko | LTS 버전 (20.x 이상) |
| **Git** | https://git-scm.com/download/win | 최신 버전 |

설치 확인 — 명령 프롬프트(`cmd`) 또는 PowerShell에서:
```
node -v        # v20.x.x 형태로 출력되면 정상
npm -v         # v10.x.x 형태로 출력되면 정상
git --version  # git version 2.x.x 형태로 출력되면 정상
```

### 2단계: 프로젝트 복사

**Git으로 내려받는 경우:**
```
git clone <저장소_주소> mvp_v0.0.1
cd mvp_v0.0.1
```

**USB 또는 공유 폴더에서 복사하는 경우:**
- `mvp_v0.0.1` 폴더 전체를 원하는 위치에 붙여넣기
- `node_modules` 폴더는 없어도 됩니다 (다음 단계에서 새로 설치)

### 3단계: 의존성 설치 (순서 중요)

**① 백엔드 먼저:**
```
cd mvp_v0.0.1\moto-repair-backend
npm install
```

**② 프론트엔드:**
```
cd ..\moto-repair-dashboard
npm install
```

### 4단계: 샘플 데이터 입력 (선택사항)

처음 실행 시 화면에 테스트용 오토바이 데이터를 채우고 싶다면:
```
cd ..\moto-repair-backend
npm run seed
```

> 주의: 실제 운영 데이터로 바로 시작하려면 이 단계를 건너뜁니다. seed를 실행하면 테스트 데이터가 DB에 추가됩니다.

### 5단계: 서버 시작

```
cd moto-repair-backend
npm run deploy
```

브라우저에서 `http://localhost:3000` 접속 → 설치 완료

**이후 매일 실행할 때는 5단계만 반복합니다.**

---

## 최초 1회 초기 세팅 (이미 이 PC에서 설치한 경우)

**1. 백엔드 의존성 설치**
```
cd moto-repair-backend
npm install
```

**2. 프론트엔드 의존성 설치**
```
cd ../moto-repair-dashboard
npm install
```

**3. 초기 데이터 입력 (선택사항 - 샘플 데이터가 필요한 경우)**
```
cd ../moto-repair-backend
npm run seed
```

---

## 매일 실행 방법

`moto-repair-backend` 폴더에서 아래 명령어 하나만 실행합니다:

```
cd moto-repair-backend
npm run deploy
```

이 명령어가 하는 일:
1. 프론트엔드(`moto-repair-dashboard`)를 자동으로 빌드
2. 백엔드 서버를 시작

---

## 접속 주소

서버 시작 후 브라우저에서 접속:

```
http://localhost:3000
```

단 하나의 주소로 프론트엔드와 백엔드 모두 동작합니다.

---

## 개발 모드로 실행 (터미널 2개 분리 실행)

프론트엔드 코드를 수정하면서 핫 리로드(자동 새로고침)가 필요할 때 사용합니다.

**터미널 1 - 백엔드 서버:**
```
cd moto-repair-backend
npm run dev
```
접속 주소: http://localhost:3000 (API 서버)

**터미널 2 - 프론트엔드 개발 서버:**
```
cd moto-repair-dashboard
npm run dev
```
접속 주소: http://localhost:5173 (개발용 UI - 코드 수정 시 자동 새로고침)

> 개발 모드에서는 프론트엔드가 5173 포트에서 실행되고, API 요청은 3000 포트로 자동 프록시됩니다.

---

## 자주 발생하는 오류와 해결 방법

### 오류 1: `database is locked`

**증상:** 서버 실행 중 아래와 같은 오류 메시지
```
SqliteError: database is locked
```

**원인:** 이전에 실행된 서버 프로세스가 아직 데이터베이스를 점유하고 있음.

**해결 방법:**
```
# 실행 중인 Node.js 프로세스를 모두 종료
taskkill /F /IM node.exe

# 또는 락 파일 삭제 후 재시작
del moto-repair-backend\moto_repair.db.lock
```

---

### 오류 2: `EADDRINUSE: address already in use :::3000`

**증상:**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**원인:** 3000 포트를 이미 다른 프로세스가 사용 중.

**해결 방법:**
```
# 3000 포트를 사용하는 프로세스 확인
netstat -ano | findstr :3000

# PID 확인 후 종료 (예: PID가 12345인 경우)
taskkill /F /PID 12345
```

---

### 오류 3: `Cannot find module` 오류

**증상:**
```
Error: Cannot find module 'express'
```

**원인:** `npm install`을 실행하지 않았거나 `node_modules`가 없음.

**해결 방법:**
```
cd moto-repair-backend
npm install
```

---

### 오류 4: 프론트엔드가 보이지 않고 `Cannot GET /` 오류

**증상:** http://localhost:3000 접속 시 빈 화면 또는 오류

**원인:** 프론트엔드가 아직 빌드되지 않아 `dist` 폴더가 없거나 비어 있음.

**해결 방법:** `npm run deploy` 대신 `npm start`만 실행한 경우 발생. `npm run deploy`를 사용하거나 수동으로 빌드:
```
cd moto-repair-dashboard
npm run build

cd ../moto-repair-backend
npm start
```

---

### 오류 5: `npm run deploy` 실행 시 빌드 오류

**증상:**
```
npm warn saveError ENOENT: no such file or directory
```

**원인:** `moto-repair-dashboard` 폴더의 `node_modules`가 없음.

**해결 방법:**
```
cd moto-repair-dashboard
npm install

cd ../moto-repair-backend
npm run deploy
```
