# 스마트 오답노트 AI — 안티그래비티(Antigravity) 코드 생성 연계 표준 스펙 (v09 Pilot)

> **목적:** 본 문서는 향후 안티그래비티(Antigravity)에서 신규 기능을 추가하거나 **Google Docs 무서버 → 클라우드 서버(PostgreSQL + Redis + GCS/S3 + PG)** 로 전환할 때, 기존 UI/비즈니스 로직을 깨뜨리지 않고 100% 호환되는 코드를 생성하기 위한 공식 워크플로우 명세서입니다.

---

## 1. 핵심 아키텍처 불변 규칙 (Antigravity System Rules)

1. **단일 어댑터 경유 원칙 (`StorageAdapter`)**
   - 학생용 앱(`smart_fail_note_user_pilot.html`)과 관리자 앱(`smart_fail_note_admin_pilot.html`)은 절대 저장소(Google Apps Script / Cloud REST API)를 직접 호출하지 않고 `shared/storage_adapter.js`의 `UnifiedStorageAdapter` 메서드만 호출한다.
   - 추후 서버 도입 시 클라이언트 UI 코드는 수정하지 않고 `adapterMode = "cloud_rest_api"` + `apiBaseUrl`만 전환한다.
2. **운영자 Google Drive 중앙 저장(`ejson93@gmail.com`) · 약관 동의 · 상호 기여(Give-to-Get) 원칙**
   - 모든 서버 데이터는 학생 개인 드라이브가 아닌 **운영자 계정(`ejson93@gmail.com`)**의 `SmartNote_Master_DB` 폴더에 저장된다.
   - 약관에 `ejson93@gmail.com` 저장 사실을 명시하고, **`driveStorageConsent === true`인 회원만** 서버(Apps Script / 추후 Cloud DB)에 저장을 허용한다. (클라이언트 + 서버 이중 검증)
   - **본인 오답 등록 및 본인 오답 기반 쌍둥이 문제:** 운영자 드라이브 연동 없이도 로컬에서 자유 이용 가능 (초기 오답은 반드시 빈 상태 `0건 / 없음`).
   - **다른 학생 오답 추천 / 학교 족보 / 시험지 예상 성적 / 시험 문제 예측:** 반드시 ① `ejson93@gmail.com` 저장 약관 동의 ② **본인 오답 1건 이상 + 본인 시험지 1건 이상 등록** 필수!
3. **서버 승인 및 30일 무료 맛보기 판정 원칙**
   - 파일럿·상용 모든 버전에서 `status === "active"`(서버 승인)인 회원만 학습 앱에 진입한다.
   - 무료 맛보기 종료(`trialEndAt`)와 유료 만료(`paidUntil`) 판정은 반드시 **서버 시간(`serverTime`)** 기준으로 수행한다.
   - 무료 등급(`free`)은 **본인 오답 · 본인 쌍둥이**까지만 허용하며, **족보 · 예상 성적 · 핵심/심화 요약 · 맞춤 시험대비 · 예측**은 `canUsePremium === true`(`trial` 또는 `paid`)일 때만 허용한다.
4. **UX · 교육과정 · 출판사 & 미디어 불변 규칙 (v09)**
   - **초기 학교 디폴트 금지:** 특정 학교를 하드코딩하지 않고 시/도·학교급(초·중·고·대안)·NEIS `schoolInfo` 검색으로 직접 선택한다.
   - **2022 개정 교육과정 전 과목 & 출판사 매칭 (`shared/curriculum_engine.js`):** 초1~6·중1~3·고1~3(고1 **통합사회1·2** 포함)·대안학교 학년별 편제 과목과 NEIS 시간표(`hisTimetable`/`misTimetable`/`elsTimetable`) + 학교 홈페이지 AI 파싱 + `07_학교별_교육과정_출판사DB` 캐시로 과목별 출판사(`publisher`)를 매칭하며, 모든 오답·문제은행·시험지·요약에 `publisher`를 저장해 출판사별 오답률·서술형·고난도 비교를 제공한다.
   - 단원 요약은 **1단계 핵심 요약(A4 반페이지)** + **2단계 심화 요약(3중 근거 + 비교표 + 함정 OX + 서술형 키워드)**로 제공한다.
   - 모든 시험/족보/추천/예측 출제 문항 수는 **5개 단위로 최대 30문항(`5, 10, 15, 20, 25, 30`)** 선택 가능해야 한다.
   - 카메라는 전 기종 스마트폰(iOS/Android/인앱) 및 PC 웹캠 호환 + Canvas 자동 압축(1280px JPEG)을 유지한다.
5. **저작권 안전 원칙**
   - 학교 시험지·시중 문제집(자이스토리·쎈·수능특강·마더텅 등) 원문은 무단 유료 판매하지 않으며, 유형 매핑 기반 **AI 창작 변형(쌍둥이화)** 출제 및 오류/저작권 신고 즉시 블라인드 구조를 유지한다.

---

## 2. 6대 워크플로우별 입출력 · Google Docs 스키마 · 서버 전환 매핑

### WF-01: 초기 배포 & Google Docs 마스터 DB 연결
- **현재(Google Docs 무서버):** `server/Code.gs` → `DriveApp` + `DocumentApp` (`SmartNote_Master_DB/` 자동 생성) + `PropertiesService(GEMINI_API_KEY)` 보안 프록시
- **추후(Cloud Server):** Cloud Run / FastAPI + PostgreSQL + Cloud Storage(GCS/S3) + API Gateway Rate Limiter
- **교체 포인트:** `UnifiedStorageAdapter._remoteGet()` / `_remotePost()` → `mode: "cloud_rest_api"`

### WF-02: 서버 승인 · 로그인 · 1개월 맛보기 · 입금 확인 유료 해제
- **상태 전이도:** `unregistered` → `pending(승인대기)` → `active / trial(30일 전체개방)` → `active / free(오답·쌍둥이만)` → `payment_pending(입금대기)` → `active / paid(족보·시험대비 해제)`
- **현재(Google Docs):** `access_registry.json` + `01_회원_권한_레지스트리(Docs)` + `payment_queue.json` + `02_입금대기_유료전환_장부(Docs)`
- **추후(Cloud Server):** Firebase Auth/JWT + `users`, `subscriptions`, `payments` 테이블 + 토스페이먼츠 웹훅(`POST /api/v1/webhooks/toss`)

### WF-03: 과목·난이도별 오답·쌍둥이 문제은행 & 정답률/상위 %
- **핵심 공식:**
  - `correctRate = round((correctCount / attempts) * 100)`
  - `topPercentIfCorrect = clamp(correctRate, 1, 99)` (정답률이 22%인 고난도 문항을 맞히면 상위 22%)
- **현재(Google Docs):** `Members/MEM-XXXX/오답노트(Docs)` + `images/` 원본 파일 + `03_과목난이도별_문제은행/question_bank.json` + 과목별 Docs
- **추후(Cloud Server):** `questions`, `question_attempts` 테이블 + Redis `HINCRBY qstats:{id} attempts 1` 실시간 백분위

### WF-04: 시험지 통째 올리기 → OCR 분할 → 족보 승격 & 예상 성적
- **흐름:** 학생 다중 사진 업로드 → `aiProxy` (Gemini Vision JSON 배열 분할) → `saveExamPaper` → 관리자 `verifyExamPaper` → 중앙 문제은행 자동 승격 → 풀이 후 배점 기반 100점 환산 및 1~6등급 예상 성적 산출
- **현재(Google Docs):** `04_학교별_시험지_족보DB/` 원본 이미지 + 시험지별 Google Docs + `exam_papers.json`
- **추후(Cloud Server):** 비동기 OCR 워커 큐(Cloud Tasks/Celery) + 학교·시험지별 정규분포 등급 예측 모델

### WF-05: 고밀도 3중 근거 단원 요약 & 취약유형(60%)+유사학생(40%) 맞춤 대비
- **3중 근거 요약 구조:** `schoolFocus`(학교 수업 핵심) + `suneung5yr`(5년 수능 빈출) + `school5yr`(학교 5년 내신 빈출) + `oxTraps`(함정 선지 OX) + `essayKeywords`(서술형 키워드)
- **맞춤형 출제 공식:** 학생 오답 빈도 상위 유형 60% + 유사 점수대 익명 코호트 오답률 상위 40% + 선택 시 외부 문제집 유형 기반 AI 창작 변형 문항
- **현재(Google Docs):** `05_고밀도_단원요약_Docs/` (관리자가 Google Docs에서 직접 수정 가능)
- **추후(Cloud Server):** `unit_summaries` + CDN 캐시 + pgvector 기반 협업 필터링 추천 엔진

### WF-06: 문항 오류 신고 CS · 주간 자동 백업 · 만료 D-7/D-1 알림
- **현재(Google Docs):** `06_오류신고_CS접수(Docs)` + Apps Script 시간 트리거(`weeklyAutoBackup`, `sendTrialExpiryReminders`)
- **추후(Cloud Server):** CS 티켓 DB + 카카오 알림톡 API + BigQuery KPI 대시보드

---

## 3. 안티그래비티 복붙용 코드 생성 프롬프트 템플릿

### 프롬프트 A: 클라우드 서버(FastAPI + PostgreSQL + Redis) 자동 구축
```text
첨부한 `antigravity_specs/storage_adapter_contract.json`과 `shared/storage_adapter.js`를 기준으로
Python FastAPI + PostgreSQL + Redis 클라우드 백엔드를 구현해줘.
1) `CloudRestApiAdapter`가 호출하는 모든 `/api/v1/*` 엔드포인트와 JSON 입출력 스키마를 100% 일치시켜줘.
2) `submitQuestionAttempts`는 Redis 카운터로 동시성 충돌 없이 실시간 정답률과 상위 %를 계산해줘.
3) 관리자 앱에서 내보낸 `SmartNote_CloudDB_Migration_*.json` 파일을 일괄 임포트하는 마이그레이션 스크립트도 함께 만들어줘.
```

### 프롬프트 B: 새 기능 추가 시 어댑터 규격 준수 요청
```text
`antigravity_specs/ANTIGRAVITY_WORKFLOW_SPEC.md`의 규칙을 반드시 준수하여
[원하는 기능명]을 학생용/관리자용 파일럿 앱에 추가해줘.
모든 데이터 읽기/쓰기는 `shared/storage_adapter.js`와 `server/Code.gs`에 메서드를 먼저 추가하고,
추후 `cloud_rest_api` 모드에서도 동일하게 동작하도록 `storage_adapter_contract.json`도 업데이트해줘.
```
