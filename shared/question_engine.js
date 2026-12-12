/**
 * ============================================================================
 * 스마트 오답노트 AI — 과목별 엄격 분리 · 주제 키워드 매칭 · 과목 자동 정정 · 0원 출제 엔진 (v09.3)
 * ============================================================================
 * [핵심 개선사항]
 *  1. 과학·사회 과목군 완전 분리 (교차 오출제 원천 차단!):
 *     - earth(지구과학) / physics(물리학) / chemistry(화학) / biology(생명과학) / integrated_science(통합과학)
 *     - economy(경제) / politics(정치와법) / ethics(윤리) / geography(지리) / social(통합사회·사회문화)
 *     - math / korean / english / history / info
 *     → 지구과학 오답에서 절대 물리·화학 문제가 쌍둥이로 출제되지 않습니다!
 *  2. 주제 키워드 매칭: 태풍·일기도·등압선 오답이면 지구과학 중에서도 기상·태풍·전선 문제를 최우선 출제!
 *  3. 과목 자동 감지 & 오선택 정정 (0원 오프라인 키워드 + AI Vision 이중 검증):
 *     - 사용자가 과목을 잘못 선택한 채 사진/문제를 올려도 자동 감지해 1클릭 정정 제안!
 * ============================================================================
 */
(function (global) {
  "use strict";

  const SYMS = ["①", "②", "③", "④", "⑤"];
  const DIFF_ORDER = ["하", "중", "상", "최상"];

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function formatMcq(stem, correctText, distractors) {
    const uniqueDistractors = [];
    for (const d of distractors) {
      const s = String(d);
      if (s !== String(correctText) && !uniqueDistractors.includes(s)) uniqueDistractors.push(s);
      if (uniqueDistractors.length === 4) break;
    }
    while (uniqueDistractors.length < 4) {
      uniqueDistractors.push(`제시된 자료와 일치하지 않는 보기 ${uniqueDistractors.length + 1}`);
    }
    const opts = shuffle([String(correctText), ...uniqueDistractors]);
    const ansIdx = opts.indexOf(String(correctText));
    const lines = opts.map((o, idx) => `${SYMS[idx]} ${o}`).join("\n");
    return {
      question: `${stem}\n${lines}`,
      answer: SYMS[ansIdx]
    };
  }

  // --------------------------------------------------------------------------
  // 1. 과목군 엄격 분류기 (물리/화학/생명/지구 절대 혼용 금지!)
  // --------------------------------------------------------------------------
  function classifySubjectFamily(subject) {
    const s = String(subject || "").trim();
    if (/지구과학|지구/.test(s)) return "earth";
    if (/물리/.test(s)) return "physics";
    if (/화학/.test(s)) return "chemistry";
    if (/생명과학|생물/.test(s)) return "biology";
    if (/통합과학|중등 과학|초등 과학|생태·통합과학|과학/.test(s)) return "integrated_science";
    if (/수학|미적분|기하|확률|대수/.test(s)) return "math";
    if (/경제/.test(s)) return "economy";
    if (/정치|법/.test(s)) return "politics";
    if (/윤리|도덕/.test(s)) return "ethics";
    if (/지리/.test(s)) return "geography";
    if (/사회/.test(s)) return "social";
    if (/한국사|역사|세계사|동아시아/.test(s)) return "history";
    if (/영어/.test(s)) return "english";
    if (/국어|문학|독서|화법|언어/.test(s)) return "korean";
    if (/정보|소프트웨어/.test(s)) return "info";
    return "general";
  }

  // --------------------------------------------------------------------------
  // 2. 문제 텍스트/AI 결과 기반 과목 자동 감지 & 정규화 (오선택 정정 핵심!)
  // --------------------------------------------------------------------------
  const SUBJECT_KEYWORD_RULES = [
    {
      family: "earth",
      canonicalHigh: "지구과학",
      canonicalMid: "중등 과학",
      canonicalElem: "초등 과학",
      defaultUnit: "2단원. 대기와 해양의 변화",
      keywords: [
        "태풍", "일기도", "등압선", "온대 저기압", "온대저기압", "한랭 전선", "한랭전선", "온난 전선", "온난전선",
        "폐색 전선", "위험 반원", "위험반원", "안전 반원", "안전반원", "강수량", "연직 운동", "풍속", "풍향",
        "남풍", "북풍", "편서풍", "무역풍", "엘니뇨", "라니냐", "용승", "수온 약층", "수온약층", "표층 해류", "심층 순환",
        "판 구조론", "판구조론", "해령", "해구", "변환 단층", "변환단층", "섭입대", "열점", "마그마", "화성암", "퇴적암",
        "지질 시대", "지질시대", "표준 화석", "시상 화석", "반감기", "방사성 동위원소", "H-R도", "주계열성", "적색 거성",
        "백색 왜성", "초신성", "적색 편이", "허블 법칙", "우주 배경 복사", "외계 행성", "시선 속도", "식 현상", "지상 일기도"
      ]
    },
    {
      family: "physics",
      canonicalHigh: "물리학",
      canonicalMid: "중등 과학",
      canonicalElem: "초등 과학",
      defaultUnit: "1단원. 역학과 에너지(운동 법칙·열역학)",
      keywords: [
        "충격량", "운동량", "등가속도", "가속도", "뉴턴", "작용 반작용", "작용·반작용", "관성", "알짜힘", "마찰력",
        "역학적 에너지", "운동 에너지", "퍼텐셜 에너지", "열역학", "열기관", "등온 과정", "단열 과정", "엔트로피",
        "특수 상대성", "시간 팽창", "길이 수축", "질량 에너지", "전자기 유도", "패러데이", "렌츠", "자기선속", "옴의 법칙",
        "전류", "저항", "변압기", "굴절률", "스넬", "전반사", "보강 간섭", "상쇄 간섭", "도플러 효과", "광전 효과", "물질파"
      ]
    },
    {
      family: "chemistry",
      canonicalHigh: "화학",
      canonicalMid: "중등 과학",
      canonicalElem: "초등 과학",
      defaultUnit: "4단원. 역동적인 화학 반응(중화적정·산화수)",
      keywords: [
        "산화", "환원", "산화수", "산화제", "환원제", "중화 반응", "중화반응", "중화점", "중화 적정", "pH", "몰 농도", "몰농도",
        "아보가드로", "화학 반응식", "양적 관계", "원자량", "분자량", "화학식량", "오비탈", "양자수", "전자 배치",
        "주기율표", "이온화 에너지", "전기 음성도", "전기음성도", "원자 반지름", "이온 결합", "공유 결합", "금속 결합",
        "루이스", "옥텟 규칙", "쌍극자 모멘트", "극성 분자", "무극성", "동적 평형", "수소 이온", "염산", "수산화나트륨", "HCl", "NaOH"
      ]
    },
    {
      family: "biology",
      canonicalHigh: "생명과학",
      canonicalMid: "중등 과학",
      canonicalElem: "초등 과학",
      defaultUnit: "2단원. 항상성과 몸의 조절(신경·근수축)",
      keywords: [
        "DNA", "RNA", "mRNA", "전사", "번역", "코돈", "염기 서열", "아미노산", "리보솜", "세포 호흡", "ATP", "효소",
        "뉴런", "시냅스", "활동 전위", "탈분극", "재분극", "도약 전도", "근수축", "액틴", "마이오신", "항상성",
        "인슐린", "글루카곤", "티록신", "항이뇨 호르몬", "ADH", "항원", "항체", "림프구", "형질 세포", "기억 세포",
        "감수 분열", "체세포 분열", "염색체", "대립 유전자", "가계도", "비분리", "생태계", "개체군", "군집", "천이"
      ]
    },
    {
      family: "math",
      canonicalHigh: "공통수학1·2",
      canonicalMid: "중등 수학",
      canonicalElem: "초등 수학",
      defaultUnit: "2단원. 복소수와 이차방정식·이차함수",
      keywords: [
        "다항식", "나머지정리", "인수분해", "이차방정식", "이차함수", "판별식", "이차부등식", "복소수", "허수",
        "근과 계수", "좌표평면", "직선의 방정식", "원의 방정식", "집합", "명제", "역함수", "합성함수",
        "지수함수", "로그함수", "삼각함수", "등차수열", "등비수열", "극한", "미분", "도함수", "적분", "정적분",
        "순열", "조합", "조건부확률", "정규분포", "벡터", "이차곡선", "포물선", "타원", "쌍곡선"
      ]
    },
    {
      family: "economy",
      canonicalHigh: "경제",
      canonicalMid: "중등 사회①·②",
      canonicalElem: "초등 사회",
      defaultUnit: "1단원. 경제생활과 기회비용",
      keywords: [
        "기회비용", "매몰 비용", "매몰비용", "수요 곡선", "공급 곡선", "탄력성", "시장 실패", "외부 효과", "외부효과",
        "공공재", "GDP", "국내총생산", "인플레이션", "실업률", "기준 금리", "통화 정책", "재정 정책", "환율", "경상수지", "비교 우위"
      ]
    },
    {
      family: "politics",
      canonicalHigh: "정치와 법",
      canonicalMid: "중등 사회①·②",
      canonicalElem: "초등 사회",
      defaultUnit: "1단원. 민주주의와 헌법",
      keywords: [
        "헌법", "기본권", "자유권", "평등권", "사회권", "참정권", "청구권", "위헌 법률 심판", "헌법 소원",
        "대통령제", "의원내각제", "비례대표제", "소선거구제", "민법", "형법", "죄형 법정주의", "불법 행위", "상속"
      ]
    },
    {
      family: "ethics",
      canonicalHigh: "생활과 윤리",
      canonicalMid: "중등 도덕",
      canonicalElem: "초등 도덕",
      defaultUnit: "3단원. 사회·국가·과학기술 윤리",
      keywords: [
        "롤스", "무지의 베일", "차등의 원칙", "노직", "소유 권리론", "최소 국가", "칸트", "정언 명령", "공리주의",
        "벤담", "밀", "아리스토텔레스", "덕 윤리", "싱어", "레건", "레오폴드", "생명 중심주의", "생태 중심주의", "시민 불복종"
      ]
    },
    {
      family: "history",
      canonicalHigh: "한국사1·2",
      canonicalMid: "중등 역사①·②",
      canonicalElem: "초등 사회",
      keywords: [
        "고조선", "8조법", "근초고왕", "광개토대왕", "장수왕", "진흥왕", "고려", "전시과", "무신 정변", "조선",
        "경국대전", "실학", "흥선대원군", "갑신정변", "동학 농민", "갑오개혁", "독립협회", "을사늑약", "3·1 운동",
        "임시 정부", "광복군", "4·19 혁명", "5·18 민주화", "6월 민주 항쟁", "유신 헌법"
      ],
      defaultUnit: "2단원. 근대 국민 국가 수립 운동"
    },
    {
      family: "korean",
      canonicalHigh: "공통국어1·2",
      canonicalMid: "중등 국어",
      canonicalElem: "초등 국어",
      defaultUnit: "3단원. 국어의 음운 변동과 문법 요소",
      keywords: [
        "음운 변동", "비음화", "유음화", "구개음화", "된소리되기", "거센소리되기", "자음군 단순화", "형태소", "품사",
        "피동 표현", "사동 표현", "높임 표현", "시적 화자", "역설법", "반어법", "서술자", "시점", "중세 국어", "훈민정음"
      ]
    },
    {
      family: "english",
      canonicalHigh: "공통영어1·2",
      canonicalMid: "중등 영어",
      canonicalElem: "초등 영어",
      defaultUnit: "3단원. 어법성 판단 및 구문 분석",
      keywords: [
        "관계대명사", "분사구문", "가정법", "수동태", "어법상", "빈칸에 들어갈", "밑줄 친", "However", "Therefore",
        "Although", "Despite", "which", "whereas", "according to", "following passage"
      ]
    },
    {
      family: "info",
      canonicalHigh: "고등 정보",
      canonicalMid: "중등 정보",
      canonicalElem: "초등 실과",
      defaultUnit: "3단원. 알고리즘과 프로그래밍",
      keywords: [
        "이진수", "알고리즘", "시간 복잡도", "이진 탐색", "스택", "LIFO", "큐", "FIFO", "정렬", "파이썬", "재귀 함수", "데이터베이스"
      ]
    }
  ];

  function normalizeSubjectName(rawName, level = "high") {
    const s = String(rawName || "").trim();
    if (!s) return "";
    if (/지구과학|지구/.test(s)) return level === "high" ? "지구과학" : (level === "mid" ? "중등 과학" : "초등 과학");
    if (/물리/.test(s)) return level === "high" ? "물리학" : (level === "mid" ? "중등 과학" : "초등 과학");
    if (/화학/.test(s)) return level === "high" ? "화학" : (level === "mid" ? "중등 과학" : "초등 과학");
    if (/생명과학|생물/.test(s)) return level === "high" ? "생명과학" : (level === "mid" ? "중등 과학" : "초등 과학");
    if (/통합과학/.test(s)) return "통합과학1·2";
    if (/통합사회/.test(s)) return "통합사회1·2";
    if (/경제/.test(s)) return level === "high" ? "경제" : "중등 사회①·②";
    if (/정치|법/.test(s)) return level === "high" ? "정치와 법" : "중등 사회①·②";
    if (/윤리/.test(s)) return level === "high" ? "생활과 윤리" : "중등 도덕";
    if (/사회·문화|사회문화/.test(s)) return "사회·문화";
    if (/지리/.test(s)) return "한국지리·세계지리";
    if (/한국사/.test(s)) return "한국사1·2";
    if (/역사/.test(s)) return level === "mid" ? "중등 역사①·②" : "한국사1·2";
    if (/확률|통계/.test(s)) return "확률과 통계";
    if (/미적분/.test(s)) return "미적분Ⅰ(구 수학Ⅱ)";
    if (/기하/.test(s)) return "기하";
    if (/대수|수학Ⅰ|수학1/.test(s)) return "대수(구 수학Ⅰ)";
    if (/수학/.test(s)) return level === "high" ? "공통수학1·2" : (level === "mid" ? "중등 수학" : "초등 수학");
    if (/문학/.test(s)) return "문학";
    if (/독서|작문/.test(s)) return "독서와 작문";
    if (/화법|언어/.test(s)) return "화법과 언어";
    if (/국어/.test(s)) return level === "high" ? "공통국어1·2" : (level === "mid" ? "중등 국어" : "초등 국어");
    if (/영어/.test(s)) return level === "high" ? "공통영어1·2" : (level === "mid" ? "중등 영어" : "초등 영어");
    if (/정보/.test(s)) return level === "high" ? "고등 정보" : "중등 정보";
    return s;
  }

  function detectSubjectFromText(text, currentSubject = "", level = "high") {
    const raw = String(text || "").trim();
    if (raw.length < 6) return { detectedSubject: "", family: "", confidence: 0, matchedKeywords: [], isMismatch: false, reason: "" };
    const low = raw.toLowerCase();

    // 영어 지문 휴리스틱 (영문 알파벳 비중이 높으면 영어 가산점)
    const engLetters = (raw.match(/[a-zA-Z]/g) || []).length;
    const engRatio = engLetters / Math.max(1, raw.length);

    let best = null;
    for (const rule of SUBJECT_KEYWORD_RULES) {
      const matched = [];
      for (const kw of rule.keywords) {
        if (low.includes(kw.toLowerCase())) matched.push(kw);
      }
      let score = matched.length * 2;
      if (rule.family === "english" && engRatio > 0.35 && raw.length > 35) score += 4;
      if (score > 0 && (!best || score > best.score)) {
        best = { rule, matched, score };
      }
    }

    if (!best || best.score < 2) {
      return { detectedSubject: "", family: "", confidence: 0, matchedKeywords: [], isMismatch: false, reason: "" };
    }

    const detectedSubject = level === "elem" ? best.rule.canonicalElem
      : level === "mid" ? best.rule.canonicalMid
        : best.rule.canonicalHigh;

    const currentFam = classifySubjectFamily(currentSubject);
    const detectedFam = best.rule.family;
    // 통합과학은 물리/화학/생명/지구 개념을 일부 포함할 수 있으나, 고난도 전용 키워드(2개 이상)가 잡히면 정정 제안
    const isSameFamily = currentFam === detectedFam ||
      (currentFam === "social" && ["economy", "politics", "ethics", "geography"].includes(detectedFam) && best.matched.length < 2) ||
      (currentFam === "integrated_science" && ["earth", "physics", "chemistry", "biology"].includes(detectedFam) && best.matched.length < 2);

    return {
      detectedSubject,
      family: detectedFam,
      suggestedUnit: best.rule.defaultUnit,
      confidence: Math.min(99, 45 + best.score * 12),
      matchedKeywords: best.matched.slice(0, 6),
      isMismatch: Boolean(currentSubject) && !isSameFamily,
      reason: `핵심 키워드(${best.matched.slice(0, 4).join(", ")}) 감지 → [${detectedSubject}] 문항으로 판별됨`
    };
  }

  // --------------------------------------------------------------------------
  // 3. 수학 무한 파라미터 생성기 (AI 호출 0원 · 난이도 하/중/상/최상 실시간 연산!)
  // --------------------------------------------------------------------------
  function generateMathProblem(subject, unit, difficulty, format, idx) {
    const isSubj = format === "subjective" || (format === "mixed" && idx % 4 === 3);
    const diff = DIFF_ORDER.includes(difficulty) ? difficulty : "중";
    const id = `MATH-${Date.now()}-${idx}-${randInt(100, 999)}`;

    if (diff === "하") {
      const mode = idx % 3;
      if (mode === 0) {
        const a = randInt(1, 5), b = randInt(-4, 6), k = randInt(1, 3);
        const rem = k * k + a * k + b;
        const bStr = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
        if (isSubj) {
          return {
            id, subject, unit, difficulty: "하", type: "subjective",
            question: `[기초 개념·주관식] 다항식 P(x) = x² + ${a}x ${bStr} 를 일차식 (x - ${k})로 나누었을 때의 나머지를 구하시오.`,
            answer: String(rem),
            solution: `✅ 나머지정리에 의해 P(x)를 (x - ${k})로 나눈 나머지는 P(${k})입니다.\nP(${k}) = ${k}² + ${a}×${k} ${bStr} = ${rem}`
          };
        }
        const mcq = formatMcq(
          `다항식 P(x) = x² + ${a}x ${bStr} 를 일차식 (x - ${k})로 나누었을 때의 나머지는?`,
          `${rem}`, [`${rem + 1}`, `${rem - 2}`, `${rem + 3}`, `${rem - 1}`]
        );
        return {
          id, subject, unit, difficulty: "하", type: "objective",
          question: mcq.question, answer: mcq.answer,
          solution: `✅ 나머지정리에 의해 나머지는 P(${k}) = ${k * k} + ${a * k} ${bStr} = ${rem}입니다.`
        };
      }
      if (mode === 1) {
        const m = randInt(2, 6), c = randInt(1, 9), x0 = randInt(2, 5);
        const y0 = m * x0 + c;
        if (isSubj) {
          return {
            id, subject, unit, difficulty: "하", type: "subjective",
            question: `[기초 연산·주관식] 일차함수 f(x) = ${m}x + ${c} 에 대하여 f(${x0})의 값을 구하시오.`,
            answer: String(y0),
            solution: `✅ x = ${x0}을 대입하면 f(${x0}) = ${m} × ${x0} + ${c} = ${y0}입니다.`
          };
        }
        const mcq = formatMcq(
          `일차함수 f(x) = ${m}x + ${c} 에서 x = ${x0}일 때의 함숫값 f(${x0})은?`,
          `${y0}`, [`${y0 - m}`, `${y0 + m}`, `${y0 - 2}`, `${y0 + 3}`]
        );
        return {
          id, subject, unit, difficulty: "하", type: "objective",
          question: mcq.question, answer: mcq.answer,
          solution: `✅ f(${x0}) = ${m}×${x0} + ${c} = ${y0}입니다.`
        };
      }
      const r1 = randInt(1, 5), r2 = randInt(2, 6);
      const sum = r1 + r2, prod = r1 * r2;
      const mcq = formatMcq(
        `이차방정식 x² - ${sum}x + ${prod} = 0 의 두 근의 합은?`,
        `${sum}`, [`-${sum}`, `${prod}`, `${sum + 1}`, `${Math.abs(r1 - r2)}`]
      );
      return {
        id, subject, unit, difficulty: "하", type: "objective",
        question: mcq.question, answer: mcq.answer,
        solution: `✅ 근과 계수의 관계에서 x² + bx + c = 0의 두 근의 합은 -b = ${sum}입니다.`
      };
    }

    if (diff === "중") {
      const mode = idx % 3;
      if (mode === 0) {
        const s = randInt(3, 7), p = randInt(1, 5);
        const ans = s * s - 2 * p;
        if (isSubj) {
          return {
            id, subject, unit, difficulty: "중", type: "subjective",
            question: `[표준 유형·주관식] 이차방정식 x² - ${s}x + ${p} = 0 의 두 근을 α, β라 할 때, α² + β²의 값을 구하시오.`,
            answer: String(ans),
            solution: `✅ α + β = ${s}, αβ = ${p}이므로 α² + β² = (α + β)² - 2αβ = ${s * s} - ${2 * p} = ${ans}입니다.`
          };
        }
        const mcq = formatMcq(
          `이차방정식 x² - ${s}x + ${p} = 0 의 두 근을 α, β라 할 때, α² + β²의 값은?`,
          `${ans}`, [`${s * s + 2 * p}`, `${s * s - p}`, `${ans - 2}`, `${ans + 4}`]
        );
        return {
          id, subject, unit, difficulty: "중", type: "objective",
          question: mcq.question, answer: mcq.answer,
          solution: `✅ α² + β² = (α + β)² - 2αβ = ${s * s} - ${2 * p} = ${ans}입니다.`
        };
      }
      if (mode === 1) {
        const p = randInt(1, 5), q = randInt(2, 12);
        const minVal = q - p * p;
        const mcq = formatMcq(
          `이차함수 y = x² - ${2 * p}x + ${q} 의 최솟값은?`,
          `${minVal}`, [`${minVal + p}`, `${q}`, `${minVal - 2}`, `${-minVal}`]
        );
        return {
          id, subject, unit, difficulty: "중", type: "objective",
          question: mcq.question, answer: mcq.answer,
          solution: `✅ y = (x - ${p})² + (${minVal})이므로 x = ${p}일 때 최솟값 ${minVal}을 갖습니다.`
        };
      }
      const x1 = randInt(1, 4), y1 = randInt(1, 4), dx = randInt(2, 5), dy = randInt(2, 5);
      const x2 = x1 + dx, y2 = y1 + dy, distSq = dx * dx + dy * dy;
      const mcq = formatMcq(
        `좌표평면 위의 두 점 A(${x1}, ${y1}), B(${x2}, ${y2})에 대하여 선분 AB 길이의 제곱(AB²)의 값은?`,
        `${distSq}`, [`${dx + dy}`, `${distSq + 2}`, `${Math.abs(dx * dx - dy * dy) + 1}`, `${distSq - 3}`]
      );
      return {
        id, subject, unit, difficulty: "중", type: "objective",
        question: mcq.question, answer: mcq.answer,
        solution: `✅ AB² = ${dx}² + ${dy}² = ${distSq}입니다.`
      };
    }

    if (diff === "상") {
      const a = randInt(2, 6), maxK = a * a;
      const mcq = formatMcq(
        `이차방정식 x² - ${2 * a}x + k = 0 이 실근을 갖도록 하는 실수 k의 최댓값은?`,
        `${maxK}`, [`${maxK - 1}`, `${2 * a}`, `${maxK + 1}`, `${a}`]
      );
      return {
        id, subject, unit, difficulty: "상", type: "objective",
        question: mcq.question, answer: mcq.answer,
        solution: `✅ 짝수 판별식 D/4 = ${a}² - k ≥ 0 ⇒ k ≤ ${maxK}이므로 최댓값은 ${maxK}입니다.`
      };
    }

    const a = randInt(2, 5), minIntK = a * a + 1;
    const mcq = formatMcq(
      `모든 실수 x에 대하여 이차부등식 x² - ${2 * a}x + k > 0 이 항상 성립하도록 하는 정수 k의 최솟값은?`,
      `${minIntK}`, [`${a * a}`, `${a * a - 1}`, `${minIntK + 1}`, `${2 * a + 1}`]
    );
    return {
      id, subject, unit, difficulty: "최상", type: "objective",
      question: mcq.question, answer: mcq.answer,
      solution: `✅ 모든 실수 x에서 y > 0이려면 D/4 = ${a * a} - k < 0 ⇒ k > ${a * a}이므로 정수 최솟값은 ${minIntK}입니다.`
    };
  }

  // --------------------------------------------------------------------------
  // 4. 과목별 엄격 분리 내장 문제은행 (AI 0원 · 물리/화학/생명/지구 완전 독립!)
  // --------------------------------------------------------------------------
  const CURATED_BANK = {
    // =========================================================================
    // [지구과학 전용] — 태풍·일기도·전선·해양·판구조론·천문·우주
    // =========================================================================
    earth: [
      {
        difficulty: "중", type: "objective", unitHint: "2단원",
        keywords: ["태풍", "일기도", "위험반원", "안전반원", "풍속", "등압선", "이동 경로"],
        stem: "북반구에서 북상 중인 태풍의 진행 방향을 기준으로 오른쪽(위험 반원)과 왼쪽(안전 반원)에 대한 설명으로 옳은 것은?",
        correct: "위험 반원은 태풍 자체의 바람 방향과 편서풍(이동 방향)이 일치하여 풍속이 강하고 풍향이 시계 방향으로 변한다",
        distractors: [
          "안전 반원은 태풍의 이동 방향과 바람 방향이 겹쳐 풍속이 더 강하다",
          "위험 반원에 위치한 관측소에서는 태풍 통과 시 풍향이 반시계 방향으로 변한다",
          "태풍 중심부(태풍의 눈)로 갈수록 등압선 간격이 넓어지고 풍속이 최대가 된다",
          "태풍이 육지에 상륙하면 수증기 공급이 늘어 중심 기압이 더 낮아진다"
        ],
        solution: "✅ 북반구 태풍은 반시계 방향으로 불어 들어가므로, 진행 방향 오른쪽(위험 반원)은 이동 속도와 바람이 합쳐져 풍속이 강하고 풍향이 시계 방향으로 변합니다. 왼쪽(안전 반원)은 반시계 방향으로 변합니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "2단원",
        keywords: ["태풍", "일기도", "등압선", "풍속", "강수량", "연직 운동", "남풍", "기압"],
        stem: "지상 일기도에서 태풍 중심 부근의 두 지점 A(등압선 간격이 넓음)와 B(등압선 간격이 좁음), 그리고 강수량이 많은 C 지점과 적은 D 지점에 대한 해석으로 옳은 것은?",
        correct: "등압선 간격이 좁은 B 지점이 A 지점보다 기압 경도력이 커서 풍속이 강하고, 강수량이 많은 C 지점에서 공기의 상승(연직) 운동이 D보다 활발하다",
        distractors: [
          "등압선 간격이 넓은 A 지점이 B 지점보다 기압 경도력이 커서 풍속이 강하다",
          "강수량이 많은 C 지점은 강한 하강 기류가 발달하여 공기의 연직 운동이 약하다",
          "북반구 태풍 중심의 서쪽에 위치한 지점에서는 주로 남풍 계열의 바람이 분다",
          "태풍의 눈 내부에서는 강한 상승 기류로 인해 시간당 강수량이 가장 많다"
        ],
        solution: "✅ ① 등압선 간격이 좁을수록 기압 경도력이 커져 풍속이 강합니다. ② 강수량이 많은 구역일수록 적란운을 만드는 강한 상승 기류(연직 운동)가 활발합니다. ③ 북반구 저기압(태풍)은 반시계 방향으로 불어 들어가므로 중심의 동쪽은 남풍 계열, 서쪽은 북풍 계열이 붑니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "2단원",
        keywords: ["태풍", "일기도", "풍향", "남풍", "북풍", "강수량", "연직 운동", "이동 경로"],
        stem: "북반구 중위도를 북동진하는 태풍에서 중심의 남동쪽 해상에 위치한 관측 지점 P와 중심의 북서쪽 지점 Q에 대한 설명으로 가장 옳은 것은?",
        correct: "P 지점은 위험 반원에 해당하며 남풍~남동풍 계열의 바람이 불고, 태풍이 북상함에 따라 풍향이 시계 방향으로 변한다",
        distractors: [
          "P 지점은 안전 반원에 해당하며 북서풍 계열의 바람이 불고 풍향이 반시계 방향으로 변한다",
          "Q 지점은 태풍 중심을 향해 시계 방향으로 불어 들어가는 남풍이 우세하다",
          "태풍의 에너지원은 전선의 위치 에너지이므로 고위도로 갈수록 세력이 계속 강해진다",
          "P 지점보다 태풍의 눈 정중앙에서 풍속과 강수량이 모두 최댓값을 나타낸다"
        ],
        solution: "✅ 북반구 태풍은 반시계 방향으로 수렴하므로 중심의 동쪽/남동쪽(P)은 남풍 계열이 불며, 진행 방향 오른쪽(위험 반원)에 속해 풍향이 시계 방향으로 바뀝니다. 태풍의 에너지원은 수증기의 잠열(숨은열)입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "2단원",
        keywords: ["온대저기압", "한랭전선", "온난전선", "일기도", "기온", "기압", "강수량", "풍향"],
        stem: "북반구 중위도를 서에서 동으로 이동하는 온대 저기압이 관측소 북쪽을 통과할 때 나타나는 날씨 변화로 옳은 것은?",
        correct: "온난 전선 통과 전 층운형 구름과 지속적 비 → 통과 후 남서풍·기온 상승 → 한랭 전선 통과 후 북서풍·기온 하강·소나기",
        distractors: [
          "온난 전선 통과 전 적란운과 소나기 → 한랭 전선 통과 후 기온 급상승과 남동풍",
          "온대 저기압이 북쪽을 지날 때 관측소의 풍향은 반시계 방향으로 변한다",
          "한랭 전선의 뒤쪽보다 온난 전선의 뒤쪽에서 기압이 급격히 상승한다",
          "온난 전선은 한랭 전선보다 이동 속도가 빨라 항상 온난 전선이 한랭 전선을 따라잡는다"
        ],
        solution: "✅ 온대 저기압이 관측소 북쪽을 서→동으로 통과하면 남동풍 → 남서풍 → 북서풍으로 풍향이 시계 방향으로 변하며, 한랭 전선 뒤쪽에서 좁은 구역에 적란운(소나기)과 기온 하강·기압 상승이 나타납니다."
      },
      {
        difficulty: "하", type: "objective", unitHint: "2단원",
        keywords: ["태풍", "에너지원", "잠열", "열대 저기압", "전선"],
        stem: "열대 저기압(태풍)의 주된 에너지원과 구조적 특징으로 옳은 것은?",
        correct: "따뜻한 바다에서 증발한 수증기가 응결할 때 방출하는 잠열(숨은열)이 에너지원이며 전선을 동반하지 않는다",
        distractors: [
          "찬 공기와 따뜻한 공기가 만나는 한랭·온난 전선의 위치 에너지가 주된 에너지원이다",
          "적도(위도 0°) 바로 위에서 전향력이 최대이므로 적도 해상에서 가장 많이 발생한다",
          "해수면 온도가 15℃ 이하인 차가운 해역에서 가장 강하게 발달한다",
          "태풍의 눈은 상승 기류가 가장 강해 폭우와 최대 풍속이 집중된다"
        ],
        solution: "✅ 태풍은 수온 27℃ 이상, 위도 5°~25° 해상(전향력 필요)에서 발생하며 수증기 응결 시 방출되는 잠열이 에너지원이고, 온대 저기압과 달리 전선을 동반하지 않습니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "2단원",
        keywords: ["엘니뇨", "라니냐", "무역풍", "용승", "수온약층", "해양", "기후"],
        stem: "평상시와 비교하여 '엘니뇨' 시기에 태평양 적도 부근 해역에서 나타나는 현상으로 옳은 것은?",
        correct: "남동 무역풍이 약화되어 동태평양 페루 연안의 용승이 약해지고 표층 수온이 높아지며 강수량이 증가한다",
        distractors: [
          "무역풍이 강해져 동태평양의 찬 해수 용승이 더욱 활발해진다",
          "서태평양 인도네시아 부근의 해수면 기압이 평상시보다 크게 낮아지고 홍수가 잦아진다",
          "동태평양 적도 해역의 수온 약층이 시작되는 깊이가 평상시보다 얕아진다",
          "동서 태평양 사이의 해수면 높이 경사가 평상시보다 더 가팔라진다"
        ],
        solution: "✅ 엘니뇨는 무역풍 약화 → 따뜻한 해수가 동쪽으로 이동 → 동태평양 용승 약화·수온 상승·수온약층 깊어짐·기압 하강(강수 증가), 서태평양 가뭄(기압 상승)이 나타납니다."
      },
      {
        difficulty: "하", type: "objective", unitHint: "1단원",
        keywords: ["판구조론", "해령", "해구", "변환단층", "발산형", "수렴형", "지진"],
        stem: "판의 경계 유형과 그곳에서 발달하는 지형 및 지각 변동이 올바르게 짝지어진 것은?",
        correct: "발산형 경계 — 해령·열곡대, 천발 지진 및 현무암질 화산 활동",
        distractors: [
          "보존형 경계 — 해구·습곡 산맥, 심발 지진 및 활발한 화산 활동",
          "수렴형 경계(대륙-대륙 충돌) — 해령, 화산 활동 매우 활발",
          "발산형 경계 — 변환 단층, 심발 지진 집중 발생",
          "수렴형 경계(섭입대) — 열곡대, 천발 지진만 발생하고 화산 없음"
        ],
        solution: "✅ 발산형(해령·열곡대, 천발지진+화산), 수렴형 섭입대(해구·호상열도, 천발~심발지진+화산), 보존형(변환단층, 천발지진, 화산 거의 없음)을 정확히 구분해야 합니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "1단원",
        keywords: ["방사성 동위원소", "반감기", "절대 연령", "지질시대", "화석"],
        stem: "어떤 화성암에 포함된 방사성 동위원소 X의 반감기가 1억 년이고, 현재 암석 속 모원소 X와 자원소 Y의 함량비가 1 : 3이라면 이 암석의 절대 연령은?",
        correct: "2억 년",
        distractors: ["1억 년", "3억 년", "4억 년", "5천만 년"],
        solution: "✅ 모원소 : 자원소 = 1 : 3이면 남은 모원소 비율은 1/(1+3) = 1/4 = (1/2)² 이므로 반감기가 2회 지났습니다. 따라서 1억 년 × 2 = 2억 년입니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        keywords: ["H-R도", "주계열성", "적색거성", "백색왜성", "광도", "표면온도", "별"],
        stem: "H-R도(헤르츠스프룽-러셀 도표)에서 별의 물리량에 대한 설명으로 옳은 것은?",
        correct: "주계열성은 질량이 클수록 표면 온도가 높고 광도가 크며 주계열에 머무는 수명은 짧다",
        distractors: [
          "적색 거성은 표면 온도가 매우 높고 반지름이 매우 작은 별이다",
          "백색 왜성은 표면 온도가 낮아 붉은색을 띠며 광도가 매우 크다",
          "주계열성은 질량이 클수록 핵연료가 많아 수명이 훨씬 길다",
          "분광형이 O형에서 M형으로 갈수록 별의 표면 온도가 점점 높아진다"
        ],
        solution: "✅ 주계열성은 질량이 클수록 중심 온도가 높아 핵융합 소모 속도가 압도적으로 빠르므로 수명이 짧습니다. 분광형은 O-B-A-F-G-K-M 순으로 표면 온도가 낮아집니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "3단원",
        keywords: ["허블 법칙", "적색 편이", "우주 팽창", "빅뱅", "우주 배경 복사"],
        stem: "허블 법칙(v = H·r)과 대폭발(빅뱅) 우주론의 관측 증거에 대한 설명으로 옳은 것은?",
        correct: "외부 은하의 스펙트럼 적색 편이량은 은하까지의 거리에 비례하며, 우주 배경 복사는 우주 초기 약 38만 년경 방출된 빛이 우주 팽창으로 식어 약 2.7K로 관측되는 것이다",
        distractors: [
          "모든 외부 은하가 우리 은하에서 멀어지므로 우리 은하가 우주 팽창의 절대 중심이다",
          "우주가 팽창할수록 우주 배경 복사의 파장은 점점 짧아지고 온도는 높아진다",
          "허블 상수(H)가 클수록 계산되는 우주의 나이는 더 길어진다",
          "대폭발 우주론은 우주 전체의 수소와 헬륨 질량비가 약 1 : 3임을 예측한다"
        ],
        solution: "✅ 우주 팽창에는 중심이 없으며, 우주가 팽창함에 따라 우주 배경 복사의 파장은 길어지고 온도는 약 2.7K로 낮아졌습니다. 수소:헬륨 질량비는 약 3:1입니다."
      },
      {
        difficulty: "중", type: "subjective", unitHint: "2단원",
        keywords: ["태풍", "위험반원", "안전반원", "일기도", "풍향"],
        stem: "[지구과학·주관식] 북반구에서 태풍의 진행 방향 오른쪽에 위치하여 태풍의 바람과 편서풍이 합쳐져 풍속이 매우 강하게 나타나는 구역을 무엇이라 하는가? (4글자, 띄어쓰기 무관)",
        answer: "위험반원|위험 반원",
        solution: "✅ 정답: 위험반원 (진행 방향 왼쪽은 안전반원)"
      }
    ],

    // =========================================================================
    // [물리학 전용]
    // =========================================================================
    physics: [
      {
        difficulty: "중", type: "objective", unitHint: "1단원",
        keywords: ["충격량", "운동량", "에어백", "충돌 시간", "평균 힘"],
        stem: "자동차의 에어백이나 야구 포수의 글러브가 충격을 줄여주는 물리적 원리로 가장 옳은 것은?",
        correct: "운동량의 변화량(충격량)이 같을 때 충돌 시간을 길게 하여 평균 힘을 줄인다",
        distractors: [
          "충돌 시간을 최대한 짧게 하여 충격량 자체를 0으로 만든다",
          "물체의 질량을 순간적으로 증가시켜 가속도를 높인다",
          "작용·반작용 법칙을 차단하여 반력을 없앤다",
          "충돌 전 운동량을 증가시켜 정지 거리를 줄인다"
        ],
        solution: "✅ 충격량 I = F × Δt = Δp에서 Δp가 일정할 때 Δt(충돌 시간)를 길게 하면 물체가 받는 평균 충격력 F가 줄어듭니다."
      },
      {
        difficulty: "하", type: "objective", unitHint: "1단원",
        keywords: ["뉴턴", "가속도", "힘", "질량", "F=ma"],
        stem: "마찰이 없는 수평면 위에 정지해 있던 질량 2 kg인 물체에 수평 방향으로 10 N의 일정한 힘을 3초 동안 작용했을 때, 3초 후 물체의 속력은?",
        correct: "15 m/s",
        distractors: ["5 m/s", "10 m/s", "20 m/s", "30 m/s"],
        solution: "✅ 가속도 a = F/m = 10/2 = 5 m/s² 이므로 3초 후 속력 v = v₀ + at = 0 + 5×3 = 15 m/s입니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "1단원",
        keywords: ["역학적 에너지", "운동 에너지", "퍼텐셜 에너지", "열역학"],
        stem: "이상 기체가 외부로부터 열량 Q를 흡수하여 외부에 일 W를 할 때, 열역학 제1법칙(Q = ΔU + W)의 적용으로 옳은 것은?",
        correct: "등온 팽창 과정에서는 내부 에너지 변화(ΔU)가 0이므로 흡수한 열량이 모두 외부에 한 일로 전환된다",
        distractors: [
          "단열 팽창 과정에서는 외부로 열을 방출하므로 기체의 온도가 상승한다",
          "등적(정적) 과정에서는 부피 변화가 없지만 기체가 외부에 양(+)의 일을 한다",
          "등압 압축 과정에서는 기체가 외부에 일을 하므로 내부 에너지가 반드시 증가한다",
          "열효율이 100%인 열기관은 열역학 제1법칙과 제2법칙을 모두 만족한다"
        ],
        solution: "✅ 이상 기체의 내부 에너지 U는 절대 온도 T에만 비례하므로 등온 과정에서 ΔU = 0 ⇒ Q = W입니다. 단열 팽창(Q=0, W>0) 시 ΔU < 0으로 온도가 하강합니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "2단원",
        keywords: ["전자기 유도", "변압기", "코일", "전압", "전류", "패러데이"],
        stem: "에너지 손실이 없는 변압기에서 1차 코일의 감은 수가 100회, 2차 코일의 감은 수가 500회일 때, 2차 코일의 전압(V₂)과 전류(I₂)는 1차 코일(V₁, I₁)에 비해 어떻게 되는가?",
        correct: "전압은 5배(5V₁)가 되고, 전류는 1/5배(0.2I₁)가 된다",
        distractors: [
          "전압과 전류 모두 5배가 된다",
          "전압은 1/5배가 되고, 전류는 5배가 된다",
          "전압은 5배가 되고, 전력도 5배로 증가한다",
          "전압은 25배가 되고, 전류는 1/25배가 된다"
        ],
        solution: "✅ V₁:V₂ = N₁:N₂ = 1:5 ⇒ V₂ = 5V₁이며, 전력 보존(V₁I₁ = V₂I₂)에 의해 I₂ = (1/5)I₁입니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        keywords: ["파동", "굴절", "전반사", "굴절률", "스넬", "광통신"],
        stem: "광섬유를 이용한 광통신에서 빛의 전반사가 일어나기 위한 필수 조건으로 옳은 것은?",
        correct: "빛이 굴절률이 큰 매질(코어)에서 작은 매질(클래딩)로 진행하며, 입사각이 임계각보다 커야 한다",
        distractors: [
          "빛이 굴절률이 작은 매질에서 큰 매질로 진행하며 입사각이 임계각보다 작아야 한다",
          "코어의 굴절률이 클래딩의 굴절률보다 작아야 한다",
          "입사각이 0°일 때 전반사가 가장 잘 일어난다",
          "빛의 진동수가 두 매질의 경계에서 급격히 변해야 한다"
        ],
        solution: "✅ 전반사 조건: ① 굴절률 n₁ > n₂ (속력이 느린 매질 → 빠른 매질), ② 입사각 > 임계각."
      },
      {
        difficulty: "중", type: "subjective", unitHint: "1단원",
        keywords: ["충격량", "운동량", "힘"],
        stem: "[물리학·주관식] 물체에 작용한 힘(F)과 힘이 작용한 시간(Δt)의 곱으로, 물체의 운동량 변화량과 같은 물리량(3글자)을 쓰시오.",
        answer: "충격량",
        solution: "✅ 정답: 충격량 (I = FΔt = Δp)"
      }
    ],

    // =========================================================================
    // [화학 전용]
    // =========================================================================
    chemistry: [
      {
        difficulty: "하", type: "objective", unitHint: "3단원",
        keywords: ["이온 결합", "공유 결합", "금속 결합", "화학 결합"],
        stem: "금속 원소와 비금속 원소 사이에서 전자의 이동으로 형성된 양이온과 음이온의 정전기적 인력에 의한 결합은?",
        correct: "이온 결합",
        distractors: ["공유 결합", "금속 결합", "수소 결합", "배위 결합"],
        solution: "✅ NaCl(염화나트륨)처럼 금속 양이온과 비금속 음이온의 정전기적 인력으로 형성되는 결합이 이온 결합입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "4단원",
        keywords: ["산화", "환원", "산화수", "전자"],
        stem: "산화·환원 반응에 대한 설명으로 옳은 것은?",
        correct: "전자를 잃거나 산화수가 증가하는 반응이 산화이며, 산화와 환원은 항상 동시에 일어난다",
        distractors: [
          "산소를 잃는 반응이 산화이고 전자를 잃는 반응이 환원이다",
          "산화 반응만 단독으로 일어난 뒤 시간이 지나 환원 반응이 일어난다",
          "금속이 양이온이 되는 과정은 전자를 얻는 환원 반응이다",
          "산화수가 감소한 물질은 환원제로 작용한다"
        ],
        solution: "✅ 산화(전자 잃음/산화수 증가)와 환원(전자 얻음/산화수 감소)은 동시성 원리에 따라 반드시 함께 일어납니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "4단원",
        keywords: ["중화 반응", "중화점", "HCl", "NaOH", "이온", "pH"],
        stem: "같은 농도의 묽은 염산(HCl)과 수산화나트륨 수용액(NaOH)을 혼합할 때, 중화점에서 일어나는 변화로 옳은 것은?",
        correct: "혼합 용액의 온도가 가장 높고 생성된 물 분자 수가 최대이며 알짜 이온(H⁺, OH⁻)이 모두 사라진다",
        distractors: [
          "혼합 용액의 전체 이온 수가 0이 되어 전류가 전혀 흐르지 않는다",
          "BTB 용액을 떨어뜨리면 노란색을 띤다",
          "중화열이 흡수되어 혼합 용액의 온도가 가장 낮아진다",
          "구경꾼 이온인 Na⁺과 Cl⁻이 침전물을 형성한다"
        ],
        solution: "✅ 중화점에서는 H⁺ + OH⁻ → H₂O가 완결되어 중화열로 온도가 최고에 달하며, 구경꾼 이온(Na⁺, Cl⁻)이 남아 전류는 흐릅니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "2단원",
        keywords: ["주기율표", "이온화 에너지", "전기음성도", "원자 반지름", "오비탈"],
        stem: "주기율표에서 같은 주기(2주기: Li → Ne)의 원자 번호가 커질수록 나타나는 주기적 성질 경향으로 옳은 것은?",
        correct: "유효 핵전하가 증가하여 원자 반지름은 대체로 작아지고, 제1 이온화 에너지는 대체로 커진다",
        distractors: [
          "전자 껍질 수가 늘어나 원자 반지름이 계속 커진다",
          "전기 음성도는 알칼리 금속(1족)에서 가장 크다",
          "비금속 원소보다 금속 원소의 제1 이온화 에너지가 항상 크다",
          "같은 족에서 원자 번호가 커질수록 원자 반지름이 작아진다"
        ],
        solution: "✅ 같은 주기에서는 전자 껍질 수는 같고 유효 핵전하가 커지므로 원자 반지름↓, 이온화 에너지↑ 경향을 보입니다(단, 2족↔13족, 15족↔16족 예외 존재)."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "1단원",
        keywords: ["몰", "몰농도", "아보가드로", "양적 관계", "분자량"],
        stem: "0℃, 1기압(기체 1몰 부피 22.4 L)에서 분자량이 44인 이산화탄소(CO₂) 기체 22 g에 대한 설명으로 옳은 것은?",
        correct: "기체의 양은 0.5몰이며, 부피는 11.2 L이고 포함된 전체 원자 수는 1.5 × 아보가드로 수이다",
        distractors: [
          "기체의 양은 2몰이며 부피는 44.8 L이다",
          "포함된 전체 원자 수는 0.5 × 아보가드로 수이다",
          "산소(O) 원자의 양은 0.5몰이다",
          "같은 온도·압력에서 메테인(CH₄) 16 g과 부피가 같다"
        ],
        solution: "✅ CO₂ 22 g = 22/44 = 0.5몰 → 부피 = 11.2 L. CO₂ 1분자당 원자 3개(C 1 + O 2)이므로 전체 원자 수 = 0.5 × 3 = 1.5몰입니다."
      },
      {
        difficulty: "중", type: "subjective", unitHint: "4단원",
        keywords: ["중화", "pH", "수소 이온"],
        stem: "[화학·주관식] 산과 염기가 반응하여 물과 염을 생성하며 열을 방출하는 반응을 무엇이라 하는가? (4글자, 띄어쓰기 무관)",
        answer: "중화반응|중화 반응",
        solution: "✅ 정답: 중화반응 (H⁺ + OH⁻ → H₂O + 중화열)"
      }
    ],

    // =========================================================================
    // [생명과학 전용]
    // =========================================================================
    biology: [
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        keywords: ["DNA", "RNA", "전사", "번역", "코돈", "단백질", "리보솜"],
        stem: "DNA 유전 정보의 흐름(중심 원리)에서 전사와 번역에 대한 설명으로 옳은 것은?",
        correct: "핵 속에서 DNA 한 가닥을 주형으로 mRNA가 합성(전사)되고, 리보솜에서 3염기 코돈에 따라 아미노산이 연결(번역)된다",
        distractors: [
          "세포질의 리보솜에서 DNA가 직접 아미노산 서열로 번역된다",
          "RNA 염기 서열에는 유라실(U) 대신 타이민(T)이 사용된다",
          "하나의 코돈은 2개의 염기로 이루어져 최대 16종의 아미노산을 지정한다",
          "전사 과정은 세포질에서 일어나고 번역 과정은 핵 속에서 일어난다"
        ],
        solution: "✅ 전사(핵: DNA → mRNA, U 사용) 후 번역(세포질 리보솜: 3염기 코돈 → 폴리펩타이드) 순서로 진행됩니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "2단원",
        keywords: ["뉴런", "활동전위", "탈분극", "재분극", "나트륨", "칼륨", "흥분 전도"],
        stem: "민말이집 뉴런의 축삭 돌기 한 지점에 역치 이상의 자극을 주었을 때 나타나는 막전위 변화로 옳은 것은?",
        correct: "탈분극 시 Na⁺ 통로가 열려 Na⁺이 세포 안으로 확산되며, 재분극 시 K⁺ 통로가 열려 K⁺이 세포 밖으로 확산된다",
        distractors: [
          "탈분극 시 K⁺이 세포 안으로 능동 수송되어 막전위가 상승한다",
          "재분극 시 Na⁺이 세포 밖으로 확산되어 막전위가 하강한다",
          "분극 상태(휴지 전위)에서는 세포 안쪽이 바깥쪽보다 양(+)전하를 띤다",
          "자극의 세기가 커질수록 활동 전위의 최대 크기(진폭)도 비례해서 커진다"
        ],
        solution: "✅ 탈분극(Na⁺ 유입, 촉진 확산) → 재분극(K⁺ 유출, 촉진 확산)이며, 실무율에 따라 활동 전위의 크기는 일정하고 자극이 강하면 빈도가 증가합니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "2단원",
        keywords: ["항상성", "인슐린", "글루카곤", "혈당량", "호르몬", "이자"],
        stem: "식사 직후 혈당량이 높아졌을 때 우리 몸의 항상성 조절 과정으로 옳은 것은?",
        correct: "이자의 β세포에서 인슐린이 분비되어 간에서 포도당을 글리코젠으로 합성하고 세포의 포도당 흡수를 촉진한다",
        distractors: [
          "이자의 α세포에서 글루카곤이 분비되어 혈당량을 낮춘다",
          "부신 속질에서 에피네프린이 분비되어 글리코젠 합성을 촉진한다",
          "인슐린은 간에 저장된 글리코젠을 포도당으로 분해하여 혈액으로 방출한다",
          "교감 신경이 흥분하여 인슐린 분비를 크게 증가시킨다"
        ],
        solution: "✅ 고혈당 시 부교감 신경 → 이자 β세포 → 인슐린 분비 → 포도당 → 글리코젠 전환 및 세포 흡수 촉진으로 혈당량을 낮춥니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "2단원",
        keywords: ["항원", "항체", "면역", "기억 세포", "형질 세포", "백신"],
        stem: "특이적 방어 작용(체액성 면역)에서 1차 면역 반응과 2차 면역 반응을 비교한 설명으로 옳은 것은?",
        correct: "동일한 항원이 재침입하면 기억 세포가 빠르게 형질 세포로 분화하여 1차 반응보다 훨씬 빠르고 다량의 항체를 생성한다",
        distractors: [
          "2차 면역 반응에서는 기억 세포가 직접 항체를 분비하여 항원을 제거한다",
          "백신 접종은 1차 면역 반응을 생략하고 곧바로 항체를 외부에서 주입하는 방식이다",
          "형질 세포는 항원 침입 전에도 혈액 속에 평생 남아 다음 감염에 대비한다",
          "1차 면역 반응이 2차 면역 반응보다 항체 생성 잠복기가 더 짧다"
        ],
        solution: "✅ 백신은 약독화 항원으로 1차 면역(기억 세포 형성)을 유도하며, 재침입 시 기억 세포가 형질 세포로 신속 분화해(기억 세포 자체가 항체를 분비하지 않음!) 대량의 항체를 생산합니다."
      },
      {
        difficulty: "하", type: "subjective", unitHint: "1단원",
        keywords: ["세포 호흡", "ATP", "미토콘드리아"],
        stem: "[생명과학·주관식] 세포 호흡 과정에서 포도당이 분해될 때 방출되는 에너지를 저장하여 생명 활동에 직접 사용하는 고에너지 인산 화합물(영문 약자 3글자)을 쓰시오.",
        answer: "ATP|atp",
        solution: "✅ 정답: ATP (아데노신 삼인산)"
      }
    ],

    // =========================================================================
    // [통합과학 / 중·초등 과학 전용]
    // =========================================================================
    integrated_science: [
      {
        difficulty: "하", type: "objective", unitHint: "1단원",
        keywords: ["화학 결합", "이온 결합", "공유 결합", "원소", "주기율표"],
        stem: "원소의 주기성과 화학 결합에 대한 설명으로 옳은 것은?",
        correct: "같은 족 원소는 원자가 전자 수가 같아 화학적 성질이 비슷하며, 비금속 원소끼리는 전자쌍을 공유하여 공유 결합을 형성한다",
        distractors: [
          "같은 주기 원소는 원자가 전자 수가 모두 같다",
          "알칼리 금속은 물과 전혀 반응하지 않는 매우 안정한 원소이다",
          "비활성 기체는 원자가 전자가 1개여서 반응성이 매우 크다",
          "이온 결합 물질은 고체 상태에서도 자유롭게 전류가 흐른다"
        ],
        solution: "✅ 같은 족은 원자가 전자 수가 같아 화학적 성질이 유사하며, 이온 결합 물질은 고체에서는 전류가 흐르지 않고 액체·수용액에서 전류가 흐릅니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "2단원",
        keywords: ["중력", "자유 낙하", "수평 투사", "충격량", "생명 시스템", "지구 시스템"],
        stem: "지구 시스템과 역학 시스템에서 중력의 역할에 대한 설명으로 옳은 것은?",
        correct: "공기 저항이 없을 때 같은 높이에서 자유 낙하한 물체와 수평으로 던진 물체는 연직 방향 중력 가속도가 같아 동시에 지면에 도달한다",
        distractors: [
          "수평으로 빠르게 던진 물체일수록 중력이 작아져 지면에 늦게 떨어진다",
          "질량이 큰 물체일수록 진공 상태에서 더 큰 중력 가속도로 낙하한다",
          "대기권의 공기와 해양의 물은 중력이 없어도 지구 표면에 붙어 순환한다",
          "수평 방향으로 던진 물체는 수평 방향으로도 중력을 받아 등가속도 운동을 한다"
        ],
        solution: "✅ 수평 투사 물체는 수평 방향 등속 직선 운동, 연직 방향 자유 낙하 운동을 독립적으로 수행하므로 자유 낙하 물체와 동시에 지면에 닿습니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        keywords: ["산화", "환원", "중화", "지질 시대", "생물 다양성", "판 구조론"],
        stem: "지질 시대와 생물의 진화·지구 환경 변화에 대한 설명으로 옳은 것은?",
        correct: "선캄브리아 시대 남세균의 광합성으로 대기 중 산소 농도가 증가하고 오존층이 형성되어 고생대에 육상 생물이 출현할 수 있었다",
        distractors: [
          "공룡과 암모나이트는 고생대를 대표하는 표준 화석이다",
          "삼엽충은 신생대 바다에서 번성하다가 빙하기에 멸종하였다",
          "오존층은 적외선을 흡수하여 지구의 온실 효과를 제거하였다",
          "생물 대멸종은 고생대 말에 단 한 번만 일어났다"
        ],
        solution: "✅ 남세균 광합성 → 산소 축적 → 오존층 형성(자외선 차단) → 고생대 육상 생물 진출! 삼엽충(고생대), 공룡·암모나이트(중생대), 화폐석·매머드(신생대)."
      }
    ],

    // =========================================================================
    // [사회 · 경제 · 정치와법 · 윤리 · 지리]
    // =========================================================================
    economy: [
      {
        difficulty: "중", type: "objective", unitHint: "1단원",
        keywords: ["기회비용", "매몰비용", "합리적 선택", "편익"],
        stem: "합리적 선택을 할 때 반드시 고려해야 할 '기회비용'에 대한 설명으로 옳은 것은?",
        correct: "어떤 대안을 선택함으로써 포기한 다른 대안들 중 가장 가치가 큰 것(명시적+암묵적 비용)",
        distractors: ["이미 지출되어 회수할 수 없는 매몰 비용의 총합", "포기한 모든 대안의 가치를 전부 더한 금액", "현금으로 직접 지출한 명시적 비용만을 의미", "선택으로 얻게 되는 편익에서 세금을 뺀 값"],
        solution: "✅ 기회비용 = 명시적 비용 + 암묵적 비용이며, 매몰 비용은 선택 시 제외해야 합니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "2단원",
        keywords: ["시장 실패", "외부 효과", "피구세", "공공재"],
        stem: "시장 실패의 유형 중 '외부 불경제(부정적 외부효과)'의 사례와 그 해결 방안이 올바르게 짝지어진 것은?",
        correct: "공장의 폐수 방류 — 환경오염 부담금(피구세) 부과",
        distractors: ["독감 예방 접종 — 소비세 추가 부과", "국방·치안 서비스 — 민간 기업 완전 민영화", "과수원 옆 양봉업 — 보조금 삭감", "자연 독점 기업 — 가격 상한제 폐지"],
        solution: "✅ 부정적 외부효과는 세금·부담금 부과나 배출권 거래제 등으로 외부 비용을 내부화해야 합니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "1단원",
        keywords: ["매몰비용", "기회비용", "순편익", "합리적 선택"],
        stem: "예매한 2만 원 영화표(환불 불가)를 보는 편익은 5만 원이고, 같은 시간 아르바이트를 하면 4만 원을 벌 수 있다. 합리적 선택으로 옳은 것은?",
        correct: "영화 관람의 편익(5만)이 기회비용(아르바이트 4만)보다 크므로 영화를 보는 것이 합리적이다",
        distractors: ["티켓값 2만 원을 더해 기회비용이 6만 원이므로 아르바이트가 합리적이다", "환불 불가 티켓값이 아까우므로 편익과 무관하게 영화를 봐야 한다", "순편익이 0원이므로 두 선택의 가치가 동일하다", "매몰 비용 2만 원을 아르바이트 수입에서 차감해야 한다"],
        solution: "✅ 환불 불가 티켓값 2만 원은 매몰 비용이므로 제외! 편익(5만) > 기회비용(4만)이므로 영화 관람이 합리적입니다."
      }
    ],
    politics: [
      {
        difficulty: "하", type: "objective", unitHint: "1단원",
        keywords: ["헌법", "기본권", "사회권", "자유권"],
        stem: "헌법상 기본권 중 인간다운 생활을 할 권리, 교육을 받을 권리, 근로의 권리 등에 해당하는 것은?",
        correct: "사회권",
        distractors: ["자유권", "참정권", "청구권", "저항권"],
        solution: "✅ 사회권은 국가에 인간다운 생활 보장을 적극적으로 요구할 수 있는 현대적 기본권입니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "2단원",
        keywords: ["대통령제", "의원내각제", "권력 분립", "선거"],
        stem: "전형적인 대통령제와 의원내각제를 비교한 설명으로 옳은 것은?",
        correct: "대통령제는 엄격한 권력 분립을 바탕으로 하며, 의원내각제는 의회 다수당이 내각을 구성하는 권력 융합적 성격을 띤다",
        distractors: ["대통령제에서는 의회가 내각 불신임권을 행사할 수 있다", "의원내각제에서는 행정부 수반이 의회 의원을 겸직할 수 없다", "대통령제에서는 대통령이 법률안 거부권을 가질 수 없다", "의원내각제에서는 국가 원수와 행정부 수반이 항상 동일인이다"],
        solution: "✅ 대통령제는 의회·행정부 별도 선출(엄격한 권력 분립), 의원내각제는 의원·각료 겸직 및 내각 불신임권·의회 해산권이 특징입니다."
      }
    ],
    ethics: [
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        keywords: ["롤스", "정의론", "무지의 베일", "차등의 원칙"],
        stem: "존 롤스(J. Rawls)의 정의론에서 '무지의 베일'을 가정한 원초적 입장에서 합의되는 정의의 원칙으로 가장 옳은 것은?",
        correct: "최소 수혜자에게 최대 이익이 돌아가도록 불평등을 허용하는 차등의 원칙",
        distractors: ["개인의 사유재산을 전면 폐지하는 결과의 절대 평등", "국가 개입을 완전히 배제하는 무제한 자유방임", "능력과 업적에 따른 절대적 차등 분배", "다수결로 소수자의 기본적 자유를 제한하는 원칙"],
        solution: "✅ 롤스는 평등한 자유의 원칙(최우선)과 기회균등·차등의 원칙을 제시했습니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        keywords: ["노직", "소유 권리론", "최소 국가", "재분배"],
        stem: "로버트 노직(R. Nozick)의 '소유 권리론' 입장에서 재분배 정책을 비판하는 핵심 근거로 옳은 것은?",
        correct: "정당한 취득과 이전을 거친 재산에 대한 강제 과세는 개인의 자기 소유권을 침해한다",
        distractors: ["최소 수혜자의 복지를 극대화하기 위해 누진세를 강화해야 한다", "모든 천부적 재능은 공동체의 공동 자산으로 간주해야 한다", "국가는 적극적 복지 국가로서 소득 격차를 없애야 한다", "분배의 결과 자체가 평등해야만 절차도 정당해진다"],
        solution: "✅ 노직은 취득·이전·교정의 절차적 정의만 충족되면 결과의 불평등도 정당하다는 최소 국가론을 주장했습니다."
      }
    ],
    geography: [
      {
        difficulty: "중", type: "objective", unitHint: "1단원",
        keywords: ["기후", "지형", "열대", "건조", "온대", "계절풍"],
        stem: "동아시아 온대 계절풍 기후 지역(한국·중국 동부·일본)의 전통 농업과 기후 특징으로 옳은 것은?",
        correct: "여름철 고온 다습한 남동 계절풍의 영향으로 벼농사가 크게 발달하였다",
        distractors: ["여름철 고온 건조하고 겨울철 온난 습윤하여 수목 농업이 중심이다", "연중 편서풍의 영향으로 연교차가 매우 작은 서안 해양성 기후이다", "연 강수량이 250 mm 미만인 사막 기후가 광범위하게 분포한다", "겨울철에 해양에서 불어오는 따뜻한 바람으로 집중 호우가 내린다"],
        solution: "✅ 동아시아는 여름철 고온 다습(남동 계절풍), 겨울철 한랭 건조(북서 계절풍)하여 벼농사에 유리합니다."
      }
    ],
    social: [
      {
        difficulty: "하", type: "objective", unitHint: "1단원",
        keywords: ["통합적 관점", "사회 현상", "시간적", "공간적"],
        stem: "사회 현상을 시간적·공간적·사회적·윤리적 관점에서 종합적으로 살펴보는 접근 방식을 무엇이라 하는가?",
        correct: "통합적 관점",
        distractors: ["단일 인과 관점", "경제 환원주의", "문화 절대주의", "환경 결정론"],
        solution: "✅ 사회 현상은 시간·공간·사회·윤리의 4가지 통합적 관점으로 분석해야 본질을 정확히 파악할 수 있습니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "5단원",
        keywords: ["문화 상대주의", "자문화 중심주의", "문화 사대주의", "문화"],
        stem: "다른 사회의 문화를 그 사회가 처한 특수한 환경과 역사적 맥락 속에서 이해하려는 태도는?",
        correct: "문화 상대주의",
        distractors: ["자문화 중심주의", "문화 사대주의", "극단적 문화 상대주의", "문화 지체 현상"],
        solution: "✅ 문화 상대주의는 문화 간 우열을 가리지 않고 맥락을 존중하되, 인류 보편 가치를 해치는 극단적 문화 상대주의와는 구별됩니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        keywords: ["롤스", "정의", "인권", "사회 불평등"],
        stem: "존 롤스(J. Rawls)의 정의론에서 '무지의 베일'을 가정한 원초적 입장에서 도출되는 분배 원칙으로 옳은 것은?",
        correct: "최소 수혜자에게 최대 이익이 돌아가도록 하는 차등의 원칙",
        distractors: ["사유재산의 전면 폐지", "국가의 완전한 개입 중단", "업적에 따른 절대 불평등", "다수결에 의한 소수자 기본권 제한"],
        solution: "✅ 롤스는 평등한 자유의 원칙과 최소 수혜자 우선 배려(차등의 원칙)를 주장했습니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "4단원",
        keywords: ["기회비용", "매몰비용", "시장 실패", "외부효과"],
        stem: "합리적 선택과 시장 실패에 대한 설명으로 옳은 것은?",
        correct: "매몰 비용은 이미 회수 불가능하므로 의사 결정 시 고려하지 않으며, 선택의 기회비용은 명시적 비용과 암묵적 비용의 합이다",
        distractors: ["기회비용은 포기한 모든 대안의 가치를 전부 합산한 금액이다", "부정적 외부효과가 발생하면 사회적 적정량보다 과소 생산된다", "공공재는 배제성과 경합성이 모두 강한 재화이다", "독과점 시장은 완전 경쟁 시장보다 사회적 잉여가 크다"],
        solution: "✅ 기회비용 = 명시적+암묵적 비용, 매몰비용 제외! 공공재는 비배제성·비경합성을 지닙니다."
      },
      {
        difficulty: "중", type: "subjective", unitHint: "4단원",
        keywords: ["기회비용", "합리적 선택"],
        stem: "[통합사회·주관식] 어떤 선택을 함으로써 포기해야 하는 다른 대안들 중 가장 가치가 큰 것을 뜻하는 경제 용어(4글자)를 쓰시오.",
        answer: "기회비용",
        solution: "✅ 정답: 기회비용"
      }
    ],

    korean: [
      {
        difficulty: "하", type: "objective", unitHint: "3단원",
        keywords: ["비음화", "음운 변동", "발음", "교체"],
        stem: "단어 '국물'이 [궁물]로 발음될 때 적용된 음운 변동 현상은?",
        correct: "비음화 (교체)",
        distractors: ["유음화 (교체)", "구개음화 (교체)", "자음군 단순화 (탈락)", "거센소리되기 (축약)"],
        solution: "✅ 파열음 'ㄱ'이 비음 'ㅁ' 앞에서 비음 'ㅇ'으로 바뀌는 비음화(교체)입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        keywords: ["구개음화", "음운 변동", "형태소"],
        stem: "단어 '같이'가 [가치]로 발음되는 현상(구개음화)의 필수 조건으로 옳은 것은?",
        correct: "끝소리 'ㄷ, ㅌ'이 모음 'ㅣ'나 반모음 'ㅣ'로 시작하는 형식 형태소를 만날 때",
        distractors: ["한 형태소 내부에서 'ㄷ, ㅌ' 뒤에 모음 'ㅣ'가 올 때", "'ㄷ, ㅌ' 뒤에 실질 형태소 '이'가 결합할 때", "'ㄱ, ㅋ'이 모음 'ㅣ'를 만날 때", "받침 'ㅅ' 뒤에 모음 'ㅣ'가 올 때"],
        solution: "✅ 구개음화는 실질 형태소 끝소리 'ㄷ, ㅌ'이 '형식 형태소(조사·접사)' 모음 'ㅣ'를 만날 때만 일어납니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "1단원",
        keywords: ["역설법", "반어법", "시적 화자", "문학"],
        stem: "'찬란한 슬픔의 봄', '소리 없는 아우성'처럼 겉으로는 모순되지만 그 속에 깊은 진실을 담는 표현법은?",
        correct: "역설법",
        distractors: ["반어법", "설의법", "도치법", "점층법"],
        solution: "✅ 문장 자체에 논리적 모순이 드러나면 역설법, 속마음과 반대로 말하면 반어법입니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        keywords: ["교체", "축약", "탈락", "음운"],
        stem: "다음 중 음운의 개수 변화(탈락 또는 축약)가 일어나지 않고 '교체'만 일어난 단어는?",
        correct: "작년 [장년]",
        distractors: ["좋다 [조타]", "값도 [갑또]", "놓고 [노코]", "솔+나무 → 소나무"],
        solution: "✅ '작년[장년]'은 비음화(교체)만 일어나 음운 개수가 유지됩니다."
      }
    ],

    english: [
      {
        difficulty: "하", type: "objective", unitHint: "3단원",
        keywords: ["관계대명사", "which", "what", "어법"],
        stem: "다음 빈칸에 들어갈 어법상 가장 적절한 말은?\n\"The book (     ) I bought yesterday was very helpful for my exam.\"",
        correct: "which",
        distractors: ["what", "who", "where", "whom"],
        solution: "✅ 선행사 'The book'(사물) 뒤에 목적어가 빠진 불완전한 절이 오므로 which(또는 that)가 정답입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        keywords: ["Despite", "Although", "전치사", "접속사"],
        stem: "다음 빈칸에 들어갈 가장 적절한 것은?\n\"(     ) the heavy rain, the students finished the outdoor project on time.\"",
        correct: "Despite",
        distractors: ["Although", "Even though", "Because", "While"],
        solution: "✅ 뒤에 명사구(the heavy rain)가 왔으므로 전치사 Despite가 정답입니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        keywords: ["수일치", "The number of", "어법"],
        stem: "다음 문장에서 어법상 틀린 부분을 바르게 고친 것은?\n\"The number of students who enjoy reading books are increasing steadily.\"",
        correct: "are → is (주어가 'The number of ~'이므로 단수 취급)",
        distractors: ["who → which", "enjoy → enjoys", "reading → to read", "steadily → steady"],
        solution: "✅ 'The number of + 복수명사'는 '~의 수'라는 단수 주어이므로 단수 동사 is를 씁니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "3단원",
        keywords: ["분사구문", "어법", "수동"],
        stem: "다음 중 분사구문의 의미상 주어가 주절의 주어와 일치하며 어법상 완벽한 문장은?",
        correct: "Surprised by the sudden news, she could not say a word.",
        distractors: [
          "Surprising by the sudden news, she could not say a word.",
          "Walking down the street, the heavy rain started suddenly.",
          "Having finish his homework, Tom went out to play.",
          "Not knowing what to do, the problem became worse."
        ],
        solution: "✅ 주어 she가 뉴스에 의해 놀람을 당한 수동 관계이므로 과거분사 Surprised가 정확합니다."
      }
    ],

    history: [
      {
        difficulty: "하", type: "objective", unitHint: "1단원",
        keywords: ["삼국", "한강", "근초고왕", "광개토대왕", "진흥왕"],
        stem: "삼국 시대 백제 근초고왕, 고구려 광개토대왕·장수왕, 신라 진흥왕이 공통적으로 장악하며 전성기를 이끈 핵심 지역은?",
        correct: "한강 유역",
        distractors: ["압록강 하류", "대동강 유역", "낙동강 하류", "영산강 유역"],
        solution: "✅ 한강 유역은 비옥한 농경지와 중국과의 직접 교역로를 확보할 수 있어 삼국 전성기의 핵심 지표입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "2단원",
        keywords: ["갑오개혁", "신분제", "과거제"],
        stem: "1894년 갑오개혁의 주요 내용으로 옳은 것은?",
        correct: "신분제(공사 노비법) 폐지, 과거제 폐지, 조혼 금지 및 과부 재가 허용",
        distractors: ["광무 연호 제정과 대한국 국제 반포", "삼정이정청 설치와 경복궁 중건", "토지 조사 사업 실시와 회사령 제정", "흥선대원군의 서원 철폐와 호포제 실시"],
        solution: "✅ 갑오개혁(1894)은 근대적 신분제·과거제 폐지, 은 본위 화폐 제도, 조세 금납화를 단행했습니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        keywords: ["3·1 운동", "임시 정부", "문화 통치"],
        stem: "1919년 3·1 운동이 한국 독립운동사에 끼친 직접적 영향으로 가장 옳은 것은?",
        correct: "대한민국 임시 정부 수립의 계기가 되었고, 일제가 통치 방식을 무단 통치에서 문화 통치로 전환하였다",
        distractors: ["일제가 민족 말살 통치를 시작하고 징병제를 즉각 시행하였다", "독립협회가 창설되어 만민공동회를 개최하였다", "을사늑약이 체결되어 외교권이 박탈되었다", "신민회가 조직되어 국채보상운동을 주도하였다"],
        solution: "✅ 3·1 운동 이후 민주공화제 대한민국 임시 정부가 상하이에 수립되었습니다."
      }
    ],

    info: [
      {
        difficulty: "하", type: "objective", unitHint: "2단원",
        keywords: ["스택", "LIFO", "큐", "FIFO", "자료구조"],
        stem: "가장 나중에 들어온 데이터가 가장 먼저 나가는(LIFO: Last-In First-Out) 자료구조는?",
        correct: "스택 (Stack)",
        distractors: ["큐 (Queue)", "배열 (Array)", "해시 테이블", "이진 트리"],
        solution: "✅ 스택은 LIFO(후입선출), 큐는 FIFO(선입선출) 구조입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        keywords: ["이진 탐색", "시간 복잡도", "알고리즘"],
        stem: "정렬된 배열에서 매 단계 탐색 범위를 절반씩 줄여나가는 '이진 탐색(Binary Search)'의 최악 시간 복잡도는?",
        correct: "O(log n)",
        distractors: ["O(1)", "O(n)", "O(n²)", "O(2ⁿ)"],
        solution: "✅ 탐색 범위가 매 단계 1/2로 줄어들므로 최대 log₂n번 만에 탐색이 완료됩니다."
      }
    ]
  };

  // --------------------------------------------------------------------------
  // 5. 학생 성취 난이도 프로파일 계산기
  // --------------------------------------------------------------------------
  function computeStudentMastery(solveLogs, notes, subject) {
    const allLogs = Array.isArray(solveLogs) ? solveLogs : [];
    const allNotes = Array.isArray(notes) ? notes : [];
    const subjLogs = allLogs.filter(l => !subject || l.subject === subject);
    const subjNotes = allNotes.filter(n => !subject || n.subject === subject);

    const solvedCount = subjLogs.length;
    const correctCount = subjLogs.filter(l => l.correct).length;
    const correctRate = solvedCount > 0 ? Math.round((correctCount / solvedCount) * 100) : null;

    const unitWeakScore = {};
    subjNotes.forEach(n => { const u = n.unit || "일반 단원"; unitWeakScore[u] = (unitWeakScore[u] || 0) + 2; });
    subjLogs.filter(l => !l.correct).forEach(l => { const u = l.unit || "일반 단원"; unitWeakScore[u] = (unitWeakScore[u] || 0) + 1; });
    const weakUnits = Object.entries(unitWeakScore).sort((a, b) => b[1] - a[1]).map(x => x[0]);

    let levelCode = "중";
    let levelLabel = "초기 진단 배치 (하·중·상 균형)";
    let diffWeights = { 하: 0.30, 중: 0.45, 상: 0.20, 최상: 0.05 };

    if (solvedCount >= 3 || subjNotes.length >= 2) {
      const effRate = correctRate !== null ? correctRate : 50;
      if (effRate < 55) {
        levelCode = "하";
        levelLabel = `기초 보강 단계 (정답률 ${effRate}% → 하·중 집중)`;
        diffWeights = { 하: 0.50, 중: 0.35, 상: 0.15, 최상: 0.00 };
      } else if (effRate < 80) {
        levelCode = "중";
        levelLabel = `표준→심화 도약 (정답률 ${effRate}% → 중·상 집중)`;
        diffWeights = { 하: 0.15, 중: 0.45, 상: 0.30, 최상: 0.10 };
      } else if (effRate < 92) {
        levelCode = "상";
        levelLabel = `상위권 변별 대비 (정답률 ${effRate}% → 상·최상 집중)`;
        diffWeights = { 하: 0.05, 중: 0.25, 상: 0.45, 최상: 0.25 };
      } else {
        levelCode = "최상";
        levelLabel = `최상위 킬러 정복 (정답률 ${effRate}% → 최상 집중)`;
        diffWeights = { 하: 0.00, 중: 0.15, 상: 0.40, 최상: 0.45 };
      }
    }

    return { solvedCount, correctCount, correctRate, noteCount: subjNotes.length, weakUnits, levelCode, levelLabel, diffWeights };
  }

  function pickDifficultyByWeights(weights, idx) {
    const order = ["하", "중", "상", "최상"];
    const w = order.map(d => Math.max(0, Number(weights[d]) || 0));
    const sum = w.reduce((a, b) => a + b, 0) || 1;
    const target = ((idx * 0.6180339887) + Math.random() * 0.25) % 1;
    let acc = 0;
    for (let i = 0; i < order.length; i++) {
      acc += w[i] / sum;
      if (target <= acc) return order[i];
    }
    return "중";
  }

  function scoreTopicRelevance(item, contextText, targetDiff, targetUnit) {
    let score = 0;
    const lowCtx = String(contextText || "").toLowerCase();
    if (lowCtx && Array.isArray(item.keywords)) {
      item.keywords.forEach(kw => {
        if (lowCtx.includes(kw.toLowerCase())) score += 10;
      });
    }
    if (item.difficulty === targetDiff) score += 4;
    if (targetUnit && item.unitHint && String(targetUnit).includes(item.unitHint)) score += 3;
    return score;
  }

  // --------------------------------------------------------------------------
  // 6. 과목·주제 엄격 일치 단원 문항 1개 생성 (교차 과목 출제 원천 차단!)
  // --------------------------------------------------------------------------
  function buildSingleBuiltinQuestion({ subject, publisher, unit, difficulty, format, tagLabel, idx, usedStems, topicContext = "" }) {
    const fam = classifySubjectFamily(subject);
    const diff = DIFF_ORDER.includes(difficulty) ? difficulty : "중";

    if (fam === "math") {
      const mq = generateMathProblem(subject, unit, diff, format, idx);
      mq.publisher = publisher;
      mq.compositionTag = tagLabel;
      mq.attempts = 38 + ((idx * 17) % 95);
      mq.correctCount = Math.max(4, Math.round(mq.attempts * ({ 하: 0.78, 중: 0.58, 상: 0.36, 최상: 0.21 }[diff] || 0.55)));
      mq.engineSource = "builtin_math_0won";
      return mq;
    }

    // 오직 해당 과목 전용 문제은행만 조회! (지구과학이면 CURATED_BANK.earth만 조회, 물리/화학 절대 제외!)
    const bank = CURATED_BANK[fam] || [];
    const wantType = format === "subjective" ? "subjective" : (format === "objective" ? "objective" : null);

    const candidates = bank
      .filter(item => !usedStems.has(item.stem) && (!wantType || item.type === wantType))
      .map(item => ({ item, score: scoreTopicRelevance(item, topicContext, diff, unit) }))
      .sort((a, b) => b.score - a.score);

    const picked = candidates.length > 0 ? candidates[0].item : null;

    if (picked) {
      usedStems.add(picked.stem);
      const qObj = picked.type === "subjective"
        ? { question: picked.stem, answer: picked.answer }
        : formatMcq(picked.stem, picked.correct, picked.distractors);
      const att = 44 + ((idx * 13) % 110);
      const rate = { 하: 0.79, 중: 0.59, 상: 0.39, 최상: 0.22 }[picked.difficulty] || 0.56;
      return {
        id: `CUR-${fam}-${Date.now()}-${idx}-${randInt(10, 99)}`,
        subject,
        publisher,
        unit: unit || picked.unitHint || subject,
        difficulty: picked.difficulty,
        type: picked.type,
        compositionTag: tagLabel,
        attempts: att,
        correctCount: Math.max(5, Math.round(att * rate)),
        question: qObj.question,
        answer: qObj.answer,
        solution: picked.solution,
        engineSource: `builtin_${fam}_0won`
      };
    }

    // 2순위: 전용 문제은행 소진 시에도 반드시 해당 과목명 + 단원명 기반 구조화 문항 생성 (타 과목 절대 혼합 X)
    const isSubj = format === "subjective" || (format === "mixed" && idx % 4 === 3);
    const shortUnit = String(unit || subject).replace(/^\d+단원\.\s*/, "");
    const att = 40 + ((idx * 19) % 85);
    const rate = { 하: 0.76, 중: 0.56, 상: 0.35, 최상: 0.19 }[diff] || 0.55;

    if (isSubj) {
      return {
        id: `UNIT-${fam}-${Date.now()}-${idx}-${randInt(10, 99)}`,
        subject, publisher, unit: unit || subject, difficulty: diff, type: "subjective",
        compositionTag: tagLabel, attempts: att, correctCount: Math.max(4, Math.round(att * rate)),
        question: `[${subject} · ${publisher} · 주관식 #${idx + 1}] (${shortUnit})\n자료 해석형 문항에서 제시된 조건의 예외를 검증하기 위해 대입해 보는 반대 사례를 두 글자로 쓰시오.`,
        answer: "반례",
        solution: `✅ 정답: 반례 — [${subject} · ${shortUnit}] 심화 문항 검증의 핵심 도구입니다.`,
        engineSource: `builtin_${fam}_template_0won`
      };
    }

    const mcq = formatMcq(
      `[${subject} · ${publisher} · ${diff} 변형 #${idx + 1}] '${shortUnit}' 단원의 자료와 <보기>를 판별할 때 가장 타당한 해석 기준은?`,
      "자료의 기준 시점·단위·방향(경향성)을 먼저 확인하고 예외 조건과 대조하여 참·거짓을 판별한다",
      [
        "제시된 그래프나 지도 자료를 보지 않고 암기된 일반론만으로 단정한다",
        "상대적 비율(%)과 절대적 수치를 동일한 의미로 해석한다",
        "조건이 바뀐 상황에서도 초기 조건의 결론을 그대로 유지한다",
        "한 가지 조건만 맞으면 나머지 <보기> 조건은 검토하지 않는다"
      ]
    );
    return {
      id: `UNIT-${fam}-${Date.now()}-${idx}-${randInt(10, 99)}`,
      subject, publisher, unit: unit || subject, difficulty: diff, type: "objective",
      compositionTag: tagLabel, attempts: att, correctCount: Math.max(4, Math.round(att * rate)),
      question: mcq.question,
      answer: mcq.answer,
      solution: `✅ [${subject} · ${shortUnit}] 내신·수능 자료 해석형 변별 포인트는 단위·방향·예외 조건의 정확한 대조입니다.`,
      engineSource: `builtin_${fam}_template_0won`
    };
  }

  // --------------------------------------------------------------------------
  // 7. 족보 출제 빌더 (과목 엄격 일치 + 오답 0건 즉시 출제 + 성취도 적응형)
  // --------------------------------------------------------------------------
  function buildJokboSet({ subject, publisher, units, count, format, schoolName, serverBank, examPapers, mastery }) {
    const safeUnits = (units && units.length) ? units : [subject];
    const targetFam = classifySubjectFamily(subject);
    const usedStems = new Set();
    const out = [];
    let schoolDbCount = 0, serverBankCount = 0, builtinCount = 0;

    const schoolExamQs = [];
    (examPapers || []).forEach(ex => {
      if (ex.subject && classifySubjectFamily(ex.subject) !== targetFam) return;
      const isMySchool = schoolName && ex.schoolName === schoolName;
      const isMyPub = publisher && ex.publisher === publisher;
      (ex.questions || []).forEach(q => {
        if (format !== "mixed" && q.type && q.type !== format) return;
        schoolExamQs.push({
          ...q,
          subject: ex.subject || subject,
          publisher: q.publisher || ex.publisher || publisher,
          compositionTag: isMySchool ? `🏫 ${ex.schoolName} 실전족보` : (isMyPub ? `📚 ${publisher} 족보DB` : `📜 타교 족보DB`),
          _priority: (isMySchool ? 3 : 0) + (isMyPub ? 2 : 0) + (q.difficulty === mastery.levelCode ? 2 : 0)
        });
      });
    });
    schoolExamQs.sort((a, b) => (b._priority || 0) - (a._priority || 0));

    const bankQs = (serverBank || [])
      .filter(q => classifySubjectFamily(q.subject) === targetFam && (format === "mixed" || q.type === format))
      .map(q => ({
        ...q,
        compositionTag: q.publisher === publisher ? `🧬 중앙DB·${publisher}` : "🧬 중앙 문제은행",
        _priority: (q.publisher === publisher ? 2 : 0) + (q.difficulty === mastery.levelCode ? 3 : 0) + (mastery.weakUnits.includes(q.unit) ? 2 : 0)
      }))
      .sort((a, b) => (b._priority || 0) - (a._priority || 0));

    for (const q of schoolExamQs) {
      if (out.length >= count) break;
      if (usedStems.has(q.question)) continue;
      usedStems.add(q.question); out.push(q); schoolDbCount++;
    }
    for (const q of bankQs) {
      if (out.length >= count) break;
      if (usedStems.has(q.question)) continue;
      usedStems.add(q.question); out.push(q); serverBankCount++;
    }

    let idx = 0;
    while (out.length < count) {
      const targetUnit = (mastery.weakUnits.length > 0 && idx % 2 === 0)
        ? mastery.weakUnits[idx % mastery.weakUnits.length]
        : safeUnits[idx % safeUnits.length];
      const targetDiff = pickDifficultyByWeights(mastery.diffWeights, idx);
      out.push(buildSingleBuiltinQuestion({
        subject, publisher, unit: targetUnit, difficulty: targetDiff, format,
        tagLabel: mastery.solvedCount >= 3 ? `📜 성취맞춤 족보(${targetDiff})` : `📜 기본 족보(${publisher})`,
        idx, usedStems, topicContext: targetUnit
      }));
      builtinCount++; idx++;
    }

    const stage = schoolDbCount > 0 ? 3 : (mastery.solvedCount >= 3 || mastery.noteCount >= 2 ? 2 : 1);
    const stageLabel = stage === 3
      ? "Stage 3: 실제 학교 족보 DB + 성취 난이도 적응형 (AI 비용 0원)"
      : stage === 2
        ? `Stage 2: 학생 성취 난이도 반영 적응형 (${mastery.levelLabel} · AI 비용 0원)`
        : "Stage 1: 기본 내장 교육과정 족보 엔진 (오답 없어도 즉시 풀이 · AI 비용 0원)";

    return { questions: out, meta: { stage, stageLabel, schoolDbCount, serverBankCount, builtinCount, mastery, aiCostWon: 0 } };
  }

  // --------------------------------------------------------------------------
  // 8. 실전·맞춤 출제 빌더 (과목 엄격 일치!)
  // --------------------------------------------------------------------------
  function buildPersonalizedSet({ subject, publisher, units, count, format, workbook, userNotes, serverBank, mastery, memberId }) {
    const safeUnits = (units && units.length) ? units : [subject];
    const targetFam = classifySubjectFamily(subject);
    const usedStems = new Set();
    const out = [];
    let weakCount = 0, peerDbCount = 0, builtinCount = 0;

    const mySubjNotes = (userNotes || []).filter(n => classifySubjectFamily(n.subject) === targetFam);
    const weakTarget = Math.round(count * 0.6);

    const twinQuota = Math.min(mySubjNotes.length, Math.max(1, Math.floor(weakTarget * 0.65)));
    if (mySubjNotes.length > 0) {
      const twins = buildTwinQuestions({ notes: mySubjNotes.slice(0, twinQuota), targetDifficulty: "auto", count: twinQuota, mastery, format });
      twins.forEach(tq => {
        if (out.length < weakTarget && !usedStems.has(tq.question)) {
          usedStems.add(tq.question);
          tq.compositionTag = `🔴 내 취약유형 변형(${tq.difficulty})`;
          out.push(tq); weakCount++;
        }
      });
    }

    let idx = 0;
    while (out.length < weakTarget) {
      const u = mastery.weakUnits.length > 0 ? mastery.weakUnits[idx % mastery.weakUnits.length] : safeUnits[idx % safeUnits.length];
      const df = pickDifficultyByWeights(mastery.diffWeights, idx);
      out.push(buildSingleBuiltinQuestion({
        subject, publisher, unit: u, difficulty: df, format,
        tagLabel: mastery.noteCount > 0 ? `🎯 취약단원 집중(${df})` : `🎯 실전 핵심 진단(${df})`,
        idx, usedStems, topicContext: u
      }));
      if (mastery.noteCount > 0) weakCount++; else builtinCount++;
      idx++;
    }

    const peerPool = (serverBank || [])
      .filter(q => classifySubjectFamily(q.subject) === targetFam && q.authorMemberId !== memberId && (format === "mixed" || q.type === format))
      .sort((a, b) => (b.difficulty === mastery.levelCode ? 1 : 0) - (a.difficulty === mastery.levelCode ? 1 : 0));

    for (const pq of peerPool) {
      if (out.length >= count) break;
      if (usedStems.has(pq.question)) continue;
      usedStems.add(pq.question);
      out.push({ ...pq, compositionTag: workbook && workbook !== "none" ? `👥 유사학생·${workbook}형` : "👥 유사난이도 DB" });
      peerDbCount++;
    }

    while (out.length < count) {
      const u = safeUnits[idx % safeUnits.length];
      const df = pickDifficultyByWeights(mastery.diffWeights, idx + 3);
      out.push(buildSingleBuiltinQuestion({
        subject, publisher, unit: u, difficulty: df, format,
        tagLabel: workbook && workbook !== "none" ? `📘 ${workbook}형 변형(${df})` : `📝 실전 변별(${df})`,
        idx: idx + 10, usedStems, topicContext: u
      }));
      builtinCount++; idx++;
    }

    const stage = (peerDbCount > 0 && (weakCount > 0 || mastery.solvedCount >= 3)) ? 3
      : (weakCount > 0 || mastery.solvedCount >= 3) ? 2 : 1;
    const stageLabel = stage === 3
      ? `Stage 3: 내 취약유형 + 유사학생 DB + 성취도 맞춤 (${mastery.levelLabel} · AI 0원)`
      : stage === 2
        ? `Stage 2: 내 오답·성취도 맞춤 출제 (${mastery.levelLabel} · AI 0원)`
        : "Stage 1: 기본 실전 진단 엔진 (오답 없어도 즉시 풀이 → 풀수록 자동 맞춤 · AI 0원)";

    return { questions: out, meta: { stage, stageLabel, weakCount, peerDbCount, builtinCount, mastery, aiCostWon: 0 } };
  }

  // --------------------------------------------------------------------------
  // 9. 과목·주제 엄격 일치 쌍둥이 문제 생성기 (지구과학 오답 → 100% 지구과학 태풍/기상 쌍둥이!)
  // --------------------------------------------------------------------------
  function buildTwinQuestions({ notes, targetDifficulty = "auto", count = 5, mastery, format = "mixed" }) {
    const srcNotes = Array.isArray(notes) ? notes : [];
    if (srcNotes.length === 0) return [];
    const usedStems = new Set();
    const out = [];
    const total = Math.max(1, Number(count) || srcNotes.length);

    for (let i = 0; i < total; i++) {
      const orig = srcNotes[i % srcNotes.length];
      const resolvedDiff = (targetDifficulty && targetDifficulty !== "auto" && DIFF_ORDER.includes(targetDifficulty))
        ? targetDifficulty
        : (mastery && mastery.solvedCount >= 3 ? mastery.levelCode : (orig.difficulty || "중"));

      // 원본 문제 텍스트에서 과목이 명백히 다를 경우(예: 지구과학으로 저장됐는데 실제 텍스트가 지구과학 키워드) 원본 과목 유지하되 주제 문맥 최대 활용
      const subj = orig.subject || "공통수학1·2";
      const pub = orig.publisher || orig.textbook || "교과서";
      const unit = orig.unit || "핵심 단원";
      const fam = classifySubjectFamily(subj);
      const topicContext = [orig.question || "", orig.unit || "", orig.solution || "", ...(orig.topicKeywords || [])].join(" ");

      if (fam === "math") {
        const mq = generateMathProblem(subj, unit, resolvedDiff, format === "mixed" ? (orig.type || "objective") : format, i + randInt(0, 5));
        mq.id = `TWIN-${Date.now()}-${i}-${randInt(10, 99)}`;
        mq.publisher = pub;
        mq.compositionTag = `🧬 ${subj} 쌍둥이(${resolvedDiff})`;
        mq.originNoteId = orig.id;
        mq.attempts = 30 + ((i * 11) % 60);
        mq.correctCount = Math.max(4, Math.round(mq.attempts * ({ 하: 0.78, 중: 0.57, 상: 0.36, 최상: 0.20 }[resolvedDiff] || 0.55)));
        out.push(mq);
        continue;
      }

      usedStems.add(orig.question || "");
      const q = buildSingleBuiltinQuestion({
        subject: subj,
        publisher: pub,
        unit,
        difficulty: resolvedDiff,
        format: format === "mixed" ? (orig.type || "objective") : format,
        tagLabel: `🧬 ${subj} 쌍둥이(${resolvedDiff})`,
        idx: i,
        usedStems,
        topicContext
      });
      q.id = `TWIN-${Date.now()}-${i}-${randInt(10, 99)}`;
      q.originNoteId = orig.id;
      out.push(q);
    }
    return out;
  }

  global.SmartNoteQuestionEngine = {
    DIFF_ORDER,
    classifySubjectFamily,
    normalizeSubjectName,
    detectSubjectFromText,
    computeStudentMastery,
    buildJokboSet,
    buildPersonalizedSet,
    buildTwinQuestions
  };
})(window);
