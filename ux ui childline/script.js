// =================================================
// 1. STATE MANAGEMENT (เก็บสถานะปัจจุบันของเกม)
// =================================================
const DEFAULT_SETTINGS = {
  bgm: 70,
  sfx: 80,
  textSpeed: "normal", // "slow" | "normal" | "fast"
};

const TEXT_SPEED_MS = {
  slow: 45,
  normal: 24,
  fast: 10,
};

const SAMPLE_SCRIPT = [
  {
    speaker: "ผู้บรรยาย",
    text: "นี่คือพื้นที่สำหรับแสดงภาพฉากจากทีมอาร์ต และลองเช็กตำแหน่งปุ่ม Pause มุมขวาบน",
  },
  {
    speaker: "ผู้บรรยาย",
    text: "ลองกดปุ่ม Pause ที่มุมขวาบน หรือกดปุ่ม ESC บนคีย์บอร์ดเพื่อเปิดเมนูหยุดเกมได้เลย",
  },
  {
    speaker: "ผู้บรรยาย",
    text: "คุณยังสามารถกด 'ซ่อน UI' ที่มุมซ้ายบน เพื่อดูภาพฉากแบบเต็มจอได้เช่นกัน",
  },
];

const gameState = {
  currentScreen: "menu", // "menu" | "game"
  isPaused: false,
  pauseView: "main", // "main" | "settings" | "confirm"
  isUiHidden: false,
  dialogueIndex: 0,
  isTyping: false,
  typingTimer: null,
  settings: loadSettings(),
};

// =================================================
// 2. DOM ELEMENTS
// =================================================
const els = {
  transition: document.getElementById("transition-overlay"),
  mainMenu: document.getElementById("main-menu"),
  gameScreen: document.getElementById("game-screen"),

  btnStart: document.getElementById("btn-start"),
  btnCredits: document.getElementById("btn-credits"),
  creditsModal: document.getElementById("credits-modal"),
  btnCloseCredits: document.getElementById("btn-close-credits"),

  btnToggleUi: document.getElementById("btn-toggle-ui"),
  toggleUiLabel: document.getElementById("toggle-ui-label"),
  btnPause: document.getElementById("btn-pause"),

  dialogueBox: document.getElementById("dialogue-box"),
  dialogueSpeaker: document.getElementById("dialogue-speaker"),
  dialogueText: document.getElementById("dialogue-text"),

  pauseModal: document.getElementById("pause-modal"),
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
  speedButtons: document.querySelectorAll(".speed-btn"),
  btnFullscreen: document.getElementById("btn-fullscreen"),
};

// =================================================
// 3. UI SOUND EFFECT (เสียงคลิกเบา ๆ ด้วย Web Audio API)
// =================================================
let audioCtx = null;

function playClickSound() {
  if (gameState.settings.sfx <= 0) return;

  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const volume = (gameState.settings.sfx / 100) * 0.08;

    osc.type = "sine";
    osc.frequency.setValueAtTime(520, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(280, audioCtx.currentTime + 0.06);

    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.06);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.065);
  } catch {
    // ข้ามถ้าเบราว์เซอร์ยังไม่เปิดอนุญาตเสียง
  }
}

// =================================================
// 4. SCREEN TRANSITIONS (สลับหน้าหลัก <-> หน้าเกม)
// =================================================
function switchScreen(targetScreen) {
  els.transition.classList.add("is-active");

  setTimeout(() => {
    const goingToGame = targetScreen === "game";
    gameState.currentScreen = targetScreen;

    els.mainMenu.hidden = goingToGame;
    els.gameScreen.hidden = !goingToGame;

    if (goingToGame) {
      gameState.dialogueIndex = 0;
      setUiHidden(false);
      renderDialogue();
    } else {
      closePauseModal(false);
    }

    els.transition.classList.remove("is-active");
  }, 380);
}

// =================================================
// 5. DIALOGUE TYPEWRITER (ทดสอบความเร็วข้อความ)
// =================================================
function renderDialogue() {
  const line = SAMPLE_SCRIPT[gameState.dialogueIndex];
  els.dialogueSpeaker.textContent = line.speaker;
  els.dialogueText.textContent = "";

  clearInterval(gameState.typingTimer);
  gameState.isTyping = true;

  let charIndex = 0;
  const speed = TEXT_SPEED_MS[gameState.settings.textSpeed];

  gameState.typingTimer = setInterval(() => {
    els.dialogueText.textContent += line.text[charIndex];
    charIndex++;

    if (charIndex >= line.text.length) {
      finishTyping();
    }
  }, speed);
}

function finishTyping() {
  clearInterval(gameState.typingTimer);
  gameState.isTyping = false;
  els.dialogueText.textContent = SAMPLE_SCRIPT[gameState.dialogueIndex].text;
}

function advanceDialogue() {
  if (gameState.isPaused || gameState.isUiHidden) return;

  if (gameState.isTyping) {
    finishTyping();
    return;
  }

  playClickSound();
  gameState.dialogueIndex = (gameState.dialogueIndex + 1) % SAMPLE_SCRIPT.length;
  renderDialogue();
}

// =================================================
// 6. PAUSE MENU & SUB-VIEWS
// =================================================
function openPauseModal() {
  if (gameState.currentScreen !== "game") return;
  playClickSound();
  gameState.isPaused = true;
  showPauseView("main");
  els.pauseModal.hidden = false;
  els.btnResume.focus();
}

function closePauseModal(withSound = true) {
  if (withSound) playClickSound();
  gameState.isPaused = false;
  els.pauseModal.hidden = true;
  if (gameState.currentScreen === "game") {
    els.btnPause.focus();
  }
}

function showPauseView(viewName) {
  gameState.pauseView = viewName;
  els.pauseViewMain.hidden = viewName !== "main";
  els.pauseViewSettings.hidden = viewName !== "settings";
  els.pauseViewConfirm.hidden = viewName !== "confirm";
}

function setUiHidden(hidden) {
  gameState.isUiHidden = hidden;
  els.gameScreen.classList.toggle("ui-hidden", hidden);
  els.btnToggleUi.setAttribute("aria-pressed", String(hidden));
  els.toggleUiLabel.textContent = hidden ? "แสดง UI" : "ซ่อน UI";
}

// =================================================
// 7. SETTINGS PERSISTENCE (บันทึกค่าลง localStorage)
// =================================================
function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem("game_ui_settings"));
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  localStorage.setItem("game_ui_settings", JSON.stringify(gameState.settings));
}

function applySettingsToUI() {
  els.sliderBgm.value = gameState.settings.bgm;
  els.valBgm.textContent = `${gameState.settings.bgm}%`;

  els.sliderSfx.value = gameState.settings.sfx;
  els.valSfx.textContent = `${gameState.settings.sfx}%`;

  els.speedButtons.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.speed === gameState.settings.textSpeed);
  });
}

function toggleFullscreen() {
  playClickSound();
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
}

function syncFullscreenButton() {
  els.btnFullscreen.textContent = document.fullscreenElement ? "ออกจากเต็มจอ" : "เปิดเต็มจอ";
}

// =================================================
// 8. EVENT LISTENERS
// =================================================
// หน้าหลัก
els.btnStart.addEventListener("click", () => {
  playClickSound();
  switchScreen("game");
});

els.btnCredits.addEventListener("click", () => {
  playClickSound();
  els.creditsModal.hidden = false;
  els.btnCloseCredits.focus();
});

els.btnCloseCredits.addEventListener("click", () => {
  playClickSound();
  els.creditsModal.hidden = true;
  els.btnCredits.focus();
});

// คลิกพื้นหลังมืดเพื่อปิด Credits
els.creditsModal.addEventListener("click", (e) => {
  if (e.target === els.creditsModal) {
    playClickSound();
    els.creditsModal.hidden = true;
  }
});

// หน้าเกม
els.btnPause.addEventListener("click", openPauseModal);
els.btnToggleUi.addEventListener("click", () => {
  playClickSound();
  setUiHidden(!gameState.isUiHidden);
});

els.dialogueBox.addEventListener("click", advanceDialogue);

// เมนู Pause (3 ปุ่มหลัก + หน้าย่อย)
els.btnResume.addEventListener("click", () => closePauseModal(true));

els.btnOpenSettings.addEventListener("click", () => {
  playClickSound();
  showPauseView("settings");
});

els.btnOpenConfirm.addEventListener("click", () => {
  playClickSound();
  showPauseView("confirm");
});

els.btnBackFromSettings.addEventListener("click", () => {
  playClickSound();
  showPauseView("main");
});

els.btnCancelExit.addEventListener("click", () => {
  playClickSound();
  showPauseView("main");
});

els.btnConfirmExit.addEventListener("click", () => {
  playClickSound();
  switchScreen("menu");
});

// การตั้งค่า
els.sliderBgm.addEventListener("input", (e) => {
  gameState.settings.bgm = Number(e.target.value);
  els.valBgm.textContent = `${gameState.settings.bgm}%`;
  saveSettings();
});

els.sliderSfx.addEventListener("input", (e) => {
  gameState.settings.sfx = Number(e.target.value);
  els.valSfx.textContent = `${gameState.settings.sfx}%`;
  saveSettings();
});

els.sliderSfx.addEventListener("change", playClickSound);

els.speedButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    gameState.settings.textSpeed = btn.dataset.speed;
    applySettingsToUI();
    saveSettings();
    playClickSound();
  });
});

els.btnFullscreen.addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", syncFullscreenButton);

// คีย์ลัดสำหรับเล่นเกม (ESC เปิด/ปิด Pause, Space เลื่อนบทสนทนา)
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!els.creditsModal.hidden) {
      els.creditsModal.hidden = true;
      return;
    }

    if (gameState.currentScreen !== "game") return;

    if (!gameState.isPaused) {
      openPauseModal();
    } else if (gameState.pauseView !== "main") {
      playClickSound();
      showPauseView("main");
    } else {
      closePauseModal(true);
    }
  }

  if (
    (e.key === " " || e.key === "Enter") &&
    gameState.currentScreen === "game" &&
    !gameState.isPaused &&
    document.activeElement === els.dialogueBox
  ) {
    e.preventDefault();
    advanceDialogue();
  }
});

// เริ่มต้นโหลดค่าตั้งค่าที่เคยบันทึกไว้
applySettingsToUI();
syncFullscreenButton();