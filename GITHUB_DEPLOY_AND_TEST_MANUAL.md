# GitHub Pages 업로드 · 서버 URL 입력 위치 · 실전 테스트 상세 매뉴얼 (v09)

> **가장 먼저 확인하세요!**  
> 받으신 주소(`https://script.google.com/macros/s/AKfycbytZJlXIeiZniKauoOXweeNy2ZT06iTLPE_0wSrBkVWRCWIZUWHLmXDS8wfL8RRLyMI/exec`)는 API 키가 아니라 **Google Apps Script 웹앱 서버 주소**입니다!
> - **이 `/exec` 주소** → GitHub에 올리는 **웹앱 코드(`shared/storage_adapter.js`)**에 넣습니다. *(이미 v09 파일에 입력해 두었습니다!)*
> - **`NEIS_API_KEY` / `GEMINI_API_KEY`** → 보안상 **절대 GitHub에 올리지 말고**, `script.google.com`의 **[⚙️ 프로젝트 설정 → 스크립트 속성]**에만 입력합니다!

---

## 1단계: GitHub 파일 중 정확히 어디에 이 URL을 입력하는가?

**파일 1곳만 수정하면 학생용 앱과 관리자용 앱 모두 자동 적용됩니다.**

- **파일 경로:** `shared/storage_adapter.js`
- **위치:** **19번째 줄 (`DEFAULT_APPS_SCRIPT_URL`)**

```javascript
  const OWNER_GOOGLE_ACCOUNT = "ejson93@gmail.com";
  // [여기에 Google Apps Script 웹앱 배포 URL(/exec)을 입력합니다]
  // GitHub Pages 배포 시 학생·관리자 앱이 이 주소로 자동 연결됩니다.
  const DEFAULT_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbytZJlXIeiZniKauoOXweeNy2ZT06iTLPE_0wSrBkVWRCWIZUWHLmXDS8wfL8RRLyMI/exec";
```

> ✅ **현재 배포된 `smart_fail_note_pilot_v09_package.zip` 안의 `shared/storage_adapter.js` 19번째 줄에 이미 위 주소를 정확히 넣어 두었습니다!**  
> 추후 Apps Script를 **새 배포**해서 `/exec` 주소가 바뀔 때만 GitHub에서 `shared/storage_adapter.js`의 19번째 줄을 새 주소로 바꿔주시면 됩니다.

---

## 2단계: 서버(Apps Script) 정상 작동 여부 5초 확인 테스트

GitHub에 올리기 전에, 방금 발급받은 `/exec` 서버가 살아있는지 브라우저 주소창에서 먼저 확인합니다.

1. 크롬(Chrome) 새 탭 주소창에 아래 주소를 그대로 붙여넣고 엔터를 누릅니다:
   ```
   https://script.google.com/macros/s/AKfycbytZJlXIeiZniKauoOXweeNy2ZT06iTLPE_0wSrBkVWRCWIZUWHLmXDS8wfL8RRLyMI/exec?action=ping
   ```
2. **정상 응답 화면 (성공):** 화면에 아래와 비슷한 JSON 글자가 보이면 100% 성공입니다!
   ```json
   {"ok":true,"version":"v09-pilot-gdocs-curriculum","ownerAccount":"ejson93@gmail.com","neisConnected":true,"geminiConnected":true,...}
   ```
   - `neisConnected`가 `false`이면 → `script.google.com` 프로젝트 설정에 `NEIS_API_KEY` 추가 필요
   - `geminiConnected`가 `false`이면 → `script.google.com` 프로젝트 설정에 `GEMINI_API_KEY` 추가 필요
3. **오류가 나는 경우 해결법:**
   - **구글 로그인 화면이 뜰 때:** `script.google.com` → **[배포 → 배포 관리 → 연필(수정)]** → 액세스 권한이 있는 사용자를 **`모든 사용자`**로 변경 후 **[배포]**!
   - **`unknown_get_action` 또는 구버전 응답이 뜰 때:** `server/Code.gs` 최신 v09 코드를 붙여넣고 저장한 뒤 **[배포 → 배포 관리 → 버전: 새 버전]**으로 재배포!

---

## 3단계: GitHub에 업로드하고 GitHub Pages 켜기 (5분)

1. `smart_fail_note_pilot_v09_package.zip` 압축을 풉니다.
2. GitHub(https://github.com)에서 본인의 저장소(Repository, 예: `smart-fail-note`)를 엽니다. *(공개 설정: `Public` 권장 — 무료 GitHub Pages 지원)*
3. 저장소 상단 **[Add file] → [Upload files]**를 클릭합니다.
4. 압축을 푼 폴더 안의 **모든 파일과 하위 폴더(`index.html`, `smart_fail_note_user_pilot.html`, `smart_fail_note_admin_pilot.html`, `manifest.json`, `shared/`, `manual/`, `docs/`, `antigravity_specs/`)**를 통째로 드래그 앤 드롭합니다.
   - ⚠️ **주의:** 폴더 구조가 반드시 유지되어야 합니다! (`shared/storage_adapter.js`와 `shared/curriculum_engine.js`가 `shared` 폴더 안에 있어야 합니다.)
   - ⚠️ **보안 주의:** `NEIS_API_KEY`와 `GEMINI_API_KEY`는 절대 GitHub 파일에 적지 마세요!
5. 하단 초록색 **[Commit changes]** 버튼 클릭.
6. 저장소 상단 **[Settings]** → 좌측 메뉴 **[Pages]** 클릭:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` / `/ (root)` 선택 → **[Save]** 클릭.
7. 1~2분 뒤 상단에 주소가 뜹니다:
   - 런처 주소: `https://<본인ID>.github.io/<저장소명>/`
   - **학생용 앱 주소:** `https://<본인ID>.github.io/<저장소명>/smart_fail_note_user_pilot.html`
   - **관리자 앱 주소:** `https://<본인ID>.github.io/<저장소명>/smart_fail_note_admin_pilot.html`
   - **그림 매뉴얼 주소:** `https://<본인ID>.github.io/<저장소명>/manual/smart_fail_note_pilot_manual.html`

---

## 4단계: PC + 스마트폰 실전 엔드투엔드 테스트 절차 (7단계)

### ✅ 테스트 1: 관리자 앱 ↔ `ejson93@gmail.com` Google Docs 연결 확인 (PC)
1. PC 브라우저에서 **관리자 앱 주소**(`.../smart_fail_note_admin_pilot.html`)를 엽니다.
2. 하단 **`[☁️ Docs·서버]`** 탭을 누르면 `/exec` URL이 이미 자동 입력되어 있습니다.
3. **`[🔄 연결 테스트·동기화]`** 버튼을 클릭합니다.
4. **"🔄 Google Drive/Docs 서버와 실시간 동기화 완료!"** 메시지와 함께 파란색 **`[📁 마스터 폴더 ↗]`**, **`[📋 회원 레지스트리 Docs ↗]`**, **`[🏫 학교·출판사 DB Docs ↗]`** 버튼들이 나타나면 서버 연결 100% 성공!

### ✅ 테스트 2: 학생 스마트폰에서 가입·학교 검색·승인 요청 (스마트폰)
1. **스마트폰(아이폰/갤럭시)** 브라우저에서 **학생용 앱 주소**(`.../smart_fail_note_user_pilot.html`)를 엽니다.
2. 이름·이메일·비밀번호 입력 → 시/도·학교급(`고등학교`) 선택 → 학교명에 본인 학교 입력 후 **`[🔍 학교 검색]`** 클릭해 선택 → 학년(`1학년`) 선택.
3. **`[필수] 약관·만14세 동의`**와 **`[서버 등록 필수] ejson93@gmail.com 저장 동의`** 체크 → **`[📩 학교 확정 · 약관 동의 및 서버 승인 요청]`** 클릭!
4. 스마트폰 화면이 **`⏳ 관리자 승인 대기 중`**으로 잠기는지 확인합니다.

### ✅ 테스트 3: 관리자 승인 → 스마트폰 자동 해제 & 30일 무료 맛보기 확인
1. PC **관리자 앱 `[👥 승인·입금]`** 탭에서 방금 신청한 학생이 **🟡 승인대기**로 떴는지 확인합니다(5초 자동 폴링 또는 `[🔄 서버 동기화]` 클릭).
2. **`[✅ 승인(30일 맛보기)]`** 버튼을 누릅니다.
3. **3초 이내** 스마트폰 학생 앱의 잠금이 자동으로 풀리며, 상단에 **`🎁 무료 맛보기 (D-30)`**과 **`📌 기여: 오답 0/1 · 시험지 0/1`** 배지가 뜨는지 확인합니다!

### ✅ 테스트 4: 과목(통합사회 포함) · 출판사 · 스마트폰 카메라 & 초기 오답 "없음" 확인
1. 스마트폰 **`[📚 오답·쌍둥이]`** 탭에서 내 오답이 **`등록된 오답이 없습니다 (없음)`**으로 표시되는지 확인합니다.
2. **`[👥 다른 학생 오답]`**을 눌러 **`🤝 오답 및 시험지 등록 필수`** 잠금 화면이 뜨는지 확인합니다.
3. **`[✍️ 오답등록]`** 탭에서 고1 과목 드롭다운에 **`통합사회1·2`**가 들어있는지 확인하고, 채택 교과서 출판사(예: 비상교육/미래엔)를 선택합니다.
4. **`[📷 기본 카메라]`**를 눌러 스마트폰 카메라가 바로 켜지는지 확인하고 문제 사진을 찍어 **`[✨ Gemini AI 문제 분석]`** → **`[💾 내 오답 저장]`**을 누릅니다.
5. `ejson93@gmail.com` 구글 드라이브 `SmartNote_Master_DB/Members/MEM-.../` 폴더 안에 **개인 Google Docs 오답노트**와 **`images/` 사진 파일**이 생성되었는지 확인합니다!

### ✅ 테스트 5: 시험지 등록 → 공유 기능(다른 학생 오답·족보·예측) 자동 해금 확인
1. 스마트폰 **`[📄 시험지·비교 → 📸 시험지등록]`**에서 시험지 사진 촬영(또는 `[📋 데모 시험지 분할 불러오기]`) 후 **`[💾 시험지 DB 저장]`**을 누릅니다.
2. 상단 배지가 **`✅ 공유해금 (오답1·시험지1)`** 초록색으로 바뀌고, **`[👥 다른 학생 오답]`**, **`[📜 족보]`**, **`[🔮 시험예측]`**, **`[📊 출판사비교]`**가 모두 열리는지 확인합니다!

### ✅ 테스트 6: 핵심/심화 요약 & 5~30문항 출제 확인
1. **`[🎯 요약·대비]`** 탭에서 학년·과목(`통합사회1·2`)·단원 범위를 선택하고 **`📌 핵심 요약`**과 **`[🔍 심화 요약 펼치기]`**를 확인합니다.
2. 출제 문항 수를 **`10문항`** 또는 **`30문항`**으로 바꿔 **`[📝 3. 실전·맞춤 출제]`**를 눌러 선택한 개수만큼 정확히 출제되고 타이머가 작동하는지 확인합니다.

### ✅ 테스트 7: 맛보기 만료 잠금 → 무통장 입금 신청 → 관리자 입금확인 유료 해제 확인
1. PC **관리자 앱**에서 해당 학생 카드의 **`[⏱️ 맛보기만료 테스트]`**를 누릅니다.
2. 3초 후 스마트폰 학생 앱에서 **`[🎯 요약·대비]`**와 **`[📄 시험지·비교 → 📈 예상성적/🔮 예측]`**이 **`🔒 유료 회원 전용`**으로 잠기고, **`[✍️ 오답등록]` / `[🧬 내 쌍둥이]`**는 계속 무료로 열리는지 확인합니다.
3. 스마트폰 잠금 화면에서 **`[💎 유료 회원 신청]`** → 입금자명 입력 후 신청합니다.
4. PC **관리자 앱 `[💳 입금 확인 대기 큐]`**에서 **`[✅ 입금확인 → 유료 해제]`**를 클릭하면 스마트폰 상단이 **`💎 유료 회원 (D-30)`**으로 바뀌며 모든 잠금이 즉시 풀리면 **전체 테스트 완벽 통과!**
