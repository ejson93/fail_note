/**
 * ============================================================================
 * 스마트 오답노트 AI — 파일럿 v09 무서버 백엔드 (Google Apps Script)
 * ============================================================================
 * [핵심 저장소 및 v09 신규 기능]
 * 1. 중앙 저장 계정: 운영자 Google 계정 ejson93@gmail.com (SmartNote_Master_DB)
 *    - 약관 동의(driveStorageConsent=true) 회원만 서버에 등록/저장 허용
 *    - 타학생 오답·족보·예상성적·시험예측: 동의 + 본인 오답 1건 + 시험지 1건 기여 필수
 * 2. 학교 교육과정 & 교과서 출판사 자동 조회 파이프라인 (v09 신규!):
 *    - NEIS 교육정보 개방 포털 API(open.neis.go.kr):
 *        * action=searchSchools   -> schoolInfo (전국 초·중·고 공식 코드·홈페이지 URL)
 *        * action=fetchSchoolCurriculum -> hisTimetable/misTimetable/elsTimetable 실제 과목 추출
 *    - 학교알리미 공시 / 학교 홈페이지 교과서 공지 URL 파싱(Gemini AI 보조)
 *    - 07_학교별_교육과정_출판사DB (Google Docs + school_curriculum_db.json) 캐싱으로
 *      같은 학교 학생 1명이 매칭/검증하면 동일 학교 학생 전원에게 자동 매칭!
 * 3. 모든 오답·문제은행·시험지·요약에 출판사(publisher) 저장 → 출판사별 오답·시험유형 비교!
 * ============================================================================
 * [필수 스크립트 속성 (ejson93@gmail.com script.google.com → 프로젝트 설정)]
 *  - GEMINI_API_KEY     = Gemini API 키 (AI 분석·OCR·홈페이지 교과서 파싱용)
 *  - NEIS_API_KEY       = 나이스 교육정보 개방 포털 무료 인증키 (https://open.neis.go.kr)
 *  - SCHOOLINFO_API_KEY = 학교알리미 공시 API 키 (선택, https://www.schoolinfo.go.kr)
 *  - GEMINI_MODEL       = gemini-3.5-flash-lite (선택 — 무료 티어·저비용 최신 모델)
 *  - DAILY_AI_LIMIT     = 30 (선택)
 * ============================================================================
 */

var OWNER_GOOGLE_ACCOUNT = "ejson93@gmail.com";
var MASTER_FOLDER_NAME = "SmartNote_Master_DB";
var TRIAL_DAYS = 30;
var DEFAULT_AI_LIMIT = 30;

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    var action = p.action || "ping";
    var db = getOrInitMasterDB_();

    if (action === "ping") {
      var props = PropertiesService.getScriptProperties();
      return jsonOut_({
        ok: true,
        version: "v09-pilot-gdocs-curriculum",
        ownerAccount: OWNER_GOOGLE_ACCOUNT,
        neisConnected: Boolean(props.getProperty("NEIS_API_KEY")),
        schoolInfoConnected: Boolean(props.getProperty("SCHOOLINFO_API_KEY")),
        geminiConnected: Boolean(props.getProperty("GEMINI_API_KEY")),
        serverTime: new Date().toISOString(),
        masterFolderUrl: db.root.getUrl(),
        docsLinks: db.docsLinks
      });
    }

    // [v09 신규] 전국 초·중·고 실시간 검색 (NEIS schoolInfo API 연동)
    if (action === "searchSchools") {
      var query = String(p.query || "").trim();
      var level = String(p.level || "");
      var sido = String(p.sido || "");
      var neisKey = PropertiesService.getScriptProperties().getProperty("NEIS_API_KEY");
      if (!neisKey) {
        return jsonOut_({ ok: true, source: "local_fallback", schools: [], note: "NEIS_API_KEY 미설정 — 로컬 디렉터리 및 직접 입력 모드로 동작합니다." });
      }
      var neisUrl = "https://open.neis.go.kr/hub/schoolInfo?KEY=" + encodeURIComponent(neisKey) +
        "&Type=json&pIndex=1&pSize=30" +
        (query ? "&SCHUL_NM=" + encodeURIComponent(query) : "") +
        (sido ? "&LCTN_SC_NM=" + encodeURIComponent(sido) : "");
      var res = UrlFetchApp.fetch(neisUrl, { muteHttpExceptions: true });
      var parsed = JSON.parse(res.getContentText() || "{}");
      var rows = (parsed.schoolInfo && parsed.schoolInfo[1] && parsed.schoolInfo[1].row) || [];
      var levelMap = { elem: "초등학교", mid: "중학교", high: "고등학교" };
      var schools = rows.filter(function(r) {
        if (!level || level === "alt") return true;
        return String(r.SCHUL_KND_SC_NM || "").indexOf(levelMap[level] || "") >= 0;
      }).map(function(r) {
        return {
          code: r.SD_SCHUL_CODE,
          officeCode: r.ATPT_OFCDC_SC_CODE,
          name: r.SCHUL_NM,
          level: r.SCHUL_KND_SC_NM.indexOf("초등") >= 0 ? "elem" : (r.SCHUL_KND_SC_NM.indexOf("중학") >= 0 ? "mid" : "high"),
          sido: r.LCTN_SC_NM,
          address: r.ORG_RDNMA || "",
          homepage: r.HMPG_ADRES || ""
        };
      });
      return jsonOut_({ ok: true, source: "neis_open_api", schools: schools });
    }

    // [v09 신규] 학교 × 학년 실제 편제 과목 + 출판사 매칭 조회 (캐시 DB + NEIS 시간표 API)
    if (action === "fetchSchoolCurriculum") {
      var schoolName = String(p.schoolName || "").trim();
      var grade = String(p.grade || "1학년").trim();
      var level = String(p.level || "high").trim();
      var officeCode = String(p.officeCode || "").trim();
      var schoolCode = String(p.schoolCode || "").trim();

      var currDb = readJson_(db.curriculumFile, {});
      var cacheKey = schoolName + "__" + grade;
      var cached = currDb[cacheKey] || null;

      var neisSubjects = [];
      var neisKey2 = PropertiesService.getScriptProperties().getProperty("NEIS_API_KEY");
      if (neisKey2 && officeCode && schoolCode && level !== "alt") {
        try {
          var endpoint = level === "elem" ? "elsTimetable" : (level === "mid" ? "misTimetable" : "hisTimetable");
          var gradeNum = grade.replace(/[^0-9]/g, "") || "1";
          var ttUrl = "https://open.neis.go.kr/hub/" + endpoint +
            "?KEY=" + encodeURIComponent(neisKey2) +
            "&Type=json&pIndex=1&pSize=200" +
            "&ATPT_OFCDC_SC_CODE=" + encodeURIComponent(officeCode) +
            "&SD_SCHUL_CODE=" + encodeURIComponent(schoolCode) +
            "&GRADE=" + encodeURIComponent(gradeNum);
          var ttRes = UrlFetchApp.fetch(ttUrl, { muteHttpExceptions: true });
          var ttJson = JSON.parse(ttRes.getContentText() || "{}");
          var ttRows = (ttJson[endpoint] && ttJson[endpoint][1] && ttJson[endpoint][1].row) || [];
          var seen = {};
          ttRows.forEach(function(r) {
            var nm = String(r.ITRT_CNTNT || "").trim();
            if (nm && !seen[nm]) { seen[nm] = true; neisSubjects.push(nm); }
          });
        } catch (neisErr) {}
      }

      return jsonOut_({
        ok: true,
        schoolName: schoolName,
        grade: grade,
        cachedCurriculum: cached,
        neisRawSubjects: neisSubjects,
        source: neisSubjects.length > 0 ? "neis_timetable+cache" : (cached ? "master_cache" : "moe_2022_standard")
      });
    }

    if (action === "getStatus") {
      var mid = String(p.memberId || "").trim();
      var reg = readJson_(db.regFile, defaultRegistry_());
      if ((reg.deletedIds || []).indexOf(mid) >= 0) return jsonOut_({ ok: true, status: "deleted", serverTime: new Date().toISOString() });
      var found = findMember_(reg.members, mid);
      if (!found) return jsonOut_({ ok: true, status: "not_found", serverTime: new Date().toISOString() });
      found.paidUntil = found.paidUntil || "";
      found.trialEndAt = found.trialEndAt || "";
      return jsonOut_({
        ok: true,
        status: found.status,
        ownerAccount: OWNER_GOOGLE_ACCOUNT,
        member: found,
        entitlement: computeAccessEntitlement_(found),
        contribution: computeContributionStatus_(found, db),
        serverTime: new Date().toISOString(),
        docsLinks: { memberNoteDocUrl: found.noteDocUrl || "" }
      });
    }

    if (action === "getRegistry") {
      var regData = readJson_(db.regFile, defaultRegistry_());
      regData.ownerAccount = OWNER_GOOGLE_ACCOUNT;
      regData.payments = readJson_(db.paymentFile, []);
      regData.questionBank = readJson_(db.bankFile, []);
      regData.examPapers = readJson_(db.examFile, []);
      regData.unitSummaries = readJson_(db.summaryFile, []);
      regData.errorReports = readJson_(db.errorFile, []);
      regData.schoolCurricula = readJson_(db.curriculumFile, {});
      regData.docsLinks = db.docsLinks;
      regData.serverTime = new Date().toISOString();

      regData.memberFolders = {};
      var memIt = db.membersDir.getFolders();
      while (memIt.hasNext()) {
        var mf = memIt.next();
        var fIt = mf.getFilesByName("member_data.json");
        if (fIt.hasNext()) regData.memberFolders[mf.getName()] = readJson_(fIt.next(), { notes: [], solveLogs: [] });
      }
      return jsonOut_(regData);
    }

    if (action === "getOtherStudentRecommendations" || action === "getQuestionBank") {
      var reqMid = String(p.memberId || "").trim();
      var isPeerMode = (action === "getOtherStudentRecommendations" || p.scope === "peers");
      if (isPeerMode && reqMid) {
        var regChk = readJson_(db.regFile, defaultRegistry_());
        var memChk = findMember_(regChk.members, reqMid);
        var contribChk = computeContributionStatus_(memChk, db);
        if (!contribChk.unlocked) {
          return jsonOut_({
            ok: false,
            code: "CONTRIBUTION_REQUIRED",
            error: "다른 학생 오답·족보·예측 기능을 이용하려면 운영자 계정(" + OWNER_GOOGLE_ACCOUNT + ") 저장 약관 동의 및 본인 오답 1건+시험지 1건 등록이 필수입니다.",
            contribution: contribChk
          });
        }
      }
      var bank = readJson_(db.bankFile, []);
      var subj = p.subject || "";
      var diff = p.difficulty || "";
      var pub = p.publisher || "";
      var filtered = bank.filter(function(q) {
        var okSubj = !subj || subj === "ALL" || q.subject === subj;
        var okDiff = !diff || diff === "ALL" || q.difficulty === diff;
        var okPub = !pub || pub === "ALL" || q.publisher === pub;
        var notMine = !isPeerMode || !reqMid || q.authorMemberId !== reqMid;
        return okSubj && okDiff && okPub && notMine;
      }).map(enrichQuestionStats_);
      return jsonOut_({ ok: true, items: filtered, ownerAccount: OWNER_GOOGLE_ACCOUNT, serverTime: new Date().toISOString() });
    }

    if (action === "getExamPapers") {
      var exams = readJson_(db.examFile, []);
      var school = p.schoolName || "";
      var grade = p.grade || "";
      var pub2 = p.publisher || "";
      var out = exams.filter(function(ex) {
        return (!school || school === "ALL" || ex.schoolName === school) &&
               (!grade || grade === "ALL" || ex.grade === grade) &&
               (!pub2 || pub2 === "ALL" || ex.publisher === pub2);
      });
      return jsonOut_({ ok: true, items: out, serverTime: new Date().toISOString() });
    }

    if (action === "getUnitSummaries") {
      var sums = readJson_(db.summaryFile, []);
      return jsonOut_({ ok: true, items: sums, serverTime: new Date().toISOString() });
    }

    return jsonOut_({ ok: false, error: "unknown_get_action:" + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message || err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    var action = body.action || "";
    var db = getOrInitMasterDB_();
    var reg = readJson_(db.regFile, defaultRegistry_());

    // [v09 신규] 학교 × 학년 교육과정 · 과목별 채택 출판사 마스터 DB 저장 (Google Docs 동기화)
    if (action === "saveSchoolCurriculum" && body.curriculum) {
      var c = body.curriculum;
      var key = (c.schoolName || "") + "__" + (c.grade || "");
      var currDb = readJson_(db.curriculumFile, {});
      c.updatedAt = new Date().toISOString();
      currDb[key] = c;
      writeJson_(db.curriculumFile, currDb);
      syncCurriculumGoogleDoc_(db.curriculumDoc, currDb);
      return jsonOut_({ ok: true, key: key, curriculum: c });
    }

    // [v09 신규] 학교 홈페이지 교과서 목록 URL 또는 공지 텍스트에서 출판사 자동 파싱 (Gemini AI)
    if (action === "parseSchoolHomepagePublishers") {
      var pageText = String(body.rawText || "");
      if (!pageText && body.homepageUrl && body.homepageUrl.indexOf("http") === 0) {
        try {
          var fetched = UrlFetchApp.fetch(body.homepageUrl, { muteHttpExceptions: true, followRedirects: true });
          pageText = fetched.getContentText().replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 12000);
        } catch (fe) {
          return jsonOut_({ ok: false, error: "학교 홈페이지 접근이 차단되었거나 응답하지 않습니다. 교과서 목록 텍스트를 직접 붙여넣어 파싱하세요." });
        }
      }
      var apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
      if (!apiKey) return jsonOut_({ ok: false, error: "GEMINI_API_KEY가 설정되어 있지 않습니다." });
      var prompt = "아래 대한민국 학교 교과서 선정 목록/홈페이지 텍스트에서 과목명과 출판사명을 추출해 JSON 객체({\"과목명\":\"출판사명\"})로만 답하세요.\n텍스트:\n" + pageText;
      var endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + (PropertiesService.getScriptProperties().getProperty("GEMINI_MODEL") || "gemini-3.5-flash-lite") + ":generateContent?key=" + encodeURIComponent(apiKey);
      var resp = UrlFetchApp.fetch(endpoint, {
        method: "post", contentType: "application/json", muteHttpExceptions: true,
        payload: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } })
      });
      var rj = JSON.parse(resp.getContentText() || "{}");
      var txt = rj.candidates && rj.candidates[0] && rj.candidates[0].content && rj.candidates[0].content.parts[0] && rj.candidates[0].content.parts[0].text || "{}";
      return jsonOut_({ ok: true, publishers: JSON.parse(txt.replace(/^```(?:json)?|```$/g, "").trim()) });
    }

    // 1. 회원 가입 / 이용 승인 요청 (ejson93@gmail.com 약관 동의 필수)
    if (action === "requestAccess" && body.member) {
      var m = body.member;
      if (!m.driveStorageConsent) {
        return jsonOut_({ ok: false, code: "CONSENT_REQUIRED", error: "운영자 Google Drive(" + OWNER_GOOGLE_ACCOUNT + ") 저장 약관에 동의해야 서버에 등록할 수 있습니다." });
      }
      var nowIso = new Date().toISOString();
      var invited = m.inviteCode && (reg.inviteCodes || []).indexOf(m.inviteCode) >= 0;
      m.status = invited ? "active" : "pending";
      m.joinedAt = m.joinedAt || nowIso.slice(0, 10);
      m.createdAtIso = nowIso;
      m.updatedAt = nowIso;
      m.paidUntil = m.paidUntil || "";
      m.ownerDriveAccount = OWNER_GOOGLE_ACCOUNT;
      m.contributedNotesCount = Number(m.contributedNotesCount) || 0;
      m.contributedExamsCount = Number(m.contributedExamsCount) || 0;
      if (invited) {
        m.approvedAt = nowIso.slice(0, 10);
        m.trialStartAt = nowIso;
        m.trialEndAt = addDaysIso_(nowIso, TRIAL_DAYS);
        m.planTier = "trial";
      } else {
        m.planTier = "pending";
      }

      var mFolder = getOrCreateSubFolder_(db.membersDir, m.memberId);
      var noteDoc = getOrCreateGoogleDoc_(mFolder, m.memberId + "_" + m.name + "_오답노트",
        "📘 스마트 오답노트 AI — 개인 오답노트 문서 (v09)\n보관 드라이브: " + OWNER_GOOGLE_ACCOUNT + " / " + MASTER_FOLDER_NAME +
        "\n회원번호: " + m.memberId + " | 학교: " + m.schoolName + " (" + m.grade + ")\n====================================\n");
      m.noteDocUrl = noteDoc.getUrl();

      reg.members = (reg.members || []).filter(function(x) { return x.memberId !== m.memberId; });
      reg.members.unshift(m);
      writeJson_(db.regFile, reg);
      syncRegistryGoogleDoc_(db.regDoc, reg);

      // 운영자 이메일(ejson93@gmail.com)로 실시간 승인 요청 알림 발송
      var mailNotify = sendApprovalRequestEmail_(reg, db, m, invited, m.clientOrigin || body.clientOrigin || "");
      return jsonOut_({
        ok: true,
        ownerAccount: OWNER_GOOGLE_ACCOUNT,
        member: m,
        entitlement: computeAccessEntitlement_(m),
        contribution: computeContributionStatus_(m, db),
        mailNotify: mailNotify,
        serverTime: nowIso
      });
    }

    if (action === "loginMember") {
      var idOrEmail = String(body.email || body.memberId || "").trim().toLowerCase();
      var pwHash = String(body.passwordHash || "");
      var target = (reg.members || []).filter(function(x) {
        return (x.email && x.email.toLowerCase() === idOrEmail) || (x.memberId && x.memberId.toLowerCase() === idOrEmail);
      })[0];
      if (!target) return jsonOut_({ ok: false, error: "등록되지 않은 계정입니다." });
      if (target.passwordHash && pwHash && target.passwordHash !== pwHash) return jsonOut_({ ok: false, error: "비밀번호가 일치하지 않습니다." });
      return jsonOut_({ ok: true, ownerAccount: OWNER_GOOGLE_ACCOUNT, member: target, entitlement: computeAccessEntitlement_(target), contribution: computeContributionStatus_(target, db), serverTime: new Date().toISOString() });
    }

    if (action === "saveRegistry" && body.registry) {
      var nextReg = body.registry;
      var nowStr = new Date().toISOString();
      var prevById = {};
      (reg.members || []).forEach(function(pm) { if (pm && pm.memberId) prevById[pm.memberId] = pm; });
      var deletedSet = {};
      (nextReg.deletedIds || []).forEach(function(id) { deletedSet[id] = true; });
      var mergedMembers = [];
      var seenIds = {};
      (nextReg.members || []).forEach(function(m) {
        if (!m || !m.memberId) return;
        seenIds[m.memberId] = true;
        var prev = prevById[m.memberId];
        // 기존에 이미 서버에서 승인된 회원이 낡은 관리자 탭 저장으로 pending으로 역행하는 레이스 방지
        if (prev && prev.status === "active" && m.status === "pending") {
          var prevTs = Date.parse(prev.updatedAt || prev.approvedAt || "") || 0;
          var nextTs = Date.parse(m.updatedAt || "") || 0;
          if (nextTs <= prevTs) m = prev;
        }
        if (m.status === "active" && !m.trialEndAt) {
          m.trialStartAt = nowStr; m.trialEndAt = addDaysIso_(nowStr, TRIAL_DAYS);
          if (!m.planTier || m.planTier === "pending") m.planTier = "trial";
        }
        m.paidUntil = m.paidUntil || "";
        m.updatedAt = m.updatedAt || nowStr;
        if (m.status === "active" && !m.noteDocUrl) {
          var mf = getOrCreateSubFolder_(db.membersDir, m.memberId);
          var nd = getOrCreateGoogleDoc_(mf, m.memberId + "_" + m.name + "_오답노트", "📘 개인 오답노트 (" + OWNER_GOOGLE_ACCOUNT + ")\n");
          m.noteDocUrl = nd.getUrl();
        }
        mergedMembers.push(m);
      });
      // 서버에만 새로 접수된 신규 학생 요청이 관리자 저장 시 유실되지 않도록 보존
      (reg.members || []).forEach(function(pm) {
        if (pm && pm.memberId && !seenIds[pm.memberId] && !deletedSet[pm.memberId]) {
          mergedMembers.unshift(pm);
        }
      });
      nextReg.members = mergedMembers;
      writeJson_(db.regFile, nextReg);
      syncRegistryGoogleDoc_(db.regDoc, nextReg);
      return jsonOut_({ ok: true, ownerAccount: OWNER_GOOGLE_ACCOUNT, serverTime: nowStr });
    }

    if (action === "requestPaidPlan" && body.payment) {
      var payments = readJson_(db.paymentFile, []);
      var pay = body.payment;
      pay.id = pay.id || ("PAY-" + Date.now());
      pay.status = "pending";
      pay.requestedAt = new Date().toISOString();
      payments.unshift(pay);
      writeJson_(db.paymentFile, payments);
      appendGoogleDocEntry_(db.paymentDoc, "💳 [입금대기] " + pay.id + " | " + pay.memberId + " | 입금자:" + pay.depositorName + " | " + pay.planMonths + "개월(" + pay.amount + "원)");
      var payMailNotify = sendPaymentRequestEmail_(reg, db, pay, body.clientOrigin || "");
      return jsonOut_({ ok: true, payment: pay, mailNotify: payMailNotify });
    }

    if (action === "testAdminEmail") {
      if (!reg.adminConfig) reg.adminConfig = {};
      if (body.notifyEmail) reg.adminConfig.notifyEmail = String(body.notifyEmail).trim();
      if (body.adminWebUrl && String(body.adminWebUrl).indexOf("http") === 0) {
        reg.adminConfig.adminWebUrl = String(body.adminWebUrl).trim();
      }
      writeJson_(db.regFile, reg);
      var toAddr = getAdminNotifyEmail_(reg);
      var adminUrl = getAdminWebUrl_(reg, body.adminWebUrl || "");
      var kstNow = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
      var testRes = sendAdminNotifyEmail_(
        toAddr,
        "[스마트 오답노트] ✅ 관리자 메일 알림 연동 테스트 성공",
        "스마트 오답노트 관리자 메일 알림이 정상 연동되었습니다.\n수신 메일: " + toAddr + "\n발송 시각(KST): " + kstNow + (adminUrl ? "\n관리자 웹: " + adminUrl : ""),
        "<div style='font-family:sans-serif;max-width:560px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;'>" +
        "<h2 style='color:#2563eb;margin:0 0 10px;'>✅ 스마트 오답노트 메일 알림 연동 완료</h2>" +
        "<p style='color:#334155;font-size:14px;line-height:1.6;'>앞으로 학생이 <strong>이용 승인 요청</strong> 또는 <strong>유료 입금 확인 요청</strong>을 보내면 이 메일(<strong>" + escapeHtml_(toAddr) + "</strong>)로 즉시 알림이 발송됩니다.</p>" +
        "<p style='color:#64748b;font-size:12px;'>발송 시각(KST): " + kstNow + "</p>" +
        (adminUrl ? "<a href='" + escapeHtml_(adminUrl) + "' style='display:inline-block;margin-top:10px;padding:10px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;'>🛡️ 관리자 웹 열기</a>" : "") +
        "</div>"
      );
      return jsonOut_({ ok: testRes.sent, mailNotify: testRes, to: toAddr, error: testRes.error || "" });
    }

    if (action === "confirmDeposit" && body.paymentId) {
      var pays = readJson_(db.paymentFile, []);
      var pItem = pays.filter(function(x) { return x.id === body.paymentId; })[0];
      if (!pItem) return jsonOut_({ ok: false, error: "입금 신청 건을 찾을 수 없습니다." });
      var nowConfirm = new Date().toISOString();
      var months = Number(body.months || pItem.planMonths || 1);
      pItem.status = "confirmed"; pItem.confirmedAt = nowConfirm;
      writeJson_(db.paymentFile, pays);
      var member = findMember_(reg.members, pItem.memberId);
      if (member) {
        var baseDate = (member.paidUntil && member.paidUntil > nowConfirm) ? member.paidUntil : nowConfirm;
        member.planTier = "paid"; member.paidUntil = addDaysIso_(baseDate, months * 30); member.status = "active";
        writeJson_(db.regFile, reg); syncRegistryGoogleDoc_(db.regDoc, reg);
      }
      appendGoogleDocEntry_(db.paymentDoc, "✅ [입금확인 완료] " + pItem.id + " | " + pItem.memberId + " | +" + (months * 30) + "일");
      return jsonOut_({ ok: true, member: member, payment: pItem });
    }

    // 오답 저장 (+ 출판사 publisher 메타데이터 영구 저장!)
    if (action === "saveMemberNote" && body.memberId && body.note) {
      var mId = body.memberId;
      var memObj = findMember_(reg.members, mId);
      if (memObj && !memObj.driveStorageConsent && !body.driveStorageConsent) {
        return jsonOut_({ ok: false, code: "CONSENT_REQUIRED", error: "운영자 드라이브(" + OWNER_GOOGLE_ACCOUNT + ") 저장 약관 동의가 필요합니다." });
      }
      var note = body.note;
      var mFolder2 = getOrCreateSubFolder_(db.membersDir, mId);
      if (note.image && note.image.indexOf("data:image") === 0) {
        var imgDir = getOrCreateSubFolder_(mFolder2, "images");
        var imgFile = saveBase64Image_(imgDir, "note_" + (note.id || Date.now()) + ".jpg", note.image);
        note.imageDriveUrl = imgFile.getUrl(); note.image = "";
      }
      var mDataFile = getOrCreateJsonFile_(mFolder2, "member_data.json", { notes: [], solveLogs: [] });
      var mData = readJson_(mDataFile, { notes: [], solveLogs: [] });
      mData.notes = (mData.notes || []).filter(function(n) { return n.id !== note.id; });
      mData.notes.unshift(note);
      writeJson_(mDataFile, mData);
      if (memObj) { memObj.contributedNotesCount = mData.notes.length; writeJson_(db.regFile, reg); }

      var personalDoc = getOrCreateGoogleDoc_(mFolder2, mId + "_" + ((memObj && memObj.name) || mId) + "_오답노트", "📘 개인 오답노트\n");
      appendGoogleDocEntry_(personalDoc,
        "\n[" + (note.createdAt || new Date().toISOString().slice(0, 10)) + "] " + note.subject + " [" + (note.publisher || "출판사미상") + "] | " + note.unit + " | 난이도:" + (note.difficulty || "중") +
        "\n■ 문제: " + note.question + "\n■ 내 오답: " + (note.myAnswer || "-") + " | 정답: " + (note.correctAnswer || "-") +
        "\n■ 해설: " + (note.solution || "-") + (note.imageDriveUrl ? ("\n■ 사진: " + note.imageDriveUrl) : "") + "\n---");

      var bankList = readJson_(db.bankFile, []);
      var qId = note.bankQuestionId || ("QB-" + (note.id || Date.now()));
      if (!bankList.some(function(b) { return b.id === qId; })) {
        var newBankItem = {
          id: qId, authorMemberId: mId, subject: note.subject, grade: note.grade || (memObj && memObj.grade) || "",
          publisher: note.publisher || note.textbook || "출판사 미지정",
          unit: note.unit || "일반 단원", difficulty: note.difficulty || "중", type: note.type || "objective",
          question: note.question, answer: note.correctAnswer || "", solution: note.solution || "",
          source: "student_wrong_note", schoolName: (memObj && memObj.schoolName) || "",
          attempts: 1, correctCount: 0, createdAt: new Date().toISOString()
        };
        bankList.unshift(newBankItem);
        writeJson_(db.bankFile, bankList);
        var subjDoc = getOrCreateGoogleDoc_(db.bankDir, "문제은행_" + sanitizeFileName_(newBankItem.subject), "📚 문제은행 (" + OWNER_GOOGLE_ACCOUNT + ") — " + newBankItem.subject + "\n");
        appendGoogleDocEntry_(subjDoc, "[" + qId + "] [" + newBankItem.publisher + "] 난이도:" + newBankItem.difficulty + " | " + newBankItem.unit + "\n" + newBankItem.question + "\n정답:" + newBankItem.answer + "\n---");
      }
      return jsonOut_({ ok: true, note: note, docUrl: personalDoc.getUrl(), contribution: computeContributionStatus_(memObj, db) });
    }

    if (action === "submitQuestionAttempts" && Array.isArray(body.attempts)) {
      var bankArr = readJson_(db.bankFile, []);
      var updatedStats = {};
      body.attempts.forEach(function(att) {
        var item = bankArr.filter(function(q) { return q.id === att.questionId; })[0];
        if (item) {
          item.attempts = (Number(item.attempts) || 0) + 1;
          if (att.correct) item.correctCount = (Number(item.correctCount) || 0) + 1;
          updatedStats[item.id] = enrichQuestionStats_(item);
        }
      });
      writeJson_(db.bankFile, bankArr);
      return jsonOut_({ ok: true, stats: updatedStats });
    }

    if (action === "saveExamPaper" && body.examPaper) {
      var ex = body.examPaper;
      var uploader = findMember_(reg.members, ex.uploaderMemberId);
      if (uploader && !uploader.driveStorageConsent && !body.driveStorageConsent) {
        return jsonOut_({ ok: false, code: "CONSENT_REQUIRED", error: "운영자 드라이브(" + OWNER_GOOGLE_ACCOUNT + ") 저장 약관 동의가 필요합니다." });
      }
      ex.id = ex.id || ("EXAM-" + Date.now());
      ex.uploadedAt = new Date().toISOString();
      ex.verified = Boolean(ex.verified);
      ex.publisher = ex.publisher || "출판사 미지정";
      if (Array.isArray(ex.images) && ex.images.length > 0) {
        var exImgDir = getOrCreateSubFolder_(db.examDir, ex.id + "_images");
        ex.imageDriveUrls = [];
        ex.images.forEach(function(b64, idx) {
          if (b64 && b64.indexOf("data:image") === 0) ex.imageDriveUrls.push(saveBase64Image_(exImgDir, "page_" + (idx + 1) + ".jpg", b64).getUrl());
        });
        ex.images = [];
      }
      var exTitle = sanitizeFileName_((ex.schoolName || "학교") + "_" + (ex.grade || "") + "_" + (ex.subject || "") + "_" + (ex.publisher || "") + "_" + (ex.examTitle || "시험지"));
      var exDoc = getOrCreateGoogleDoc_(db.examDir, exTitle + "_" + ex.id,
        "📄 시험지 DB (" + OWNER_GOOGLE_ACCOUNT + ")\n학교: " + ex.schoolName + " " + ex.grade + " | 과목: " + ex.subject + " | 출판사: " + ex.publisher + "\n");
      (ex.questions || []).forEach(function(q, idx) {
        appendGoogleDocEntry_(exDoc, "\n[문항 " + (idx + 1) + "] (" + (q.points || 4) + "점·" + (q.difficulty || "중") + ")\n" + q.question + "\n정답:" + (q.answer || "-"));
      });
      ex.docUrl = exDoc.getUrl();
      var exList = readJson_(db.examFile, []).filter(function(x) { return x.id !== ex.id; });
      exList.unshift(ex);
      writeJson_(db.examFile, exList);
      if (uploader) {
        uploader.contributedExamsCount = exList.filter(function(x) { return x.uploaderMemberId === uploader.memberId; }).length;
        writeJson_(db.regFile, reg);
      }
      return jsonOut_({ ok: true, examPaper: ex, docUrl: ex.docUrl, contribution: computeContributionStatus_(uploader, db) });
    }

    if (action === "verifyExamPaper" && body.examId) {
      var exArr = readJson_(db.examFile, []);
      var foundEx = exArr.filter(function(x) { return x.id === body.examId; })[0];
      if (!foundEx) return jsonOut_({ ok: false, error: "시험지를 찾을 수 없습니다." });
      foundEx.verified = true; foundEx.verifiedAt = new Date().toISOString();
      writeJson_(db.examFile, exArr);
      var bk = readJson_(db.bankFile, []);
      (foundEx.questions || []).forEach(function(q, idx) {
        var qid = foundEx.id + "-Q" + (idx + 1);
        if (!bk.some(function(b) { return b.id === qid; })) {
          bk.unshift({
            id: qid, authorMemberId: foundEx.uploaderMemberId || "ADMIN",
            subject: foundEx.subject, grade: foundEx.grade, publisher: foundEx.publisher || "출판사 미지정",
            unit: q.unit || "시험지 기출", difficulty: q.difficulty || "중", type: q.type || "objective",
            question: q.question, answer: q.answer || "", solution: q.solution || "",
            source: "school_exam_paper", schoolName: foundEx.schoolName, examTitle: foundEx.examTitle,
            points: q.points || 4, attempts: Number(q.attempts) || 0, correctCount: Number(q.correctCount) || 0
          });
        }
      });
      writeJson_(db.bankFile, bk);
      return jsonOut_({ ok: true, examPaper: foundEx });
    }

    if (action === "saveUnitSummary" && body.summary) {
      var sm = body.summary;
      sm.id = sm.id || ("SUM-" + Date.now()); sm.updatedAt = new Date().toISOString();
      var smTitle = sanitizeFileName_("단원요약_" + (sm.schoolName || "공통") + "_" + (sm.subject || "") + "_" + (sm.publisher || "") + "_" + (sm.unit || ""));
      var smDoc = getOrCreateGoogleDoc_(db.summaryDir, smTitle, "");
      var b = smDoc.getBody(); b.clear();
      b.appendParagraph("📚 고밀도 단원 요약 (핵심 + 심화)").setHeading(DocumentApp.ParagraphHeading.HEADING1);
      b.appendParagraph("학교: " + sm.schoolName + " | 학년: " + sm.grade + " | 과목: " + sm.subject + " | 출판사: " + (sm.publisher || "-") + " | 단원: " + sm.unit);
      b.appendParagraph("\n[1단계: 핵심 요약]\n" + (sm.coreSummary || "-"));
      b.appendParagraph("\n[2단계: 심화 요약 — 학교 수업 핵심]\n" + (sm.schoolFocus || "-"));
      b.appendParagraph("\n[2단계: 심화 요약 — 5년 수능 빈출]\n" + (sm.suneung5yr || "-"));
      b.appendParagraph("\n[2단계: 심화 요약 — 학교 5년 내신 빈출]\n" + (sm.school5yr || "-"));
      b.appendParagraph("\n[서술형 필수 키워드]\n" + (sm.essayKeywords || "-"));
      smDoc.saveAndClose(); sm.docUrl = smDoc.getUrl();
      var smList = readJson_(db.summaryFile, []).filter(function(x) { return x.id !== sm.id; });
      smList.unshift(sm); writeJson_(db.summaryFile, smList);
      return jsonOut_({ ok: true, summary: sm, docUrl: sm.docUrl });
    }

    if (action === "reportError" && body.report) {
      var rep = body.report; rep.id = rep.id || ("ERR-" + Date.now()); rep.status = "open"; rep.createdAt = new Date().toISOString();
      var reps = readJson_(db.errorFile, []); reps.unshift(rep); writeJson_(db.errorFile, reps);
      appendGoogleDocEntry_(db.errorDoc, "🚨 " + rep.id + " | " + rep.memberId + " | " + rep.reason);
      return jsonOut_({ ok: true, report: rep });
    }

    if (action === "aiProxy") {
      var props = PropertiesService.getScriptProperties();
      var apiKey2 = props.getProperty("GEMINI_API_KEY");
      if (!apiKey2) return jsonOut_({ ok: false, error: "서버(ejson93@gmail.com)에 GEMINI_API_KEY가 미설정되어 있습니다." });
      var dailyLimit = Number(props.getProperty("DAILY_AI_LIMIT") || DEFAULT_AI_LIMIT);
      if (!consumeDailyAiQuota_(body.memberId || "anon", dailyLimit)) return jsonOut_({ ok: false, error: "일일 AI 사용 한도 초과" });
      var primaryModel = String(props.getProperty("GEMINI_MODEL") || "gemini-3.5-flash-lite").trim();
      var candidates = [primaryModel, "gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash"];
      var tried = {};
      var lastErr = "AI 호출 실패";
      for (var ci = 0; ci < candidates.length; ci++) {
        var mdl = candidates[ci];
        if (!mdl || tried[mdl]) continue;
        tried[mdl] = true;
        var ep = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(mdl) + ":generateContent?key=" + encodeURIComponent(apiKey2);
        var resp2 = UrlFetchApp.fetch(ep, {
          method: "post", contentType: "application/json", muteHttpExceptions: true,
          payload: JSON.stringify({ contents: [{ parts: body.parts || [{ text: body.prompt || "" }] }], generationConfig: body.jsonMode ? { responseMimeType: "application/json" } : {} })
        });
        var rj2 = JSON.parse(resp2.getContentText() || "{}");
        if (!rj2.error && rj2.candidates && rj2.candidates[0] && rj2.candidates[0].content && rj2.candidates[0].content.parts) {
          return jsonOut_({ ok: true, model: mdl, text: rj2.candidates[0].content.parts[0].text || "" });
        }
        lastErr = (rj2.error && rj2.error.message) ? rj2.error.message : ("HTTP " + resp2.getResponseCode());
        // 할당량 초과(429)가 아닌 모델 미지원/접근제한(404/403/400)이면 다음 최신 모델로 자동 폴백!
        if (resp2.getResponseCode() === 429) break;
      }
      return jsonOut_({ ok: false, error: lastErr });
    }

    return jsonOut_({ ok: false, error: "unknown_post_action:" + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function weeklyAutoBackup() {
  var db = getOrInitMasterDB_();
  var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyyMMdd");
  var snapDir = getOrCreateSubFolder_(getOrCreateSubFolder_(db.root, "99_AutoBackups"), "Backup_" + stamp);
  [db.regFile, db.paymentFile, db.bankFile, db.examFile, db.summaryFile, db.errorFile, db.curriculumFile].forEach(function(f) { f.makeCopy(stamp + "_" + f.getName(), snapDir); });
}

function sendTrialExpiryReminders() {
  var db = getOrInitMasterDB_();
  var reg = readJson_(db.regFile, defaultRegistry_());
  var now = new Date();
  (reg.members || []).forEach(function(m) {
    if (m.status !== "active" || m.planTier === "paid" || !m.trialEndAt || !m.email) return;
    var d = Math.ceil((new Date(m.trialEndAt).getTime() - now.getTime()) / 86400000);
    if (d === 7 || d === 1) {
      try { MailApp.sendEmail({ to: m.email, subject: "[스마트 오답노트 AI] 무료 맛보기 종료 D-" + d + " 안내", body: m.name + "님, 무료 맛보기 기간이 " + d + "일 후 종료됩니다." }); } catch (e) {}
    }
  });
}

function computeContributionStatus_(member, db) {
  if (!member) return { consentOk: false, notesCount: 0, examsCount: 0, unlocked: false };
  var consentOk = Boolean(member.driveStorageConsent);
  var notesCount = Number(member.contributedNotesCount) || 0;
  var examsCount = Number(member.contributedExamsCount) || 0;
  if (db) {
    var realExams = readJson_(db.examFile, []).filter(function(x) { return x.uploaderMemberId === member.memberId; }).length;
    if (realExams > examsCount) examsCount = realExams;
  }
  return { consentOk: consentOk, notesCount: notesCount, examsCount: examsCount, unlocked: consentOk && notesCount >= 1 && examsCount >= 1 };
}

function getOrInitMasterDB_() {
  var rootIt = DriveApp.getFoldersByName(MASTER_FOLDER_NAME);
  var root = rootIt.hasNext() ? rootIt.next() : DriveApp.createFolder(MASTER_FOLDER_NAME);
  var membersDir = getOrCreateSubFolder_(root, "Members");
  var bankDir = getOrCreateSubFolder_(root, "03_과목난이도별_문제은행");
  var examDir = getOrCreateSubFolder_(root, "04_학교별_시험지_족보DB");
  var summaryDir = getOrCreateSubFolder_(root, "05_고밀도_단원요약_Docs");

  var regFile = getOrCreateJsonFile_(root, "access_registry.json", defaultRegistry_());
  var paymentFile = getOrCreateJsonFile_(root, "payment_queue.json", []);
  var bankFile = getOrCreateJsonFile_(bankDir, "question_bank.json", []);
  var examFile = getOrCreateJsonFile_(examDir, "exam_papers.json", []);
  var summaryFile = getOrCreateJsonFile_(summaryDir, "unit_summaries.json", []);
  var errorFile = getOrCreateJsonFile_(root, "error_reports.json", []);
  var curriculumFile = getOrCreateJsonFile_(root, "school_curriculum_db.json", {});

  var regDoc = getOrCreateGoogleDoc_(root, "01_회원_권한_레지스트리", "📋 회원·약관·기여 대장 (" + OWNER_GOOGLE_ACCOUNT + ")\n");
  var paymentDoc = getOrCreateGoogleDoc_(root, "02_입금대기_유료전환_장부", "💳 유료 회원 입금 장부\n");
  var errorDoc = getOrCreateGoogleDoc_(root, "06_오류신고_CS접수", "🚨 문항 오류 신고 대장\n");
  var curriculumDoc = getOrCreateGoogleDoc_(root, "07_학교별_교육과정_출판사DB", "🏫 전국 학교별 학년·과목·교과서 출판사 매칭 마스터 DB\n");

  return {
    root: root, membersDir: membersDir, bankDir: bankDir, examDir: examDir, summaryDir: summaryDir,
    regFile: regFile, paymentFile: paymentFile, bankFile: bankFile, examFile: examFile, summaryFile: summaryFile, errorFile: errorFile, curriculumFile: curriculumFile,
    regDoc: regDoc, paymentDoc: paymentDoc, errorDoc: errorDoc, curriculumDoc: curriculumDoc,
    docsLinks: {
      ownerAccount: OWNER_GOOGLE_ACCOUNT,
      masterFolderUrl: root.getUrl(),
      registryDocUrl: regDoc.getUrl(),
      paymentDocUrl: paymentDoc.getUrl(),
      bankFolderUrl: bankDir.getUrl(),
      examFolderUrl: examDir.getUrl(),
      summaryFolderUrl: summaryDir.getUrl(),
      errorDocUrl: errorDoc.getUrl(),
      curriculumDocUrl: curriculumDoc.getUrl()
    }
  };
}

function defaultRegistry_() { return { adminConfig: { ownerGoogleAccount: OWNER_GOOGLE_ACCOUNT, masterFolderName: MASTER_FOLDER_NAME, adapterMode: "google_docs_apps_script" }, inviteCodes: ["INV-2026-PILOT"], members: [], deletedIds: [] }; }
function computeAccessEntitlement_(member) {
  var now = new Date();
  var paidUntil = member.paidUntil ? new Date(member.paidUntil) : null;
  var trialEnd = member.trialEndAt ? new Date(member.trialEndAt) : null;
  if (member.planTier === "paid" && paidUntil && paidUntil.getTime() > now.getTime()) return { tier: "paid", daysLeft: Math.ceil((paidUntil.getTime() - now.getTime()) / 86400000), canUsePremium: true, label: "유료 회원" };
  if (trialEnd && trialEnd.getTime() > now.getTime()) return { tier: "trial", daysLeft: Math.ceil((trialEnd.getTime() - now.getTime()) / 86400000), canUsePremium: true, label: "무료 맛보기" };
  return { tier: "free", daysLeft: 0, canUsePremium: false, label: "무료 회원" };
}
function enrichQuestionStats_(q) {
  var att = Math.max(0, Number(q.attempts) || 0), ok = Math.max(0, Number(q.correctCount) || 0);
  var rate = att > 0 ? Math.round((ok / att) * 100) : null;
  var copy = JSON.parse(JSON.stringify(q)); copy.attempts = att; copy.correctCount = ok; copy.correctRate = rate; copy.topPercentIfCorrect = rate !== null ? Math.max(1, Math.min(99, rate)) : null; return copy;
}
function getOrCreateSubFolder_(parent, name) { var it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
function getOrCreateJsonFile_(folder, name, initialObj) { var it = folder.getFilesByName(name); return it.hasNext() ? it.next() : folder.createFile(name, JSON.stringify(initialObj, null, 2), MimeType.PLAIN_TEXT); }
function getOrCreateGoogleDoc_(folder, title, headerText) {
  var it = folder.getFilesByName(title); if (it.hasNext()) return DocumentApp.openById(it.next().getId());
  var doc = DocumentApp.create(title); if (headerText) { doc.getBody().setText(headerText); doc.saveAndClose(); }
  DriveApp.getFileById(doc.getId()).moveTo(folder); return doc;
}
function appendGoogleDocEntry_(doc, text) { var o = DocumentApp.openById(doc.getId()); o.getBody().appendParagraph(text); o.saveAndClose(); }
function syncRegistryGoogleDoc_(doc, reg) {
  var o = DocumentApp.openById(doc.getId()); var b = o.getBody(); b.clear();
  b.appendParagraph("📋 회원·약관·기여 대장 (" + OWNER_GOOGLE_ACCOUNT + ")").setHeading(DocumentApp.ParagraphHeading.HEADING1);
  (reg.members || []).forEach(function(m, i) { b.appendParagraph((i + 1) + ". [" + m.memberId + "] " + m.name + " (" + m.schoolName + " " + m.grade + ") | 상태:" + m.status + " | 동의:" + (m.driveStorageConsent ? "Y" : "N") + " | 오답:" + (m.contributedNotesCount || 0) + "/시험지:" + (m.contributedExamsCount || 0)); });
  o.saveAndClose();
}
function syncCurriculumGoogleDoc_(doc, currDb) {
  var o = DocumentApp.openById(doc.getId()); var b = o.getBody(); b.clear();
  b.appendParagraph("🏫 전국 학교별 학년·과목·교과서 출판사 매칭 DB").setHeading(DocumentApp.ParagraphHeading.HEADING1);
  Object.keys(currDb || {}).forEach(function(k) {
    var c = currDb[k];
    b.appendParagraph("■ " + c.schoolName + " (" + c.grade + ") — 출처: " + (c.source || "학교 확인") + (c.homepage ? " | " + c.homepage : ""));
    var pubs = c.publishers || {};
    Object.keys(pubs).forEach(function(subj) { b.appendParagraph("   • " + subj + ": " + pubs[subj]); });
  });
  o.saveAndClose();
}
function saveBase64Image_(folder, filename, dataUrl) { var parts = dataUrl.split(","); var mime = (parts[0].match(/data:(.*?);/) || [null, "image/jpeg"])[1]; return folder.createFile(Utilities.newBlob(Utilities.base64Decode(parts[1] || ""), mime, filename)); }
function consumeDailyAiQuota_(memberId, limit) { var c = CacheService.getScriptCache(); var k = "aiq_" + Utilities.formatDate(new Date(), "Asia/Seoul", "yyyyMMdd") + "_" + memberId; var cur = Number(c.get(k) || "0"); if (cur >= limit) return false; c.put(k, String(cur + 1), 86400); return true; }
function findMember_(arr, memberId) { for (var i = 0; i < (arr || []).length; i++) if (arr[i].memberId === memberId) return arr[i]; return null; }
function addDaysIso_(isoStr, days) { var d = new Date(isoStr); d.setDate(d.getDate() + days); return d.toISOString(); }
function sanitizeFileName_(name) { return String(name || "doc").replace(/[\\/:*?"<>|]/g, "_").slice(0, 80); }
function getAdminNotifyEmail_(reg) {
  var cfgEmail = reg && reg.adminConfig && reg.adminConfig.notifyEmail ? String(reg.adminConfig.notifyEmail).trim() : "";
  if (cfgEmail && cfgEmail.indexOf("@") > 0) return cfgEmail;
  var propEmail = PropertiesService.getScriptProperties().getProperty("ADMIN_NOTIFY_EMAIL");
  if (propEmail && String(propEmail).indexOf("@") > 0) return String(propEmail).trim();
  return OWNER_GOOGLE_ACCOUNT;
}
function getAdminWebUrl_(reg, fallbackClientUrl) {
  var cfgUrl = reg && reg.adminConfig && reg.adminConfig.adminWebUrl ? String(reg.adminConfig.adminWebUrl).trim() : "";
  if (cfgUrl && cfgUrl.indexOf("http") === 0) return cfgUrl;
  var propUrl = PropertiesService.getScriptProperties().getProperty("ADMIN_WEB_URL");
  if (propUrl && String(propUrl).indexOf("http") === 0) return String(propUrl).trim();
  if (fallbackClientUrl && String(fallbackClientUrl).indexOf("http") === 0) {
    return String(fallbackClientUrl).split("?")[0].replace("smart_fail_note_user_pilot.html", "smart_fail_note_admin_pilot.html");
  }
  return "";
}
function escapeHtml_(str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function sendAdminNotifyEmail_(toEmail, subject, plainBody, htmlBody) {
  try {
    MailApp.sendEmail({
      to: toEmail,
      subject: subject,
      body: plainBody,
      htmlBody: htmlBody,
      name: "스마트 오답노트 AI 알림"
    });
    return { sent: true, to: toEmail };
  } catch (err) {
    return { sent: false, to: toEmail, error: String(err && err.message || err) };
  }
}
function sendApprovalRequestEmail_(reg, db, m, invited, clientOrigin) {
  var toEmail = getAdminNotifyEmail_(reg);
  var adminUrl = getAdminWebUrl_(reg, clientOrigin);
  var kstNow = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
  var schoolInfo = [m.sido || "", m.sigungu || "", m.schoolName || "", m.grade || ""].filter(function(x) { return x; }).join(" ");
  var subject = invited
    ? "[스마트 오답노트] ✅ 초대코드 자동 가입 - " + (m.name || "학생") + " (" + (m.schoolName || "") + " " + (m.grade || "") + ")"
    : "[스마트 오답노트] 🔔 새 승인 요청 도착 - " + (m.name || "학생") + " (" + (m.schoolName || "") + " " + (m.grade || "") + ")";
  var plainBody =
    (invited ? "초대코드로 신규 학생이 자동 승인되었습니다.\n\n" : "새로운 학생 이용 승인 요청이 접수되었습니다. 관리자 웹에서 승인해 주세요.\n\n") +
    "- 학생명: " + (m.name || "-") + "\n" +
    "- 회원번호: " + (m.memberId || "-") + "\n" +
    "- 이메일: " + (m.email || "-") + "\n" +
    "- 학교/학년: " + (schoolInfo || "-") + "\n" +
    "- 약관동의(ejson93 저장): " + (m.driveStorageConsent ? "동의함" : "미동의") + "\n" +
    "- 요청시각(KST): " + kstNow + "\n" +
    (adminUrl ? "\n[관리자 웹 바로 열기]\n" + adminUrl + "\n" : "") +
    (db && db.docsLinks && db.docsLinks.registryDocUrl ? "\n[회원 대장 Google Docs]\n" + db.docsLinks.registryDocUrl + "\n" : "");
  var htmlBody =
    "<div style='font-family:sans-serif;max-width:580px;margin:0 auto;padding:22px;border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;'>" +
    "<div style='background:" + (invited ? "#059669" : "#2563eb") + ";color:#fff;padding:14px 18px;border-radius:10px;margin-bottom:16px;'>" +
    "<div style='font-size:12px;opacity:0.9;'>스마트 오답노트 AI · 관리자 실시간 알림</div>" +
    "<div style='font-size:18px;font-weight:800;margin-top:4px;'>" + (invited ? "✅ 초대코드 자동 가입 완료" : "🔔 새 학생 승인 요청이 도착했습니다!") + "</div>" +
    "</div>" +
    "<table style='width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;'>" +
    "<tr><td style='padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:700;width:130px;'>학생 이름</td><td style='padding:8px 10px;border:1px solid #e2e8f0;'><strong>" + escapeHtml_(m.name) + "</strong> (" + escapeHtml_(m.memberId) + ")</td></tr>" +
    "<tr><td style='padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:700;'>학교 / 학년</td><td style='padding:8px 10px;border:1px solid #e2e8f0;'>" + escapeHtml_(schoolInfo) + "</td></tr>" +
    "<tr><td style='padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:700;'>이메일</td><td style='padding:8px 10px;border:1px solid #e2e8f0;'>" + escapeHtml_(m.email) + "</td></tr>" +
    "<tr><td style='padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:700;'>현재 상태</td><td style='padding:8px 10px;border:1px solid #e2e8f0;'>" + (invited ? "🟢 30일 맛보기 자동 승인" : "🟡 관리자 승인 대기 중") + "</td></tr>" +
    "<tr><td style='padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;font-weight:700;'>요청 시각(KST)</td><td style='padding:8px 10px;border:1px solid #e2e8f0;'>" + kstNow + "</td></tr>" +
    "</table>" +
    "<div style='display:flex;gap:10px;flex-wrap:wrap;'>" +
    (adminUrl ? "<a href='" + escapeHtml_(adminUrl) + "' style='display:inline-block;padding:12px 20px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:800;font-size:14px;'>🛡️ 관리자 웹에서 바로 승인하기</a>" : "") +
    (db && db.docsLinks && db.docsLinks.registryDocUrl ? "<a href='" + escapeHtml_(db.docsLinks.registryDocUrl) + "' style='display:inline-block;padding:12px 16px;background:#f1f5f9;color:#0f172a;text-decoration:none;border-radius:10px;font-weight:700;font-size:13px;border:1px solid #cbd5e1;'>📄 Google Docs 대장 열기</a>" : "") +
    "</div></div>";
  return sendAdminNotifyEmail_(toEmail, subject, plainBody, htmlBody);
}
function sendPaymentRequestEmail_(reg, db, pay, clientOrigin) {
  var toEmail = getAdminNotifyEmail_(reg);
  var adminUrl = getAdminWebUrl_(reg, clientOrigin);
  var kstNow = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
  var subject = "[스마트 오답노트] 💳 유료 입금 확인 요청 - " + (pay.depositorName || "입금자") + " (" + (pay.planMonths || 1) + "개월)";
  var plainBody =
    "유료 전환 입금 확인 요청이 접수되었습니다.\n\n" +
    "- 입금자명: " + (pay.depositorName || "-") + "\n" +
    "- 회원번호/이름: " + (pay.memberId || "-") + " (" + (pay.memberName || "-") + ")\n" +
    "- 신청 상품: " + (pay.planMonths || 1) + "개월 (" + (pay.amount || 0) + "원)\n" +
    "- 연락처: " + (pay.phone || "-") + "\n" +
    "- 요청시각(KST): " + kstNow + "\n" +
    (adminUrl ? "\n[관리자 웹에서 입금 확인]\n" + adminUrl + "\n" : "");
  var htmlBody =
    "<div style='font-family:sans-serif;max-width:580px;margin:0 auto;padding:22px;border:1px solid #e2e8f0;border-radius:14px;'>" +
    "<div style='background:#7c3aed;color:#fff;padding:14px 18px;border-radius:10px;margin-bottom:16px;'>" +
    "<div style='font-size:18px;font-weight:800;'>💳 유료 전환 입금 확인 요청 도착</div></div>" +
    "<p style='font-size:14px;line-height:1.7;color:#1e293b;'>" +
    "<strong>입금자:</strong> " + escapeHtml_(pay.depositorName) + "<br>" +
    "<strong>회원:</strong> " + escapeHtml_(pay.memberName) + " (" + escapeHtml_(pay.memberId) + ")<br>" +
    "<strong>상품:</strong> " + escapeHtml_(pay.planMonths) + "개월 (" + Number(pay.amount || 0).toLocaleString() + "원)<br>" +
    "<strong>연락처:</strong> " + escapeHtml_(pay.phone || "-") + "<br>" +
    "<strong>시각(KST):</strong> " + kstNow + "</p>" +
    (adminUrl ? "<a href='" + escapeHtml_(adminUrl) + "' style='display:inline-block;padding:12px 20px;background:#7c3aed;color:#fff;text-decoration:none;border-radius:10px;font-weight:800;'>🛡️ 관리자 웹에서 입금 확인하기</a>" : "") +
    "</div>";
  return sendAdminNotifyEmail_(toEmail, subject, plainBody, htmlBody);
}
// [운영자 1회 실행용] Apps Script 편집기 상단 함수 선택에서 'authorizeEmailPermission' 선택 후 ▶ 실행 시
// 이메일 발송(MailApp) 권한 승인 팝업이 뜨며, ejson93@gmail.com으로 즉시 테스트 메일이 발송됩니다.
function authorizeEmailPermission() {
  var db = getOrInitMasterDB_();
  var reg = readJson_(db.regFile, defaultRegistry_());
  var toAddr = getAdminNotifyEmail_(reg);
  var res = sendAdminNotifyEmail_(
    toAddr,
    "[스마트 오답노트] ✅ 이메일 알림 권한 승인 완료",
    "Google Apps Script 이메일 발송 권한이 정상 승인되었습니다.\n이제 학생이 승인 요청이나 입금 확인 요청을 보내면 " + toAddr + "로 즉시 알림이 발송됩니다.",
    "<div style='font-family:sans-serif;padding:18px;border:1px solid #bfdbfe;border-radius:12px;'>" +
    "<h3 style='color:#2563eb;margin:0 0 8px;'>✅ 이메일 알림 권한 승인 완료</h3>" +
    "<p style='font-size:14px;color:#334155;'>이제 학생이 승인 요청 또는 유료 입금 확인 요청을 보내면 <strong>" + escapeHtml_(toAddr) + "</strong>로 즉시 메일이 발송됩니다.</p></div>"
  );
  Logger.log("authorizeEmailPermission result: " + JSON.stringify(res));
  return res;
}

function readJson_(file, fallback) { try { return JSON.parse(file.getBlob().getDataAsString() || "null") || fallback; } catch (e) { return fallback; } }
function writeJson_(file, obj) { file.setContent(JSON.stringify(obj, null, 2)); }
function jsonOut_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
