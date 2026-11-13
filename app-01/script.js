(() => {
  "use strict";

  const HISTORY_KEY = "camguide_history_v1";
  const THEME_KEY = "camguide_theme_v1";
  const MAX_HISTORY = 10;

  // 天候・時間帯ごとの明るさ基準（EV値）
  const sceneOptions = {
    sunny: { label: "晴天・屋外", ev: 15 },
    cloudy: { label: "曇り・日陰", ev: 13 },
    indoor: { label: "室内・カフェ", ev: 8 },
    dusk: { label: "夕暮れ", ev: 7 },
    night: { label: "夜景", ev: 5 }
  };

  const purposes = {
    bokeh: { aperture: 2.8, shutter: 1 / 125, label: "背景を大きくボカす" },
    freeze: { aperture: 4, shutter: 1 / 1000, label: "動く被写体を止める" },
    landscape: { aperture: 8, shutter: 1 / 125, label: "手前から奥までくっきり" },
    handheld: { aperture: 2.8, shutter: 1 / 60, label: "手持ちで夜景" }
  };

  const form = document.querySelector("#settings-form");
  const status = document.querySelector("#app-status");
  const imageInput = document.querySelector("#scene-image");
  const imagePreview = document.querySelector("#image-preview");
  const imagePreviewWrap = document.querySelector("#image-preview-wrap");
  const imageAnalysis = document.querySelector("#image-analysis");
  const themeToggle = document.querySelector("#theme-toggle");
  let activeReader = null;

  function readTheme() {
    try {
      return localStorage.getItem(THEME_KEY) === "day" ? "day" : "night";
    } catch (error) {
      return "night";
    }
  }

  function applyTheme(theme) {
    document.body.dataset.theme = theme;
    themeToggle.textContent = theme === "day" ? "🌙 夜モードに切替" : "☀️ 昼モードに切替";
    themeToggle.setAttribute("aria-pressed", String(theme === "day"));
    document.querySelector('meta[name="theme-color"]').content = theme === "day" ? "#f1f5f9" : "#0f172a";
  }

  function readHistory() {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      return parsed.slice(0, MAX_HISTORY);
    } catch (error) {
      return [];
    }
  }

  function saveHistory(history) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
      return true;
    } catch (error) {
      return false;
    }
  }

  function formatShutter(seconds) {
    if (seconds >= 1) return `${seconds.toFixed(0)}秒`;
    return `1/${Math.round(1 / seconds)}秒`;
  }

  function calculateSettings(input) {
    const purpose = purposes[input.purpose] || purposes.bokeh;
    const scene = sceneOptions[input.scene] || sceneOptions.sunny;
    const extras = input.extras;

    let ev = scene.ev;
    let aperture = purpose.aperture;
    let shutter = purpose.shutter;

    // 動きが速い場合
    if (extras.includes("fast")) {
      shutter = Math.min(shutter, 1 / 1000);
    }

    // ✨ 星空が選ばれている場合は、専用の夜空設定（開放F値＋長秒露光＋高感度）にする
    if (extras.includes("stars")) {
      ev = -2;          // 星空の暗さ基準
      aperture = 2.8;   // 星の光を多く取り込むため開放側にする（F8などにはしない）
      shutter = 15;     // 15秒露光（星が線にならず点に写る目安）
    }

    let iso;
    if (extras.includes("stars")) {
      iso = 3200; // 星空の標準的な高感度
    } else {
      const rawIso = (aperture * aperture * 100) / (shutter * Math.pow(2, ev));
      iso = Math.min(12800, Math.max(100, Math.round(rawIso / 100) * 100));
    }

    const shutterLabel = formatShutter(shutter);

    const reasons = [];
    if (extras.includes("stars")) {
      reasons.push("星空を撮影するため、星の光をしっかり取り込む開放F値（F2.8目安）と15秒の長秒露光、高感度ISOに設定しています。");
    } else {
      reasons.push(`環境は「${scene.label}」を基準にしています。`);
      reasons.push(`${purpose.label}ため、F${aperture}・${shutterLabel}を目安にしています。`);
      if (extras.includes("fast")) {
        reasons.push("早く動く被写体に合わせてシャッター速度を速めています。");
      }
      if (extras.includes("snow")) {
        reasons.push("雪景色や海は反射で明るく写るため、白飛びに注意してください。");
      }
    }

    let advice = input.purpose === "bokeh"
      ? "A（絞り優先）モードでF値を合わせ、被写体を背景から離すとボケを作りやすくなります。"
      : input.purpose === "landscape"
        ? "A（絞り優先）モードでF値を合わせ、ピント位置を確認しましょう。"
        : input.purpose === "freeze" || extras.includes("fast")
          ? "S/Tv（シャッター優先）モードでシャッター速度を優先し、暗ければISO感度を上げましょう。"
          : "MモードならF値とシャッター速度を合わせ、露出計を見ながらISOを調整しましょう。";
    
    if (extras.includes("stars")) {
      advice = "M（マニュアル）モードにし、ピントをマニュアルフォーカス（MF）で無限遠（一番遠くの星）に合わせて撮影してください。";
    }

    const warning = extras.includes("stars")
      ? "星空撮影は15秒前後の長秒露光になります。必ず三脚を使用し、レンズの手ブレ補正はOFFにしてください。"
      : iso >= 12800
        ? "かなり暗い条件です。ISOが上限に達しています。三脚や明るいレンズを使うか、シャッター速度を遅くできるか検討してください。"
        : shutter > 1 / 60 && scene.ev <= 7
          ? "手持ちでは手ブレしやすいシャッター速度です。三脚を使うか、ISO感度を上げてシャッター速度を速めてください。"
          : "";

    return {
      aperture: `F${aperture}`,
      shutter: shutterLabel,
      iso,
      reason: reasons.join(" "),
      advice,
      warning
    };
  }

  function renderHistory(history) {
    const list = document.querySelector("#history-list");
    const empty = document.querySelector("#history-empty");
    list.replaceChildren();
    empty.classList.toggle("hidden", history.length > 0);

    history.forEach((item) => {
      const card = document.createElement("li");
      card.className = "history-card rounded-xl border border-slate-700 bg-slate-900/80 p-4";
      const date = document.createElement("p");
      date.className = "text-xs text-slate-500";
      date.textContent = new Date(item.createdAt).toLocaleString("ja-JP");
      const memo = document.createElement("p");
      memo.className = "mt-2 break-words text-sm font-semibold text-slate-200";
      memo.textContent = item.memo || "メモなし";
      const settings = document.createElement("p");
      settings.className = "mt-2 font-mono text-sm text-amber-300";
      settings.textContent = `${item.settings.aperture} · ${item.settings.shutter} · ISO ${item.settings.iso}`;
      card.append(date, memo, settings);
      list.append(card);
    });
  }

  function showResult(settings) {
    document.querySelector("#result-aperture").textContent = settings.aperture;
    document.querySelector("#result-shutter").textContent = settings.shutter;
    document.querySelector("#result-iso").textContent = String(settings.iso);
    document.querySelector("#result-reason").textContent = settings.reason;
    document.querySelector("#result-advice").textContent = settings.advice;
    const warning = document.querySelector("#result-warning");
    warning.textContent = settings.warning;
    warning.classList.toggle("hidden", !settings.warning);
    const section = document.querySelector("#result-section");
    section.classList.remove("hidden");
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // 天候・時間帯の選択をコードから切り替えるヘルパー関数
  function setActiveScene(targetValue) {
    document.querySelectorAll('.choice-pill[data-group="scene"]').forEach((pill) => {
      const match = pill.dataset.value === targetValue;
      pill.classList.toggle("is-selected", match);
      pill.setAttribute("aria-pressed", String(match));
    });
  }

  // ピルボタンの選択制御
  function selectPill(button) {
    const group = button.dataset.group;
    const value = button.dataset.value;

    if (group === "scene") {
      setActiveScene(value);
    } else {
      const selected = button.getAttribute("aria-pressed") !== "true";
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));

      // 「✨ 星空」がオンになったら、天候・時間帯を自動的に「🌙 夜景」に切り替える
      if (value === "stars" && selected) {
        setActiveScene("night");
      }
    }
  }

  function getSelectedScene() {
    const selected = document.querySelector('.choice-pill[data-group="scene"][aria-pressed="true"]');
    return selected ? selected.dataset.value : "sunny";
  }

  function getSelectedExtras() {
    return Array.from(document.querySelectorAll('.choice-pill[data-group="extra"][aria-pressed="true"]'))
      .map((button) => button.dataset.value);
  }

  // 画像解析時に天候ボタンを自動選択する連動
  function analyzeImage(file) {
    if (!file || !file.type.startsWith("image/")) return;
    if (activeReader && activeReader.readyState === FileReader.LOADING) activeReader.abort();
    const reader = new FileReader();
    activeReader = reader;
    imagePreviewWrap.classList.remove("hidden");
    imageAnalysis.textContent = "画像を解析しています…";

    imagePreview.onload = () => {
      if (activeReader === reader) activeReader = null;
      const canvas = document.createElement("canvas");
      const size = 100;
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      const scale = Math.min(size / imagePreview.naturalWidth, size / imagePreview.naturalHeight);
      const width = Math.max(1, Math.round(imagePreview.naturalWidth * scale));
      const height = Math.max(1, Math.round(imagePreview.naturalHeight * scale));
      context.drawImage(imagePreview, (size - width) / 2, (size - height) / 2, width, height);
      const pixels = context.getImageData(0, 0, size, size).data;
      let total = 0;
      let count = 0;
      for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index + 3] === 0) continue;
        total += 0.2126 * pixels[index] + 0.7152 * pixels[index + 1] + 0.0722 * pixels[index + 2];
        count += 1;
      }
      const average = count ? total / count : 0;
      const mappedScene = average >= 180 ? "sunny" : average >= 110 ? "cloudy" : average >= 55 ? "indoor" : "night";
      
      setActiveScene(mappedScene);
      imageAnalysis.textContent = `画像の平均輝度: ${Math.round(average)}/255。天候を「${sceneOptions[mappedScene].label}」に設定しました。`;
    };

    reader.onload = () => {
      if (activeReader !== reader || typeof reader.result !== "string") return;
      imagePreview.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  document.querySelectorAll(".choice-pill").forEach((button) => {
    button.addEventListener("click", () => selectPill(button));
  });

  imageInput.addEventListener("change", () => {
    const file = imageInput.files && imageInput.files[0];
    if (file) analyzeImage(file);
  });

  document.querySelector("#remove-image").addEventListener("click", () => {
    if (activeReader && activeReader.readyState === FileReader.LOADING) activeReader.abort();
    activeReader = null;
    imagePreview.removeAttribute("src");
    imageInput.value = "";
    imagePreviewWrap.classList.add("hidden");
    imageAnalysis.textContent = "";
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = {
      scene: getSelectedScene(),
      extras: getSelectedExtras(),
      purpose: document.querySelector("#purpose").value
    };
    const settings = calculateSettings(input);
    showResult(settings);
    const history = [{
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      createdAt: new Date().toISOString(),
      memo: document.querySelector("#memo").value.trim(),
      settings
    }, ...readHistory()].slice(0, MAX_HISTORY);
    if (saveHistory(history)) {
      renderHistory(history);
      status.textContent = "おすすめ設定を計算し、履歴をこの端末に保存しました。";
    }
  });

  document.querySelector("#clear-history").addEventListener("click", () => {
    if (!window.confirm("このブラウザに保存した提案履歴をすべて削除しますか？")) return;
    try {
      localStorage.removeItem(HISTORY_KEY);
      renderHistory([]);
      status.textContent = "履歴を削除しました。";
    } catch (error) {}
  });

  applyTheme(readTheme());
  themeToggle.addEventListener("click", () => {
    const theme = document.body.dataset.theme === "day" ? "night" : "day";
    applyTheme(theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (error) {}
  });

  renderHistory(readHistory());
})();