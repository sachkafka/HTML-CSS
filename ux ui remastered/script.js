// =================================================
// 1. STATE & CONFIG
// =================================================
const DEFAULT_SETTINGS = {
  bgm: 70,
  sfx: 80,
  textSpeed: "normal",
};

const TEXT_SPEED_MS = {
  slow: 45,
  normal: 24,
  fast: 10,
};

const SAMPLE_SCRIPT = [
  {
    speaker: "ผู้บรรยาย",
    text: "นี่คือพื้นที่ฉากหลักของเกมสำหรับนำภาพจากทีมอาร์ตมาใส่ — สังเกตปุ่ม Pause มุมขวาบนที่ปรับความโปร่งแสงไว้ไม่ให้แย่งซีนภาพ",
  },
  {
    speaker: "ผู้บรรยาย",
    text: "ลองแตะปุ่ม Pause มุมขวาบน (หรือกด ESC บนคอม) เพื่อทดสอบเมนูทั้ง 3 อย่าง: เล่นต่อ, ตั้งค่า และกลับหน้าหลัก",
  },
  {
    speaker: "ผู้บรรยาย",
    text: "คุณสามารถกด 'ซ่อน UI ดูภาพเต็ม' ที่มุมซ้ายบน เพื่อเช็กองค์ประกอบภาพฉากแบบเต็มหน้าจอได้ตลอดเวลา",
  },
];

const gameState = {
  currentScreen: "menu",
  isPaused: false,
  pauseView: "main",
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
  dustCanvas: document.getElementById("dust-canvas"),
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
  dialogueProgress: document.getElementById("dialogue-progress"),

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
// 3. FLOATING DUST MOTES (ละอองฝุ่นลอยในแสงหน้าต่าง)
// =================================================
function initDustEffect() {
  const canvas = els.dustCanvas;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  const PARTICLE_COUNT = window.innerWidth < 600 ? 28 : 48;
  const particles = [];

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }

  function createParticle() {
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.8 + 0.6,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -(Math.random() * 0.25 + 0.08),
      alpha: Math.random() * 0.45 + 0.12,
      phase: Math.random() * Math.PI * 2,
    };
  }

  resize();
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push(createParticle());
  }

  window.addEventListener("resize", resize);

  function animate() {
    ctx.clearRect(0, 0, width, height);

    if (!gameState.isPaused) {
      for (const p of particles) {
        p.phase += 0.015;
        p.x += p.vx + Math.sin(p.phase) * 0.12;
        p.y += p.vy;

        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const twinkle = p.alpha * (0.65 + 0.35 * Math.sin(p.phase));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(242, 206, 158, ${twinkle.toFixed(3)})`;
        ctx.fill();
      }
    }

    requestAnimationFrame(animate);
  }

  animate();
}

// =================================================
// 4. UI SOUND EFFECT (Web Audio API)
// =================================================
let audioCtx = null;

function playClickSound(pitch = 520) {
  if (gameState.settings.sfx <= 0) return;

  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const volume = (gameState.settings.sfx / 100) * 0.075;

    osc.type = "sine";
    osc.frequency.setValueAtTime(pitch, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.55, audioCtx.currentTime + 0.065);

    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.065);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.07);
  } catch {
    // ข้ามหากอุปกรณ์จำกัดการเล่นเสียง
  }
}

// =================================================
// 5. SCREEN TRANSITION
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
  }, 400);
}

// =================================================
// 6. DIALOGUE TYPEWRITER
// =================================================
function renderDialogue() {
  const line = SAMPLE_SCRIPT[gameState.dialogueIndex];
  els.dialogueSpeaker.textContent = line.speaker;
  els.dialogueProgress.textContent = `${gameState.dialogueIndex + 1} / ${SAMPLE_SCRIPT.length}`;
  els.dialogueText.textContent = "";

  clearInterval(gameState.typingTimer);
  gameState.isTyping = true;

  let charIndex = 0;
  const speed = TEXT_SPEED_MS[gameState.settings.textSpeed];

  gameState.typingTimer = setInterval(() => {
    if (gameState.isPaused) return;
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

  playClickSound(460);
  gameState.dialogueIndex = (gameState.dialogueIndex + 1) % SAMPLE_SCRIPT.length;
  renderDialogue();
}

// =================================================
// 7. PAUSE MENU & HIDE UI
// =================================================
function openPauseModal() {
  if (gameState.currentScreen !== "game") return;
  playClickSound(580);
  gameState.isPaused = true;
  showPauseView("main");
  els.pauseModal.hidden = false;
  els.btnResume.focus();
}

function closePauseModal(withSound = true) {
  if (withSound) playClickSound(420);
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
  els.toggleUiLabel.textContent = hidden ? "แสดง UI" : "ซ่อน UI ดูภาพเต็ม";
}

// =================================================
// 8. SETTINGS & FULLSCREEN
// =================================================
function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem("this_house_ui_settings"));
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  localStorage.setItem("this_house_ui_settings", JSON.stringify(gameState.settings));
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

function setupFullscreenButton() {
  const supported = Boolean(document.documentElement.requestFullscreen);
  if (!supported) {
    els.btnFullscreen.textContent = "ไม่รองรับบนเบราว์เซอร์นี้";
    els.btnFullscreen.disabled = true;
    return;
  }
  syncFullscreenButton();
}

function toggleFullscreen() {
  playClickSound();
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

function syncFullscreenButton() {
  if (els.btnFullscreen.disabled) return;
  els.btnFullscreen.textContent = document.fullscreenElement ? "ออกจากเต็มจอ" : "เปิดเต็มจอ";
}

// =================================================
// 9. EVENT LISTENERS
// =================================================
els.btnStart.addEventListener("click", () => {
  playClickSound(600);
  switchScreen("game");
});

els.btnCredits.addEventListener("click", () => {
  playClickSound();
  els.creditsModal.hidden = false;
  els.btnCloseCredits.focus();
});

els.btnCloseCredits.addEventListener("click", () => {
  playClickSound(420);
  els.creditsModal.hidden = true;
  els.btnCredits.focus();
});

els.creditsModal.addEventListener("click", (e) => {
  if (e.target === els.creditsModal) {
    playClickSound(420);
    els.creditsModal.hidden = true;
  }
});

els.btnPause.addEventListener("click", openPauseModal);
els.btnToggleUi.addEventListener("click", () => {
  playClickSound();
  setUiHidden(!gameState.isUiHidden);
});
els.dialogueBox.addEventListener("click", advanceDialogue);

els.btnResume.addEventListener("click", () => closePauseModal(true));

els.btnOpenSettings.addEventListener("click", () => {
  playClickSound();
  showPauseView("settings");
});

els.btnOpenConfirm.addEventListener("click", () => {
  playClickSound(440);
  showPauseView("confirm");
});

els.btnBackFromSettings.addEventListener("click", () => {
  playClickSound(420);
  showPauseView("main");
});

els.btnCancelExit.addEventListener("click", () => {
  playClickSound(420);
  showPauseView("main");
});

els.btnConfirmExit.addEventListener("click", () => {
  playClickSound(380);
  switchScreen("menu");
});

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

els.sliderSfx.addEventListener("change", () => playClickSound(540));

els.speedButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    gameState.settings.textSpeed = btn.dataset.speed;
    applySettingsToUI();
    saveSettings();
    playClickSound(560);
  });
});

els.btnFullscreen.addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", syncFullscreenButton);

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
      playClickSound(420);
      showPauseView("main");
    } else {
      closePauseModal(true);
    }
  }

  if (
    e.key === " " &&
    gameState.currentScreen === "game" &&
    !gameState.isPaused &&
    document.activeElement?.tagName !== "BUTTON"
  ) {
    e.preventDefault();
    advanceDialogue();
  }
});

// เริ่มต้นระบบ
applySettingsToUI();
setupFullscreenButton();
initDustEffect();