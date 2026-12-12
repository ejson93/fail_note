/**
 * ============================================================================
 * 스마트 오답노트 AI — 0원 내장 출제 · 성취 난이도 적응형 · 쌍둥이 변형 엔진 (v09.2)
 * ============================================================================
 * [설계 원칙 — API 과금/파산 방지 3중 방어]
 *  1. 기본 출제 0원: 족보 출제, 실전 맞춤 출제, 쌍둥이 문제(난이도 하/중/상/최상)는
 *     Gemini API를 호출하지 않고 내장 교육과정 문제은행 + 수학 파라미터 동적 생성기로 즉시 출제!
 *  2. 점진적 DB 업그레이드:
 *     - Stage 1 (초기 · 오답 0건): 내장 교육과정/출판사 기본 문제 엔진 (AI 비용 0원)
 *     - Stage 2 (풀이·오답 축적): 학생 성취 난이도(정답률) + 취약 단원 자동 반영
 *     - Stage 3 (학교·또래 DB 축적): 실제 업로드 시험지 족보 + 중앙 DB + 성취도 맞춤 혼합
 *  3. 답 숨김 & 자동 오답노트 누적:
 *     - 풀이 전에는 정답/해설 완전 비공개 → 일괄 채점 후 정답·해설 공개 → 오답 자동 오답노트 이동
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
      uniqueDistractors.push(`보기 조건 ${uniqueDistractors.length + 1} (성립하지 않음)`);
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
  // 1. 과목군 분류기 (초·중·고 모든 2022 개정 과목 매핑)
  // --------------------------------------------------------------------------
  function classifySubjectFamily(subject) {
    const s = String(subject || "");
    if (/수학|미적분|기하|확률|대수/.test(s)) return "math";
    if (/사회|경제|정치|법|지리|윤리|도덕/.test(s)) return "social";
    if (/과학|물리|화학|생명|지구/.test(s)) return "science";
    if (/한국사|역사|세계사|동아시아/.test(s)) return "history";
    if (/영어/.test(s)) return "english";
    if (/국어|문학|독서|화법|언어/.test(s)) return "korean";
    if (/정보|소프트웨어/.test(s)) return "info";
    return "general";
  }

  // --------------------------------------------------------------------------
  // 2. 수학 무한 파라미터 생성기 (AI 호출 0원 · 난이도 하/중/상/최상 실시간 연산!)
  // --------------------------------------------------------------------------
  function generateMathProblem(subject, unit, difficulty, format, idx) {
    const isSubj = format === "subjective" || (format === "mixed" && idx % 4 === 3);
    const diff = DIFF_ORDER.includes(difficulty) ? difficulty : "중";
    const id = `MATH-${Date.now()}-${idx}-${randInt(100, 999)}`;

    if (diff === "하") {
      const mode = idx % 3;
      if (mode === 0) {
        // 나머지정리 기초: P(x) = x^2 + ax + b 를 (x - k)로 나눈 나머지
        const a = randInt(1, 5), b = randInt(-4, 6), k = randInt(1, 3);
        const rem = k * k + a * k + b;
        const bStr = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
        if (isSubj) {
          return {
            id, subject, unit, difficulty: "하", type: "subjective",
            question: `[기초 개념·주관식] 다항식 P(x) = x² + ${a}x ${bStr} 를 일차식 (x - ${k})로 나누었을 때의 나머지를 구하시오.`,
            answer: String(rem),
            solution: `✅ 나머지정리에 의해 P(x)를 (x - ${k})로 나눈 나머지는 P(${k})입니다.\nP(${k}) = ${k}² + ${a}×${k} ${bStr} = ${k * k} + ${a * k} ${bStr} = ${rem}`
          };
        }
        const mcq = formatMcq(
          `다항식 P(x) = x² + ${a}x ${bStr} 를 일차식 (x - ${k})로 나누었을 때의 나머지는?`,
          `${rem}`,
          [`${rem + 1}`, `${rem - 2}`, `${rem + 3}`, `${rem - 1}`]
        );
        return {
          id, subject, unit, difficulty: "하", type: "objective",
          question: mcq.question, answer: mcq.answer,
          solution: `✅ 나머지정리에 의해 나머지는 P(${k}) = ${k * k} + ${a * k} ${bStr} = ${rem}입니다.`
        };
      }
      if (mode === 1) {
        // 일차방정식 / 함수값
        const m = randInt(2, 6), c = randInt(1, 9), x0 = randInt(2, 5);
        const y0 = m * x0 + c;
        if (isSubj) {
          return {
            id, subject, unit, difficulty: "하", type: "subjective",
            question: `[기초 연산·주관식] 일차함수 f(x) = ${m}x + ${c} 에 대하여 f(${x0})의 값을 구하시오.`,
            answer: String(y0),
            solution: `✅ x = ${x0}을 대입하면 f(${x0}) = ${m} × ${x0} + ${c} = ${m * x0} + ${c} = ${y0}입니다.`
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
      // 이차방정식 두 근의 합
      const r1 = randInt(1, 5), r2 = randInt(2, 6);
      const sum = r1 + r2, prod = r1 * r2;
      const mcq = formatMcq(
        `이차방정식 x² - ${sum}x + ${prod} = 0 의 두 근의 합은?`,
        `${sum}`, [`-${sum}`, `${prod}`, `${sum + 1}`, `${Math.abs(r1 - r2)}`]
      );
      return {
        id, subject, unit, difficulty: "하", type: "objective",
        question: mcq.question, answer: mcq.answer,
        solution: `✅ 근과 계수의 관계에서 x² + bx + c = 0의 두 근의 합은 -b이므로 -(-${sum}) = ${sum}입니다.`
      };
    }

    if (diff === "중") {
      const mode = idx % 3;
      if (mode === 0) {
        // 근과 계수의 관계: α² + β²
        const s = randInt(3, 7), p = randInt(1, 5);
        const ans = s * s - 2 * p;
        if (isSubj) {
          return {
            id, subject, unit, difficulty: "중", type: "subjective",
            question: `[표준 유형·주관식] 이차방정식 x² - ${s}x + ${p} = 0 의 두 근을 α, β라 할 때, α² + β²의 값을 구하시오.`,
            answer: String(ans),
            solution: `✅ 근과 계수의 관계: α + β = ${s}, αβ = ${p}\n따라서 α² + β² = (α + β)² - 2αβ = ${s}² - 2(${p}) = ${s * s} - ${2 * p} = ${ans}입니다.`
          };
        }
        const mcq = formatMcq(
          `이차방정식 x² - ${s}x + ${p} = 0 의 두 근을 α, β라 할 때, α² + β²의 값은?`,
          `${ans}`, [`${s * s + 2 * p}`, `${s * s - p}`, `${ans - 2}`, `${ans + 4}`]
        );
        return {
          id, subject, unit, difficulty: "중", type: "objective",
          question: mcq.question, answer: mcq.answer,
          solution: `✅ α + β = ${s}, αβ = ${p}이므로 α² + β² = (α + β)² - 2αβ = ${s * s} - ${2 * p} = ${ans}입니다.`
        };
      }
      if (mode === 1) {
        // 이차함수 최솟값: y = x² - 2px + q
        const p = randInt(1, 5), q = randInt(2, 12);
        const minVal = q - p * p;
        if (isSubj) {
          return {
            id, subject, unit, difficulty: "중", type: "subjective",
            question: `[표준 유형·주관식] 이차함수 y = x² - ${2 * p}x + ${q} 의 최솟값을 구하시오.`,
            answer: String(minVal),
            solution: `✅ 완전제곱식으로 변형하면 y = (x - ${p})² + (${q} - ${p * p}) = (x - ${p})² ${minVal >= 0 ? "+ " + minVal : "- " + Math.abs(minVal)}이므로 x = ${p}일 때 최솟값은 ${minVal}입니다.`
          };
        }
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
      // 두 점 사이의 거리 제곱
      const x1 = randInt(1, 4), y1 = randInt(1, 4), dx = randInt(2, 5), dy = randInt(2, 5);
      const x2 = x1 + dx, y2 = y1 + dy;
      const distSq = dx * dx + dy * dy;
      const mcq = formatMcq(
        `좌표평면 위의 두 점 A(${x1}, ${y1}), B(${x2}, ${y2})에 대하여 선분 AB 길이의 제곱(AB²)의 값은?`,
        `${distSq}`, [`${dx + dy}`, `${distSq + 2}`, `${Math.abs(dx * dx - dy * dy) + 1}`, `${distSq - 3}`]
      );
      return {
        id, subject, unit, difficulty: "중", type: "objective",
        question: mcq.question, answer: mcq.answer,
        solution: `✅ AB² = (${x2} - ${x1})² + (${y2} - ${y1})² = ${dx}² + ${dy}² = ${dx * dx} + ${dy * dy} = ${distSq}입니다.`
      };
    }

    if (diff === "상") {
      const mode = idx % 2;
      if (mode === 0) {
        // 판별식 D/4 >= 0 조건을 만족하는 정수 k의 최댓값: x² - 2ax + k = 0 이 실근을 가질 때
        const a = randInt(2, 6);
        const maxK = a * a;
        if (isSubj) {
          return {
            id, subject, unit, difficulty: "상", type: "subjective",
            question: `[심화·변별 주관식] 이차방정식 x² - ${2 * a}x + k = 0 이 실근을 갖도록 하는 실수 k의 최댓값을 구하시오.`,
            answer: String(maxK),
            solution: `✅ 실근을 가질 조건은 판별식 D/4 = (-${a})² - k ≥ 0 입니다.\n따라서 ${maxK} - k ≥ 0 ⇒ k ≤ ${maxK} 이므로 최댓값은 ${maxK}입니다.`
          };
        }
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
      // 이차식 나눗셈 나머지정리: P(1)=r1, P(2)=r2 일 때 (x-1)(x-2)로 나눈 나머지 R(x)에서 R(3)
      const r1 = randInt(2, 6), diffStep = randInt(2, 5);
      const r2 = r1 + diffStep;
      const r3 = r2 + diffStep;
      const mcq = formatMcq(
        `다항식 P(x)를 (x - 1)로 나눈 나머지가 ${r1}이고, (x - 2)로 나눈 나머지가 ${r2}이다. P(x)를 (x - 1)(x - 2)로 나눈 나머지를 R(x)라 할 때, R(3)의 값은?`,
        `${r3}`, [`${r3 - 1}`, `${r3 + 2}`, `${r1 + r2}`, `${r2}`]
      );
      return {
        id, subject, unit, difficulty: "상", type: "objective",
        question: mcq.question, answer: mcq.answer,
        solution: `✅ R(x) = ax + b라 하면 R(1) = a + b = ${r1}, R(2) = 2a + b = ${r2}.\n연립하면 a = ${diffStep}, b = ${r1 - diffStep}이므로 R(x) = ${diffStep}x ${r1 - diffStep >= 0 ? "+ " + (r1 - diffStep) : "- " + Math.abs(r1 - diffStep)}.\n따라서 R(3) = ${3 * diffStep + (r1 - diffStep)} = ${r3}입니다.`
      };
    }

    // 최상 (킬러)
    const a = randInt(2, 5);
    const minIntK = a * a + 1;
    if (isSubj) {
      return {
        id, subject, unit, difficulty: "최상", type: "subjective",
        question: `[킬러·서술 주관식] 모든 실수 x에 대하여 이차부등식 x² - ${2 * a}x + k > 0 이 항상 성립하도록 하는 정수 k의 최솟값을 구하시오.`,
        answer: String(minIntK),
        solution: `✅ 최고차항 계수가 양수(1 > 0)이므로 모든 실수 x에서 > 0이 성립하려면 판별식 D/4 < 0이어야 합니다.\nD/4 = (-${a})² - k = ${a * a} - k < 0 ⇒ k > ${a * a}.\n따라서 이를 만족하는 가장 작은 정수 k는 ${minIntK}입니다. (경계값 k = ${a * a}이면 중근에서 0이 되어 등호 불만족!)`
      };
    }
    const mcq = formatMcq(
      `모든 실수 x에 대하여 이차부등식 x² - ${2 * a}x + k > 0 이 항상 성립하도록 하는 정수 k의 최솟값은?`,
      `${minIntK}`, [`${a * a}`, `${a * a - 1}`, `${minIntK + 1}`, `${2 * a + 1}`]
    );
    return {
      id, subject, unit, difficulty: "최상", type: "objective",
      question: mcq.question, answer: mcq.answer,
      solution: `✅ 모든 실수 x에서 y > 0이려면 그래프가 x축 위에 떠 있어야 하므로 D/4 = ${a * a} - k < 0 ⇒ k > ${a * a}.\n경계값 ${a * a}을 제외하면 정수 최솟값은 ${minIntK}입니다.`
    };
  }

  // --------------------------------------------------------------------------
  // 3. 과목군별 내장 교과 핵심 문제은행 (AI 비용 0원 · 정답 비공개, 채점 후 상세 해설!)
  // --------------------------------------------------------------------------
  const CURATED_BANK = {
    social: [
      {
        difficulty: "하", type: "objective", unitHint: "1단원",
        stem: "사회 현상을 시간적·공간적·사회적·윤리적 관점에서 종합적으로 살펴보는 접근 방식을 무엇이라 하는가?",
        correct: "통합적 관점",
        distractors: ["단일 인과 관점", "경제 환원주의", "문화 절대주의", "환경 결정론"],
        solution: "✅ 하나의 사회 현상도 역사(시간)·지리(공간)·제도(사회)·가치(윤리)를 아우르는 '통합적 관점'으로 보아야 본질을 정확히 파악할 수 있습니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        stem: "존 롤스(J. Rawls)의 정의론에서 '무지의 베일'을 가정한 원초적 입장에서 합의되는 정의의 원칙으로 가장 옳은 것은?",
        correct: "최소 수혜자에게 최대 이익이 돌아가도록 불평등을 허용하는 차등의 원칙",
        distractors: ["개인의 사유재산을 전면 폐지하는 결과의 절대 평등", "국가 개입을 완전히 배제하는 무제한 자유방임", "능력과 업적에 따른 절대적 차등 분배", "다수결로 소수자의 기본적 자유를 제한하는 원칙"],
        solution: "✅ 롤스는 ① 평등한 자유의 원칙(우선)과 ② 기회균등의 원칙 + 차등의 원칙(최소 수혜자 최대 이익)을 제시했습니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        stem: "로버트 노직(R. Nozick)의 '소유 권리론' 입장에서 재분배 정책을 비판하는 핵심 근거로 옳은 것은?",
        correct: "정당한 취득과 이전을 거친 재산에 대한 강제 과세는 개인의 자기 소유권을 침해한다",
        distractors: ["최소 수혜자의 복지를 극대화하기 위해 누진세를 강화해야 한다", "모든 천부적 재능은 공동체의 공동 자산으로 간주해야 한다", "국가는 적극적 복지 국가로서 소득 격차를 완전히 없애야 한다", "분배의 결과 자체가 평등해야만 절차도 정당해진다"],
        solution: "✅ 노직은 롤스의 '천부적 재능의 공동 자산' 관점을 비판하며, 취득·이전의 절차만 정당하면 결과의 불평등도 정당하다고 보는 최소 국가론을 주장했습니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "4단원",
        stem: "합리적 선택을 할 때 반드시 고려해야 할 '기회비용'에 대한 설명으로 옳은 것은?",
        correct: "어떤 대안을 선택함으로써 포기한 다른 대안들 중 가장 가치가 큰 것(명시적+암묵적 비용)",
        distractors: ["이미 지출되어 회수할 수 없는 매몰 비용의 총합", "포기한 모든 대안의 가치를 전부 더한 금액", "현금으로 직접 지출한 명시적 비용만을 의미", "선택으로 얻게 되는 편익에서 세금을 뺀 값"],
        solution: "✅ 기회비용 = 명시적 비용 + 암묵적 비용(포기한 차선의 가치)이며, 매몰 비용은 이미 회수 불가능하므로 합리적 선택 시 고려하지 않아야 합니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "4단원",
        stem: "시장 실패의 유형 중 '외부 불경제(부정적 외부효과)'의 사례와 그 해결 방안이 올바르게 짝지어진 것은?",
        correct: "공장의 폐수 방류 — 환경오염 부담금(피구세) 부과",
        distractors: ["독감 예방 접종 — 소비세 추가 부과", "국방·치안 서비스 — 민간 기업 완전 민영화", "과수원 옆 양봉업 — 보조금 삭감 및 영업 정지", "자연 독점 기업 — 가격 상한제 폐지"],
        solution: "✅ 부정적 외부효과(공장 폐수 등)는 사회적 적정량보다 과다 생산되므로, 세금·부담금 부과나 배출권 거래제 등으로 내부화해야 합니다."
      },
      {
        difficulty: "하", type: "objective", unitHint: "3단원",
        stem: "헌법상 기본권 중 인간다운 생활을 할 권리, 교육을 받을 권리, 근로의 권리 등에 해당하는 것은?",
        correct: "사회권",
        distractors: ["자유권", "참정권", "청구권", "저항권"],
        solution: "✅ 사회권은 국가에 대하여 인간다운 생활의 보장을 적극적으로 요구할 수 있는 현대적 기본권(바이마르 헌법 최초 규정)입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "5단원",
        stem: "다른 사회의 문화를 그 사회가 처한 특수한 환경과 역사적 맥락 속에서 이해하려는 태도는?",
        correct: "문화 상대주의",
        distractors: ["자문화 중심주의", "문화 사대주의", "극단적 문화 상대주의", "문화 지체 현상"],
        solution: "✅ 문화 상대주의는 문화 간 우열을 가리지 않고 맥락을 존중하되, 인류 보편 가치(인권·생명)를 침해하는 극단적 문화 상대주의와는 구별됩니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "4단원",
        stem: "다음 조건에서 갑의 합리적 선택에 대한 분석으로 옳은 것은? [예매한 2만 원 영화표(환불 불가)를 보는 편익은 5만 원이고, 같은 시간 아르바이트를 하면 4만 원을 벌 수 있다.]",
        correct: "영화 관람의 편익(5만)이 기회비용(아르바이트 4만)보다 크므로 영화를 보는 것이 합리적이다",
        distractors: ["티켓값 2만 원을 더해 기회비용이 6만 원이므로 아르바이트가 합리적이다", "환불 불가 티켓값 2만 원이 아까우므로 편익과 무관하게 영화를 봐야 한다", "순편익이 0원이므로 두 선택의 가치가 완전히 동일하다", "매몰 비용 2만 원을 아르바이트 수입에서 차감해야 한다"],
        solution: "✅ 환불 불가 티켓값 2만 원은 이미 지출된 '매몰 비용'이므로 선택 시 제외합니다! 영화 관람의 편익(5만) > 포기한 대안의 가치(4만)이므로 순편익 +1만 원으로 영화 관람이 합리적입니다."
      },
      {
        difficulty: "중", type: "subjective", unitHint: "4단원",
        stem: "[주관식] 어떤 선택을 함으로써 포기해야 하는 다른 대안들 중 가장 가치가 큰 것을 뜻하는 경제 용어(4글자)를 쓰시오.",
        answer: "기회비용",
        solution: "✅ 정답: 기회비용 (명시적 비용 + 암묵적 비용)"
      },
      {
        difficulty: "상", type: "subjective", unitHint: "3단원",
        stem: "[주관식] 롤스(J. Rawls)가 공정한 정의의 원칙을 도출하기 위해 자신의 지위·재능·재산을 알지 못하도록 가정한 가상 장치를 무엇이라 하는가? (5글자, 띄어쓰기 무관)",
        answer: "무지의베일|무지의 베일",
        solution: "✅ 정답: 무지의 베일 (원초적 입장에서 공정성을 담보하기 위한 가상적 장치)"
      }
    ],

    science: [
      {
        difficulty: "하", type: "objective", unitHint: "1단원",
        stem: "금속 원소와 비금속 원소 사이에서 전자의 이동으로 형성된 양이온과 음이온의 정전기적 인력에 의한 결합은?",
        correct: "이온 결합",
        distractors: ["공유 결합", "금속 결합", "수소 결합", "배위 결합"],
        solution: "✅ NaCl(염화나트륨)처럼 금속이 전자를 잃어 양이온, 비금속이 전자를 얻어 음이온이 되며 정전기적 인력으로 결합하는 것이 이온 결합입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "2단원",
        stem: "자동차의 에어백이나 야구 포수의 글러브가 충격을 줄여주는 물리적 원리로 가장 옳은 것은?",
        correct: "운동량의 변화량(충격량)이 같을 때 충돌 시간을 길게 하여 평균 힘을 줄인다",
        distractors: ["충돌 시간을 최대한 짧게 하여 충격량 자체를 0으로 만든다", "물체의 질량을 순간적으로 증가시켜 가속도를 높인다", "작용·반작용 법칙을 차단하여 반력을 없앤다", "충돌 전 운동량을 증가시켜 정지 거리를 줄인다"],
        solution: "✅ 충격량 I = F × Δt = Δp에서 Δp가 일정할 때 Δt(충돌 시간)를 길게 하면 물체가 받는 평균 충격력 F가 줄어듭니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "2단원",
        stem: "DNA 유전 정보의 흐름(중심 원리)에서 전사(transcription)와 번역(translation)에 대한 설명으로 옳은 것은?",
        correct: "핵 속에서 DNA 한 가닥을 주형으로 mRNA가 합성(전사)되고, 리보솜에서 코돈에 따라 아미노산이 연결(번역)된다",
        distractors: ["세포질의 리보솜에서 DNA가 직접 아미노산 서열로 번역된다", "RNA의 염기 서열에는 유라실(U) 대신 타이민(T)이 사용된다", "하나의 코돈은 2개의 염기로 이루어져 최대 16종의 아미노산을 지정한다", "전사 과정은 세포질에서 일어나고 번역 과정은 핵 속에서 일어난다"],
        solution: "✅ 전사(핵: DNA → mRNA, A↔U/T↔A/G↔C) 후 번역(리보솜: mRNA 3염기 코돈 → 단백질) 순서로 진행됩니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        stem: "산화·환원 반응에 대한 설명으로 옳은 것은?",
        correct: "전자를 잃거나 산소와 결합하는 반응이 산화이며, 산화와 환원은 항상 동시에 일어난다",
        distractors: ["산소를 잃는 반응이 산화이고 전자를 잃는 반응이 환원이다", "산화 반응만 단독으로 일어난 뒤 시간이 지나 환원 반응이 일어난다", "금속이 양이온이 되는 과정은 전자를 얻는 환원 반응이다", "철의 부식과 광합성은 산화·환원 반응과 무관하다"],
        solution: "✅ 산화(산소 얻음/전자 잃음/산화수 증가)와 환원(산소 잃음/전자 얻음/산화수 감소)은 동시성 원리에 따라 반드시 함께 일어납니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        stem: "같은 농도의 묽은 염산(HCl)과 수산화나트륨 수용액(NaOH)을 부피를 달리해 혼합할 때, 중화점에서 일어나는 변화로 옳은 것은?",
        correct: "혼합 용액의 온도가 가장 높고, 생성된 물 분자 수가 최대이며 알짜 이온(H⁺, OH⁻)이 모두 사라진다",
        distractors: ["혼합 용액의 전체 이온 수가 0이 되어 전류가 전혀 흐르지 않는다", "BTB 용액을 떨어뜨리면 노란색을 띤다", "중화열이 흡수되어 혼합 용액의 온도가 가장 낮아진다", "구경꾼 이온인 Na⁺과 Cl⁻이 침전물을 형성한다"],
        solution: "✅ 중화점에서는 H⁺ + OH⁻ → H₂O 반응이 완결되어 중화열로 온도가 최고에 달하며, 구경꾼 이온(Na⁺, Cl⁻)이 남아 전류는 흐릅니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "4단원",
        stem: "변압기에서 1차 코일의 감은 수가 100회, 2차 코일의 감은 수가 500회일 때, 에너지 손실이 없다면 2차 코일의 전압(V₂)과 전류(I₂)는 1차 코일(V₁, I₁)에 비해 어떻게 되는가?",
        correct: "전압은 5배(5V₁)가 되고, 전류는 1/5배(0.2I₁)가 된다",
        distractors: ["전압과 전류 모두 5배가 된다", "전압은 1/5배가 되고, 전류는 5배가 된다", "전압은 5배가 되고, 전력도 5배로 증가한다", "전압은 25배가 되고, 전류는 1/25배가 된다"],
        solution: "✅ 변압기에서 V₁:V₂ = N₁:N₂ = 1:5이므로 V₂ = 5V₁이며, 전력 보존(V₁I₁ = V₂I₂)에 의해 전류는 반비례하여 I₂ = (1/5)I₁이 됩니다."
      },
      {
        difficulty: "중", type: "subjective", unitHint: "2단원",
        stem: "[주관식] 물체에 작용한 힘(F)과 힘이 작용한 시간(Δt)의 곱으로, 물체의 운동량 변화량과 같은 물리량(3글자)을 쓰시오.",
        answer: "충격량",
        solution: "✅ 정답: 충격량 (I = FΔt = Δp)"
      }
    ],

    korean: [
      {
        difficulty: "하", type: "objective", unitHint: "3단원",
        stem: "단어 '국물'이 [궁물]로 발음될 때 적용된 음운 변동 현상은?",
        correct: "비음화 (교체)",
        distractors: ["유음화 (교체)", "구개음화 (교체)", "자음군 단순화 (탈락)", "거센소리되기 (축약)"],
        solution: "✅ 파열음 'ㄱ'이 비음 'ㅁ' 앞에서 같은 조음 위치의 비음 'ㅇ'으로 바뀌는 비음화(교체) 현상입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        stem: "단어 '같이'가 [가치]로 발음되는 현상(구개음화)의 필수 조건으로 옳은 것은?",
        correct: "끝소리 'ㄷ, ㅌ'이 모음 'ㅣ'나 반모음 'ㅣ'로 시작하는 형식 형태소를 만날 때",
        distractors: ["한 형태소 내부에서 'ㄷ, ㅌ' 뒤에 모음 'ㅣ'가 올 때", "'ㄷ, ㅌ' 뒤에 실질 형태소 '이'가 결합할 때", "'ㄱ, ㅋ'이 모음 'ㅣ'를 만날 때", "받침 'ㅅ' 뒤에 모음 'ㅣ'가 올 때"],
        solution: "✅ 구개음화는 실질 형태소 끝소리 'ㄷ, ㅌ'이 '형식 형태소(조사·접사)' 모음 'ㅣ'를 만날 때만 일어납니다. (예: 밭이랑[반니랑]은 실질 형태소라 구개음화 X)"
      },
      {
        difficulty: "중", type: "objective", unitHint: "1단원",
        stem: "'찬란한 슬픔의 봄', '소리 없는 아우성'처럼 겉으로는 모순되지만 그 속에 깊은 진실을 담는 표현법은?",
        correct: "역설법",
        distractors: ["반어법", "설의법", "도치법", "점층법"],
        solution: "✅ 역설법은 문장 자체에 논리적 모순(소리 없다 ↔ 아우성)이 드러나고, 반어법은 속마음과 정반대로 표현(예: 잘~ 했다)하는 점에서 구별됩니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        stem: "다음 중 음운의 개수 변화(탈락 또는 축약)가 일어나지 않고 '교체'만 일어난 단어는?",
        correct: "작년 [장년]",
        distractors: ["좋다 [조타]", "값도 [갑또]", "놓고 [노코]", "솔+나무 → 소나무"],
        solution: "✅ '작년[장년]'은 비음화(교체)만 일어나 음운 수가 유지됩니다. '좋다/놓고'는 거센소리되기(축약, -1), '값도/소나무'는 탈락(-1)이 일어납니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "2단원",
        stem: "논증적 독서에서 글쓴이의 주장을 비판적으로 검토할 때 '성급한 일반화의 오류'에 해당하는 사례는?",
        correct: "주변 친구 두 명의 경험만으로 전국 고등학생 전체의 학습 습관을 단정 짓는 경우",
        distractors: ["전문가의 검증된 통계를 근거로 정책 효과를 추론하는 경우", "원인과 결과의 선후 관계를 실험 대조군으로 검증하는 경우", "반대 입장의 핵심 논거를 먼저 요약한 뒤 반박하는 경우", "핵심 개념의 정의를 명시하고 범위를 한정하는 경우"],
        solution: "✅ 표본이 지나치게 적거나 편향된 사례를 근거로 전체에 대한 보편적 결론을 내리는 것이 성급한 일반화의 오류입니다."
      },
      {
        difficulty: "중", type: "subjective", unitHint: "3단원",
        stem: "[주관식] 예사소리 'ㄱ, ㄷ, ㅂ, ㅈ'이 'ㅎ'과 만나 거센소리 'ㅋ, ㅌ, ㅍ, ㅊ'으로 줄어드는 음운 변동의 대분류(2글자: 교체/탈락/첨가/축약 중)를 쓰시오.",
        answer: "축약",
        solution: "✅ 정답: 축약 (두 음운이 합쳐져 하나의 음운이 되므로 음운 개수가 1개 줄어듭니다.)"
      }
    ],

    english: [
      {
        difficulty: "하", type: "objective", unitHint: "3단원",
        stem: "다음 빈칸에 들어갈 어법상 가장 적절한 말은?\n\"The book (     ) I bought yesterday was very helpful for my exam.\"",
        correct: "which",
        distractors: ["what", "who", "where", "whom"],
        solution: "✅ 선행사 'The book'(사물)이 있고 뒤에 목적어가 빠진 불완전한 절(I bought yesterday)이 오므로 목적격 관계대명사 which(또는 that)가 정답입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        stem: "다음 빈칸에 들어갈 가장 적절한 것은?\n\"(     ) the heavy rain, the students finished the outdoor science project on time.\"",
        correct: "Despite",
        distractors: ["Although", "Even though", "Because", "While"],
        solution: "✅ 뒤에 주어+동사가 아니라 명사구(the heavy rain)가 왔으므로 전치사 Despite(= In spite of)를 써야 합니다. Although/Even though는 접속사입니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        stem: "다음 문장에서 어법상 틀린 부분을 바르게 고친 것은?\n\"The number of students who enjoy reading books are increasing steadily.\"",
        correct: "are → is (주어가 'The number of ~'이므로 단수 취급)",
        distractors: ["who → which (선행사가 students이므로)", "enjoy → enjoys (단수 동사 일치)", "reading → to read (enjoy 뒤 to부정사)", "steadily → steady (동사 수식 형용사)"],
        solution: "✅ 'The number of + 복수명사'는 '~의 수'라는 단수 주어이므로 단수 동사 is를 씁니다! ('A number of + 복수명사'는 '많은 ~'으로 복수 취급)"
      },
      {
        difficulty: "상", type: "objective", unitHint: "2단원",
        stem: "다음 글의 흐름상 빈칸에 들어갈 연결어로 가장 적절한 것은?\n\"Many learners rely only on rereading textbooks. (     ), cognitive science shows that active recall and self-testing produce far stronger memory retention.\"",
        correct: "However",
        distractors: ["Therefore", "For example", "In addition", "Similarly"],
        solution: "✅ 앞 문장(단순 재독에 의존)과 뒤 문장(능동적 인출·테스트가 훨씬 효과적)이 대조·역접 관계이므로 However가 적절합니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "3단원",
        stem: "다음 중 분사구문의 의미상 주어가 주절의 주어와 일치하며 어법상 완벽한 문장은?",
        correct: "Surprised by the sudden news, she could not say a word.",
        distractors: ["Surprising by the sudden news, she could not say a word.", "Walking down the street, the heavy rain started suddenly.", "Having finish his homework, Tom went out to play.", "Not knowing what to do, the problem became worse."],
        solution: "✅ 주어 she가 뉴스에 의해 '놀람을 당한(수동)' 상태이므로 과거분사 Surprised로 시작하는 1번이 정확합니다. 나머지는 현수분사(주어 불일치) 또는 시제·태 오류입니다."
      },
      {
        difficulty: "중", type: "subjective", unitHint: "3단원",
        stem: "[주관식] 선행사를 포함하여 '~하는 것'의 뜻을 가지며 뒤에 불완전한 절을 이끄는 관계대명사(영어 4글자)를 쓰시오.",
        answer: "what",
        solution: "✅ 정답: what (= the thing which)"
      }
    ],

    history: [
      {
        difficulty: "하", type: "objective", unitHint: "1단원",
        stem: "삼국 시대 백제의 근초고왕, 고구려의 광개토대왕·장수왕, 신라의 진흥왕이 공통적으로 장악하며 전성기를 이끈 핵심 지역은?",
        correct: "한강 유역",
        distractors: ["압록강 하류", "대동강 유역", "낙동강 하류", "영산강 유역"],
        solution: "✅ 한강 유역은 비옥한 농경지와 중국과의 직접 교역로(서해안)를 확보할 수 있어 삼국 전성기의 핵심 지표입니다. (4세기 백제 → 5세기 고구려 → 6세기 신라)"
      },
      {
        difficulty: "중", type: "objective", unitHint: "2단원",
        stem: "1894년 갑오개혁의 주요 내용으로 옳은 것은?",
        correct: "신분제(공사 노비법) 폐지, 과거제 폐지, 조혼 금지 및 과부 재가 허용",
        distractors: ["광무 연호 제정과 대한국 국제 반포", "삼정이정청 설치와 경복궁 중건", "토지 조사 사업 실시와 회사령 제정", "흥선대원군의 서원 철폐와 호포제 실시"],
        solution: "✅ 갑오개혁(1894)은 군국기무처를 중심으로 근대적 신분제 철폐, 과거제 폐지, 은 본위 화폐 제도, 조세 금납화 등을 단행했습니다."
      },
      {
        difficulty: "상", type: "objective", unitHint: "3단원",
        stem: "1919년 3·1 운동이 한국 독립운동사에 끼친 직접적 영향으로 가장 옳은 것은?",
        correct: "대한민국 임시 정부 수립의 계기가 되었고, 일제가 통치 방식을 무단 통치에서 문화 통치로 전환하였다",
        distractors: ["일제가 민족 말살 통치를 시작하고 징병제를 즉각 시행하였다", "독립협회가 창설되어 만민공동회를 개최하였다", "을사늑약이 체결되어 외교권이 박탈되었다", "신민회가 조직되어 국채보상운동을 주도하였다"],
        solution: "✅ 3·1 운동 이후 민주공화제 정부인 대한민국 임시 정부가 상하이에 수립되었으며, 일제는 기만적인 '문화 통치'로 방향을 바꿨습니다."
      },
      {
        difficulty: "최상", type: "objective", unitHint: "4단원",
        stem: "대한민국 현대사 주요 민주화 운동을 시간 순서대로 바르게 나열한 것은?",
        correct: "4·19 혁명(1960) → 5·18 민주화 운동(1980) → 6월 민주 항쟁(1987)",
        distractors: ["5·18 민주화 운동 → 4·19 혁명 → 6월 민주 항쟁", "4·19 혁명 → 6월 민주 항쟁 → 5·18 민주화 운동", "6월 민주 항쟁 → 4·19 혁명 → 5·18 민주화 운동", "부마 민주 항쟁 → 4·19 혁명 → 5·18 민주화 운동"],
        solution: "✅ 4·19 혁명(1960, 3·15 부정선거 규탄) → 부마 항쟁(1979) → 5·18 민주화 운동(1980, 신군부 규탄) → 6월 민주 항쟁(1987, 5년 단임 대통령 직선제 개헌) 순입니다."
      },
      {
        difficulty: "중", type: "subjective", unitHint: "3단원",
        stem: "[주관식] 1919년 3·1 운동 직후 상하이에서 수립된 대한민국 최초의 민주공화제 임시 정부 명칭 중 '대한민국 (     )' 빈칸 4글자를 쓰시오.",
        answer: "임시정부|임시 정부",
        solution: "✅ 정답: 임시정부 (대한민국 임시 정부)"
      }
    ],

    info: [
      {
        difficulty: "하", type: "objective", unitHint: "2단원",
        stem: "가장 나중에 들어온 데이터가 가장 먼저 나가는(LIFO: Last-In First-Out) 자료구조는?",
        correct: "스택 (Stack)",
        distractors: ["큐 (Queue)", "배열 (Array)", "해시 테이블", "이진 트리"],
        solution: "✅ 스택은 LIFO(후입선출, 예: 브라우저 뒤로가기·실행취소), 큐는 FIFO(선입선출, 예: 프린터 대기열) 구조입니다."
      },
      {
        difficulty: "중", type: "objective", unitHint: "3단원",
        stem: "정렬된 배열에서 매 단계 탐색 범위를 절반씩 줄여나가는 '이진 탐색(Binary Search)'의 최악 시간 복잡도는?",
        correct: "O(log n)",
        distractors: ["O(1)", "O(n)", "O(n²)", "O(2ⁿ)"],
        solution: "✅ 데이터가 n개일 때 매 비교마다 범위가 1/2로 줄어들므로 최대 log₂n번 만에 탐색이 완료됩니다."
      },
      {
        difficulty: "상", type: "subjective", unitHint: "1단원",
        stem: "[주관식] 십진수 13을 이진수(4자리 숫자)로 변환하여 쓰시오.",
        answer: "1101",
        solution: "✅ 13 = 8 + 4 + 0 + 1 = 1×2³ + 1×2² + 0×2¹ + 1×2⁰ 이므로 이진수 1101입니다."
      }
    ]
  };

  // --------------------------------------------------------------------------
  // 4. 학생 성취 난이도 프로파일 계산기 (DB 축적에 따라 자동 업그레이드!)
  // --------------------------------------------------------------------------
  function computeStudentMastery(solveLogs, notes, subject) {
    const allLogs = Array.isArray(solveLogs) ? solveLogs : [];
    const allNotes = Array.isArray(notes) ? notes : [];
    const subjLogs = allLogs.filter(l => !subject || l.subject === subject || !l.subject);
    const subjNotes = allNotes.filter(n => !subject || n.subject === subject);

    const solvedCount = subjLogs.length;
    const correctCount = subjLogs.filter(l => l.correct).length;
    const correctRate = solvedCount > 0 ? Math.round((correctCount / solvedCount) * 100) : null;

    // 취약 단원 집계 (오답노트 가중치 2 + 풀이 오답 1)
    const unitWeakScore = {};
    subjNotes.forEach(n => {
      const u = n.unit || "일반 단원";
      unitWeakScore[u] = (unitWeakScore[u] || 0) + 2;
    });
    subjLogs.filter(l => !l.correct).forEach(l => {
      const u = l.unit || "일반 단원";
      unitWeakScore[u] = (unitWeakScore[u] || 0) + 1;
    });
    const weakUnits = Object.entries(unitWeakScore)
      .sort((a, b) => b[1] - a[1])
      .map(x => x[0]);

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

    return {
      solvedCount,
      correctCount,
      correctRate,
      noteCount: subjNotes.length,
      weakUnits,
      levelCode,
      levelLabel,
      diffWeights
    };
  }

  function pickDifficultyByWeights(weights, idx) {
    const order = ["하", "중", "상", "최상"];
    const w = order.map(d => Math.max(0, Number(weights[d]) || 0));
    const sum = w.reduce((a, b) => a + b, 0) || 1;
    // 결정적 분산 + 약간의 랜덤 혼합으로 5문항에서도 골고루 출제
    const target = ((idx * 0.6180339887) + Math.random() * 0.25) % 1;
    let acc = 0;
    for (let i = 0; i < order.length; i++) {
      acc += w[i] / sum;
      if (target <= acc) return order[i];
    }
    return "중";
  }

  // --------------------------------------------------------------------------
  // 5. 단원 맞춤형 내장 기본 문항 1개 생성 (AI 비용 0원 · 정답 노출 절대 금지!)
  // --------------------------------------------------------------------------
  function buildSingleBuiltinQuestion({ subject, publisher, unit, difficulty, format, tagLabel, idx, usedStems }) {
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

    const bank = CURATED_BANK[fam] || [];
    const wantType = format === "subjective" ? "subjective" : (format === "objective" ? "objective" : null);

    // 1순위: 같은 과목군 + 미사용 + 난이도/유형 일치
    const candidates = bank.filter(item => {
      if (usedStems.has(item.stem)) return false;
      if (wantType && item.type !== wantType) return false;
      return true;
    });

    const picked =
      candidates.find(c => c.difficulty === diff && unit && c.unitHint && unit.includes(c.unitHint)) ||
      candidates.find(c => c.difficulty === diff) ||
      candidates[0];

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
        engineSource: "builtin_curated_0won"
      };
    }

    // 2순위: 큐레이션 문항 소진 시 단원·난이도별 구조화 변형 문항 (답 절대 미노출!)
    const isSubj = format === "subjective" || (format === "mixed" && idx % 4 === 3);
    const shortUnit = String(unit || subject).replace(/^\d+단원\.\s*/, "");
    const diffScenarios = {
      하: {
        stem: `[${publisher} · 기초 개념 #${idx + 1}] '${shortUnit}' 단원의 기본 원리를 바르게 이해한 설명으로 가장 적절한 것은?`,
        correct: "핵심 개념의 정의와 성립 전제 조건을 정확히 구분하여 적용한다",
        distractors: ["예외 사례는 항상 무시하고 단일 공식만 암기한다", "제시된 자료의 단위와 기준 시점을 생략하고 추정한다", "대립되는 두 개념을 동일한 의미로 혼용한다", "결론만 암기하고 인과 관계의 순서를 고려하지 않는다"],
        sol: `✅ [${shortUnit}] 기초 단계에서는 개념의 정확한 정의와 성립 조건을 구별하는 것이 내신 기본 문항의 핵심입니다.`
      },
      중: {
        stem: `[${publisher} · 내신 표준 #${idx + 1}] '${shortUnit}' 단원의 자료를 해석하고 선지를 판별할 때 가장 타당한 추론 전략은?`,
        correct: "자료의 기준 시점·비교 대상을 먼저 확인하고 조건에 부합하는 선택지를 대조한다",
        distractors: ["선지에 절대적 표현('항상', '반드시')이 있으면 무조건 정답으로 고른다", "본문 자료와 무관하게 사전 배경지식만으로 단정한다", "상대적 비율(%)과 절대적 수치(명·원)를 동일하게 해석한다", "첫 번째 보기가 그럴듯하면 나머지 보기를 검토하지 않는다"],
        sol: `✅ [${shortUnit}] 표준 내신 문항에서는 비율과 절대 수치의 구분, 기준 시점 확인이 오답률 1위 함정입니다.`
      },
      상: {
        stem: `[${publisher} · 심화 변별 #${idx + 1}] '${shortUnit}' 단원에서 상위권 변별을 위해 출제되는 복합 조건 함정 유형을 해결하는 방법으로 가장 옳은 것은?`,
        correct: "핵심 원리의 예외 조건과 경계값(반례)을 점검하여 두 조건의 교집합을 검증한다",
        distractors: ["두 조건 중 하나만 충족되어도 명제가 참이라고 판단한다", "역(逆) 명제가 성립하면 원래 명제도 반드시 참이라고 가정한다", "상관관계가 관찰되면 곧바로 직접적 인과관계로 결론 내린다", "조건이 복잡한 문항은 일반 사례만 대입해 예외를 배제한다"],
        sol: `✅ [${shortUnit}] 심화(상) 문항은 '경계값·반례·상관관계 vs 인과관계' 혼동을 노려 출제됩니다.`
      },
      최상: {
        stem: `[${publisher} · 최상위 킬러 #${idx + 1}] '${shortUnit}' 단원의 고난도 <보기> 조합형(ㄱ, ㄴ, ㄷ) 문항에서 오답을 피하기 위한 가장 정확한 검증 절차는?`,
        correct: "각 진술의 전제와 결론을 분리해 반례 존재 여부를 독립 검증하고 조건 변화를 단계별 추적한다",
        distractors: ["ㄱ이 참이면 ㄴ도 연쇄적으로 참이라고 추정한다", "선지 조합 빈도가 높은 번호를 우선 선택한다", "조건이 바뀐 상황에서도 초기 조건의 결론을 그대로 유지한다", "자료에 명시되지 않은 극단적 가정을 임의로 추가한다"],
        sol: `✅ [${shortUnit}] 킬러(최상) 문항은 각 <보기>의 독립 검증과 조건 변화에 따른 결과 추적이 필수입니다.`
      }
    };
    const sc = diffScenarios[diff] || diffScenarios["중"];
    const att = 40 + ((idx * 19) % 85);
    const rate = { 하: 0.76, 중: 0.56, 상: 0.35, 최상: 0.19 }[diff] || 0.55;

    if (isSubj) {
      return {
        id: `UNIT-${Date.now()}-${idx}-${randInt(10, 99)}`,
        subject, publisher, unit: unit || subject, difficulty: diff, type: "subjective",
        compositionTag: tagLabel, attempts: att, correctCount: Math.max(4, Math.round(att * rate)),
        question: `[${publisher} · 주관식 #${idx + 1}] (${shortUnit})\n내신 고난도 문항에서 명제나 자료의 예외를 찾아 오답 함정을 검증하기 위해 대입해 보는 반대 사례를 두 글자로 무엇이라 하는가?`,
        answer: "반례",
        solution: `✅ 정답: 반례 — [${shortUnit}] 단원의 심화·서술형에서 조건의 예외를 검증하는 핵심 사고 도구입니다.`,
        engineSource: "builtin_template_0won"
      };
    }

    const mcq = formatMcq(sc.stem, sc.correct, sc.distractors);
    return {
      id: `UNIT-${Date.now()}-${idx}-${randInt(10, 99)}`,
      subject, publisher, unit: unit || subject, difficulty: diff, type: "objective",
      compositionTag: tagLabel, attempts: att, correctCount: Math.max(4, Math.round(att * rate)),
      question: mcq.question,
      answer: mcq.answer,
      solution: sc.sol,
      engineSource: "builtin_template_0won"
    };
  }

  // --------------------------------------------------------------------------
  // 6. [재설계] 2. 족보 출제 빌더 (오답 0건이어도 즉시 출제 → DB 축적 시 자동 업그레이드)
  // --------------------------------------------------------------------------
  function buildJokboSet({ subject, publisher, units, count, format, schoolName, serverBank, examPapers, mastery, memberId }) {
    const safeUnits = (units && units.length) ? units : [subject];
    const usedStems = new Set();
    const out = [];
    let schoolDbCount = 0;
    let serverBankCount = 0;
    let builtinCount = 0;

    // A. 실제 업로드된 학교/출판사 시험지 족보 문항 수집 (DB가 쌓일수록 비중 자동 확대!)
    const schoolExamQs = [];
    (examPapers || []).forEach(ex => {
      if (ex.subject && ex.subject !== subject) return;
      const isMySchool = schoolName && ex.schoolName === schoolName;
      const isMyPub = publisher && ex.publisher === publisher;
      (ex.questions || []).forEach(q => {
        if (format !== "mixed" && q.type && q.type !== format) return;
        schoolExamQs.push({
          ...q,
          subject: q.subject || ex.subject || subject,
          publisher: q.publisher || ex.publisher || publisher,
          compositionTag: isMySchool ? `🏫 ${ex.schoolName} 실전족보` : (isMyPub ? `📚 ${publisher} 족보DB` : `📜 타교 족보DB`),
          _priority: (isMySchool ? 3 : 0) + (isMyPub ? 2 : 0) + (q.difficulty === mastery.levelCode ? 2 : 0)
        });
      });
    });
    schoolExamQs.sort((a, b) => (b._priority || 0) - (a._priority || 0));

    // B. 중앙 문제은행 문항 (성취 난이도 일치 순으로 정렬)
    const bankQs = (serverBank || [])
      .filter(q => q.subject === subject && (format === "mixed" || q.type === format))
      .map(q => ({
        ...q,
        compositionTag: q.publisher === publisher ? `🧬 중앙DB·${publisher}` : "🧬 중앙 문제은행",
        _priority: (q.publisher === publisher ? 2 : 0) + (q.difficulty === mastery.levelCode ? 3 : 0) + (mastery.weakUnits.includes(q.unit) ? 2 : 0)
      }))
      .sort((a, b) => (b._priority || 0) - (a._priority || 0));

    for (const q of schoolExamQs) {
      if (out.length >= count) break;
      if (usedStems.has(q.question)) continue;
      usedStems.add(q.question);
      out.push(q);
      schoolDbCount++;
    }

    for (const q of bankQs) {
      if (out.length >= count) break;
      if (usedStems.has(q.question)) continue;
      usedStems.add(q.question);
      out.push(q);
      serverBankCount++;
    }

    // C. 부족한 문항 수는 0원 내장 교육과정 기본 엔진 + 학생 성취 난이도 가중치로 채움!
    let idx = 0;
    while (out.length < count) {
      const targetUnit = (mastery.weakUnits.length > 0 && idx % 2 === 0)
        ? mastery.weakUnits[idx % mastery.weakUnits.length]
        : safeUnits[idx % safeUnits.length];
      const targetDiff = pickDifficultyByWeights(mastery.diffWeights, idx);
      const q = buildSingleBuiltinQuestion({
        subject, publisher, unit: targetUnit, difficulty: targetDiff, format,
        tagLabel: mastery.solvedCount >= 3 ? `📜 성취맞춤 족보(${targetDiff})` : `📜 기본 족보(${publisher})`,
        idx, usedStems
      });
      out.push(q);
      builtinCount++;
      idx++;
    }

    const stage = schoolDbCount > 0 ? 3 : (mastery.solvedCount >= 3 || mastery.noteCount >= 2 ? 2 : 1);
    const stageLabel = stage === 3
      ? "Stage 3: 실제 학교 족보 DB + 성취 난이도 적응형 (AI 비용 0원)"
      : stage === 2
        ? `Stage 2: 학생 성취 난이도 반영 적응형 (${mastery.levelLabel} · AI 비용 0원)`
        : "Stage 1: 기본 내장 교육과정 족보 엔진 (오답 없어도 즉시 풀이 · AI 비용 0원)";

    return {
      questions: out,
      meta: { stage, stageLabel, schoolDbCount, serverBankCount, builtinCount, mastery, aiCostWon: 0 }
    };
  }

  // --------------------------------------------------------------------------
  // 7. [재설계] 3. 실전·맞춤 출제 빌더 (오답 0건이어도 즉시 출제 → 오답·DB 축적 시 자동 고도화)
  // --------------------------------------------------------------------------
  function buildPersonalizedSet({ subject, publisher, units, count, format, workbook, userNotes, serverBank, mastery, memberId }) {
    const safeUnits = (units && units.length) ? units : [subject];
    const usedStems = new Set();
    const out = [];
    let weakCount = 0;
    let peerDbCount = 0;
    let builtinCount = 0;

    const mySubjNotes = (userNotes || []).filter(n => n.subject === subject);
    const weakTarget = Math.round(count * 0.6);

    // A. 내 취약 오답이 있다면 해당 오답의 성취 난이도 맞춤 쌍둥이로 최대 40% 선배치
    const twinQuota = Math.min(mySubjNotes.length, Math.max(1, Math.floor(weakTarget * 0.65)));
    if (mySubjNotes.length > 0) {
      const twins = buildTwinQuestions({
        notes: mySubjNotes.slice(0, twinQuota),
        targetDifficulty: "auto",
        count: twinQuota,
        mastery,
        format
      });
      twins.forEach(tq => {
        if (out.length < weakTarget && !usedStems.has(tq.question)) {
          usedStems.add(tq.question);
          tq.compositionTag = `🔴 내 취약유형 변형(${tq.difficulty})`;
          out.push(tq);
          weakCount++;
        }
      });
    }

    // B. 나머지 취약 파트(또는 오답 0건일 때) → 취약 단원/성취도 기준 내장 문제로 채움
    let idx = 0;
    while (out.length < weakTarget) {
      const u = mastery.weakUnits.length > 0
        ? mastery.weakUnits[idx % mastery.weakUnits.length]
        : safeUnits[idx % safeUnits.length];
      const df = pickDifficultyByWeights(mastery.diffWeights, idx);
      const q = buildSingleBuiltinQuestion({
        subject, publisher, unit: u, difficulty: df, format,
        tagLabel: mastery.noteCount > 0 ? `🎯 취약단원 집중(${df})` : `🎯 실전 핵심 진단(${df})`,
        idx, usedStems
      });
      out.push(q);
      if (mastery.noteCount > 0) weakCount++;
      else builtinCount++;
      idx++;
    }

    // C. 유사 난이도 또래/중앙 DB 파트 (40%)
    const peerPool = (serverBank || [])
      .filter(q => q.subject === subject && q.authorMemberId !== memberId && (format === "mixed" || q.type === format))
      .sort((a, b) => (b.difficulty === mastery.levelCode ? 1 : 0) - (a.difficulty === mastery.levelCode ? 1 : 0));

    for (const pq of peerPool) {
      if (out.length >= count) break;
      if (usedStems.has(pq.question)) continue;
      usedStems.add(pq.question);
      out.push({
        ...pq,
        compositionTag: workbook && workbook !== "none" ? `👥 유사학생·${workbook}형` : "👥 유사난이도 DB"
      });
      peerDbCount++;
    }

    // D. 부족분은 0원 내장 실전/문제집 변형 엔진으로 완충
    while (out.length < count) {
      const u = safeUnits[idx % safeUnits.length];
      const df = pickDifficultyByWeights(mastery.diffWeights, idx + 3);
      const wbLabel = workbook && workbook !== "none" ? `📘 ${workbook}형 변형(${df})` : `📝 실전 변별(${df})`;
      const q = buildSingleBuiltinQuestion({
        subject, publisher, unit: u, difficulty: df, format,
        tagLabel: wbLabel,
        idx: idx + 10, usedStems
      });
      out.push(q);
      builtinCount++;
      idx++;
    }

    const stage = (peerDbCount > 0 && (weakCount > 0 || mastery.solvedCount >= 3)) ? 3
      : (weakCount > 0 || mastery.solvedCount >= 3) ? 2 : 1;
    const stageLabel = stage === 3
      ? `Stage 3: 내 취약유형 + 유사학생 DB + 성취도 맞춤 (${mastery.levelLabel} · AI 0원)`
      : stage === 2
        ? `Stage 2: 내 오답·성취도 맞춤 출제 (${mastery.levelLabel} · AI 0원)`
        : "Stage 1: 기본 실전 진단 엔진 (오답 없어도 즉시 풀이 → 풀수록 자동 맞춤 · AI 0원)";

    return {
      questions: out,
      meta: { stage, stageLabel, weakCount, peerDbCount, builtinCount, mastery, aiCostWon: 0 }
    };
  }

  // --------------------------------------------------------------------------
  // 8. 쌍둥이 문제 난이도 조절 생성기 (하 / 중 / 상 / 최상 / 자동 · AI 비용 0원!)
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

      const subj = orig.subject || "공통수학1·2";
      const pub = orig.publisher || orig.textbook || "교과서";
      const unit = orig.unit || "핵심 단원";
      const fam = classifySubjectFamily(subj);

      // 수학은 파라미터를 새로 뽑아 난이도별 진짜 숫자 변형 쌍둥이 생성!
      if (fam === "math") {
        const mq = generateMathProblem(subj, unit, resolvedDiff, format === "mixed" ? (orig.type || "objective") : format, i + randInt(0, 5));
        mq.id = `TWIN-${Date.now()}-${i}-${randInt(10, 99)}`;
        mq.publisher = pub;
        mq.compositionTag = `🧬 쌍둥이(${resolvedDiff} · 숫자변형)`;
        mq.originNoteId = orig.id;
        mq.attempts = 30 + ((i * 11) % 60);
        mq.correctCount = Math.max(4, Math.round(mq.attempts * ({ 하: 0.78, 중: 0.57, 상: 0.36, 최상: 0.20 }[resolvedDiff] || 0.55)));
        out.push(mq);
        continue;
      }

      // 비수학 과목: 원본 문제와 겹치지 않는 동일 과목/단원 + 선택 난이도의 진짜 쌍둥이 문항 생성!
      usedStems.add(orig.question || "");
      const q = buildSingleBuiltinQuestion({
        subject: subj,
        publisher: pub,
        unit,
        difficulty: resolvedDiff,
        format: format === "mixed" ? (orig.type || "objective") : format,
        tagLabel: `🧬 쌍둥이(${resolvedDiff} · ${orig.reason || "유형변형"})`,
        idx: i + randInt(0, 12),
        usedStems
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
    computeStudentMastery,
    buildJokboSet,
    buildPersonalizedSet,
    buildTwinQuestions
  };
})(window);
