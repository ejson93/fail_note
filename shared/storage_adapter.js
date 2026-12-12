/**
 * ============================================================================
 * 스마트 오답노트 AI — 교체형 StorageAdapter 표준 모듈 (v09 Pilot)
 * ============================================================================
 * [저장소 및 상호 기여 정책]
 *  - 중앙 Google Drive 저장 계정: 운영자 계정 ejson93@gmail.com (학생 드라이브 아님!)
 *  - 약관 동의(driveStorageConsent=true) 회원만 ejson93@gmail.com 서버 폴더에 등록/백업
 *  - 본인 오답 & 본인 오답 쌍둥이: 서버/드라이브 비연동(로컬)에서도 자유 이용 가능
 *  - 다른 학생 오답 추천 / 학교 족보 / 시험지 예상성적 / 시험 예측:
 *      ① ejson93@gmail.com 저장 약관 동의 필수
 *      ② 본인 오답 1건 이상 등록 AND 시험지 1건 이상 등록(기여) 필수!
 * ============================================================================
 */
(function (global) {
  "use strict";

  const OWNER_GOOGLE_ACCOUNT = "ejson93@gmail.com";
  // [여기에 Google Apps Script 웹앱 배포 URL(/exec)을 입력합니다]
  // GitHub Pages 배포 시 학생·관리자 앱이 이 주소로 자동 연결됩니다.
  const DEFAULT_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbytZJlXIeiZniKauoOXweeNy2ZT06iTLPE_0wSrBkVWRCWIZUWHLmXDS8wfL8RRLyMI/exec";

  const KEYS = {
    REGISTRY: "smart_fail_pilot_registry_v09",
    MEMBER_PREFIX: "smart_fail_pilot_member_v09_",
    BANK: "smart_fail_pilot_qbank_v09",
    EXAMS: "smart_fail_pilot_exams_v09",
    SUMMARIES: "smart_fail_pilot_summaries_v09",
    PAYMENTS: "smart_fail_pilot_payments_v09",
    ERRORS: "smart_fail_pilot_errors_v09",
    CURRICULA: "smart_fail_pilot_curricula_v09",
    CHANNEL: "smart_fail_pilot_sync_v09"
  };

  const memoryFallback = {};
  const safeStore = {
    get(k) {
      try { return global.localStorage.getItem(k) ?? memoryFallback[k] ?? null; }
      catch (e) { return memoryFallback[k] ?? null; }
    },
    set(k, v) {
      memoryFallback[k] = v;
      try { global.localStorage.setItem(k, v); } catch (e) {}
    }
  };

  function readLocal(key, fallback) {
    const raw = safeStore.get(key);
    if (!raw) return typeof fallback === "function" ? fallback() : JSON.parse(JSON.stringify(fallback));
    try { return JSON.parse(raw); } catch (e) { return typeof fallback === "function" ? fallback() : JSON.parse(JSON.stringify(fallback)); }
  }
  function writeLocal(key, obj) { safeStore.set(key, JSON.stringify(obj)); }

  // 다른 학생(익명 코호트) 문제은행 시드 — 통합사회1·2 포함 + 출판사(publisher)별 비교 데이터 완비!
  const SEED_PEER_QUESTION_BANK = [
    {
      id: "QB-SOC-001", authorMemberId: "MEM-PEER-201", subject: "통합사회1·2", grade: "1학년", publisher: "비상교육",
      unit: "3단원. 인권 보장과 헌법·사회 정의와 불평등", difficulty: "상", type: "objective",
      source: "peer_wrong_note", schoolName: "익명 고등학교 A",
      question: "[통합사회·비상교육 유형] 롤스(J. Rawls)의 정의론에서 '무지의 베일'을 가정한 원초적 입장에서 합의되는 분배 정의 원칙으로 옳은 것은?\n① 능력과 업적에 따른 절대적 차등 분배 ② 최소 수혜자에게 최대 이익이 보장되는 차등의 원칙 ③ 사유 재산권의 완전한 폐지 ④ 국가 개입 없는 자유방임 시장 질서 ⑤ 다수결에 의한 소수자 권리 제한",
      answer: "②", solution: "✅ 정답 ②: 롤스는 기본적 자유의 평등(제1원칙)과 기회 균등 및 최소 수혜자 우선 배려인 '차등의 원칙'(제2원칙)을 제시했습니다.",
      attempts: 156, correctCount: 74
    },
    {
      id: "QB-SOC-002", authorMemberId: "MEM-PEER-202", subject: "통합사회1·2", grade: "1학년", publisher: "미래엔",
      unit: "4단원. 시장 경제와 금융·국제 무역", difficulty: "최상", type: "subjective",
      source: "peer_wrong_note", schoolName: "익명 고등학교 B",
      question: "[통합사회·미래엔 서술형] 어떤 선택을 함으로써 포기하게 되는 대안들 중 가장 가치가 큰 것의 가치를 뜻하는 경제학 핵심 용어(4글자)를 쓰시오.",
      answer: "기회비용", solution: "✅ 정답: 기회비용 (명시적 비용 + 암묵적 비용으로 구성되며, 합리적 선택의 핵심 기준입니다.)",
      attempts: 134, correctCount: 51
    },
    {
      id: "QB-SOC-003", authorMemberId: "MEM-PEER-203", subject: "통합사회1·2", grade: "1학년", publisher: "천재교과서",
      unit: "2단원. 자연환경과 인간·생활 공간의 변화", difficulty: "중", type: "objective",
      source: "peer_wrong_note", schoolName: "익명 고등학교 C",
      question: "[통합사회·천재교과서 유형] 쾨펜의 기후 구분에서 연중 강수량이 고르고 여름철 서늘하며 편서풍과 난류의 영향을 크게 받는 기후 지역은?\n① 사바나 기후 ② 서안 해양성 기후 ③ 지중해성 기후 ④ 툰드라 기후 ⑤ 사막 기후",
      answer: "②", solution: "✅ 정답 ②: 서안 해양성 기후(Cfb)는 편서풍과 난류(북대서양 해류 등) 영향으로 연교차가 작고 강수량이 고릅니다.",
      attempts: 112, correctCount: 78
    },
    {
      id: "QB-HIS-001", authorMemberId: "MEM-PEER-101", subject: "한국사1·2", grade: "1학년", publisher: "비상교육",
      unit: "3단원. 일제 식민지 지배와 민족 운동의 전개", difficulty: "중", type: "objective",
      source: "peer_wrong_note", schoolName: "익명 고등학교 A",
      question: "[한국사·비상교육] 1938년 국가 총동원법 제정 이후 일제가 실시한 인적·물적 수탈 정책으로 옳은 것은?\n① 회사령(허가제) 공포 ② 토지 조사 사업 실시 ③ 지원병제·징병제 및 공출제 시행 ④ 치안 유지법 최초 제정 ⑤ 산미 증식 계획 최초 착수",
      answer: "③", solution: "✅ 정답 ③: 1938년 국가 총동원법 이후 지원병제(1938), 국민징용령(1939), 징병제(1944) 및 공출이 본격화되었습니다.",
      attempts: 142, correctCount: 98
    },
    {
      id: "QB-HIS-002", authorMemberId: "MEM-PEER-102", subject: "한국사1·2", grade: "1학년", publisher: "미래엔",
      unit: "3단원. 일제 식민지 지배와 민족 운동의 전개", difficulty: "상", type: "subjective",
      source: "peer_wrong_note", schoolName: "익명 고등학교 B",
      question: "[한국사·미래엔 서술형] 1927년 비타협적 민족주의와 사회주의 세력이 연대하여 창립하고, 광주 학생 항일 운동에 진상 조사단을 파견한 민족 유일당 단체의 이름을 쓰시오.",
      answer: "신간회", solution: "✅ 정답: 신간회",
      attempts: 118, correctCount: 41
    },
    {
      id: "QB-MATH-001", authorMemberId: "MEM-PEER-104", subject: "공통수학1·2", grade: "1학년", publisher: "미래엔",
      unit: "1단원. 다항식(나머지정리·인수분해)", difficulty: "중", type: "subjective",
      source: "peer_wrong_note", schoolName: "익명 고등학교 A",
      question: "[공통수학·미래엔] 다항식 P(x) = x³ - 2x² + ax + 4 를 (x - 2)로 나누었을 때의 나머지가 10일 때, 상수 a의 값을 구하시오.",
      answer: "3", solution: "✅ 정답: 3 (P(2) = 8 - 8 + 2a + 4 = 10 → a = 3)",
      attempts: 210, correctCount: 147
    },
    {
      id: "QB-MATH-002", authorMemberId: "MEM-PEER-105", subject: "공통수학1·2", grade: "1학년", publisher: "신사고",
      unit: "2단원. 복소수와 이차방정식·이차함수", difficulty: "상", type: "objective",
      source: "textbook_variant", textbookRef: "쎈 공통수학1 유형 변형", schoolName: "익명 고등학교 B",
      question: "[공통수학·신사고] 이차방정식 x² - (k+1)x + k² = 0 이 실근을 갖도록 하는 실수 k의 최댓값은?\n① -1/3 ② 1/3 ③ 1 ④ 3/2 ⑤ 2",
      answer: "③", solution: "✅ 정답 ③: 판별식 D = (k+1)² - 4k² ≥ 0 → -1/3 ≤ k ≤ 1",
      attempts: 164, correctCount: 54
    },
    {
      id: "QB-ENG-001", authorMemberId: "MEM-PEER-106", subject: "공통영어1·2", grade: "1학년", publisher: "능률(김)",
      unit: "2단원. 빈칸 추론 및 논리 연결", difficulty: "상", type: "objective",
      source: "textbook_variant", textbookRef: "수능특강 영어 변형", schoolName: "익명 고등학교 A",
      question: "[공통영어·능률(김)] Cognitive flexibility does not mean abandoning one's core principles; rather, it requires ________ when newly verified evidence contradicts an earlier assumption.\n① ignoring anomalies ② recalibrating one's framework ③ memorizing past habits ④ resisting peer review ⑤ avoiding collaboration",
      answer: "②", solution: "✅ 정답 ②: recalibrating one's framework",
      attempts: 96, correctCount: 38
    },
    {
      id: "QB-SCI-001", authorMemberId: "MEM-PEER-107", subject: "통합과학1·2", grade: "1학년", publisher: "비상교육",
      unit: "3단원. 변화와 다양성(산화환원·산염기·지질시대)", difficulty: "중", type: "objective",
      source: "peer_wrong_note", schoolName: "익명 고등학교 A",
      question: "[통합과학·비상교육] 묽은 염산(HCl)에 아연(Zn) 조각을 넣었을 때 일어나는 산화·환원 반응에 대한 설명으로 옳은 것은?\n① 아연은 환원된다 ② 수소 이온(H⁺)이 전자를 얻어 수소 기체가 발생한다 ③ 염화 이온이 산화된다 ④ pH가 감소한다 ⑤ 기체가 발생하지 않는다",
      answer: "②", solution: "✅ 정답 ②: Zn은 산화, H⁺는 환원되어 H₂ 기체가 발생합니다.",
      attempts: 128, correctCount: 84
    }
  ];

  const SEED_EXAM_PAPERS = [
    {
      id: "EXAM-2026-SOC-MID1",
      schoolName: "익명 고등학교 A", grade: "1학년", subject: "통합사회1·2", publisher: "비상교육",
      examTitle: "2026 1학기 중간고사 통합사회 기출",
      uploaderMemberId: "MEM-PEER-SEED",
      uploadedAt: "2026-10-15T09:00:00.000Z", verified: true, docUrl: "",
      questions: [
        {
          id: "EXAM-2026-SOC-MID1-Q1", unit: "3단원. 인권 보장과 헌법·사회 정의와 불평등", difficulty: "중", points: 4, type: "objective",
          question: "[통합사회 기출 1번] 헌법상 기본권 중 국가 권력의 부당한 간섭을 받지 않을 권리로 '소극적·방어적 권리'의 성격을 갖는 것은?\n① 자유권 ② 참정권 ③ 사회권 ④ 청구권 ⑤ 평등권",
          answer: "①", solution: "✅ 정답 ①: 자유권은 국가 권력의 침해를 배제하는 방어적·소극적 성격의 기본권입니다.",
          attempts: 110, correctCount: 79
        },
        {
          id: "EXAM-2026-SOC-MID1-Q2", unit: "4단원. 시장 경제와 금융·국제 무역", difficulty: "상", points: 6, type: "subjective",
          question: "[통합사회 서술형 2번] 한 재화를 생산하는 데 드는 기회비용이 다른 나라보다 작아 그 재화 생산에 특화하여 무역하면 상호 이익이 발생한다는 이론(4글자)을 쓰시오.",
          answer: "비교우위|비교우위론", solution: "✅ 정답: 비교우위 (리카도의 비교우위론)",
          attempts: 110, correctCount: 44
        }
      ]
    }
  ];

  // 핵심 요약 + 심화 요약 시드 (통합사회1·2 + 한국사1·2 + 공통수학1·2 — 특정 학교 디폴트 제거!)
  const SEED_UNIT_SUMMARIES = [
    {
      id: "SUM-COMMON-SOC-U3",
      schoolName: "공통", grade: "1학년", subject: "통합사회1·2", publisher: "비상교육",
      unit: "3단원. 인권 보장과 헌법·사회 정의와 불평등",
      updatedAt: "2026-12-12", docUrl: "", verified: true,
      coreSummary: "📌 [핵심 요약 · A4 반페이지 압축본 — 통합사회1·2]\n• 기본권 5유형: 자유권(소극·방어적) / 평등권(본질적) / 참정권(능동적) / 사회권(적극적·인간다운 생활) / 청구권(수단적 권리)\n• 정의관 핵심 비교: 아리스토텔레스(비례적 평등) vs 롤스(무지의 베일·차등의 원칙) vs 노직(소유 권리론·최소 국가) vs 왈처(복합 평등)",
      schoolFocus: "• 기본권 제한의 한계(헌법 제37조 제2항: 국가안전보장·질서유지·공공복리, 법률로써 제한, 본질적 내용 침해 금지)가 내신 서술형 1순위!\n• 롤스(재분배 찬성) vs 노직(정당한 취득·이전 강조, 강제 재분배 반대) 사상가 대조 문제 필수.",
      suneung5yr: "• [최근 5년 수능·평가원 통합사회/사탐 최빈출]\n• 롤스의 차등의 원칙: '최소 수혜자의 이익 극대화' 조건을 '절대적 평등'으로 바꿔 출제하는 함정 5년 연속 출제.\n• 근로기준법·청소년 근로 보호 기준(최저임금, 1일 7시간/1주 35시간 원칙) 자료형 빈출.",
      school5yr: "• [전국 고1 최근 5년 내신 빈출 TOP 3]\n1) 자유권(소극적) vs 사회권(적극적) 기본권 성격 비교 — 95% 학교 출제\n2) 롤스 vs 노직 vs 왈처 분배 정의 기준(능력·업적·필요) 매칭 — 90% 출제\n3) 위헌법률심판(법원 제청) vs 헌법소원심판(국민 직접 청구) 구분 — 85% 출제",
      tableHeaders: ["사상가", "정의 핵심 원리", "국가 역할", "단골 함정 선지"],
      tableRows: [
        ["롤스", "평등한 자유 + 기회균등 + 차등의 원칙", "적극적 재분배 허용", "모든 불평등을 절대 금지한다(X)"],
        ["노직", "취득·이전·교정의 절차적 정의", "최소 국가(재분배 반대)", "결과적 평등을 위해 과세 찬성(X)"],
        ["왈처", "영역별 고유 기준 적용(복합 평등)", "전제(지배) 방지", "단일 기준으로 모든 가치 분배(X)"]
      ],
      oxTraps: [
        { q: "롤스의 차등의 원칙에 따르면 사회·경제적 불평등은 어떠한 경우에도 허용될 수 없다.", a: "X", why: "최소 수혜자에게 최대의 이익이 되고 공정한 기회 균등이 보장된다면 불평등도 정당화됩니다." },
        { q: "청구권은 다른 기본권이 침해되었을 때 구제받기 위한 수단적 성격의 권리이다.", a: "O", why: "재판청구권·청원권·국가배상청구권 등이 대표적입니다." }
      ],
      essayKeywords: "자유권(소극적), 사회권(적극적), 헌법 제37조 제2항(과잉금지·본질적 내용 침해금지), 무지의 베일, 차등의 원칙, 최소 국가, 복합 평등"
    },
    {
      id: "SUM-COMMON-HIS-U3",
      schoolName: "공통", grade: "1학년", subject: "한국사1·2", publisher: "비상교육",
      unit: "3단원. 일제 식민지 지배와 민족 운동의 전개",
      updatedAt: "2026-12-12", docUrl: "", verified: true,
      coreSummary: "📌 [핵심 요약 · A4 반페이지 압축본 — 한국사1·2]\n• 1910 무단통치(헌병경찰·태형령·회사령 허가제·토지조사사업) → 1920 문화통치(보통경찰 증원 기만·회사령 폐지·산미증식계획·치안유지법) → 1930~40 민족말살(황국신민서사·국가총동원법 1938·징병·공출)\n• 민족운동 흐름: 3·1운동(1919) → 대한민국 임시정부(연통제·국민대표회의 1923·한인애국단 1931·한국광복군 1940) / 국내: 6·10만세(1926) → 신간회(1927) → 광주학생항일운동(1929)",
      schoolFocus: "• 시기별 통치 법령과 경제 수탈의 '시점 교차 함정' 구분 및 회사령(1910 허가제 → 1920 신고제 폐지) 변화 필수.",
      suneung5yr: "• 신간회(1927, 정우회 선언, 광주학생항일운동 지원) 최근 5년 중 4회 출제. 의열단 vs 한인애국단 구분 필수.",
      school5yr: "• 문화 통치의 기만성(경찰 수 3배 증가), 1938 국가 총동원법 vs 1920 산미증식계획 비교, 6·10→신간회→광주학생 순서 배열.",
      tableHeaders: ["통치 시기", "정치·치안", "경제 수탈", "단골 함정"],
      tableRows: [
        ["1910 무단", "헌병경찰·태형령", "토지조사·회사령(허가제)", "보통경찰과 혼동"],
        ["1920 문화", "보통경찰 증원·치안유지법", "회사령 폐지·산미증식", "회사령 신설로 오답 유도"],
        ["1930~40 말살", "황국신민서사·신사참배", "국가총동원법(1938)·공출", "토지조사와 섞어 출제"]
      ],
      oxTraps: [
        { q: "문화 통치기(1920년대)에 회사령이 허가제로 새롭게 제정되었다.", a: "X", why: "1910년 허가제 제정 → 1920년 폐지(신고제 전환)되었습니다." },
        { q: "신간회는 1929년 광주 학생 항일 운동에 진상 조사단을 파견하였다.", a: "O", why: "신간회의 대표적인 대중 운동 지원 활동입니다." }
      ],
      essayKeywords: "무단통치, 문화통치(기만성), 민족말살(국가총동원법), 신간회, 한국광복군"
    },
    {
      id: "SUM-COMMON-MATH-U1",
      schoolName: "공통", grade: "1학년", subject: "공통수학1·2", publisher: "미래엔",
      unit: "1단원. 다항식(나머지정리·인수분해)",
      updatedAt: "2026-12-12", docUrl: "", verified: true,
      coreSummary: "📌 [핵심 요약 · A4 반페이지 압축본 — 공통수학1·2]\n• 항등식 풀이: 수치대입법 + 계수비교법\n• 나머지정리: P(x)÷(x-α) 나머지 = P(α) / 인수정리: P(α)=0 ⇔ (x-α) 인수\n• 삼차식 (x-α)²(x-β) 나머지: R(x) = a(x-α)² + bx + c 변형으로 즉시 해결!",
      schoolFocus: "• 나머지 차수 조건(deg R < deg B) 누락 및 조립제법 몫 보정(÷a) 누락이 서술형 최다 감점 포인트.",
      suneung5yr: "• 인수정리는 고2·고3 다항함수 추론의 핵심 도구로 매년 수능 연계 출제.",
      school5yr: "• (x-a)²(x-b) 삼차식 나머지 구하기, xP(x) 몫·나머지 변환, 복이차식 인수분해 빈출.",
      tableHeaders: ["유형", "핵심 전략", "감점 주의"],
      tableRows: [
        ["일차식 나눗셈", "R=P(b/a), 몫 Q(x)/a 보정", "ax-b 조립제법 몫 보정 누락"],
        ["삼차식 나눗셈", "R(x)=a(x-α)²+(이차 나머지)", "미지수 3개 연립으로 시간 초과"]
      ],
      oxTraps: [{ q: "다항식 P(x)를 이차식으로 나눈 나머지는 항상 일차식이다.", a: "X", why: "일차 '이하'의 다항식(상수·0 포함)입니다." }],
      essayKeywords: "항등식, 나머지정리, 인수정리, 조립제법 몫 보정"
    }
  ];

  function enrichQuestionStats(q) {
    const attempts = Math.max(0, Number(q.attempts) || 0);
    const correctCount = Math.max(0, Number(q.correctCount) || 0);
    const correctRate = attempts > 0 ? Math.round((correctCount / attempts) * 100) : null;
    const topPercentIfCorrect = correctRate !== null ? Math.max(1, Math.min(99, correctRate)) : null;
    return Object.assign({}, q, { attempts, correctCount, correctRate, topPercentIfCorrect });
  }

  function computeEntitlement(member, nowIso) {
    if (!member) return { tier: "free", daysLeft: 0, canUsePremium: false, label: "미인증" };
    const now = nowIso ? new Date(nowIso) : new Date();
    const paidUntil = member.paidUntil ? new Date(member.paidUntil) : null;
    const trialEnd = member.trialEndAt ? new Date(member.trialEndAt) : null;
    if (member.planTier === "paid" && paidUntil && paidUntil.getTime() > now.getTime()) {
      const daysLeft = Math.ceil((paidUntil.getTime() - now.getTime()) / 86400000);
      return { tier: "paid", daysLeft, canUsePremium: true, label: `💎 유료 회원 (D-${daysLeft})` };
    }
    if (trialEnd && trialEnd.getTime() > now.getTime()) {
      const daysLeft = Math.ceil((trialEnd.getTime() - now.getTime()) / 86400000);
      return { tier: "trial", daysLeft, canUsePremium: true, label: `🎁 무료 맛보기 (D-${daysLeft})` };
    }
    return { tier: "free", daysLeft: 0, canUsePremium: false, label: "🆓 무료 (본인 오답·쌍둥이 개방)" };
  }

  /**
   * 상호 기여 정책(Give-to-Get) 판정:
   * - 본인 오답 & 본인 오답 기반 쌍둥이: 드라이브 비연동/미기여 상태에서도 자유 이용 가능
   * - 다른 학생 오답 추천 / 학교 족보 / 시험지 예상성적 / 시험 예측:
   *     ① 운영자 계정(ejson93@gmail.com) 저장 약관 동의 필수
   *     ② 본인 오답 1건 이상 등록 AND 시험지 1건 이상 등록 필수!
   */
  function computeContributionGate(memberSession, memberData, allExams) {
    const consentOk = Boolean(memberSession && memberSession.driveStorageConsent);
    const notesCount = Math.max(
      Number(memberSession?.contributedNotesCount) || 0,
      Array.isArray(memberData?.notes) ? memberData.notes.length : 0
    );
    const myExams = (allExams || []).filter(ex => ex.uploaderMemberId === memberSession?.memberId).length;
    const examsCount = Math.max(Number(memberSession?.contributedExamsCount) || 0, myExams);
    return {
      consentOk,
      notesCount,
      examsCount,
      unlocked: consentOk && notesCount >= 1 && examsCount >= 1,
      missingReasons: [
        !consentOk ? `운영자 드라이브(${OWNER_GOOGLE_ACCOUNT}) 저장 약관 동의` : "",
        notesCount < 1 ? "본인 오답 1건 이상 등록" : "",
        examsCount < 1 ? "본인 시험지 1건 이상 등록" : ""
      ].filter(Boolean)
    };
  }

  function estimateGradeFromScore(score) {
    if (score >= 96) return { grade: 1, percentile: "상위 4% 이내", comment: "최상위 1등급 안정권입니다!" };
    if (score >= 89) return { grade: 2, percentile: "상위 11% 이내", comment: "2등급 상위권! 서술형·킬러 1~2문항 보완 시 1등급 진입" };
    if (score >= 77) return { grade: 3, percentile: "상위 23% 이내", comment: "3등급권. 취약 단원 오답 집중 복습이 필요합니다." };
    if (score >= 60) return { grade: 4, percentile: "상위 40% 이내", comment: "4등급권. 기출 빈출 개념과 쌍둥이 반복 훈련 권장" };
    if (score >= 45) return { grade: 5, percentile: "상위 60% 이내", comment: "5등급권. 핵심·심화 단원 요약 정독 후 기본 문항부터 정복하세요." };
    return { grade: 6, percentile: "상위 60% 초과", comment: "핵심 요약 + 기본(하)/핵심(중) 쌍둥이 집중 풀이 필요" };
  }

  async function sha256Hex(str) {
    try {
      if (global.crypto && global.crypto.subtle) {
        const buf = await global.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
      }
    } catch (e) {}
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return "fnv_" + (h >>> 0).toString(16);
  }

  // 모든 스마트폰 고화질 사진(5~10MB)을 1280px 이하 JPEG로 자동 압축
  function compressImageDataUrl(dataUrl, maxDim = 1280, quality = 0.82) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        try { resolve(canvas.toDataURL("image/jpeg", quality)); }
        catch (e) { resolve(dataUrl); }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  class UnifiedStorageAdapter {
    constructor(config) {
      this.mode = (config && config.mode) || "google_docs_apps_script";
      this.serverUrl = (config && config.serverUrl) || DEFAULT_APPS_SCRIPT_URL;
      this.apiBaseUrl = (config && config.apiBaseUrl) || "";
      this.authToken = (config && config.authToken) || "";
      this.channel = null;
      try { this.channel = new BroadcastChannel(KEYS.CHANNEL); } catch (e) {}
      this._ensureSeeds();
    }

    configure(cfg) {
      if (cfg.mode) this.mode = cfg.mode;
      if (typeof cfg.serverUrl === "string") this.serverUrl = cfg.serverUrl.trim();
      if (typeof cfg.apiBaseUrl === "string") this.apiBaseUrl = cfg.apiBaseUrl.trim();
      if (typeof cfg.authToken === "string") this.authToken = cfg.authToken.trim();
    }

    _ensureSeeds() {
      if (!safeStore.get(KEYS.BANK)) writeLocal(KEYS.BANK, SEED_PEER_QUESTION_BANK);
      if (!safeStore.get(KEYS.EXAMS)) writeLocal(KEYS.EXAMS, SEED_EXAM_PAPERS);
      if (!safeStore.get(KEYS.SUMMARIES)) writeLocal(KEYS.SUMMARIES, SEED_UNIT_SUMMARIES);
      if (!safeStore.get(KEYS.PAYMENTS)) writeLocal(KEYS.PAYMENTS, []);
      if (!safeStore.get(KEYS.ERRORS)) writeLocal(KEYS.ERRORS, []);
      if (!safeStore.get(KEYS.CURRICULA)) writeLocal(KEYS.CURRICULA, {});
    }

    _broadcast(type, payload) {
      if (this.channel) { try { this.channel.postMessage({ type, payload, ts: Date.now() }); } catch (e) {} }
    }

    async _remoteGet(action, params) {
      if (this.mode === "cloud_rest_api" && this.apiBaseUrl) {
        const qs = new URLSearchParams(params || {}).toString();
        const res = await fetch(`${this.apiBaseUrl}/api/v1/${action}${qs ? "?" + qs : ""}`, {
          headers: this.authToken ? { Authorization: `Bearer ${this.authToken}` } : {}
        });
        return res.ok ? res.json() : null;
      }
      if (!this.serverUrl || !this.serverUrl.startsWith("https://")) return null;
      try {
        const sep = this.serverUrl.includes("?") ? "&" : "?";
        const qs = new URLSearchParams(Object.assign({ action, _t: Date.now() }, params || {})).toString();
        const res = await fetch(`${this.serverUrl}${sep}${qs}`, { redirect: "follow" });
        if (!res.ok) return null;
        const txt = await res.text();
        if (txt.trim().startsWith("<")) return { ok: false, authWall: true };
        return JSON.parse(txt);
      } catch (e) { return null; }
    }

    async _remotePost(action, body) {
      if (this.mode === "cloud_rest_api" && this.apiBaseUrl) {
        const res = await fetch(`${this.apiBaseUrl}/api/v1/${action}`, {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, this.authToken ? { Authorization: `Bearer ${this.authToken}` } : {}),
          body: JSON.stringify(body || {})
        });
        return res.ok ? res.json() : null;
      }
      if (!this.serverUrl || !this.serverUrl.startsWith("https://")) return null;
      try {
        const res = await fetch(this.serverUrl, {
          method: "POST", redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(Object.assign({ action }, body || {}))
        });
        if (!res.ok) return null;
        const txt = await res.text();
        if (txt.trim().startsWith("<")) return { ok: false, authWall: true };
        return JSON.parse(txt);
      } catch (e) { return null; }
    }

    getLocalRegistry() {
      return readLocal(KEYS.REGISTRY, {
        adminConfig: {
          ownerGoogleAccount: OWNER_GOOGLE_ACCOUNT,
          masterFolderName: "SmartNote_Master_DB",
          adapterMode: "google_docs_apps_script",
          syncServerUrl: DEFAULT_APPS_SCRIPT_URL,
          cloudApiBaseUrl: "",
          bankAccountInfo: "카카오뱅크 3333-00-0000000 (예금주: 스마트오답노트)",
          monthlyFee: 9900
        },
        inviteCodes: ["INV-2026-PILOT"],
        members: [],
        deletedIds: [],
        docsLinks: {}
      });
    }

    async saveRegistry(reg, pushRemote = true) {
      writeLocal(KEYS.REGISTRY, reg);
      this._broadcast("REGISTRY_UPDATED", reg);
      if (pushRemote) return await this._remotePost("saveRegistry", { registry: reg });
      return { ok: true, localOnly: true };
    }

    _memberTimestampMs(m) {
      if (!m) return 0;
      const t = Date.parse(m.updatedAt || m.createdAtIso || m.approvedAt || m.joinedAt || "");
      return Number.isFinite(t) ? t : 0;
    }

    _mergeMemberRecord(localM, remoteM) {
      if (!localM) return Object.assign({}, remoteM);
      if (!remoteM) return Object.assign({}, localM);
      const localTs = this._memberTimestampMs(localM);
      const remoteTs = this._memberTimestampMs(remoteM);
      // 로컬에서 방금 승인/변경한 상태가 이전 폴링 응답("pending")으로 되돌아가는 레이스 방지
      if (localTs > remoteTs) return Object.assign({}, remoteM, localM);
      if (localM.status !== "pending" && remoteM.status === "pending" && localTs >= remoteTs) {
        return Object.assign({}, remoteM, localM);
      }
      return Object.assign({}, localM, remoteM);
    }

    upsertLocalRegistryMember(member, isDeleted = false) {
      if (!member || !member.memberId) return;
      const localReg = this.getLocalRegistry();
      localReg.members = localReg.members || [];
      localReg.deletedIds = localReg.deletedIds || [];
      if (isDeleted) {
        localReg.members = localReg.members.filter(m => m.memberId !== member.memberId);
        if (!localReg.deletedIds.includes(member.memberId)) localReg.deletedIds.push(member.memberId);
      } else {
        localReg.deletedIds = localReg.deletedIds.filter(id => id !== member.memberId);
        const idx = localReg.members.findIndex(m => m.memberId === member.memberId);
        if (idx >= 0) localReg.members[idx] = Object.assign({}, localReg.members[idx], member);
        else localReg.members.unshift(member);
      }
      writeLocal(KEYS.REGISTRY, localReg);
    }

    async pullRemoteRegistry(guardFn) {
      const data = await this._remoteGet("getRegistry");
      if (!data || data.authWall) return data;
      if (typeof guardFn === "function" && guardFn() === false) return { ok: true, skippedStale: true };
      if (Array.isArray(data.members)) {
        const localReg = this.getLocalRegistry();
        data.members.forEach(rm => {
          const idx = localReg.members.findIndex(m => m.memberId === rm.memberId);
          if (idx >= 0) localReg.members[idx] = this._mergeMemberRecord(localReg.members[idx], rm);
          else if (!(localReg.deletedIds || []).includes(rm.memberId)) localReg.members.unshift(rm);
        });
        if (data.docsLinks) localReg.docsLinks = data.docsLinks;
        writeLocal(KEYS.REGISTRY, localReg);
      }
      if (Array.isArray(data.payments) && data.payments.length > 0) writeLocal(KEYS.PAYMENTS, data.payments);
      if (Array.isArray(data.questionBank) && data.questionBank.length > 0) writeLocal(KEYS.BANK, data.questionBank);
      if (Array.isArray(data.examPapers) && data.examPapers.length > 0) writeLocal(KEYS.EXAMS, data.examPapers);
      if (Array.isArray(data.unitSummaries) && data.unitSummaries.length > 0) writeLocal(KEYS.SUMMARIES, data.unitSummaries);
      if (Array.isArray(data.errorReports) && data.errorReports.length > 0) writeLocal(KEYS.ERRORS, data.errorReports);
      if (data.schoolCurricula && typeof data.schoolCurricula === "object") writeLocal(KEYS.CURRICULA, data.schoolCurricula);
      if (data.memberFolders) {
        Object.keys(data.memberFolders).forEach(mid => writeLocal(KEYS.MEMBER_PREFIX + mid, data.memberFolders[mid]));
      }
      return data;
    }

    async requestAccess(member) {
      const reg = this.getLocalRegistry();
      const nowIso = new Date().toISOString();
      const invited = member.inviteCode && (reg.inviteCodes || []).includes(member.inviteCode);
      const trialEnd = new Date(Date.now() + 30 * 86400000).toISOString();
      const fullMember = Object.assign({}, member, {
        ownerDriveAccount: OWNER_GOOGLE_ACCOUNT,
        driveStorageConsent: Boolean(member.driveStorageConsent),
        contributedNotesCount: 0,
        contributedExamsCount: 0,
        status: invited ? "active" : "pending",
        joinedAt: nowIso.slice(0, 10),
        createdAtIso: nowIso,
        updatedAt: nowIso,
        planTier: invited ? "trial" : "pending",
        trialStartAt: invited ? nowIso : "",
        trialEndAt: invited ? trialEnd : "",
        paidUntil: ""
      });
      reg.members = (reg.members || []).filter(m => m.memberId !== fullMember.memberId);
      reg.members.unshift(fullMember);
      writeLocal(KEYS.REGISTRY, reg);
      this._broadcast("USER_ACCESS_REQUEST", fullMember);
      // 약관 동의한 경우에만 ejson93@gmail.com 서버 전송!
      let remote = null;
      if (fullMember.driveStorageConsent) {
        remote = await this._remotePost("requestAccess", { member: fullMember });
        if (remote && remote.ok && remote.member) this.upsertLocalRegistryMember(remote.member, false);
      }
      return { localMember: fullMember, remote };
    }

    async checkMemberStatus(memberId) {
      const hasRemote = Boolean(
        (this.mode === "cloud_rest_api" && this.apiBaseUrl) ||
        (this.serverUrl && this.serverUrl.startsWith("https://"))
      );
      if (hasRemote) {
        const remote = await this._remoteGet("getStatus", { memberId });
        if (remote && remote.ok) {
          if (remote.status === "deleted") this.upsertLocalRegistryMember({ memberId }, true);
          else if (remote.member) this.upsertLocalRegistryMember(remote.member, false);
          return Object.assign({ source: "remote" }, remote);
        }
        // 원격 서버가 설정되어 있을 때 일시적 네트워크 오류로 로컬의 낡은 pending 상태로 되돌아가면 안 됨!
        return {
          ok: false,
          offline: true,
          authWall: Boolean(remote && remote.authWall),
          source: "remote_error"
        };
      }
      const reg = this.getLocalRegistry();
      if ((reg.deletedIds || []).includes(memberId)) return { ok: true, status: "deleted", source: "local" };
      const found = (reg.members || []).find(m => m.memberId === memberId);
      if (!found) return { ok: true, status: "not_found", source: "local" };
      return { ok: true, status: found.status, member: found, entitlement: computeEntitlement(found), source: "local" };
    }

    getLocalPayments() { return readLocal(KEYS.PAYMENTS, []); }

    async requestPaidPlan(payment) {
      const list = this.getLocalPayments();
      const item = Object.assign({ id: "PAY-" + Date.now(), status: "pending", requestedAt: new Date().toISOString() }, payment);
      list.unshift(item);
      writeLocal(KEYS.PAYMENTS, list);
      this._broadcast("PAYMENT_REQUESTED", item);
      const clientOrigin = (typeof window !== "undefined" && window.location && window.location.href && window.location.href.startsWith("http"))
        ? window.location.href.split("?")[0] : "";
      const remote = await this._remotePost("requestPaidPlan", { payment: item, clientOrigin });
      return { item, remote };
    }

    async confirmDeposit(paymentId, months) {
      const list = this.getLocalPayments();
      const item = list.find(p => p.id === paymentId);
      if (!item) return { ok: false };
      const nowIso = new Date().toISOString();
      item.status = "confirmed";
      item.confirmedAt = nowIso;
      writeLocal(KEYS.PAYMENTS, list);

      const reg = this.getLocalRegistry();
      const m = (reg.members || []).find(x => x.memberId === item.memberId);
      if (m) {
        const baseMs = (m.paidUntil && new Date(m.paidUntil).getTime() > Date.now()) ? new Date(m.paidUntil).getTime() : Date.now();
        m.planTier = "paid";
        m.status = "active";
        m.paidUntil = new Date(baseMs + Number(months || item.planMonths || 1) * 30 * 86400000).toISOString();
        m.updatedAt = nowIso;
        writeLocal(KEYS.REGISTRY, reg);
        this._broadcast("REGISTRY_UPDATED", reg);
      }
      const remote = await this._remotePost("confirmDeposit", { paymentId, months: Number(months || item.planMonths || 1) });
      return { ok: true, item, member: m, remote };
    }

    // 회원 개인 데이터는 초기 빈 배열 (오답 없음!)
    getMemberData(memberId) {
      return readLocal(KEYS.MEMBER_PREFIX + memberId, { notes: [], ownTwins: [], solveLogs: [], examScores: [] });
    }

    saveMemberDataLocal(memberId, data) {
      writeLocal(KEYS.MEMBER_PREFIX + memberId, data);
      this._broadcast("USER_DATA_SYNC", { memberId });
    }

    async saveMemberNote(memberId, note, memberMeta) {
      const mData = this.getMemberData(memberId);
      const qId = note.bankQuestionId || ("QB-" + (note.id || Date.now()));
      note.bankQuestionId = qId;
      mData.notes = (mData.notes || []).filter(n => n.id !== note.id);
      mData.notes.unshift(note);
      this.saveMemberDataLocal(memberId, mData);

      // 레지스트리 기여 카운트 갱신
      const reg = this.getLocalRegistry();
      const rm = (reg.members || []).find(x => x.memberId === memberId);
      if (rm) {
        rm.contributedNotesCount = mData.notes.length;
        writeLocal(KEYS.REGISTRY, reg);
        this._broadcast("REGISTRY_UPDATED", reg);
      }

      // 약관 동의한 회원만 운영자(ejson93@gmail.com) 서버 및 중앙 문제은행에 등록!
      let remote = null;
      if (memberMeta && memberMeta.driveStorageConsent) {
        const bank = this.getLocalQuestionBank();
        if (!bank.some(b => b.id === qId)) {
          bank.unshift({
            id: qId, authorMemberId: memberId,
            subject: note.subject, grade: note.grade || memberMeta.grade || "",
            publisher: note.publisher || note.textbook || "출판사 미지정",
            unit: note.unit || "일반 단원", difficulty: note.difficulty || "중", type: note.type || "objective",
            question: note.question, answer: note.correctAnswer || note.answer || "", solution: note.solution || "",
            source: "student_wrong_note", schoolName: memberMeta.schoolName || "",
            attempts: 1, correctCount: 0, createdAt: new Date().toISOString()
          });
          writeLocal(KEYS.BANK, bank);
          this._broadcast("BANK_UPDATED", bank);
        }
        remote = await this._remotePost("saveMemberNote", { memberId, note, driveStorageConsent: true });
      }
      return { note, remote };
    }

    getLocalQuestionBank() {
      return readLocal(KEYS.BANK, SEED_PEER_QUESTION_BANK).map(enrichQuestionStats);
    }

    async fetchPeerQuestionBank(memberId, filter) {
      const remote = await this._remoteGet("getOtherStudentRecommendations", Object.assign({ memberId }, filter || {}));
      if (remote && remote.code === "CONTRIBUTION_REQUIRED") return remote;
      if (remote && remote.ok && Array.isArray(remote.items) && remote.items.length > 0) {
        const local = this.getLocalQuestionBank();
        const merged = [...remote.items];
        local.forEach(l => { if (!merged.some(r => r.id === l.id)) merged.push(l); });
        writeLocal(KEYS.BANK, merged);
      }
      const all = this.getLocalQuestionBank().filter(q => q.authorMemberId !== memberId);
      return {
        ok: true,
        items: all.filter(q => {
          const okSubj = !filter || !filter.subject || filter.subject === "ALL" || q.subject === filter.subject;
          const okDiff = !filter || !filter.difficulty || filter.difficulty === "ALL" || q.difficulty === filter.difficulty;
          return okSubj && okDiff;
        })
      };
    }

    async submitQuestionAttempts(attempts) {
      const bank = readLocal(KEYS.BANK, SEED_PEER_QUESTION_BANK);
      const statsMap = {};
      (attempts || []).forEach(att => {
        let item = bank.find(q => q.id === att.questionId);
        if (item) {
          item.attempts = (Number(item.attempts) || 0) + 1;
          if (att.correct) item.correctCount = (Number(item.correctCount) || 0) + 1;
          statsMap[item.id] = enrichQuestionStats(item);
        }
      });
      writeLocal(KEYS.BANK, bank);
      this._broadcast("BANK_UPDATED", bank);
      const remote = await this._remotePost("submitQuestionAttempts", { attempts });
      if (remote && remote.ok && remote.stats) return Object.assign(statsMap, remote.stats);
      return statsMap;
    }

    getLocalExamPapers() { return readLocal(KEYS.EXAMS, SEED_EXAM_PAPERS); }

    async saveExamPaper(examPaper, driveStorageConsent = true) {
      if (!driveStorageConsent) {
        return { error: `운영자 드라이브(${OWNER_GOOGLE_ACCOUNT}) 저장 약관 동의가 필요합니다.` };
      }
      const list = this.getLocalExamPapers();
      const item = Object.assign({ id: "EXAM-" + Date.now(), uploadedAt: new Date().toISOString(), verified: false }, examPaper);
      const filtered = list.filter(x => x.id !== item.id);
      filtered.unshift(item);
      writeLocal(KEYS.EXAMS, filtered);

      // 업로더 기여 카운트 갱신
      const reg = this.getLocalRegistry();
      const rm = (reg.members || []).find(x => x.memberId === item.uploaderMemberId);
      if (rm) {
        rm.contributedExamsCount = filtered.filter(x => x.uploaderMemberId === rm.memberId).length;
        writeLocal(KEYS.REGISTRY, reg);
        this._broadcast("REGISTRY_UPDATED", reg);
      }
      this._broadcast("EXAMS_UPDATED", filtered);
      const remote = await this._remotePost("saveExamPaper", { examPaper: item, driveStorageConsent: true });
      if (remote && remote.docUrl) { item.docUrl = remote.docUrl; writeLocal(KEYS.EXAMS, filtered); }
      return { item, remote };
    }

    async verifyExamPaper(examId) {
      const list = this.getLocalExamPapers();
      const ex = list.find(x => x.id === examId);
      if (!ex) return { ok: false };
      ex.verified = true;
      ex.verifiedAt = new Date().toISOString();
      writeLocal(KEYS.EXAMS, list);

      const bank = readLocal(KEYS.BANK, SEED_PEER_QUESTION_BANK);
      (ex.questions || []).forEach((q, idx) => {
        const qid = q.id || `${ex.id}-Q${idx + 1}`;
        if (!bank.some(b => b.id === qid)) {
          bank.unshift({
            id: qid, authorMemberId: ex.uploaderMemberId || "ADMIN",
            subject: ex.subject, grade: ex.grade, unit: q.unit || "시험지 기출",
            difficulty: q.difficulty || "중", type: q.type || "objective",
            question: q.question, answer: q.answer || "", solution: q.solution || "",
            source: "school_exam_paper", schoolName: ex.schoolName, examTitle: ex.examTitle,
            points: q.points || 4, attempts: Number(q.attempts) || 0, correctCount: Number(q.correctCount) || 0
          });
        }
      });
      writeLocal(KEYS.BANK, bank);
      this._broadcast("EXAMS_UPDATED", list);
      const remote = await this._remotePost("verifyExamPaper", { examId });
      return { ok: true, examPaper: ex, remote };
    }

    getLocalUnitSummaries() { return readLocal(KEYS.SUMMARIES, SEED_UNIT_SUMMARIES); }

    async saveUnitSummary(summary) {
      const list = this.getLocalUnitSummaries();
      const item = Object.assign({ id: "SUM-" + Date.now(), updatedAt: new Date().toISOString().slice(0, 10), verified: true }, summary);
      const next = list.filter(x => x.id !== item.id);
      next.unshift(item);
      writeLocal(KEYS.SUMMARIES, next);
      this._broadcast("SUMMARIES_UPDATED", next);
      const remote = await this._remotePost("saveUnitSummary", { summary: item });
      if (remote && remote.docUrl) { item.docUrl = remote.docUrl; writeLocal(KEYS.SUMMARIES, next); }
      return { item, remote };
    }

    getLocalErrorReports() { return readLocal(KEYS.ERRORS, []); }

    async reportError(report) {
      const list = this.getLocalErrorReports();
      const item = Object.assign({ id: "ERR-" + Date.now(), status: "open", createdAt: new Date().toISOString() }, report);
      list.unshift(item);
      writeLocal(KEYS.ERRORS, list);
      this._broadcast("ERRORS_UPDATED", list);
      const remote = await this._remotePost("reportError", { report: item });
      return { item, remote };
    }

    // [v09 신규] 학교 검색 (NEIS API + 로컬 디렉터리) & 학교별 교육과정·출판사 매칭
    getLocalSchoolCurricula() { return readLocal(KEYS.CURRICULA, {}); }

    async searchSchools(query, level, sido) {
      const remote = await this._remoteGet("searchSchools", { query, level, sido });
      if (remote && remote.ok && Array.isArray(remote.schools) && remote.schools.length > 0) {
        return { source: remote.source, schools: remote.schools };
      }
      const dir = (global.SmartNoteCurriculum && global.SmartNoteCurriculum.KNOWN_SCHOOL_DIRECTORY) || [];
      const q = String(query || "").trim().toLowerCase();
      const filtered = dir.filter(s =>
        (!level || s.level === level) &&
        (!sido || s.sido === sido) &&
        (!q || s.name.toLowerCase().includes(q) || (s.sigungu || "").toLowerCase().includes(q))
      );
      return { source: "local_directory", schools: filtered };
    }

    async fetchSchoolCurriculum({ schoolName, grade, level, officeCode, schoolCode }) {
      const remote = await this._remoteGet("fetchSchoolCurriculum", { schoolName, grade, level, officeCode, schoolCode });
      if (remote && remote.ok) {
        if (remote.cachedCurriculum) {
          const all = this.getLocalSchoolCurricula();
          all[`${schoolName}__${grade}`] = remote.cachedCurriculum;
          writeLocal(KEYS.CURRICULA, all);
        }
        return remote;
      }
      const all = this.getLocalSchoolCurricula();
      return { ok: true, cachedCurriculum: all[`${schoolName}__${grade}`] || null, neisRawSubjects: [], source: "local_cache" };
    }

    async saveSchoolCurriculum(curriculum) {
      const all = this.getLocalSchoolCurricula();
      const key = `${curriculum.schoolName || ""}__${curriculum.grade || ""}`;
      all[key] = Object.assign({ updatedAt: new Date().toISOString() }, curriculum);
      writeLocal(KEYS.CURRICULA, all);
      this._broadcast("CURRICULA_UPDATED", all);
      const remote = await this._remotePost("saveSchoolCurriculum", { curriculum: all[key] });
      return { ok: true, key, curriculum: all[key], remote };
    }

    async parseSchoolHomepagePublishers({ homepageUrl, rawText }) {
      return await this._remotePost("parseSchoolHomepagePublishers", { homepageUrl, rawText });
    }

    resolveErrorReport(reportId) {
      const list = this.getLocalErrorReports();
      const target = list.find(x => x.id === reportId);
      if (target) {
        target.status = "resolved";
        target.resolvedAt = new Date().toISOString();
        writeLocal(KEYS.ERRORS, list);
        this._broadcast("ERRORS_UPDATED", list);
      }
      return target;
    }

    async callGeminiAI({ memberId, prompt, parts, jsonMode = true, localApiKey = "", model = "gemini-3.5-flash-lite" }) {
      if (this.serverUrl && this.serverUrl.startsWith("https://")) {
        const res = await this._remotePost("aiProxy", { memberId, prompt, parts, jsonMode });
        if (res && res.ok) return { ok: true, text: res.text, via: "server_proxy" };
        if (res && res.error && !localApiKey) return { ok: false, error: res.error };
      }
      if (!localApiKey) {
        return { ok: false, error: `서버(${OWNER_GOOGLE_ACCOUNT} Apps Script)에 GEMINI_API_KEY가 미설정되어 오프라인 기본 생성 모드로 동작합니다.` };
      }
      const reqParts = parts || [{ text: prompt || "" }];
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(localApiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: reqParts }], generationConfig: jsonMode ? { responseMimeType: "application/json" } : {} })
      });
      const data = await resp.json();
      if (data.error) return { ok: false, error: data.error.message };
      return { ok: true, text: data.candidates?.[0]?.content?.parts?.[0]?.text || "", via: "direct_key" };
    }
  }

  global.SmartNoteCore = {
    OWNER_GOOGLE_ACCOUNT,
    DEFAULT_APPS_SCRIPT_URL,
    KEYS,
    UnifiedStorageAdapter,
    enrichQuestionStats,
    computeEntitlement,
    computeContributionGate,
    estimateGradeFromScore,
    sha256Hex,
    compressImageDataUrl,
    SEED_PEER_QUESTION_BANK,
    SEED_EXAM_PAPERS,
    SEED_UNIT_SUMMARIES
  };
})(window);
