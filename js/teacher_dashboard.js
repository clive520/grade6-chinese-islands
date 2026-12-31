import { api } from "./api.js";

/**
 * 內建教師戰情室（支援 Firebase Google 登入、班級座號設定、即時動態與錯題熱區）
 */
export class TeacherDashboard {
  constructor(modalEl, islandsData, onConfigUpdated) {
    this.modalEl = modalEl;
    this.islandsData = islandsData;
    this.onConfigUpdated = onConfigUpdated;
    this.teacherUser = null;
    this.unsubscribe = null;
    this.classConfig = { classes: ["601", "602", "603"], maxSeat: 30 };
    this.selectedClass = "601";
    this.latestData = { students: [], logs: [] };
  }

  async open() {
    this.classConfig = await api.getClassConfig();
    if (!this.classConfig.classes.includes(this.selectedClass)) {
      this.selectedClass = this.classConfig.classes[0] || "601";
    }
    this.teacherUser = api.getCurrentTeacher();
    this.modalEl.classList.remove("hidden");

    if (this.teacherUser) {
      this._startLive();
    } else {
      this._renderLoginGate();
    }
  }

  close() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    this.modalEl.classList.add("hidden");
  }

  _renderLoginGate(errMsg = "") {
    const modeLabel = api.isFirebaseEnabled
      ? "使用教師 Google 帳號登入即可即時查看全班成績與動態"
      : "目前尚未綁定 Firebase（本機預覽模式），可直接進入查看本機測試紀錄";

    this.modalEl.innerHTML = `
      <div class="dash-card dash-login">
        <button class="btn-close-dash" id="btn-close-dash">✕</button>
        <div class="dash-badge">👨‍🏫 教師專用</div>
        <h2>教師戰情室登入</h2>
        <p class="dash-sub">${modeLabel}</p>
        ${errMsg ? `<div class="dash-error">${errMsg}</div>` : ""}
        <button class="btn-primary btn-lg" id="btn-google-login">
          ${api.isFirebaseEnabled ? "🔐 使用 Google 帳號登入" : "🚀 進入教師戰情室（本機預覽）"}
        </button>
      </div>
    `;

    this.modalEl.querySelector("#btn-close-dash").addEventListener("click", () => this.close());
    this.modalEl.querySelector("#btn-google-login").addEventListener("click", async () => {
      try {
        this.teacherUser = await api.signInTeacher();
        this._startLive();
      } catch (err) {
        this._renderLoginGate(err.message || "登入失敗，請再試一次");
      }
    });
  }

  _startLive() {
    this._renderDashboard();
    if (this.unsubscribe) this.unsubscribe();
    this.unsubscribe = api.subscribeDashboard((data) => {
      this.latestData = data;
      this._updateStatsView();
    });
  }

  _renderDashboard() {
    const classTabs = this.classConfig.classes
      .map((c) => `<button class="tab-btn ${c === this.selectedClass ? "active" : ""}" data-cls="${c}">${c} 班</button>`)
      .join("");

    this.modalEl.innerHTML = `
      <div class="dash-card dash-main">
        <div class="dash-header">
          <div>
            <h2>📊 六上國語期末考・教師戰情室</h2>
            <span class="dash-user">登入身分：${this.teacherUser?.displayName || "教師"}</span>
          </div>
          <div class="dash-actions">
            <button class="btn-secondary" id="btn-toggle-cfg">⚙️ 班級座號設定</button>
            <button class="btn-ghost-sm" id="btn-logout-dash">登出</button>
            <button class="btn-close-dash-inline" id="btn-close-dash">✕ 關閉</button>
          </div>
        </div>

        <div id="cfg-drawer" class="cfg-drawer hidden">
          <div class="cfg-row">
            <label>開放班級（逗號分隔）：
              <input type="text" id="inp-classes" value="${this.classConfig.classes.join(", ")}" />
            </label>
            <label>最大座號：
              <input type="number" id="inp-max-seat" min="1" max="60" value="${this.classConfig.maxSeat}" />
            </label>
            <button class="btn-primary" id="btn-save-cfg">儲存設定</button>
          </div>
        </div>

        <div class="dash-tabs" id="dash-tabs">${classTabs}</div>

        <div class="dash-summary" id="dash-summary"></div>

        <div class="dash-grid">
          <div class="dash-panel">
            <h3>🏝️ 全班座號即時動態與征服矩陣</h3>
            <div class="table-scroll">
              <table class="dash-table" id="dash-matrix"></table>
            </div>
          </div>
          <div class="dash-panel">
            <h3>🔥 班級錯題熱區 Top 5</h3>
            <div id="dash-hotspots" class="hotspot-list"></div>
          </div>
        </div>
      </div>
    `;

    this.modalEl.querySelector("#btn-close-dash").addEventListener("click", () => this.close());
    this.modalEl.querySelector("#btn-logout-dash").addEventListener("click", async () => {
      await api.signOutTeacher();
      this.teacherUser = null;
      if (this.unsubscribe) this.unsubscribe();
      this._renderLoginGate();
    });

    this.modalEl.querySelector("#btn-toggle-cfg").addEventListener("click", () => {
      this.modalEl.querySelector("#cfg-drawer").classList.toggle("hidden");
    });

    this.modalEl.querySelector("#btn-save-cfg").addEventListener("click", async () => {
      const rawCls = this.modalEl.querySelector("#inp-classes").value;
      const classes = rawCls.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean);
      const maxSeat = Number(this.modalEl.querySelector("#inp-max-seat").value) || 30;
      this.classConfig = await api.saveClassConfig({ classes, maxSeat });
      if (!this.classConfig.classes.includes(this.selectedClass)) {
        this.selectedClass = this.classConfig.classes[0];
      }
      if (this.onConfigUpdated) this.onConfigUpdated(this.classConfig);
      this._renderDashboard();
      this._updateStatsView();
    });

    this.modalEl.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.selectedClass = btn.dataset.cls;
        this.modalEl.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this._updateStatsView();
      });
    });

    this._updateStatsView();
  }

  _updateStatsView() {
    const matrixEl = this.modalEl.querySelector("#dash-matrix");
    const summaryEl = this.modalEl.querySelector("#dash-summary");
    const hotspotEl = this.modalEl.querySelector("#dash-hotspots");
    if (!matrixEl || !summaryEl || !hotspotEl) return;

    const clsStudents = this.latestData.students.filter((s) => String(s.className) === String(this.selectedClass));
    const bySeat = new Map(clsStudents.map((s) => [Number(s.seatNo), s]));

    const activeCount = clsStudents.length;
    const totalConqueredAll = clsStudents.reduce((acc, s) => acc + (s.conquered?.length || 0), 0);
    const avgScore = activeCount ? Math.round(clsStudents.reduce((a, s) => a + (s.score || 0), 0) / activeCount) : 0;

    summaryEl.innerHTML = `
      <div class="stat-pill">已上線人數：<strong>${activeCount} / ${this.classConfig.maxSeat}</strong></div>
      <div class="stat-pill">本班總征服島數：<strong>${totalConqueredAll}</strong></div>
      <div class="stat-pill">平均積分：<strong>${avgScore}</strong></div>
    `;

    // 矩陣表頭
    const islandHeaders = this.islandsData
      .map((isl) => `<th title="${isl.name}">${isl.lessonNum === 99 ? "燈塔" : `L${isl.lessonNum}`}</th>`)
      .join("");

    let rowsHtml = `<thead><tr><th>座號</th><th>姓名</th>${islandHeaders}<th>積分</th><th>即時動態</th></tr></thead><tbody>`;
    for (let seat = 1; seat <= this.classConfig.maxSeat; seat++) {
      const st = bySeat.get(seat);
      if (!st) {
        rowsHtml += `
          <tr class="row-offline">
            <td>${seat}</td>
            <td>—</td>
            ${this.islandsData.map(() => `<td>·</td>`).join("")}
            <td>0</td>
            <td><span class="status-dot offline"></span>未登入</td>
          </tr>
        `;
      } else {
        const set = new Set(st.conquered || []);
        const cells = this.islandsData.map((isl) => (set.has(isl.id) ? `<td class="cell-done">🚩</td>` : `<td>○</td>`)).join("");
        rowsHtml += `
          <tr>
            <td><strong>${seat}</strong></td>
            <td>${st.name || "—"}</td>
            ${cells}
            <td><strong>${st.score || 0}</strong></td>
            <td><span class="status-dot online"></span>${st.currentActivity || "線上"}</td>
          </tr>
        `;
      }
    }
    rowsHtml += "</tbody>";
    matrixEl.innerHTML = rowsHtml;

    // 錯題熱區 Top 5
    const wrongLogs = this.latestData.logs.filter(
      (l) => !l.correct && String(l.className) === String(this.selectedClass)
    );
    const counts = {};
    wrongLogs.forEach((l) => {
      const isl = this.islandsData.find((i) => i.id === l.islandId);
      const label = `${isl ? isl.name : l.islandId}｜${l.tag || l.questionId}`;
      counts[label] = (counts[label] || 0) + 1;
    });
    const top5 = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);

    if (top5.length === 0) {
      hotspotEl.innerHTML = `<p class="empty-msg">目前尚無錯題紀錄，全班表現很穩喔！</p>`;
    } else {
      const maxVal = top5[0][1];
      hotspotEl.innerHTML = top5
        .map(([label, cnt]) => `
          <div class="hotspot-item">
            <div class="hotspot-label"><span>${label}</span><strong>${cnt} 次</strong></div>
            <div class="hotspot-bar"><div style="width:${(cnt / maxVal) * 100}%"></div></div>
          </div>
        `)
        .join("");
    }
  }
}
