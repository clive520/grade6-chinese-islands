/**
 * Firebase Firestore + Auth 雲端資料層（含離線 localStorage 自動回退）
 * 1. 請至 Firebase Console 建立專案後，將 firebaseConfig 貼到下方。
 * 2. 若 apiKey 留空，系統會自動以本機 localStorage 運作，方便先離線測試！
 */
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDm2MCsTFcQjQx-J-YZyV9tFCI_RT0xWps",
  authDomain: "my-teaching-tools-235a0.firebaseapp.com",
  projectId: "my-teaching-tools-235a0",
  storageBucket: "my-teaching-tools-235a0.firebasestorage.app",
  messagingSenderId: "607804261156",
  appId: "1:607804261156:web:751da6ac02402f17f729b1"
};

// 教師 Email 白名單（僅允許老師本人 Google 帳號開啟戰情室）
export const TEACHER_EMAILS = ["clive520@gmail.com"];

const LS_STUDENTS_KEY = "island_review_students_v1";
const LS_LOGS_KEY = "island_review_logs_v1";
const LS_CONFIG_KEY = "island_review_config_v1";

const DEFAULT_CLASS_CONFIG = {
  classes: ["601", "602", "603"],
  maxSeat: 30
};

class CloudAPI {
  constructor() {
    this.isFirebaseEnabled = Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
    this.app = null;
    this.db = null;
    this.auth = null;
    this.fb = null; // 動態載入的 Firebase SDK 模組
    this.initPromise = null;
  }

  async init() {
    if (!this.isFirebaseEnabled) return false;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const [appMod, authMod, fsMod] = await Promise.all([
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")
        ]);
        this.app = appMod.initializeApp(FIREBASE_CONFIG);
        this.auth = authMod.getAuth(this.app);
        this.db = fsMod.getFirestore(this.app);
        this.fb = { ...authMod, ...fsMod };
        return true;
      } catch (err) {
        console.warn("Firebase 初始化失敗，自動切換為本機模式：", err);
        this.isFirebaseEnabled = false;
        return false;
      }
    })();

    return this.initPromise;
  }

  // ---------------------------------------------------------------------------
  // 班級與座號設定
  // ---------------------------------------------------------------------------
  async getClassConfig() {
    await this.init();
    if (!this.isFirebaseEnabled) {
      try {
        const raw = localStorage.getItem(LS_CONFIG_KEY);
        return raw ? { ...DEFAULT_CLASS_CONFIG, ...JSON.parse(raw) } : { ...DEFAULT_CLASS_CONFIG };
      } catch {
        return { ...DEFAULT_CLASS_CONFIG };
      }
    }
    try {
      const { doc, getDoc } = this.fb;
      const snap = await getDoc(doc(this.db, "islands_config", "classroom"));
      if (snap.exists()) {
        return { ...DEFAULT_CLASS_CONFIG, ...snap.data() };
      }
    } catch (err) {
      console.warn("讀取雲端班級設定失敗，改用預設設定：", err);
    }
    return { ...DEFAULT_CLASS_CONFIG };
  }

  async saveClassConfig(cfg) {
    await this.init();
    const clean = {
      classes: Array.isArray(cfg.classes) && cfg.classes.length ? cfg.classes : DEFAULT_CLASS_CONFIG.classes,
      maxSeat: Math.max(1, Math.min(60, Number(cfg.maxSeat) || 30))
    };
    if (!this.isFirebaseEnabled) {
      localStorage.setItem(LS_CONFIG_KEY, JSON.stringify(clean));
      return clean;
    }
    const { doc, setDoc } = this.fb;
    await setDoc(doc(this.db, "islands_config", "classroom"), clean, { merge: true });
    return clean;
  }

  // ---------------------------------------------------------------------------
  // 學生進度讀寫（免登入，依 班級-座號 識別）
  // ---------------------------------------------------------------------------
  async loadStudent(className, seatNo) {
    await this.init();
    const key = `${className}-${seatNo}`;
    if (!this.isFirebaseEnabled) {
      const map = this._getLocalStudents();
      return map[key] || null;
    }
    try {
      const { doc, getDoc } = this.fb;
      const snap = await getDoc(doc(this.db, "islands_students", key));
      return snap.exists() ? snap.data() : null;
    } catch (err) {
      console.warn("讀取雲端學生進度失敗，改用本機紀錄：", err);
      const map = this._getLocalStudents();
      return map[key] || null;
    }
  }

  async saveStudentProgress(student, logs = []) {
    await this.init();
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

    if (!this.isFirebaseEnabled) {
      const map = this._getLocalStudents();
      map[key] = payload;
      localStorage.setItem(LS_STUDENTS_KEY, JSON.stringify(map));

      if (logs.length > 0) {
        const oldLogs = this._getLocalLogs();
        const stamped = logs.map((l) => ({ ...l, studentKey: key, className: payload.className, seatNo: payload.seatNo, at: payload.updatedAt }));
        localStorage.setItem(LS_LOGS_KEY, JSON.stringify([...oldLogs, ...stamped].slice(-500)));
      }
      return payload;
    }

    const { doc, setDoc, collection, addDoc } = this.fb;
    await setDoc(doc(this.db, "islands_students", key), payload, { merge: true });
    if (logs.length > 0) {
      const colRef = collection(this.db, "islands_answer_logs");
      await Promise.all(
        logs.map((l) =>
          addDoc(colRef, {
            ...l,
            studentKey: key,
            className: payload.className,
            seatNo: payload.seatNo,
            createdAt: payload.updatedAt
          })
        )
      );
    }
    return payload;
  }

  // ---------------------------------------------------------------------------
  // 教師驗證與戰情室即時監看
  // ---------------------------------------------------------------------------
  async signInTeacher() {
    await this.init();
    if (!this.isFirebaseEnabled) {
      return { email: "teacher@demo.local", displayName: "教師（本機預覽模式）", isDemo: true };
    }
    const { GoogleAuthProvider, signInWithPopup } = this.fb;
    const provider = new GoogleAuthProvider();
    const res = await signInWithPopup(this.auth, provider);
    const email = res.user?.email || "";
    if (TEACHER_EMAILS.length > 0 && !TEACHER_EMAILS.includes(email)) {
      await this.signOutTeacher();
      throw new Error(`帳號 ${email} 不在教師白名單中，請聯繫管理員。`);
    }
    return { email, displayName: res.user?.displayName || email, isDemo: false };
  }

  async signOutTeacher() {
    if (this.isFirebaseEnabled && this.auth && this.fb) {
      await this.fb.signOut(this.auth);
    }
  }

  getCurrentTeacher() {
    if (!this.isFirebaseEnabled || !this.auth) return null;
    const u = this.auth.currentUser;
    return u ? { email: u.email, displayName: u.displayName || u.email } : null;
  }

  subscribeDashboard(onUpdate) {
    if (!this.isFirebaseEnabled) {
      const emit = () => {
        const students = Object.values(this._getLocalStudents());
        const logs = this._getLocalLogs();
        onUpdate({ students, logs });
      };
      emit();
      const timer = setInterval(emit, 3000);
      return () => clearInterval(timer);
    }

    const { collection, onSnapshot, query, limit } = this.fb;
    let latestStudents = [];
    let latestLogs = [];

    const unsubStudents = onSnapshot(collection(this.db, "islands_students"), (snap) => {
      latestStudents = snap.docs.map((d) => d.data());
      onUpdate({ students: latestStudents, logs: latestLogs });
    });

    const unsubLogs = onSnapshot(query(collection(this.db, "islands_answer_logs"), limit(400)), (snap) => {
      latestLogs = snap.docs.map((d) => d.data());
      onUpdate({ students: latestStudents, logs: latestLogs });
    });

    return () => {
      unsubStudents();
      unsubLogs();
    };
  }

  _getLocalStudents() {
    try {
      return JSON.parse(localStorage.getItem(LS_STUDENTS_KEY) || "{}");
    } catch {
      return {};
    }
  }

  _getLocalLogs() {
    try {
      return JSON.parse(localStorage.getItem(LS_LOGS_KEY) || "[]");
    } catch {
      return [];
    }
  }
}

export const api = new CloudAPI();
