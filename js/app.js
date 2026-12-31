import { IslandScene3D } from "./scene3d.js";
import { QuizEngine } from "./quiz_engine.js";
import { api } from "./api.js";
import { sfx } from "./audio.js";
import { TeacherDashboard } from "./teacher_dashboard.js";

const islandsData = window.ISLAND_DATA || [];

const state = {
  student: null, // { className, seatNo, name, conquered: [], score: 0, wrongCount: 0 }
  classConfig: { classes: ["601", "602", "603"], maxSeat: 30 },
  pendingLogs: []
};

const el = {
  sceneContainer: document.getElementById("scene-container"),
  labelsContainer: document.getElementById("island-labels"),
  hudBar: document.getElementById("hud-bar"),
  bottomTip: document.getElementById("bottom-tip"),
  hudStudent: document.getElementById("hud-student"),
  hudCount: document.getElementById("hud-conquer-count"),
  hudBarFill: document.getElementById("hud-conquer-bar"),
  hudScore: document.getElementById("hud-score"),
  loginOverlay: document.getElementById("login-overlay"),
  selClass: document.getElementById("sel-class"),
  selSeat: document.getElementById("sel-seat"),
  inpName: document.getElementById("inp-name"),
  quizOverlay: document.getElementById("quiz-overlay"),
  quizPanel: document.getElementById("quiz-panel"),
  teacherOverlay: document.getElementById("teacher-overlay"),
  toast: document.getElementById("toast")
};

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.toast.classList.add("hidden"), 2600);
}

function populateLoginSelectors(cfg) {
  el.selClass.innerHTML = cfg.classes.map((c) => `<option value="${c}">${c} 班</option>`).join("");
  let seatsHtml = "";
  for (let i = 1; i <= cfg.maxSeat; i++) {
    seatsHtml += `<option value="${i}">${i} 號</option>`;
  }
  el.selSeat.innerHTML = seatsHtml;
}

function updateHUD() {
  if (!state.student) return;
  const st = state.student;
  el.hudStudent.textContent = `${st.className} 班 ${st.seatNo} 號${st.name ? `・${st.name}` : ""}`;
  const regularDone = islandsData.filter((d) => d.id !== "island_final" && st.conquered.includes(d.id)).length;
  el.hudCount.textContent = `${regularDone} / 6`;
  el.hudBarFill.style.width = `${(regularDone / 6) * 100}%`;
  el.hudScore.textContent = st.score;
}

// 初始化 3D 場景
const scene3d = new IslandScene3D(el.sceneContainer, islandsData, (islandId) => {
  handleSelectIsland(islandId);
});

// 初始化測驗引擎
const quizEngine = new QuizEngine(el.quizPanel, {
  onAnswerLog: (log) => {
    state.pendingLogs.push(log);
    if (state.student) {
      if (log.correct) {
        state.student.score = (state.student.score || 0) + (log.stageNum === 99 ? 5 : 15);
        updateHUD();
      } else {
        state.student.wrongCount = (state.student.wrongCount || 0) + 1;
      }
      state.student.currentActivity = `挑戰 ${log.islandId} 第 ${log.stageNum === 99 ? "特訓" : log.stageNum} 關`;
      api.saveStudentProgress(state.student, [log]).catch(() => {});
    }
  },
  onIslandConquered: async (islandId) => {
    if (!state.student) return;
    if (!state.student.conquered.includes(islandId)) {
      state.student.conquered.push(islandId);
      state.student.score = (state.student.score || 0) + 50; // 征服島嶼額外獎勵分
    }
    state.student.currentActivity = `剛征服 ${islandId}！`;
    updateHUD();
    scene3d.setConqueredIslands(state.student.conquered);
    scene3d.celebrateIsland(islandId);
    await api.saveStudentProgress(state.student, []).catch(() => {});
  },
  onClose: () => {
    el.quizOverlay.classList.add("hidden");
    scene3d.resetCamera();
    if (state.student) {
      state.student.currentActivity = "在海域地圖探索中";
      api.saveStudentProgress(state.student, []).catch(() => {});
    }
  }
});

// 初始化教師戰情室
const teacherDash = new TeacherDashboard(el.teacherOverlay, islandsData, (newCfg) => {
  state.classConfig = newCfg;
  populateLoginSelectors(newCfg);
});

function handleSelectIsland(islandId) {
  if (!state.student) return;
  const island = islandsData.find((i) => i.id === islandId);
  if (!island) return;

  if (islandId === "island_final") {
    const regularDone = islandsData.filter((d) => d.id !== "island_final" && state.student.conquered.includes(d.id)).length;
    if (regularDone < 6 && !state.student.conquered.includes("island_final")) {
      sfx.wrong();
      showToast(`需先征服第 7～12 課全部 6 座島嶼（目前 ${regularDone}/6），才能點亮期末總決戰燈塔喔！`);
      return;
    }
  }

  sfx.click();
  scene3d.flyToIsland(islandId);
  state.student.currentActivity = `登島「${island.name}」`;
  api.saveStudentProgress(state.student, []).catch(() => {});

  setTimeout(() => {
    el.quizOverlay.classList.remove("hidden");
    quizEngine.startIsland(island);
  }, 520);
}

// 建立一次性投影標籤 DOM（避免每幀重建導致點擊漏接）
const labelNodes = new Map();
function initLabelNodes() {
  el.labelsContainer.innerHTML = "";
  islandsData.forEach((isl) => {
    const btn = document.createElement("button");
    btn.className = "island-label";
    btn.dataset.id = isl.id;
    const lessonPrefix = isl.lessonNum === 99 ? "總決戰" : `第${isl.lessonNum}課`;
    btn.innerHTML = `
      <span class="lb-lesson">${lessonPrefix}</span>
      <span class="lb-name">${isl.name}</span>
      <span class="lb-status">⚔️ 點擊登島</span>
    `;
    btn.addEventListener("click", () => handleSelectIsland(isl.id));
    el.labelsContainer.appendChild(btn);
    labelNodes.set(isl.id, btn);
  });
}

// 持續更新 3D 島嶼投影標籤位置與狀態
function renderLabelsLoop() {
  const labels = scene3d.getProjectedLabels();
  const visibleIds = new Set();
  labels.forEach((lb) => {
    visibleIds.add(lb.id);
    const btn = labelNodes.get(lb.id);
    if (!btn) return;
    btn.style.display = "flex";
    btn.style.left = `${lb.x}px`;
    btn.style.top = `${lb.y}px`;
    btn.classList.toggle("is-conquered", lb.conquered);
    btn.classList.toggle("is-locked", lb.locked);
    const statusEl = btn.querySelector(".lb-status");
    const nextTag = lb.conquered ? "🚩 已征服" : lb.locked ? "🔒 6島後解鎖" : "⚔️ 點擊登島";
    if (statusEl && statusEl.textContent !== nextTag) {
      statusEl.textContent = nextTag;
    }
  });
  labelNodes.forEach((btn, id) => {
    if (!visibleIds.has(id)) btn.style.display = "none";
  });

  requestAnimationFrame(renderLabelsLoop);
}

// 啟動流程（先綁定所有按鈕事件，避免雲端讀取異常時按鈕無反應）
async function bootstrap() {
  populateLoginSelectors(state.classConfig);

  document.getElementById("btn-enter-map").addEventListener("click", async () => {
    sfx.click();
    const className = el.selClass.value;
    const seatNo = Number(el.selSeat.value);
    const inputName = el.inpName.value.trim();

    const existing = await api.loadStudent(className, seatNo);
    state.student = existing
      ? { ...existing, name: inputName || existing.name || "" }
      : { className, seatNo, name: inputName, conquered: [], score: 0, wrongCount: 0, currentActivity: "剛抵達群島海域" };

    await api.saveStudentProgress(state.student, []).catch(() => {});

    el.loginOverlay.classList.add("hidden");
    el.hudBar.classList.remove("hidden");
    el.bottomTip.classList.remove("hidden");
    updateHUD();
    scene3d.setConqueredIslands(state.student.conquered);
    showToast(`歡迎 ${className} 班 ${seatNo} 號！點擊任一座學習島開始複習吧！`);
  });

  document.getElementById("btn-reset-cam").addEventListener("click", () => {
    sfx.click();
    scene3d.resetCamera();
  });

  document.getElementById("btn-mute").addEventListener("click", (e) => {
    sfx.muted = !sfx.muted;
    e.currentTarget.textContent = sfx.muted ? "🔇 已靜音" : "🔊 音效開";
  });

  document.getElementById("btn-teacher-dash").addEventListener("click", () => {
    sfx.click();
    teacherDash.open();
  });

  document.getElementById("btn-login-teacher").addEventListener("click", () => {
    sfx.click();
    teacherDash.open();
  });

  initLabelNodes();
  renderLabelsLoop();

  try {
    state.classConfig = await api.getClassConfig();
    populateLoginSelectors(state.classConfig);
  } catch (err) {
    console.warn("初始化雲端班級設定失敗：", err);
  }
}

bootstrap();
