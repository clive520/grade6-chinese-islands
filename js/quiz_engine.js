import { sfx } from "./audio.js";

/**
 * 5 種非猜題互動測驗引擎 ＋ 三階登島 ＋ 錯題清零特訓
 */
export class QuizEngine {
  constructor(panelEl, callbacks) {
    this.panelEl = panelEl;
    this.callbacks = callbacks; // { onAnswerLog, onIslandConquered, onClose }
    this.island = null;
    this.stageIdx = 0;
    this.qIdx = 0;
    this.inDrillMode = false;
    this.wrongQueue = [];
    this.currentList = [];
    this.sessionScore = 0;
    this.streak = 0;
  }

  startIsland(islandData) {
    this.island = islandData;
    this.stageIdx = 0;
    this.qIdx = 0;
    this.inDrillMode = false;
    this.wrongQueue = [];
    this.sessionScore = 0;
    this.streak = 0;
    this._loadCurrentStage();
    this.render();
  }

  _loadCurrentStage() {
    if (this.inDrillMode) {
      this.currentList = [...this.wrongQueue];
      this.qIdx = 0;
    } else {
      const stage = this.island.stages[this.stageIdx];
      this.currentList = [...stage.questions];
      this.qIdx = 0;
    }
  }

  _shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  _recordResult(question, isCorrect) {
    const stageNum = this.inDrillMode ? 99 : this.island.stages[this.stageIdx].stageNum;
    if (this.callbacks.onAnswerLog) {
      this.callbacks.onAnswerLog({
        islandId: this.island.id,
        stageNum,
        questionId: question.id,
        tag: question.tag || "綜合",
        correct: isCorrect
      });
    }

    if (isCorrect) {
      this.streak += 1;
      sfx.correct(this.streak);
      const pts = this.inDrillMode ? 5 : 15;
      this.sessionScore += pts;
      if (this.inDrillMode) {
        // 從錯題清單移除這一題
        this.wrongQueue = this.wrongQueue.filter((q) => q.id !== question.id);
      }
      this._triggerGameEffect(true, pts);
    } else {
      this.streak = 0;
      sfx.wrong();
      if (!this.wrongQueue.some((q) => q.id === question.id)) {
        this.wrongQueue.push(question);
      }
      this._triggerGameEffect(false, 0);
    }
  }

  _triggerGameEffect(isCorrect, pts) {
    const card = this.panelEl.querySelector(".quiz-card");
    if (!card) return;

    // 1. 卡片震動或彈跳動畫
    card.classList.remove("anim-pop-correct", "anim-shake-wrong");
    void card.offsetWidth;
    card.classList.add(isCorrect ? "anim-pop-correct" : "anim-shake-wrong");

    // 2. 漂浮得分／連擊提示
    const floater = document.createElement("div");
    floater.className = `float-fx ${isCorrect ? "is-win" : "is-miss"}`;
    if (isCorrect) {
      floater.innerHTML = this.streak >= 2
        ? `+${pts} ⭐ <span class="streak-tag">🔥 ${this.streak} 連擊！</span>`
        : `+${pts} ⭐`;
    } else {
      floater.textContent = "💪 收入島嶼特訓！";
    }
    card.appendChild(floater);
    setTimeout(() => floater.remove(), 1100);

    // 3. 答對時噴發彩色慶祝粒子
    if (isCorrect) {
      const colors = ["#fbbf24", "#10b981", "#3b82f6", "#ec4899", "#f97316"];
      const count = this.streak >= 2 ? 26 : 16;
      for (let i = 0; i < count; i++) {
        const dot = document.createElement("span");
        dot.className = "fx-confetti";
        dot.style.background = colors[i % colors.length];
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const dist = 60 + Math.random() * 90;
        dot.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
        dot.style.setProperty("--ty", `${Math.sin(angle) * dist - 30}px`);
        card.appendChild(dot);
        setTimeout(() => dot.remove(), 800);
      }
    }
  }

  _showFeedback(isCorrect, explainText, onNext) {
    const fb = this.panelEl.querySelector("#quiz-feedback");
    if (!fb) return;
    fb.className = `quiz-feedback ${isCorrect ? "is-correct" : "is-wrong"}`;
    fb.innerHTML = `
      <div class="fb-header">
        <span>${isCorrect ? "✅ 太棒了！答對了！" : "❌ 哎呀！這題先收入「錯題特訓」"}</span>
      </div>
      <p class="fb-explain">${explainText || "繼續加油！"}</p>
      <button class="btn-primary" id="btn-next-q">繼續下一題 ➔</button>
    `;
    fb.classList.remove("hidden");
    fb.querySelector("#btn-next-q").addEventListener("click", () => {
      sfx.click();
      onNext();
    });
  }

  _advance() {
    this.qIdx++;
    if (this.qIdx < this.currentList.length) {
      this.render();
      return;
    }

    // 本關結束
    if (!this.inDrillMode) {
      if (this.stageIdx < this.island.stages.length - 1) {
        this.stageIdx++;
        this._loadCurrentStage();
        sfx.stageClear();
        this._renderStageBanner();
        return;
      }
      // 三關全部跑完，檢查是否需要「錯題清零特訓」
      if (this.wrongQueue.length > 0) {
        this.inDrillMode = true;
        this._loadCurrentStage();
        this._renderDrillIntro();
        return;
      }
    } else {
      // 特訓模式一輪結束，若仍有錯題再練一次，直到清零
      if (this.wrongQueue.length > 0) {
        this._loadCurrentStage();
        this.render();
        return;
      }
    }

    // 全部清零！征服島嶼！
    sfx.conquer();
    this._renderVictory();
  }

  _renderStageBanner() {
    const stage = this.island.stages[this.stageIdx];
    this.panelEl.innerHTML = `
      <div class="quiz-card stage-transition">
        <div class="badge-pill">${this.island.lessonTitle}</div>
        <h2>⚔️ 進入 ${stage.title}</h2>
        <p class="stage-desc">${stage.desc}</p>
        ${this.wrongQueue.length > 0 ? `<p class="drill-hint">目前待特訓錯題：<strong>${this.wrongQueue.length}</strong> 題</p>` : ""}
        <button class="btn-primary btn-lg" id="btn-start-stage">開始挑戰！</button>
      </div>
    `;
    this.panelEl.querySelector("#btn-start-stage").addEventListener("click", () => {
      sfx.click();
      this.render();
    });
  }

  _renderDrillIntro() {
    this.panelEl.innerHTML = `
      <div class="quiz-card stage-transition drill-banner">
        <div class="badge-pill badge-warn">🔥 島嶼特訓：錯題清零時間</div>
        <h2>還差最後一步就能插旗征服「${this.island.name}」！</h2>
        <p class="stage-desc">剛才一共有 <strong>${this.wrongQueue.length}</strong> 道題目需要加強，把它們全部修正答對，就能真正把考前盲點清零喔！</p>
        <button class="btn-primary btn-lg" id="btn-start-drill">開始錯題特訓 💪</button>
      </div>
    `;
    this.panelEl.querySelector("#btn-start-drill").addEventListener("click", () => {
      sfx.click();
      this.render();
    });
  }

  _renderVictory() {
    this.panelEl.innerHTML = `
      <div class="quiz-card victory-card">
        <div class="victory-icon">🚩</div>
        <div class="badge-pill badge-success">島嶼征服完成！</div>
        <h2>恭喜征服「${this.island.name}」</h2>
        <p class="stage-desc">${this.island.lessonTitle} 的字音字形、詞語修辭與課文閱讀已全數過關！</p>
        <div class="victory-score">本島獲得積分：<span>+${this.sessionScore}</span> 分</div>
        <button class="btn-primary btn-lg" id="btn-return-map">返回 3D 群島地圖 🌊</button>
      </div>
    `;
    if (this.callbacks.onIslandConquered) {
      this.callbacks.onIslandConquered(this.island.id, this.sessionScore);
    }
    this.panelEl.querySelector("#btn-return-map").addEventListener("click", () => {
      sfx.click();
      if (this.callbacks.onClose) this.callbacks.onClose();
    });
  }

  render() {
    const q = this.currentList[this.qIdx];
    const stage = this.inDrillMode
      ? { stageNum: "特訓", title: "🔥 錯題清零特訓" }
      : this.island.stages[this.stageIdx];

    const headerHtml = `
      <div class="quiz-topbar">
        <div>
          <span class="island-tag">${this.island.name}</span>
          <span class="stage-tag">${stage.title}</span>
        </div>
        <div class="quiz-progress-wrap">
          <span class="q-counter">第 ${this.qIdx + 1} / ${this.currentList.length} 題</span>
          <button class="btn-ghost-sm" id="btn-exit-island" title="暫時離開島嶼">✕ 離開</button>
        </div>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${((this.qIdx + 1) / this.currentList.length) * 100}%"></div>
      </div>
    `;

    this.panelEl.innerHTML = `
      <div class="quiz-card">
        ${headerHtml}
        <div class="quiz-body" id="quiz-body"></div>
        <div id="quiz-feedback" class="quiz-feedback hidden"></div>
      </div>
    `;

    this.panelEl.querySelector("#btn-exit-island").addEventListener("click", () => {
      sfx.click();
      if (this.callbacks.onClose) this.callbacks.onClose();
    });

    const bodyEl = this.panelEl.querySelector("#quiz-body");
    switch (q.type) {
      case "typo_hunter":
        this._renderTypoHunter(bodyEl, q);
        break;
      case "match_pairs":
        this._renderMatchPairs(bodyEl, q);
        break;
      case "drag_fill":
        this._renderDragFill(bodyEl, q);
        break;
      case "sentence_order":
        this._renderSentenceOrder(bodyEl, q);
        break;
      case "rhetoric_classify":
        this._renderRhetoricClassify(bodyEl, q);
        break;
      case "story_order":
        this._renderStoryOrder(bodyEl, q);
        break;
      case "reading_qa":
      default:
        this._renderReadingQA(bodyEl, q);
        break;
    }
  }

  // ===========================================================================
  // 題型 1：抓錯別字點擊 (typo_hunter)
  // ===========================================================================
  _renderTypoHunter(bodyEl, q) {
    const chars = Array.from(q.sentence);
    const punct = /[，。！？、：「」『』；（）\s]/;
    bodyEl.innerHTML = `
      <div class="mode-badge">🔍 抓錯別字偵探</div>
      <h3 class="q-prompt">請點出句子中「寫錯的字」，並換上正確國字：</h3>
      <div class="typo-sentence" id="typo-sentence">
        ${chars.map((ch, idx) =>
          punct.test(ch)
            ? `<span class="typo-punct">${ch}</span>`
            : `<button class="typo-char" data-idx="${idx}" data-ch="${ch}">${ch}</button>`
        ).join("")}
      </div>
      <div id="typo-picker" class="typo-picker hidden">
        <p>找到錯字「<strong class="wrong-hl">${q.wrong}</strong>」了！請選出正確的字：</p>
        <div class="picker-grid">
          ${this._shuffle(q.choices).map((c) => `<button class="pick-char-btn" data-val="${c}">${c}</button>`).join("")}
        </div>
      </div>
      <p class="typo-hint" id="typo-hint">提示：點擊句子裡的文字即可檢查</p>
    `;

    let solved = false;
    const hintEl = bodyEl.querySelector("#typo-hint");
    const pickerEl = bodyEl.querySelector("#typo-picker");

    bodyEl.querySelectorAll(".typo-char").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (solved) return;
        sfx.click();
        if (btn.dataset.ch === q.wrong) {
          btn.classList.add("is-found");
          pickerEl.classList.remove("hidden");
          hintEl.textContent = "太準了！現在請點選正確的國字替換它：";
        } else {
          btn.classList.add("shake");
          setTimeout(() => btn.classList.remove("shake"), 350);
          hintEl.textContent = `「${btn.dataset.ch}」這個字是對的喔，再仔細找找！`;
        }
      });
    });

    bodyEl.querySelectorAll(".pick-char-btn").forEach((pbtn) => {
      pbtn.addEventListener("click", () => {
        if (solved) return;
        solved = true;
        const chosen = pbtn.dataset.val;
        const isCorrect = chosen === q.correct;
        pbtn.classList.add(isCorrect ? "is-right" : "is-wrong");
        this._recordResult(q, isCorrect);
        this._showFeedback(isCorrect, q.explain, () => this._advance());
      });
    });
  }

  // ===========================================================================
  // 題型 2：字詞／注音配對連連看 (match_pairs)
  // ===========================================================================
  _renderMatchPairs(bodyEl, q) {
    const leftItems = this._shuffle(q.pairs.map((p, i) => ({ id: i, text: p.left })));
    const rightItems = this._shuffle(q.pairs.map((p, i) => ({ id: i, text: p.right })));

    bodyEl.innerHTML = `
      <div class="mode-badge">🔗 字音字形連連看</div>
      <h3 class="q-prompt">${q.prompt}</h3>
      <div class="match-grid">
        <div class="match-col" id="match-left">
          ${leftItems.map((it) => `<button class="match-btn" data-id="${it.id}">${it.text}</button>`).join("")}
        </div>
        <div class="match-col" id="match-right">
          ${rightItems.map((it) => `<button class="match-btn" data-id="${it.id}">${it.text}</button>`).join("")}
        </div>
      </div>
    `;

    let selLeft = null;
    let selRight = null;
    let matchedCount = 0;
    let hadError = false;

    const tryMatch = () => {
      if (!selLeft || !selRight) return;
      if (selLeft.dataset.id === selRight.dataset.id) {
        sfx.correct();
        selLeft.classList.remove("selected");
        selRight.classList.remove("selected");
        selLeft.classList.add("matched");
        selRight.classList.add("matched");
        selLeft.disabled = true;
        selRight.disabled = true;
        selLeft = null;
        selRight = null;
        matchedCount++;
        if (matchedCount === q.pairs.length) {
          this._recordResult(q, !hadError);
          this._showFeedback(!hadError, q.explain, () => this._advance());
        }
      } else {
        sfx.wrong();
        hadError = true;
        const l = selLeft;
        const r = selRight;
        l.classList.add("mismatch");
        r.classList.add("mismatch");
        selLeft = null;
        selRight = null;
        setTimeout(() => {
          l.classList.remove("selected", "mismatch");
          r.classList.remove("selected", "mismatch");
        }, 450);
      }
    };

    bodyEl.querySelectorAll("#match-left .match-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        sfx.click();
        bodyEl.querySelectorAll("#match-left .match-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        selLeft = btn;
        tryMatch();
      });
    });

    bodyEl.querySelectorAll("#match-right .match-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        sfx.click();
        bodyEl.querySelectorAll("#match-right .match-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        selRight = btn;
        tryMatch();
      });
    });
  }

  // ===========================================================================
  // 題型 3：語詞／成語拖曳填空 (drag_fill) - 同時支援拖曳與點選填入
  // ===========================================================================
  _renderDragFill(bodyEl, q) {
    const bank = this._shuffle(q.bank);
    const answers = new Array(q.blanks.length).fill("");

    bodyEl.innerHTML = `
      <div class="mode-badge">🧩 語詞成語填空</div>
      <h3 class="q-prompt">${q.prompt}</h3>
      <div class="fill-sentences">
        ${q.blanks.map((b, idx) => `
          <div class="fill-row">
            <span>${idx + 1}. ${b.before}</span>
            <button class="blank-slot" data-idx="${idx}">（點選或拖曳填入）</button>
            <span>${b.after}</span>
          </div>
        `).join("")}
      </div>
      <div class="chip-bank" id="chip-bank">
        ${bank.map((w) => `<button class="word-chip" draggable="true" data-word="${w}">${w}</button>`).join("")}
      </div>
      <div class="action-row">
        <button class="btn-primary" id="btn-check-fill" disabled>檢查答案 ✓</button>
      </div>
    `;

    let activeWord = null;
    const checkBtn = bodyEl.querySelector("#btn-check-fill");
    const slots = bodyEl.querySelectorAll(".blank-slot");
    const chips = bodyEl.querySelectorAll(".word-chip");

    const refreshState = () => {
      const usedWords = new Set(answers.filter(Boolean));
      chips.forEach((c) => {
        c.classList.toggle("used", usedWords.has(c.dataset.word));
        c.classList.toggle("active", activeWord === c.dataset.word);
      });
      checkBtn.disabled = answers.some((a) => !a);
    };

    const assignWord = (slotIdx, word) => {
      // 若該詞已在別格，先清空原格
      const prevIdx = answers.indexOf(word);
      if (prevIdx !== -1) {
        answers[prevIdx] = "";
        slots[prevIdx].textContent = "（點選或拖曳填入）";
        slots[prevIdx].classList.remove("filled");
      }
      answers[slotIdx] = word;
      slots[slotIdx].textContent = word;
      slots[slotIdx].classList.add("filled");
      activeWord = null;
      refreshState();
    };

    chips.forEach((c) => {
      c.addEventListener("click", () => {
        sfx.click();
        activeWord = activeWord === c.dataset.word ? null : c.dataset.word;
        refreshState();
      });
      c.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", c.dataset.word);
      });
    });

    slots.forEach((s) => {
      const idx = Number(s.dataset.idx);
      s.addEventListener("click", () => {
        sfx.click();
        if (activeWord) {
          assignWord(idx, activeWord);
        } else if (answers[idx]) {
          answers[idx] = "";
          s.textContent = "（點選或拖曳填入）";
          s.classList.remove("filled");
          refreshState();
        }
      });
      s.addEventListener("dragover", (e) => e.preventDefault());
      s.addEventListener("drop", (e) => {
        e.preventDefault();
        const word = e.dataTransfer.getData("text/plain");
        if (word) assignWord(idx, word);
      });
    });

    checkBtn.addEventListener("click", () => {
      checkBtn.disabled = true;
      let allOk = true;
      slots.forEach((s, i) => {
        const ok = answers[i] === q.blanks[i].ans;
        if (!ok) allOk = false;
        s.classList.add(ok ? "is-right" : "is-wrong");
      });
      this._recordResult(q, allOk);
      this._showFeedback(allOk, q.explain, () => this._advance());
    });
  }

  // ===========================================================================
  // 題型 4A：句子重組 (sentence_order)
  // ===========================================================================
  _renderSentenceOrder(bodyEl, q) {
    const pool = this._shuffle(q.chunks.map((text, idx) => ({ idx, text })));
    const selected = [];

    const renderTray = () => {
      const trayEl = bodyEl.querySelector("#order-tray");
      const poolEl = bodyEl.querySelector("#order-pool");
      const checkBtn = bodyEl.querySelector("#btn-check-order");

      trayEl.innerHTML = selected.length === 0
        ? `<span class="tray-placeholder">請依序點選下方詞句組合成完整句子</span>`
        : selected.map((it, pos) => `<button class="order-chip in-tray" data-pos="${pos}">${it.text}</button>`).join("");

      const selectedIds = new Set(selected.map((s) => s.idx));
      poolEl.innerHTML = pool.map((it) => `
        <button class="order-chip ${selectedIds.has(it.idx) ? "hidden" : ""}" data-idx="${it.idx}">${it.text}</button>
      `).join("");

      trayEl.querySelectorAll(".in-tray").forEach((btn) => {
        btn.addEventListener("click", () => {
          sfx.click();
          selected.splice(Number(btn.dataset.pos), 1);
          renderTray();
        });
      });

      poolEl.querySelectorAll(".order-chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          sfx.click();
          const item = pool.find((p) => p.idx === Number(btn.dataset.idx));
          if (item) {
            selected.push(item);
            renderTray();
          }
        });
      });

      checkBtn.disabled = selected.length !== q.chunks.length;
    };

    bodyEl.innerHTML = `
      <div class="mode-badge">🧱 句子重組挑戰</div>
      <h3 class="q-prompt">${q.prompt}</h3>
      <div class="order-tray" id="order-tray"></div>
      <div class="order-pool" id="order-pool"></div>
      <div class="action-row">
        <button class="btn-primary" id="btn-check-order" disabled>確認句子 ✓</button>
      </div>
    `;
    renderTray();

    bodyEl.querySelector("#btn-check-order").addEventListener("click", () => {
      bodyEl.querySelector("#btn-check-order").disabled = true;
      const userStr = selected.map((s) => s.text).join("");
      const targetStr = q.chunks.join("");
      const ok = userStr === targetStr;
      this._recordResult(q, ok);
      this._showFeedback(ok, `正確句子：「${targetStr}」<br>${q.explain}`, () => this._advance());
    });
  }

  // ===========================================================================
  // 題型 4B：修辭與概念分類 (rhetoric_classify)
  // ===========================================================================
  _renderRhetoricClassify(bodyEl, q) {
    const items = this._shuffle(q.items.map((it, i) => ({ id: i, ...it })));
    const assignments = {}; // itemId -> categoryName
    let activeItemId = null;

    const redraw = () => {
      const poolEl = bodyEl.querySelector("#classify-pool");
      const catsEl = bodyEl.querySelector("#classify-cats");
      const checkBtn = bodyEl.querySelector("#btn-check-classify");

      poolEl.innerHTML = items
        .filter((it) => !assignments[it.id])
        .map((it) => `
          <button class="classify-card ${activeItemId === it.id ? "active" : ""}" data-id="${it.id}">
            ${it.text}
          </button>
        `).join("") || `<span class="tray-placeholder">全部卡片已分類完成，請按下檢查！</span>`;

      catsEl.innerHTML = q.categories.map((cat) => {
        const assigned = items.filter((it) => assignments[it.id] === cat);
        return `
          <div class="cat-box" data-cat="${cat}">
            <div class="cat-title">${cat}</div>
            <div class="cat-items">
              ${assigned.map((it) => `<button class="classify-card assigned" data-id="${it.id}">${it.text}</button>`).join("")}
            </div>
          </div>
        `;
      }).join("");

      poolEl.querySelectorAll(".classify-card").forEach((btn) => {
        btn.addEventListener("click", () => {
          sfx.click();
          const id = Number(btn.dataset.id);
          activeItemId = activeItemId === id ? null : id;
          redraw();
        });
      });

      catsEl.querySelectorAll(".cat-box").forEach((box) => {
        box.addEventListener("click", (e) => {
          if (e.target.classList.contains("assigned")) {
            sfx.click();
            delete assignments[Number(e.target.dataset.id)];
            redraw();
            return;
          }
          if (activeItemId !== null) {
            sfx.click();
            assignments[activeItemId] = box.dataset.cat;
            activeItemId = null;
            redraw();
          }
        });
      });

      checkBtn.disabled = Object.keys(assignments).length !== items.length;
    };

    bodyEl.innerHTML = `
      <div class="mode-badge">⚖️ 修辭與概念分類箱</div>
      <h3 class="q-prompt">${q.prompt}</h3>
      <p class="sub-hint">操作方式：先點選一張卡片，再點選上方對應的分類箱！</p>
      <div class="classify-cats" id="classify-cats"></div>
      <div class="classify-pool" id="classify-pool"></div>
      <div class="action-row">
        <button class="btn-primary" id="btn-check-classify" disabled>檢查分類 ✓</button>
      </div>
    `;
    redraw();

    bodyEl.querySelector("#btn-check-classify").addEventListener("click", () => {
      bodyEl.querySelector("#btn-check-classify").disabled = true;
      let allOk = true;
      items.forEach((it) => {
        if (assignments[it.id] !== it.category) allOk = false;
      });
      this._recordResult(q, allOk);
      this._showFeedback(allOk, q.explain, () => this._advance());
    });
  }

  // ===========================================================================
  // 題型 5A：課文脈絡／情節排序 (story_order)
  // ===========================================================================
  _renderStoryOrder(bodyEl, q) {
    let current = this._shuffle(q.steps.map((text, idx) => ({ idx, text })));
    // 確保初始順序不會剛好就是正確答案
    if (current.every((it, i) => it.idx === i)) {
      [current[0], current[1]] = [current[1], current[0]];
    }

    const redraw = () => {
      const listEl = bodyEl.querySelector("#story-list");
      listEl.innerHTML = current.map((it, i) => `
        <div class="story-row">
          <span class="story-num">${i + 1}</span>
          <span class="story-text">${it.text}</span>
          <div class="story-arrows">
            <button class="arrow-btn" data-pos="${i}" data-dir="-1" ${i === 0 ? "disabled" : ""}>▲</button>
            <button class="arrow-btn" data-pos="${i}" data-dir="1" ${i === current.length - 1 ? "disabled" : ""}>▼</button>
          </div>
        </div>
      `).join("");

      listEl.querySelectorAll(".arrow-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          sfx.click();
          const pos = Number(btn.dataset.pos);
          const dir = Number(btn.dataset.dir);
          const target = pos + dir;
          [current[pos], current[target]] = [current[target], current[pos]];
          redraw();
        });
      });
    };

    bodyEl.innerHTML = `
      <div class="mode-badge">📜 課文脈絡排序</div>
      <h3 class="q-prompt">${q.prompt}</h3>
      <div class="story-list" id="story-list"></div>
      <div class="action-row">
        <button class="btn-primary" id="btn-check-story">確認順序 ✓</button>
      </div>
    `;
    redraw();

    bodyEl.querySelector("#btn-check-story").addEventListener("click", () => {
      bodyEl.querySelector("#btn-check-story").disabled = true;
      const ok = current.every((it, i) => it.idx === i);
      this._recordResult(q, ok);
      this._showFeedback(ok, q.explain, () => this._advance());
    });
  }

  // ===========================================================================
  // 題型 5B：情境閱讀理解 (reading_qa)
  // ===========================================================================
  _renderReadingQA(bodyEl, q) {
    const circledMap = { "①": 0, "②": 1, "③": 2, "④": 3 };
    bodyEl.innerHTML = `
      <div class="mode-badge">📖 情境閱讀理解</div>
      ${q.passage ? `
        <div class="reading-passage-box">
          <div class="passage-title">${q.passageTitle || "閱讀短文"}</div>
          <div class="passage-text">${q.passage.replace(/\n/g, "<br>")}</div>
        </div>
      ` : ""}
      <h3 class="q-prompt">${q.question}</h3>
      <div class="qa-options">
        ${q.options.map((opt, idx) => `<button class="qa-opt-btn" data-idx="${idx}">${opt}</button>`).join("")}
      </div>
    `;

    let locked = false;
    const ansIdx = circledMap[q.ans] !== undefined ? circledMap[q.ans] : 0;
    bodyEl.querySelectorAll(".qa-opt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (locked) return;
        locked = true;
        const chosen = Number(btn.dataset.idx);
        const ok = chosen === ansIdx;
        btn.classList.add(ok ? "is-right" : "is-wrong");
        if (!ok) {
          bodyEl.querySelectorAll(".qa-opt-btn")[ansIdx]?.classList.add("is-right");
        }
        this._recordResult(q, ok);
        this._showFeedback(ok, q.explain, () => this._advance());
      });
    });
  }
}
