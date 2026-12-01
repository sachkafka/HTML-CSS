// =================================================
// 1. STATE & STORY SAMPLE
// =================================================
const DEFAULT_SETTINGS = {
  bgm: 70,
  sfx: 80,
  textSpeed: "normal",
};

const TEXT_SPEED_MS = {
  slow: 52,
  normal: 28,
  fast: 12,
};

const SAMPLE_LINES = [
  {
    speaker: "โบเบญ",
    text: "หิวฮ็อตพ็อตแมน",
  },
  {
    speaker: "กาแฟ",
    text: "หิวโยชิ",
  },
  {
    speaker: "แซก",
    text: "หิวนัมบะ",
  },
];

const state = {
  screen: "menu", // "menu" | "game"
  isPaused: false,
  pauseView: "main", // "main" | "settings" | "confirm"
  isCreditsOpen: false,
  isUiHidden: false,
  lineIndex: 0,
  isTyping: false,
  typingTimer: null,
  settings: loadSettings(),
};

// =================================================
// 2. DOM ELEMENTS
// =================================================
const el = {
  veil: document.getElementById("transition-veil"),
  mainMenu: document.getElementById("main-menu"),
  gameScreen: document.getElementById("game-screen"),

  btnStart: document.getElementById("btn-start"),
  btnCredits: document.getElementById("btn-credits"),
  creditsOverlay: document.getElementById("credits-overlay"),
  btnCloseCredits: document.getElementById("btn-close-credits"),

  sceneStage: document.getElementById("scene-stage"),
  btnToggleUi: document.getElementById("btn-toggle-ui"),
  toggleUiLabel: document.getElementById("toggle-ui-label"),
  btnPause: document.getElementById("btn-pause"),

  dialogueStrip: document.getElementById("dialogue-strip"),
  dialogueSpeaker: document.getElementById("dialogue-speaker"),
  dialogueCount: document.getElementById("dialogue-count"),
  dialogueText: document.getElementById("dialogue-text"),

  pauseOverlay: document.getElementById("pause-overlay"),
  pauseViewMain: document.getElementById("pause-view-main"),
  pauseViewSettings: document.getElementById("pause-view-settings"),
  pauseViewConfirm: document.getElementById("pause-view-confirm"),

  btnResume: document.getElementById("btn-resume"),
  btnOpenSettings: document.getElementById("btn-open-settings"),
  btnOpenConfirm: document.getElementById("btn-open-confirm"),
  btnBackFromSettings: document.getElementById("btn-back-from-settings"),
  btnCancelExit: document.getElementById("btn-cancel-exit"),
  btnConfirmExit: document.getElementById("btn-confirm-exit"),

  sliderBgm: document.getElementById("slider-bgm"),
  valBgm: document.getElementById("val-bgm"),
  sliderSfx: document.getElementById("slider-sfx"),
  valSfx: document.getElementById("val-sfx"),
  speedChoices: document.querySelectorAll(".text-choice"),
  btnFullscreen: document.getElementById("btn-fullscreen"),
};

// =================================================
// 3. ORGANIC PAPER / WOOD TAP SOUND (เสียงแตะนุ่ม ๆ ไม่ดิจิทัล)
// =================================================
let audioCtx = null;

function playSoftTap(tone = 190) {
  if (state.settings.sfx <= 0) return;

  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    const vol = (state.settings.sfx / 100) * 0.065;

    osc.type = "triangle";
    osc.frequency.setValueAtTime(tone, now);
    osc.frequency.exponentialRampToValueAtTime(tone * 0.42, now + 0.045);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(520, now);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.055);
  } catch {
    // ข้ามหากอุปกรณ์ยังไม่อนุญาตเสียง
  }
}

// =================================================
// 4. SCREEN TRANSITION (ม่านกระดาษค่อย ๆ จางสลับฉาก)
// =================================================
function switchScreen(target) {
  el.veil.classList.add("is-active");

  setTimeout(() => {
    const toGame = target === "game";
    state.screen = target;

    el.mainMenu.classList.toggle("is-active", !toGame);
    el.mainMenu.setAttribute("aria-hidden", String(toGame));

    el.gameScreen.classList.toggle("is-active", toGame);
    el.gameScreen.setAttribute("aria-hidden", String(!toGame));

    if (toGame) {
      state.lineIndex = 0;
      setUiHidden(false);
      renderLine();
    } else {
      closePause(false);
    }

    requestAnimationFrame(() => {
      el.veil.classList.remove("is-active");
    });
  }, 620);
}

// =================================================
// 5. DIALOGUE TYPEWRITER
// =================================================
function renderLine() {
  const item = SAMPLE_LINES[state.lineIndex];
  el.dialogueSpeaker.textContent = item.speaker;
  el.dialogueCount.textContent = `0${state.lineIndex + 1} / 0${SAMPLE_LINES.length}`;
  el.dialogueText.textContent = "";

  clearInterval(state.typingTimer);
  state.isTyping = true;

  let i = 0;
  const speed = TEXT_SPEED_MS[state.settings.textSpeed];

  state.typingTimer = setInterval(() => {
    if (state.isPaused) return;
    el.dialogueText.textContent += item.text[i];
    i++;
    if (i >= item.text.length) {
      finishLine();
    }
  }, speed);
}

function finishLine() {
  clearInterval(state.typingTimer);
  state.isTyping = false;
  el.dialogueText.textContent = SAMPLE_LINES[state.lineIndex].text;
}

function nextLine() {
  if (state.screen !== "game" || state.isPaused || state.isUiHidden) return;

  if (state.isTyping) {
    finishLine();
    return;
  }

  playSoftTap(175);
  state.lineIndex = (state.lineIndex + 1) % SAMPLE_LINES.length;
  renderLine();
}

// =================================================
// 6. PAUSE & CREDITS OVERLAYS
// =================================================
function openPause() {
  if (state.screen !== "game") return;
  playSoftTap(210);
  state.isPaused = true;
  setPauseView("main");
  el.pauseOverlay.classList.add("is-open");
  el.pauseOverlay.setAttribute("aria-hidden", "false");
  el.btnResume.focus();
}

function closePause(withSound = true) {
  if (withSound) playSoftTap(160);
  state.isPaused = false;
  el.pauseOverlay.classList.remove("is-open");
  el.pauseOverlay.setAttribute("aria-hidden", "true");
  if (state.screen === "game") {
    el.btnPause.focus();
  }
}

function setPauseView(view) {
  state.pauseView = view;
  el.pauseViewMain.classList.toggle("is-visible", view === "main");
  el.pauseViewSettings.classList.toggle("is-visible", view === "settings");
  el.pauseViewConfirm.classList.toggle("is-visible", view === "confirm");
}

function openCredits() {
  playSoftTap(200);
  state.isCreditsOpen = true;
  el.creditsOverlay.classList.add("is-open");
  el.creditsOverlay.setAttribute("aria-hidden", "false");
  el.btnCloseCredits.focus();
}

function closeCredits() {
  playSoftTap(160);
  state.isCreditsOpen = false;
  el.creditsOverlay.classList.remove("is-open");
  el.creditsOverlay.setAttribute("aria-hidden", "true");
  el.btnCredits.focus();
}

function setUiHidden(hidden) {
  state.isUiHidden = hidden;
  el.gameScreen.classList.toggle("ui-hidden", hidden);
  el.btnToggleUi.setAttribute("aria-pressed", String(hidden));
  el.toggleUiLabel.textContent = hidden ? "แสดงข้อความ" : "ซ่อนข้อความ";
}

// =================================================
// 7. SETTINGS & FULLSCREEN
// =================================================
function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem("this_house_editorial_settings"));
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  localStorage.setItem("this_house_editorial_settings", JSON.stringify(state.settings));
}

function syncSettingsUI() {
  el.sliderBgm.value = state.settings.bgm;
  el.valBgm.textContent = state.settings.bgm;

  el.sliderSfx.value = state.settings.sfx;
  el.valSfx.textContent = state.settings.sfx;

  el.speedChoices.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.speed === state.settings.textSpeed);
  });
}

function initFullscreen() {
  if (!document.documentElement.requestFullscreen) {
    el.btnFullscreen.textContent = "ไม่รองรับ";
    el.btnFullscreen.disabled = true;
    return;
  }
  syncFullscreenLabel();
}

function syncFullscreenLabel() {
  if (el.btnFullscreen.disabled) return;
  el.btnFullscreen.textContent = document.fullscreenElement ? "ปิด" : "เปิด";
}

// =================================================
// 8. EVENTS
// =================================================
el.btnStart.addEventListener("click", () => {
  playSoftTap(220);
  switchScreen("game");
});

el.btnCredits.addEventListener("click", openCredits);
el.btnCloseCredits.addEventListener("click", closeCredits);
el.creditsOverlay.addEventListener("click", (e) => {
  if (e.target === el.creditsOverlay) closeCredits();
});

el.btnPause.addEventListener("click", openPause);
el.btnToggleUi.addEventListener("click", () => {
  playSoftTap(170);
  setUiHidden(!state.isUiHidden);
});

// แตะที่กล่องข้อความหรือพื้นที่ฉากเพื่ออ่านบรรทัดถัดไปได้เหมือนเกมเนื้อเรื่องจริง
el.dialogueStrip.addEventListener("click", nextLine);
el.sceneStage.addEventListener("click", () => {
  if (state.isUiHidden) {
    setUiHidden(false);
    return;
  }
  nextLine();
});

el.btnResume.addEventListener("click", () => closePause(true));

el.btnOpenSettings.addEventListener("click", () => {
  playSoftTap(195);
  setPauseView("settings");
});

el.btnOpenConfirm.addEventListener("click", () => {
  playSoftTap(170);
  setPauseView("confirm");
});

el.btnBackFromSettings.addEventListener("click", () => {
  playSoftTap(165);
  setPauseView("main");
});

el.btnCancelExit.addEventListener("click", () => {
  playSoftTap(165);
  setPauseView("main");
});

el.btnConfirmExit.addEventListener("click", () => {
  playSoftTap(150);
  switchScreen("menu");
});

el.sliderBgm.addEventListener("input", (e) => {
  state.settings.bgm = Number(e.target.value);
  el.valBgm.textContent = state.settings.bgm;
  saveSettings();
});

el.sliderSfx.addEventListener("input", (e) => {
  state.settings.sfx = Number(e.target.value);
  el.valSfx.textContent = state.settings.sfx;
  saveSettings();
});

el.sliderSfx.addEventListener("change", () => playSoftTap(205));

el.speedChoices.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.settings.textSpeed = btn.dataset.speed;
    syncSettingsUI();
    saveSettings();
    playSoftTap(200);
  });
});

el.btnFullscreen.addEventListener("click", () => {
  playSoftTap(185);
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
});

document.addEventListener("fullscreenchange", syncFullscreenLabel);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (state.isCreditsOpen) {
      closeCredits();
      return;
    }
    if (state.screen !== "game") return;

    if (!state.isPaused) {
      openPause();
    } else if (state.pauseView !== "main") {
      playSoftTap(165);
      setPauseView("main");
    } else {
      closePause(true);
    }
  }

  if (
    e.key === " " &&
    state.screen === "game" &&
    !state.isPaused &&
    document.activeElement?.tagName !== "BUTTON"
  ) {
    e.preventDefault();
    nextLine();
  }
});

// เริ่มต้น
syncSettingsUI();
initFullscreen();