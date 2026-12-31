/**
 * Google Apps Script + Google 試算表 雲端資料層（含離線 localStorage 自動回退）
 * 部署 Code.gs 後，將產生的 Web App URL 貼入下方 GAS_ENDPOINT 即可全班同步！
 */
export const GAS_ENDPOINT = "https://script.google.com/macros/s/AKfycbw00FZwyjU2zwb6ABy8psoMuog3ojtbJLIq-6OdIhT5AiIq4JhP6MYQJK6Ln7XChO2j/exec";

const LS_STUDENTS_KEY = "island_review_students_v1";
const LS_LOGS_KEY = "island_review_logs_v1";
const LS_CONFIG_KEY = "island_review_config_v1";
const LS_TEACHER_KEY = "island_review_teacher_v1";
const LS_TEACHERS_DB_KEY = "island_review_teachers_db_v1";

const DEFAULT_CLASS_CONFIG = {
  classes: ["601", "602", "603"],
  maxSeat: 30
};

class CloudAPI {
  constructor() {
    this.isCloudEnabled = Boolean(GAS_ENDPOINT && GAS_ENDPOINT.startsWith("https://"));
  }

  async _get(params) {
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${GAS_ENDPOINT}?${qs}`, { method: "GET" });
    return await res.json();
  }

  async _post(payload) {
    // 使用 text/plain 避開瀏覽器對 script.google.com 的 CORS preflight
    const res = await fetch(GAS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    return await res.json();
  }

  // ---------------------------------------------------------------------------
  // 班級與座號設定
  // ---------------------------------------------------------------------------
  async getClassConfig() {
    if (!this.isCloudEnabled) {
      try {
        const raw = localStorage.getItem(LS_CONFIG_KEY);
        return raw ? { ...DEFAULT_CLASS_CONFIG, ...JSON.parse(raw) } : { ...DEFAULT_CLASS_CONFIG };
      } catch {
        return { ...DEFAULT_CLASS_CONFIG };
      }
    }
    try {
      const data = await this._get({ action: "getConfig" });
      if (data.ok) {
        return {
          classes: data.classes?.length ? data.classes : DEFAULT_CLASS_CONFIG.classes,
          maxSeat: data.maxSeat || 30
        };
      }
    } catch (err) {
      console.warn("讀取試算表班級設定失敗，改用預設：", err);
    }
    return { ...DEFAULT_CLASS_CONFIG };
  }

  async saveClassConfig(cfg, teacherEmail = "") {
    const clean = {
      classes: Array.isArray(cfg.classes) && cfg.classes.length ? cfg.classes : DEFAULT_CLASS_CONFIG.classes,
      maxSeat: Math.max(1, Math.min(60, Number(cfg.maxSeat) || 30))
    };
    if (!this.isCloudEnabled) {
      localStorage.setItem(LS_CONFIG_KEY, JSON.stringify(clean));
      return clean;
    }
    const res = await this._post({ action: "saveClassConfig", email: teacherEmail, ...clean });
    if (!res.ok) throw new Error(res.error || "儲存班級設定失敗");
    return clean;
  }

  // ---------------------------------------------------------------------------
  // 學生進度讀寫（免登入，依 班級-座號 識別）
  // ---------------------------------------------------------------------------
  async loadStudent(className, seatNo) {
    const key = `${className}-${seatNo}`;
    if (!this.isCloudEnabled) {
      const map = this._getLocalStudents();
      return map[key] || null;
    }
    try {
      const res = await this._get({ action: "loadStudent", className, seatNo });
      return res.ok && res.found ? res.student : null;
    } catch (err) {
      console.warn("讀取試算表學生進度失敗，改用本機：", err);
      return this._getLocalStudents()[key] || null;
    }
  }

  async saveStudentProgress(student, logs = []) {
    const key = `${student.className}-${student.seatNo}`;
    const payload = {
      studentKey: key,
      className: String(student.className),
      seatNo: Number(student.seatNo),
      name: String(student.name || ""),
      conquered: Array.isArray(student.conquered) ? student.conquered : [],
      score: Number(student.score || 0),
      wrongCount: Number(student.wrongCount || 0),
      currentActivity: student.currentActivity || "在海域地圖探索中",
      updatedAt: new Date().toISOString()
    };

    // 先存一份到本機當快取
    const map = this._getLocalStudents();
    map[key] = payload;
    localStorage.setItem(LS_STUDENTS_KEY, JSON.stringify(map));
    if (logs.length > 0) {
      const oldLogs = this._getLocalLogs();
      const stamped = logs.map((l) => ({ ...l, studentKey: key, className: payload.className, seatNo: payload.seatNo }));
      localStorage.setItem(LS_LOGS_KEY, JSON.stringify([...oldLogs, ...stamped].slice(-500)));
    }

    if (this.isCloudEnabled) {
      try {
        await this._post({ action: "saveProgress", ...payload, logs });
      } catch (err) {
        console.warn("寫入試算表失敗（已先暫存本機）：", err);
      }
    }
    return payload;
  }

  // ---------------------------------------------------------------------------
  // 教師 Email + 密碼 登入／註冊開班
  // ---------------------------------------------------------------------------
  async loginTeacher(email, password) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPw = String(password || "").trim();
    if (!cleanEmail || !cleanPw) throw new Error("請輸入 Email 與密碼");

    if (!this.isCloudEnabled) {
      const db = this._getLocalTeachers();
      if (db[cleanEmail] && db[cleanEmail].password !== cleanPw) {
        throw new Error("密碼錯誤，請再試一次");
      }
      const user = db[cleanEmail]
        ? { email: cleanEmail, displayName: db[cleanEmail].name, isDemo: true }
        : { email: cleanEmail, displayName: cleanEmail.split("@")[0] + "（本機預覽）", isDemo: true };
      sessionStorage.setItem(LS_TEACHER_KEY, JSON.stringify(user));
      return user;
    }

    const res = await this._post({ action: "teacherLogin", email: cleanEmail, password: cleanPw });
    if (!res.ok) throw new Error(res.error || "登入失敗");
    sessionStorage.setItem(LS_TEACHER_KEY, JSON.stringify(res.teacher));
    return res.teacher;
  }

  async registerTeacher(email, name, password) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanName = String(name || "").trim() || cleanEmail.split("@")[0];
    const cleanPw = String(password || "").trim();
    if (!cleanEmail || !cleanPw) throw new Error("請填寫 Email 與密碼");

    if (!this.isCloudEnabled) {
      const db = this._getLocalTeachers();
      if (db[cleanEmail]) throw new Error("此 Email 已在本機註冊過，請直接登入");
      db[cleanEmail] = { name: cleanName, password: cleanPw };
      localStorage.setItem(LS_TEACHERS_DB_KEY, JSON.stringify(db));
      const user = { email: cleanEmail, displayName: cleanName, isDemo: true };
      sessionStorage.setItem(LS_TEACHER_KEY, JSON.stringify(user));
      return user;
    }

    const res = await this._post({ action: "teacherRegister", email: cleanEmail, name: cleanName, password: cleanPw });
    if (!res.ok) throw new Error(res.error || "註冊失敗");
    sessionStorage.setItem(LS_TEACHER_KEY, JSON.stringify(res.teacher));
    return res.teacher;
  }

  async signOutTeacher() {
    sessionStorage.removeItem(LS_TEACHER_KEY);
  }

  getCurrentTeacher() {
    try {
      const raw = sessionStorage.getItem(LS_TEACHER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  subscribeDashboard(teacherEmail, onUpdate) {
    let stopped = false;
    const poll = async () => {
      if (stopped) return;
      if (!this.isCloudEnabled) {
        onUpdate({ students: Object.values(this._getLocalStudents()), logs: this._getLocalLogs() });
        return;
      }
      try {
        const res = await this._get({ action: "getDashboard", email: teacherEmail });
        if (res.ok && !stopped) {
          onUpdate({ students: res.students || [], logs: res.logs || [] });
        }
      } catch (err) {
        console.warn("更新戰情室失敗：", err);
      }
    };

    poll();
    const timer = setInterval(poll, this.isCloudEnabled ? 5000 : 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }

  _getLocalStudents() {
    try { return JSON.parse(localStorage.getItem(LS_STUDENTS_KEY) || "{}"); } catch { return {}; }
  }
  _getLocalLogs() {
    try { return JSON.parse(localStorage.getItem(LS_LOGS_KEY) || "[]"); } catch { return []; }
  }
  _getLocalTeachers() {
    try { return JSON.parse(localStorage.getItem(LS_TEACHERS_DB_KEY) || "{}"); } catch { return {}; }
  }
}

export const api = new CloudAPI();
