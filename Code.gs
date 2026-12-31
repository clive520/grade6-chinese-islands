/**
 * ==============================================================================
 * 《六上國語期末考：3D 學習島群島征服》Google Apps Script + Google 試算表後端
 * ==============================================================================
 * 1. 請將本檔案貼入 Google 試算表 ➔ 擴充功能 ➔ Apps Script。
 * 2. 執行一次 initSheetStructure() 建立 4 張資料表。
 * 3. 部署為「網頁應用程式」，執行身分選「我」，誰可以存取選「任何人」。
 * 4. 將產生的 Web App URL 貼入前端 js/api.js 的 GAS_ENDPOINT。
 * ==============================================================================
 */

const SHEET_TEACHERS = "教師帳號表";
const SHEET_CLASSES = "班級設定表";
const SHEET_STUDENTS = "學生進度總表";
const SHEET_LOGS = "答題明細表";

function toSafeInt(val, fallback) {
  const n = Number(val);
  return !isNaN(n) && isFinite(n) ? Math.round(n) : (fallback || 0);
}

function nowTaipei() {
  return Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd HH:mm:ss");
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureSheet(ss, name, headers, bgColor) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.appendRow(headers);
    sh.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground(bgColor);
    sh.setFrozenRows(1);
  }
  return sh;
}

/**
 * 一鍵初始化 4 張工作表結構（請在編輯器上方選取後按「執行」）
 */
function initSheetStructure() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  ensureSheet(ss, SHEET_TEACHERS, ["教師Email", "教師姓名", "登入密碼", "建立時間"], "#e0e7ff");

  const cSheet = ensureSheet(ss, SHEET_CLASSES, ["班級代碼", "最大座號", "負責教師Email", "更新時間"], "#d1fae5");
  if (cSheet.getLastRow() === 1) {
    const t = nowTaipei();
    cSheet.appendRow(["601", 30, "", t]);
    cSheet.appendRow(["602", 30, "", t]);
    cSheet.appendRow(["603", 30, "", t]);
  }

  ensureSheet(
    ss,
    SHEET_STUDENTS,
    ["學生識別碼", "班級", "座號", "姓名", "已征服島嶼JSON", "征服數量", "累計總分", "累計錯題數", "即時動態", "最後更新時間"],
    "#dbeafe"
  );

  ensureSheet(
    ss,
    SHEET_LOGS,
    ["時間戳記", "學生識別碼", "班級", "座號", "島嶼ID", "關卡", "題目ID", "知識點標籤", "是否答對"],
    "#fef3c7"
  );
}

/**
 * 清空學生進度與答題明細（保留教師與班級設定）
 */
function clearStudentRecords() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  [SHEET_STUDENTS, SHEET_LOGS].forEach(function (name) {
    const sh = ss.getSheetByName(name);
    if (sh && sh.getLastRow() > 1) {
      sh.deleteRows(2, sh.getLastRow() - 1);
    }
  });
}

function doGet(e) {
  try {
    const p = (e && e.parameter) ? e.parameter : {};
    const action = p.action || "ping";
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === "ping") {
      return jsonOut({ ok: true, service: "3D學習島 Google 試算表後端運作中" });
    }

    if (action === "getConfig") {
      return jsonOut({ ok: true, ...readClassConfig(ss) });
    }

    if (action === "loadStudent") {
      const className = String(p.className || "").trim();
      const seatNo = toSafeInt(p.seatNo, 0);
      if (!className || !seatNo) return jsonOut({ ok: false, error: "缺少班級或座號" });
      const key = className + "-" + seatNo;
      const sh = ss.getSheetByName(SHEET_STUDENTS);
      if (!sh || sh.getLastRow() < 2) return jsonOut({ ok: true, found: false });

      const rows = sh.getDataRange().getValues();
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]).trim() === key) {
          var conquered = [];
          try { conquered = JSON.parse(rows[i][4] || "[]"); } catch (err) { conquered = []; }
          return jsonOut({
            ok: true,
            found: true,
            student: {
              className: String(rows[i][1]),
              seatNo: toSafeInt(rows[i][2], seatNo),
              name: String(rows[i][3] || ""),
              conquered: conquered,
              score: toSafeInt(rows[i][6], 0),
              wrongCount: toSafeInt(rows[i][7], 0),
              currentActivity: String(rows[i][8] || "")
            }
          });
        }
      }
      return jsonOut({ ok: true, found: false });
    }

    if (action === "getDashboard") {
      const email = String(p.email || "").trim().toLowerCase();
      if (!email) return jsonOut({ ok: false, error: "請先登入教師帳號" });
      return jsonOut({ ok: true, ...readDashboard(ss, email) });
    }

    return jsonOut({ ok: false, error: "未知的 GET action" });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : "{}");
    const action = body.action || "";
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === "saveProgress") {
      return jsonOut(handleSaveProgress(ss, body));
    }
    if (action === "teacherRegister") {
      return jsonOut(handleTeacherRegister(ss, body));
    }
    if (action === "teacherLogin") {
      return jsonOut(handleTeacherLogin(ss, body));
    }
    if (action === "saveClassConfig") {
      return jsonOut(handleSaveClassConfig(ss, body));
    }

    return jsonOut({ ok: false, error: "未知的 POST action" });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function readClassConfig(ss) {
  const sh = ss.getSheetByName(SHEET_CLASSES);
  const classes = [];
  let maxSeat = 30;
  if (sh && sh.getLastRow() >= 2) {
    const rows = sh.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      var cls = String(rows[i][0] || "").trim();
      var ms = toSafeInt(rows[i][1], 30);
      if (cls && classes.indexOf(cls) === -1) classes.push(cls);
      if (ms > maxSeat) maxSeat = ms;
    }
  }
  if (classes.length === 0) classes.push("601", "602", "603");
  return { classes: classes, maxSeat: maxSeat };
}

function handleSaveProgress(ss, body) {
  const className = String(body.className || "").trim();
  const seatNo = toSafeInt(body.seatNo, 0);
  if (!className || !seatNo) return { ok: false, error: "缺少班級或座號" };

  const key = className + "-" + seatNo;
  const name = String(body.name || "").trim();
  const conquered = Array.isArray(body.conquered) ? body.conquered : [];
  const score = toSafeInt(body.score, 0);
  const wrongCount = toSafeInt(body.wrongCount, 0);
  const activity = String(body.currentActivity || "在海域地圖探索中");
  const logs = Array.isArray(body.logs) ? body.logs : [];
  const nowStr = nowTaipei();

  const pSheet = ss.getSheetByName(SHEET_STUDENTS);
  if (pSheet) {
    const rows = pSheet.getDataRange().getValues();
    let foundRow = -1;
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === key) {
        foundRow = i + 1;
        break;
      }
    }
    const rowValues = [
      key, className, seatNo, name,
      JSON.stringify(conquered), conquered.length, score, wrongCount, activity, nowStr
    ];
    if (foundRow > 0) {
      pSheet.getRange(foundRow, 1, 1, rowValues.length).setValues([rowValues]);
    } else {
      pSheet.appendRow(rowValues);
    }
  }

  const lSheet = ss.getSheetByName(SHEET_LOGS);
  if (lSheet && logs.length > 0) {
    const logRows = logs.map(function (lg) {
      return [
        nowStr, key, className, seatNo,
        String(lg.islandId || ""), toSafeInt(lg.stageNum, 1),
        String(lg.questionId || ""), String(lg.tag || ""),
        lg.correct ? "對" : "錯"
      ];
    });
    lSheet.getRange(lSheet.getLastRow() + 1, 1, logRows.length, logRows[0].length).setValues(logRows);
  }

  return { ok: true, savedAt: nowStr };
}

function handleTeacherRegister(ss, body) {
  const email = String(body.email || "").trim().toLowerCase();
  const name = String(body.name || "").trim() || email.split("@")[0];
  const password = String(body.password || "").trim();
  if (!email || !password) return { ok: false, error: "請填寫 Email 與密碼" };

  const sh = ss.getSheetByName(SHEET_TEACHERS);
  if (!sh) return { ok: false, error: "尚未執行 initSheetStructure" };

  const rows = sh.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim().toLowerCase() === email) {
      return { ok: false, error: "此 Email 已註冊過，請直接登入！" };
    }
  }
  sh.appendRow([email, name, password, nowTaipei()]);
  return { ok: true, teacher: { email: email, displayName: name } };
}

function handleTeacherLogin(ss, body) {
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "").trim();
  if (!email || !password) return { ok: false, error: "請輸入 Email 與密碼" };

  const sh = ss.getSheetByName(SHEET_TEACHERS);
  if (!sh || sh.getLastRow() < 2) return { ok: false, error: "尚無教師帳號，請先切換到「註冊開班」" };

  const rows = sh.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim().toLowerCase() === email) {
      if (String(rows[i][2]).trim() === password) {
        return { ok: true, teacher: { email: email, displayName: String(rows[i][1] || email) } };
      }
      return { ok: false, error: "密碼錯誤，請再試一次" };
    }
  }
  return { ok: false, error: "找不到此 Email，請先註冊帳號" };
}

function handleSaveClassConfig(ss, body) {
  const email = String(body.email || "").trim().toLowerCase();
  const classes = Array.isArray(body.classes) ? body.classes : [];
  const maxSeat = Math.max(1, Math.min(60, toSafeInt(body.maxSeat, 30)));
  const sh = ss.getSheetByName(SHEET_CLASSES);
  if (!sh) return { ok: false, error: "找不到班級設定表" };

  const rows = sh.getDataRange().getValues();
  const kept = [];
  for (var i = 1; i < rows.length; i++) {
    var rowOwner = String(rows[i][2] || "").trim().toLowerCase();
    // 保留其他老師建立的班級；只更新這位老師（或預設空白擁有者）的班級
    if (rowOwner && rowOwner !== email) {
      kept.push(rows[i]);
    }
  }
  if (sh.getLastRow() > 1) {
    sh.deleteRows(2, sh.getLastRow() - 1);
  }
  const nowStr = nowTaipei();
  kept.forEach(function (r) { sh.appendRow(r); });
  classes.forEach(function (cls) {
    var c = String(cls || "").trim();
    if (c) sh.appendRow([c, maxSeat, email, nowStr]);
  });

  return { ok: true, classes: classes, maxSeat: maxSeat };
}

function readDashboard(ss, email) {
  const pSheet = ss.getSheetByName(SHEET_STUDENTS);
  const lSheet = ss.getSheetByName(SHEET_LOGS);

  const students = [];
  if (pSheet && pSheet.getLastRow() >= 2) {
    const rows = pSheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      var conquered = [];
      try { conquered = JSON.parse(rows[i][4] || "[]"); } catch (e) { conquered = []; }
      students.push({
        className: String(rows[i][1]),
        seatNo: toSafeInt(rows[i][2], 0),
        name: String(rows[i][3] || ""),
        conquered: conquered,
        score: toSafeInt(rows[i][6], 0),
        wrongCount: toSafeInt(rows[i][7], 0),
        currentActivity: String(rows[i][8] || "線上"),
        updatedAt: String(rows[i][9] || "")
      });
    }
  }

  const logs = [];
  if (lSheet && lSheet.getLastRow() >= 2) {
    const lRows = lSheet.getDataRange().getValues();
    const start = Math.max(1, lRows.length - 500);
    for (var j = start; j < lRows.length; j++) {
      logs.push({
        className: String(lRows[j][2]),
        seatNo: toSafeInt(lRows[j][3], 0),
        islandId: String(lRows[j][4]),
        stageNum: toSafeInt(lRows[j][5], 1),
        questionId: String(lRows[j][6]),
        tag: String(lRows[j][7]),
        correct: String(lRows[j][8]).trim() === "對"
      });
    }
  }

  return { students: students, logs: logs };
}
