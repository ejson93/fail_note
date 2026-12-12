/**
 * ============================================================================
 * 스마트 오답노트 AI — 대한민국 교육부 2022 개정 교육과정 & 교과서 출판사 매칭 엔진 (v09)
 * ============================================================================
 * [공식 데이터 수집 우선순위 (4단계)]
 *  1. NEIS 교육정보 개방 포털 (open.neis.go.kr)
 *     - schoolInfo: 전국 초·중·고 표준학교코드(SD_SCHUL_CODE), 교육청코드, 홈페이지 URL(HMPG_ADRES)
 *     - hisTimetable / misTimetable / elsTimetable: 해당 학교·학년 실제 편제 과목(ITRT_CNTNT)
 *  2. 학교알리미 공시 (schoolinfo.go.kr) / 학교 홈페이지 교과서 목록 공시(Gemini 파싱 지원)
 *  3. 운영자(ejson93@gmail.com) 마스터 DB 캐시 (07_학교별_교육과정_출판사DB — 동일 학교 1회 등록 시 전원 자동 매칭)
 *  4. 교육부 2022 개정 교육과정 공식 편제 + 검인정 교과서 출판사 공식 카탈로그 폴백
 * ============================================================================
 */
(function (global) {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. 과목별 교육부 2022 개정 검인정 교과서 공식 출판사 목록 + 단원 트리
  // --------------------------------------------------------------------------
  const SUBJECT_CATALOG = {
    // === 초등학교 ===
    "초등 국어": {
      publishers: ["교육부(국정)"],
      units: ["1단원. 생각과 느낌 나누기", "2단원. 문단의 짜임과 중심 생각", "3단원. 글의 요약과 주장", "4단원. 작품 감상과 표현"]
    },
    "초등 수학": {
      publishers: ["교육부(국정)", "비상교육", "천재교과서", "미래엔", "동아출판", "아이스크림미디어", "대교", "신사고", "금성출판사", "YBM"],
      units: ["1단원. 수와 연산", "2단원. 도형과 측정", "3단원. 분수와 소수", "4단원. 비와 비율·규칙성", "5단원. 자료와 가능성"]
    },
    "초등 사회": {
      publishers: ["교육부(국정)", "비상교육", "천재교과서", "미래엔", "동아출판", "아이스크림미디어", "금성출판사", "지학사"],
      units: ["1단원. 우리 고장의 모습", "2단원. 옛사람들의 삶과 문화", "3단원. 우리나라의 정치·경제", "4단원. 세계 여러 나라의 자연과 문화"]
    },
    "초등 과학": {
      publishers: ["교육부(국정)", "비상교육", "천재교과서", "미래엔", "동아출판", "아이스크림미디어", "금성출판사", "YBM"],
      units: ["1단원. 물질의 성질과 변화", "2단원. 생물과 환경", "3단원. 힘과 운동·전기", "4단원. 지구와 우주·날씨"]
    },
    "초등 영어": {
      publishers: ["천재교과서", "대교", "YBM", "동아출판", "아이스크림미디어", "미래엔", "비상교육"],
      units: ["Lesson 1. 인사·자기소개", "Lesson 2. 일상·시간 표현", "Lesson 3. 길 안내·장소", "Lesson 4. 계획과 경험 말하기"]
    },
    "초등 도덕": {
      publishers: ["교육부(국정)", "천재교과서", "미래엔", "비상교육", "지학사"],
      units: ["1단원. 자신과의 관계", "2단원. 타인과의 관계", "3단원. 사회·공동체와의 관계", "4단원. 자연·초월과의 관계"]
    },
    "초등 통합교과(바슬즐)": {
      publishers: ["교육부(국정)"],
      units: ["1단원. 학교와 나", "2단원. 가족과 이웃", "3단원. 계절과 자연", "4단원. 우리나라와 세계"]
    },
    "초등 실과": {
      publishers: ["비상교육", "천재교과서", "미래엔", "동아출판", "교학사", "금성출판사"],
      units: ["1단원. 인간 발달과 가족", "2단원. 가정생활과 안전", "3단원. 소프트웨어와 디지털 기술"]
    },

    // === 중학교 ===
    "중등 국어": {
      publishers: ["미래엔", "비상교육", "천재교과서(박)", "천재교과서(노)", "신사고", "창비", "동아출판", "지학사", "해냄에듀"],
      units: ["1단원. 문학의 이해와 감상", "2단원. 읽기와 쓰기의 과정", "3단원. 음운·품사·문장 구조", "4단원. 설득과 매체 비평"]
    },
    "중등 수학": {
      publishers: ["비상교육", "미래엔", "천재교과서", "신사고", "동아출판", "지학사", "금성출판사", "교학사"],
      units: ["1단원. 수와 식의 계산", "2단원. 일차·이차방정식과 부등식", "3단원. 함수와 그래프", "4단원. 기하(삼각형·원·피타고라스)", "5단원. 확률과 통계"]
    },
    "중등 영어": {
      publishers: ["동아출판(윤)", "동아출판(이)", "능률(김)", "능률(양)", "미래엔", "비상교육", "천재교과서(이)", "YBM(박)", "YBM(송)"],
      units: ["Lesson 1. 시제와 조동사", "Lesson 2. 부정사와 동명사", "Lesson 3. 관계대명사와 접속사", "Lesson 4. 수동태와 가정법·독해"]
    },
    "중등 사회①·②": {
      publishers: ["비상교육", "미래엔", "천재교과서", "동아출판", "지학사", "금성출판사"],
      units: ["1단원. 자연환경과 인간 생활", "2단원. 문화 다양성과 세계화", "3단원. 인권과 헌법·정치 과정", "4단원. 시장 경제와 국민 경제"]
    },
    "중등 역사①·②": {
      publishers: ["비상교육", "미래엔", "천재교과서", "지학사", "동아출판", "리베르스쿨", "해냄에듀"],
      units: ["1단원. 문명의 발생과 고대 세계", "2단원. 삼국·고려·조선의 발전", "3단원. 근대 국민 국가 수립 운동", "4단원. 일제 강점기와 현대 세계"]
    },
    "중등 과학": {
      publishers: ["비상교육", "미래엔", "천재교과서", "동아출판", "지학사", "금성출판사"],
      units: ["1단원. 물질의 구성과 화학 반응", "2단원. 힘과 운동·전기와 자기", "3단원. 생명 시스템과 유전", "4단원. 지구계·기권과 태양계"]
    },
    "중등 도덕": {
      publishers: ["미래엔", "비상교육", "천재교과서", "지학사", "교학사"],
      units: ["1단원. 도덕적 주체와 성찰", "2단원. 갈등 해결과 정의", "3단원. 정보윤리와 세계 시민"]
    },
    "중등 정보": {
      publishers: ["비상교육", "미래엔", "천재교과서", "동아출판", "씨마스", "길벗"],
      units: ["1단원. 컴퓨팅 시스템과 디지털 문화", "2단원. 알고리즘과 프로그래밍", "3단원. 인공지능과 데이터"]
    },

    // === 고등학교 1학년 (2022 개정 교육과정 공통과목 — 통합사회1·2 포함!) ===
    "공통국어1·2": {
      publishers: ["미래엔", "비상교육", "천재교과서", "신사고", "창비", "해냄에듀", "동아출판", "지학사"],
      units: ["1단원. 문학 작품의 수용과 생산(현대시·소설)", "2단원. 독서의 본질과 논증적 읽기", "3단원. 국어의 음운 변동과 문법 요소", "4단원. 매체 소통과 통합적 글쓰기"]
    },
    "공통수학1·2": {
      publishers: ["미래엔", "비상교육", "신사고", "천재교과서", "동아출판", "지학사", "금성출판사"],
      units: ["1단원. 다항식(나머지정리·인수분해)", "2단원. 복소수와 이차방정식·이차함수", "3단원. 여러 가지 방정식·부등식과 경우의 수·행렬", "4단원. 도형의 방정식(직선·원·이동)", "5단원. 집합과 명제·함수"]
    },
    "공통영어1·2": {
      publishers: ["능률(김)", "능률(오)", "비상교육(홍)", "미래엔", "천재교과서", "YBM(박)", "YBM(김)", "동아출판"],
      units: ["1단원. 주제·요지·제목 추론", "2단원. 빈칸 추론 및 논리 연결", "3단원. 어법성 판단 및 구문 분석", "4단원. 글의 순서·문장 삽입·요약문"]
    },
    "한국사1·2": {
      publishers: ["비상교육", "미래엔", "천재교과서", "해냄에듀", "지학사", "동아출판", "리베르스쿨", "씨마스", "한국학력평가원"],
      units: ["1단원. 근대 이전 한국사의 이해", "2단원. 근대 국민 국가 수립 운동", "3단원. 일제 식민지 지배와 민족 운동의 전개", "4단원. 대한민국의 발전과 현대 세계"]
    },
    "통합사회1·2": {
      publishers: ["비상교육", "미래엔", "천재교과서", "동아출판", "지학사", "해냄에듀", "금성출판사"],
      units: ["1단원. 통합적 관점과 인간·사회·환경·행복", "2단원. 자연환경과 인간·생활 공간의 변화", "3단원. 인권 보장과 헌법·사회 정의와 불평등", "4단원. 시장 경제와 금융·국제 무역", "5단원. 문화와 다양성·세계화와 평화·미래와 지속가능한 삶"]
    },
    "통합과학1·2": {
      publishers: ["비상교육", "미래엔", "천재교과서", "동아출판", "지학사", "금성출판사"],
      units: ["1단원. 과학의 기초와 물질의 규칙성(화학 결합)", "2단원. 시스템과 상호작용(역학·지구·생명 시스템)", "3단원. 변화와 다양성(산화환원·산염기·지질시대)", "4단원. 환경과 에너지·과학기술의 미래"]
    },
    "고등 정보": {
      publishers: ["비상교육", "미래엔", "천재교과서", "씨마스", "길벗", "동아출판"],
      units: ["1단원. 컴퓨팅 시스템과 네트워크", "2단원. 데이터와 자료구조", "3단원. 알고리즘과 프로그래밍", "4단원. 인공지능 기초"]
    },

    // === 고등학교 2~3학년 (2022 개정 일반선택 · 진로선택) ===
    "문학": {
      publishers: ["미래엔", "비상교육", "신사고", "천재교과서", "창비", "해냄에듀", "지학사"],
      units: ["1단원. 현대시·고전시가 갈래 이해", "2단원. 현대소설·고전소설 서사 구조", "3단원. 극·교술 문학과 한국 문학의 흐름"]
    },
    "독서와 작문": {
      publishers: ["미래엔", "비상교육", "신사고", "천재교과서", "창비", "동아출판"],
      units: ["1단원. 인문·예술 지문 추론", "2단원. 사회·경제 지문 구조 분석", "3단원. 과학·기술 지문 적용", "4단원. 논증적·정보 전달 작문"]
    },
    "화법과 언어": {
      publishers: ["미래엔", "비상교육", "신사고", "천재교과서", "창비"],
      units: ["1단원. 음운·단어·문장·담화 문법", "2단원. 중세 국어와 국어사", "3단원. 발표·토론·협상 화법"]
    },
    "대수(구 수학Ⅰ)": {
      publishers: ["미래엔", "비상교육", "신사고", "천재교과서", "동아출판", "지학사"],
      units: ["1단원. 지수함수와 로그함수", "2단원. 삼각함수", "3단원. 수열(등차·등비·귀납적 정의)"]
    },
    "미적분Ⅰ(구 수학Ⅱ)": {
      publishers: ["미래엔", "비상교육", "신사고", "천재교과서", "동아출판", "지학사"],
      units: ["1단원. 함수의 극한과 연속", "2단원. 다항함수의 미분법", "3단원. 다항함수의 적분법"]
    },
    "확률과 통계": {
      publishers: ["미래엔", "비상교육", "신사고", "천재교과서", "동아출판", "지학사"],
      units: ["1단원. 경우의 수(순열·조합·이항정리)", "2단원. 확률과 조건부확률", "3단원. 확률분포와 통계적 추정"]
    },
    "미적분Ⅱ": {
      publishers: ["미래엔", "비상교육", "신사고", "천재교과서", "동아출판"],
      units: ["1단원. 수열의 극한과 급수", "2단원. 초월함수의 미분법", "3단원. 여러 가지 적분법"]
    },
    "기하": {
      publishers: ["미래엔", "비상교육", "신사고", "천재교과서", "지학사"],
      units: ["1단원. 이차곡선", "2단원. 평면벡터", "3단원. 공간도형과 공간좌표"]
    },
    "영어Ⅰ·Ⅱ": {
      publishers: ["능률(김)", "비상교육", "미래엔", "천재교과서", "YBM", "동아출판"],
      units: ["1단원. 대의 파악 및 함축 의미", "2단원. 빈칸 추론(고난도)", "3단원. 간접 쓰기(순서·삽입·무관문장)", "4단원. 장문 독해 및 어휘"]
    },
    "사회·문화": {
      publishers: ["비상교육", "미래엔", "천재교과서", "지학사", "동아출판"],
      units: ["1단원. 사회·문화 현상의 탐구", "2단원. 개인과 사회 구조", "3단원. 문화와 일상생활", "4단원. 사회 계층과 불평등(도표 분석)"]
    },
    "생활과 윤리": {
      publishers: ["미래엔", "비상교육", "천재교과서", "지학사", "교학사"],
      units: ["1단원. 현대의 삶과 실천 윤리", "2단원. 생명·성·가족 윤리", "3단원. 사회·국가·과학기술 윤리", "4단원. 자연·평화·글로벌 윤리"]
    },
    "정치와 법": {
      publishers: ["미래엔", "비상교육", "천재교과서", "지학사"],
      units: ["1단원. 민주주의와 헌법", "2단원. 민주 국가와 정부·선거제도", "3단원. 개인 생활과 민법·형법", "4단원. 국제 관계와 국제법"]
    },
    "경제": {
      publishers: ["비상교육", "미래엔", "천재교과서", "씨마스"],
      units: ["1단원. 경제생활과 기회비용", "2단원. 시장 수요·공급과 탄력성", "3단원. 국민 경제와 물가·실업", "4단원. 국제 무역과 환율"]
    },
    "한국지리·세계지리": {
      publishers: ["비상교육", "미래엔", "천재교과서", "지학사"],
      units: ["1단원. 지형과 기후 환경", "2단원. 인구·도시와 공간 구조", "3단원. 산업과 자원·지역 지리"]
    },
    "물리학": {
      publishers: ["비상교육", "미래엔", "천재교과서", "동아출판", "지학사"],
      units: ["1단원. 역학과 에너지(운동 법칙·열역학)", "2단원. 물질과 전자기장", "3단원. 파동과 정보 통신·현대 물리"]
    },
    "화학": {
      publishers: ["비상교육", "미래엔", "천재교과서", "동아출판", "지학사"],
      units: ["1단원. 화학의 첫걸음(몰·화학반응식 양적관계)", "2단원. 원자의 세계와 주기율표", "3단원. 화학 결합과 분자의 구조", "4단원. 역동적인 화학 반응(중화적정·산화수)"]
    },
    "생명과학": {
      publishers: ["비상교육", "미래엔", "천재교과서", "동아출판", "지학사"],
      units: ["1단원. 생명과학의 이해와 물질대사", "2단원. 항상성과 몸의 조절(신경·근수축)", "3단원. 유전(세포분열·가계도 분석)", "4단원. 생태계와 상호작용"]
    },
    "지구과학": {
      publishers: ["비상교육", "미래엔", "천재교과서", "동아출판", "지학사"],
      units: ["1단원. 고체 지구(판구조론·퇴적암·지질연대)", "2단원. 대기와 해양의 변화", "3단원. 별과 외계 행성계·우주의 진화"]
    },

    // === 대안학교 ===
    "대안 국어·인문독서": {
      publishers: ["학교 자체교재", "미래엔", "비상교육", "창비"],
      units: ["1단원. 인문 고전 읽기와 비평", "2단원. 에세이와 논증적 글쓰기", "3단원. 문학과 삶의 성찰"]
    },
    "대안 수학(기초·대수)": {
      publishers: ["학교 자체교재", "미래엔", "비상교육", "신사고"],
      units: ["1단원. 수와 식의 원리", "2단원. 방정식과 함수", "3단원. 확률·통계와 실생활 모델링"]
    },
    "대안 영어(실용·독해)": {
      publishers: ["학교 자체교재", "능률(김)", "비상교육", "YBM"],
      units: ["1단원. 주제 파악 및 실용 독해", "2단원. 영어 에세이와 발표", "3단원. 글로벌 이슈 토론"]
    },
    "대안 한국사·통합사회": {
      publishers: ["학교 자체교재", "비상교육", "미래엔", "천재교과서"],
      units: ["1단원. 공동체 역사와 한국 근현대사", "2단원. 인권·생태·민주시민 사회", "3단원. 세계화와 지속가능한 경제"]
    },
    "대안 생태·통합과학": {
      publishers: ["학교 자체교재", "비상교육", "미래엔", "동아출판"],
      units: ["1단원. 생태계와 생물 다양성", "2단원. 물질 변화와 에너지 전환", "3단원. 기후 위기와 지구 시스템"]
    }
  };

  // --------------------------------------------------------------------------
  // 2. 학교급 × 학년별 정확한 편제 과목 매핑 (2022 개정 교육과정 반영)
  // --------------------------------------------------------------------------
  const LEVEL_GRADE_SUBJECTS = {
    elem: {
      name: "초등학교",
      grades: ["1학년", "2학년", "3학년", "4학년", "5학년", "6학년"],
      byGrade: {
        "1학년": ["초등 국어", "초등 수학", "초등 통합교과(바슬즐)"],
        "2학년": ["초등 국어", "초등 수학", "초등 통합교과(바슬즐)"],
        "3학년": ["초등 국어", "초등 수학", "초등 사회", "초등 과학", "초등 영어", "초등 도덕"],
        "4학년": ["초등 국어", "초등 수학", "초등 사회", "초등 과학", "초등 영어", "초등 도덕"],
        "5학년": ["초등 국어", "초등 수학", "초등 사회", "초등 과학", "초등 영어", "초등 도덕", "초등 실과"],
        "6학년": ["초등 국어", "초등 수학", "초등 사회", "초등 과학", "초등 영어", "초등 도덕", "초등 실과"]
      }
    },
    mid: {
      name: "중학교",
      grades: ["1학년", "2학년", "3학년"],
      byGrade: {
        "1학년": ["중등 국어", "중등 수학", "중등 영어", "중등 사회①·②", "중등 과학", "중등 도덕", "중등 정보"],
        "2학년": ["중등 국어", "중등 수학", "중등 영어", "중등 역사①·②", "중등 사회①·②", "중등 과학", "중등 도덕", "중등 정보"],
        "3학년": ["중등 국어", "중등 수학", "중등 영어", "중등 역사①·②", "중등 사회①·②", "중등 과학", "중등 도덕"]
      }
    },
    high: {
      name: "고등학교",
      grades: ["1학년", "2학년", "3학년"],
      byGrade: {
        "1학년": ["공통국어1·2", "공통수학1·2", "공통영어1·2", "한국사1·2", "통합사회1·2", "통합과학1·2", "고등 정보"],
        "2학년": ["문학", "독서와 작문", "대수(구 수학Ⅰ)", "미적분Ⅰ(구 수학Ⅱ)", "확률과 통계", "영어Ⅰ·Ⅱ", "한국사1·2", "사회·문화", "생활과 윤리", "정치와 법", "경제", "한국지리·세계지리", "물리학", "화학", "생명과학", "지구과학"],
        "3학년": ["화법과 언어", "독서와 작문", "문학", "미적분Ⅱ", "확률과 통계", "기하", "영어Ⅰ·Ⅱ", "사회·문화", "생활과 윤리", "정치와 법", "경제", "한국지리·세계지리", "물리학", "화학", "생명과학", "지구과학"]
      }
    },
    alt: {
      name: "대안학교",
      grades: ["초등과정", "중등과정", "고등과정"],
      byGrade: {
        "초등과정": ["대안 국어·인문독서", "대안 수학(기초·대수)", "대안 영어(실용·독해)", "대안 한국사·통합사회", "대안 생태·통합과학"],
        "중등과정": ["대안 국어·인문독서", "대안 수학(기초·대수)", "대안 영어(실용·독해)", "대안 한국사·통합사회", "대안 생태·통합과학"],
        "고등과정": ["대안 국어·인문독서", "대안 수학(기초·대수)", "대안 영어(실용·독해)", "대안 한국사·통합사회", "대안 생태·통합과학", "한국사1·2", "통합사회1·2", "통합과학1·2"]
      }
    }
  };

  // --------------------------------------------------------------------------
  // 3. 전국 주요 학교 샘플 디렉터리 (NEIS API 키 미설정 시 검색 보조 + 직접 입력 지원, 디폴트 강제 없음!)
  // --------------------------------------------------------------------------
  const KNOWN_SCHOOL_DIRECTORY = [
    { code: "7530553", officeCode: "J10", sido: "경기도", sigungu: "고양시 일산동구", level: "high", name: "백석고등학교", homepage: "https://baekseok-h.goegy.kr",
      publishersByGrade: { "1학년": { "공통국어1·2": "미래엔", "공통수학1·2": "미래엔", "공통영어1·2": "능률(김)", "한국사1·2": "비상교육", "통합사회1·2": "비상교육", "통합과학1·2": "비상교육", "고등 정보": "씨마스" } } },
    { code: "7530552", officeCode: "J10", sido: "경기도", sigungu: "고양시 일산동구", level: "high", name: "백마고등학교", homepage: "https://baekma-h.goegy.kr",
      publishersByGrade: { "1학년": { "공통국어1·2": "비상교육", "공통수학1·2": "신사고", "공통영어1·2": "비상교육(홍)", "한국사1·2": "미래엔", "통합사회1·2": "천재교과서", "통합과학1·2": "미래엔" } } },
    { code: "7530558", officeCode: "J10", sido: "경기도", sigungu: "고양시 일산동구", level: "mid", name: "백석중학교", homepage: "https://baekseok-m.goegy.kr",
      publishersByGrade: { "1학년": { "중등 국어": "미래엔", "중등 수학": "비상교육", "중등 영어": "동아출판(윤)", "중등 사회①·②": "비상교육", "중등 과학": "미래엔" } } },
    { code: "7530559", officeCode: "J10", sido: "경기도", sigungu: "고양시 일산동구", level: "elem", name: "백석초등학교", homepage: "https://baekseok-e.goegy.kr",
      publishersByGrade: { "5학년": { "초등 국어": "교육부(국정)", "초등 수학": "비상교육", "초등 사회": "미래엔", "초등 과학": "천재교과서", "초등 영어": "천재교과서" } } },
    { code: "7010057", officeCode: "B10", sido: "서울특별시", sigungu: "강남구", level: "high", name: "경기고등학교", homepage: "https://kyunggi.sen.hs.kr",
      publishersByGrade: { "1학년": { "공통국어1·2": "신사고", "공통수학1·2": "비상교육", "공통영어1·2": "능률(김)", "한국사1·2": "천재교과서", "통합사회1·2": "미래엔", "통합과학1·2": "천재교과서" } } },
    { code: "7010117", officeCode: "B10", sido: "서울특별시", sigungu: "서초구", level: "high", name: "반포고등학교", homepage: "https://banpo.sen.hs.kr",
      publishersByGrade: { "1학년": { "공통국어1·2": "창비", "공통수학1·2": "미래엔", "공통영어1·2": "YBM(박)", "한국사1·2": "해냄에듀", "통합사회1·2": "동아출판", "통합과학1·2": "비상교육" } } },
    { code: "7010536", officeCode: "B10", sido: "서울특별시", sigungu: "마포구", level: "alt", name: "성미산학교", homepage: "https://sungmisan.or.kr",
      publishersByGrade: { "고등과정": { "대안 국어·인문독서": "학교 자체교재", "대안 수학(기초·대수)": "미래엔", "대안 한국사·통합사회": "비상교육" } } },
    { code: "7531100", officeCode: "J10", sido: "경기도", sigungu: "용인시 수지구", level: "alt", name: "이우학교", homepage: "https://yiwoo.or.kr",
      publishersByGrade: { "고등과정": { "대안 국어·인문독서": "학교 자체교재", "대안 수학(기초·대수)": "신사고", "대안 한국사·통합사회": "미래엔" } } },
    { code: "7150088", officeCode: "C10", sido: "부산광역시", sigungu: "해운대구", level: "high", name: "해운대고등학교", homepage: "https://haeundae.hs.kr",
      publishersByGrade: { "1학년": { "공통국어1·2": "비상교육", "공통수학1·2": "신사고", "공통영어1·2": "능률(김)", "한국사1·2": "미래엔", "통합사회1·2": "지학사", "통합과학1·2": "미래엔" } } }
  ];

  // NEIS 시간표 과목명(ITRT_CNTNT) → 정규 과목명 자동 정규화 매퍼
  function normalizeNeisSubjectName(rawName, level) {
    const s = String(rawName || "").replace(/\s+/g, "").toLowerCase();
    if (!s) return null;
    if (level === "high") {
      if (s.includes("통합사회")) return "통합사회1·2";
      if (s.includes("통합과학")) return "통합과학1·2";
      if (s.includes("한국사")) return "한국사1·2";
      if (s.includes("공통국어") || s === "국어") return "공통국어1·2";
      if (s.includes("공통수학") || s === "수학") return "공통수학1·2";
      if (s.includes("공통영어") || s === "영어") return "공통영어1·2";
      if (s.includes("문학")) return "문학";
      if (s.includes("독서")) return "독서와 작문";
      if (s.includes("화법") || s.includes("언어와매체")) return "화법과 언어";
      if (s.includes("대수") || s.includes("수학ⅰ") || s.includes("수학1")) return "대수(구 수학Ⅰ)";
      if (s.includes("미적분ⅱ") || s.includes("미적분2")) return "미적분Ⅱ";
      if (s.includes("미적분") || s.includes("수학ⅱ") || s.includes("수학2")) return "미적분Ⅰ(구 수학Ⅱ)";
      if (s.includes("확률")) return "확률과 통계";
      if (s.includes("기하")) return "기하";
      if (s.includes("영어ⅰ") || s.includes("영어ⅱ") || s.includes("영어독해")) return "영어Ⅰ·Ⅱ";
      if (s.includes("사회문화") || s.includes("사회·문화")) return "사회·문화";
      if (s.includes("생활과윤리")) return "생활과 윤리";
      if (s.includes("정치와법")) return "정치와 법";
      if (s.includes("경제")) return "경제";
      if (s.includes("지리")) return "한국지리·세계지리";
      if (s.includes("물리")) return "물리학";
      if (s.includes("화학")) return "화학";
      if (s.includes("생명과학")) return "생명과학";
      if (s.includes("지구과학")) return "지구과학";
      if (s.includes("정보")) return "고등 정보";
    } else if (level === "mid") {
      if (s.includes("역사")) return "중등 역사①·②";
      if (s.includes("사회")) return "중등 사회①·②";
      if (s.includes("국어")) return "중등 국어";
      if (s.includes("수학")) return "중등 수학";
      if (s.includes("영어")) return "중등 영어";
      if (s.includes("과학")) return "중등 과학";
      if (s.includes("도덕")) return "중등 도덕";
      if (s.includes("정보")) return "중등 정보";
    } else if (level === "elem") {
      if (s.includes("국어")) return "초등 국어";
      if (s.includes("수학")) return "초등 수학";
      if (s.includes("사회")) return "초등 사회";
      if (s.includes("과학")) return "초등 과학";
      if (s.includes("영어")) return "초등 영어";
      if (s.includes("도덕")) return "초등 도덕";
      if (s.includes("실과")) return "초등 실과";
      if (s.includes("바른") || s.includes("슬기") || s.includes("즐거")) return "초등 통합교과(바슬즐)";
    }
    return null;
  }

  function getGradesForLevel(level) {
    return (LEVEL_GRADE_SUBJECTS[level] || LEVEL_GRADE_SUBJECTS.high).grades;
  }

  function getSubjectsForLevelGrade(level, grade, customSchoolCurriculum) {
    const lvObj = LEVEL_GRADE_SUBJECTS[level] || LEVEL_GRADE_SUBJECTS.high;
    const base = lvObj.byGrade[grade] || lvObj.byGrade[lvObj.grades[0]] || [];
    if (customSchoolCurriculum && Array.isArray(customSchoolCurriculum.subjects) && customSchoolCurriculum.subjects.length > 0) {
      return Array.from(new Set([...customSchoolCurriculum.subjects, ...base]));
    }
    return base.slice();
  }

  function getPublishersForSubject(subjectName) {
    return (SUBJECT_CATALOG[subjectName] && SUBJECT_CATALOG[subjectName].publishers) || ["비상교육", "미래엔", "천재교과서", "동아출판", "신사고", "지학사", "학교 자체교재"];
  }

  function getUnitsForSubject(subjectName) {
    return (SUBJECT_CATALOG[subjectName] && SUBJECT_CATALOG[subjectName].units) || ["1단원. 핵심 개념", "2단원. 심화 응용", "3단원. 종합 평가"];
  }

  function getDefaultPublisherMap(level, grade, schoolName, cachedDbMap) {
    const subjects = getSubjectsForLevelGrade(level, grade);
    const key = `${schoolName || ""}__${grade || ""}`;
    const cached = (cachedDbMap && cachedDbMap[key] && cachedDbMap[key].publishers) || {};
    const known = KNOWN_SCHOOL_DIRECTORY.find(s => s.name === schoolName && s.level === level);
    const knownPubs = (known && known.publishersByGrade && known.publishersByGrade[grade]) || {};
    const out = {};
    subjects.forEach(subj => {
      out[subj] = cached[subj] || knownPubs[subj] || getPublishersForSubject(subj)[0];
    });
    return out;
  }

  /**
   * 출판사별 오답 · 시험 유형 비교 분석 엔진 (v09 핵심 요구사항)
   */
  function computePublisherComparison(subjectName, questionBank, examPapers) {
    const pubStats = {};
    const touch = (pub) => {
      const k = pub || "출판사 미지정";
      if (!pubStats[k]) {
        pubStats[k] = {
          publisher: k, questionCount: 0, totalAttempts: 0, totalCorrect: 0,
          objectiveCount: 0, subjectiveCount: 0, hardCount: 0,
          unitWrongMap: {}, examCount: 0
        };
      }
      return pubStats[k];
    };

    (questionBank || []).forEach(q => {
      if (subjectName && subjectName !== "ALL" && q.subject !== subjectName) return;
      const st = touch(q.publisher);
      st.questionCount++;
      st.totalAttempts += Number(q.attempts) || 0;
      st.totalCorrect += Number(q.correctCount) || 0;
      if (q.type === "subjective") st.subjectiveCount++;
      else st.objectiveCount++;
      if (q.difficulty === "상" || q.difficulty === "최상" || q.difficulty === "킬러") st.hardCount++;
      const wrongDelta = Math.max(1, (Number(q.attempts) || 1) - (Number(q.correctCount) || 0));
      st.unitWrongMap[q.unit || "일반 단원"] = (st.unitWrongMap[q.unit || "일반 단원"] || 0) + wrongDelta;
    });

    (examPapers || []).forEach(ex => {
      if (subjectName && subjectName !== "ALL" && ex.subject !== subjectName) return;
      const st = touch(ex.publisher);
      st.examCount++;
    });

    return Object.values(pubStats).map(st => {
      const correctRate = st.totalAttempts > 0 ? Math.round((st.totalCorrect / st.totalAttempts) * 100) : null;
      const wrongRate = correctRate !== null ? (100 - correctRate) : null;
      const subjRatio = st.questionCount > 0 ? Math.round((st.subjectiveCount / st.questionCount) * 100) : 0;
      const hardRatio = st.questionCount > 0 ? Math.round((st.hardCount / st.questionCount) * 100) : 0;
      const topWrongUnit = Object.entries(st.unitWrongMap).sort((a, b) => b[1] - a[1])[0]?.[0] || "집계 중";
      return {
        publisher: st.publisher,
        questionCount: st.questionCount,
        examCount: st.examCount,
        totalAttempts: st.totalAttempts,
        correctRate,
        wrongRate,
        subjectiveRatio: subjRatio,
        hardRatio,
        topWrongUnit
      };
    }).sort((a, b) => b.questionCount - a.questionCount);
  }

  global.SmartNoteCurriculum = {
    SUBJECT_CATALOG,
    LEVEL_GRADE_SUBJECTS,
    KNOWN_SCHOOL_DIRECTORY,
    normalizeNeisSubjectName,
    getGradesForLevel,
    getSubjectsForLevelGrade,
    getPublishersForSubject,
    getUnitsForSubject,
    getDefaultPublisherMap,
    computePublisherComparison
  };
})(window);
