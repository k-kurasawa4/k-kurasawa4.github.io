(function () {
  "use strict";

  const data = window.PENTARC_DATA;
  const storageKey = "pentarc-preview-reports";
  const page = document.body.dataset.page;
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);

  function readSubmissions() {
    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) throw new TypeError("Preview report data is not an array.");
      return parsed;
    } catch (error) {
      console.error("Could not read preview reports from local storage.", error);
      return [];
    }
  }

  function writeSubmissions(submissions) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(submissions));
      return true;
    } catch (error) {
      console.error("Could not save preview report to local storage.", error);
      return false;
    }
  }

  function creatureById(id) {
    return data.creatures.find((creature) => creature.id === id);
  }

  function allSubmissions() {
    return readSubmissions();
  }

  function totalsFor(creature) {
    const additionalVotes = allSubmissions().filter((entry) => entry.creatureId === creature.id).length;
    return creature.votes + additionalVotes;
  }

  function hourData(hour) {
    const base = data.hours.find((item) => item.hour === hour);
    const reports = allSubmissions().filter((entry) => Number(entry.hour) === hour);
    if (!reports.length) return base;
    const count = base.reports + reports.length;
    const averageCrowd = (base.crowd * base.reports + reports.reduce((sum, entry) => sum + Number(entry.crowd), 0)) / count;
    return { ...base, reports: count, crowd: averageCrowd };
  }

  function periodFor(hour) {
    if (hour <= 11) return "morning";
    if (hour <= 14) return "day";
    return "evening";
  }

  function rhythmMarkup(creature) {
    const feedingHours = (creature.feeding.match(/\d{1,2}:\d{2}/g) || []).map((time) => Number(time.split(":")[0]));
    const eventHour = creature.feeding.includes("お散歩") ? feedingHours[0] : null;
    return `<div class="rhythm" aria-label="活動リズム">
      ${data.periods.map((period) => {
        const isActive = period.key === periodFor(creature.activeHour);
        const isRest = period.key === periodFor(creature.restHour);
        const hasEvent = eventHour !== null && period.key === periodFor(eventHour);
        const hasFeeding = feedingHours.some((hour) => hour !== eventHour && period.key === periodFor(hour));
        const hasSchedule = hasEvent || hasFeeding;
        const scheduleLabel = hasEvent && hasFeeding ? "えさやり・イベント" : hasEvent ? "イベント" : "えさやり";
        const status = isActive && isRest ? (hasSchedule ? "mixed-feed" : "mixed")
          : isActive && hasSchedule ? "active-feed"
            : isRest && hasSchedule ? "rest-feed"
              : hasSchedule ? "feed"
                : isActive ? "active" : isRest ? "rest" : "observe";
        const label = status === "active" ? "活発"
          : status === "rest" ? "お休み"
            : status === "feed" ? scheduleLabel
              : status === "active-feed" ? `活発・${scheduleLabel}`
                : status === "rest-feed" ? `お休み・${scheduleLabel}`
                  : status === "mixed-feed" ? `時間帯で変動・${scheduleLabel}`
                    : status === "mixed" ? "時間帯で変動" : "観察メモ";
        return `<div class="rhythm__period rhythm__period--${status}"><span>${period.label} <small>${period.range}</small></span><strong>${label}</strong></div>`;
      }).join("")}
    </div>`;
  }

  function headerMarkup() {
    const links = [
      ["home", "index.html", "トップ"],
      ["creatures", "creatures.html", "生きもの図鑑"],
      ["reports", "reports.html", "時間帯レポート"],
      ["visit", "visit.html", "投稿・来館案内"]
    ];
    return `<header class="site-header"><a class="brand" href="index.html" aria-label="ペンタラク・マリンワールド トップ">
      <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="brand-type"><strong>PENTARC</strong><small>MARINE WORLD</small></span>
    </a><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav"><span></span><span></span><span></span><span class="sr-only">メニュー</span></button>
    <nav class="site-nav" id="primary-nav" aria-label="メインナビゲーション">${links.map(([key, href, label]) =>
      `<a href="${href}"${key === page ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
      <a class="nav-ticket" href="visit.html#ticket">チケット予約 <span aria-hidden="true">↗</span></a>
    </nav></header>`;
  }

  function footerMarkup() {
    return `<footer class="site-footer"><div class="footer-main">
      <a class="brand brand--footer" href="index.html"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-type"><strong>PENTARC</strong><small>MARINE WORLD</small></span></a>
      <p>水槽の向こうの、いつもの一日を。<br>みんなの観察からつくる来館ガイド。</p>
      <nav aria-label="フッターナビゲーション"><a href="creatures.html">生きもの図鑑</a><a href="reports.html">時間帯レポート</a><a href="visit.html#report">観察メモを投稿</a><a href="visit.html#ticket">チケットシミュレーター</a></nav>
    </div><div class="footer-bottom"><span>© PENTARC MARINE WORLD</span><span>初期集計・投稿プレビューを表示しています</span></div></footer>`;
  }

  function mountCommon() {
    const header = document.querySelector("[data-site-header]");
    const footer = document.querySelector("[data-site-footer]");
    if (header) header.innerHTML = headerMarkup();
    if (footer) footer.innerHTML = footerMarkup();
    const toggle = document.querySelector(".menu-toggle");
    const nav = document.querySelector(".site-nav");
    if (toggle && nav) {
      toggle.addEventListener("click", () => {
        const expanded = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", String(!expanded));
        nav.classList.toggle("site-nav--open", !expanded);
      });
    }
  }

  function renderKpis() {
    const target = document.querySelector("[data-kpis]");
    if (!target) return;
    const peak = data.hours.reduce((best, item) => item.crowd > best.crowd ? item : best, data.hours[0]);
    const calm = data.hours.find((item) => item.hour === 15);
    const active = data.hours.reduce((best, item) => item.active > best.active ? item : best, data.hours[0]);
    const items = [
      { label: "混雑ピーク", value: `${peak.hour}時台`, detail: `混雑度 ${peak.crowd.toFixed(1)} / 5`, note: "人が集まりやすい時間" },
      { label: "ゆったり観覧の狙い目", value: `${calm.hour}時台`, detail: `混雑度 ${calm.crowd.toFixed(1)} / 5`, note: "比較的ゆっくり見られる時間" },
      { label: "一番活発な時間", value: `${active.hour}時台`, detail: `活発率 ${active.active}%`, note: "生きものがよく動く時間" }
    ];
    target.innerHTML = items.map((item, index) => `<article class="kpi-card"><div class="kpi-card__top"><span>0${index + 1}</span><span>${item.label}</span></div><strong>${item.value}</strong><p>${item.detail}</p><small>${item.note}</small></article>`).join("");
  }

  function rankingCard(creature, rank, featured) {
    return `<article class="rank-card${featured ? " rank-card--featured" : ""}">
      <a class="rank-card__image" href="creatures.html"><img src="img/${creature.image}" alt="${escapeHtml(creature.alt)}" loading="lazy"><span class="rank-badge rank-badge--${rank <= 3 ? rank : "other"}">${String(rank).padStart(2, "0")}<small>RANK</small></span></a>
      <div class="rank-card__body"><div class="rank-card__meta"><span class="area-tag">${escapeHtml(creature.area)}</span><span class="vote-count"><strong>${totalsFor(creature)}</strong>票</span></div>
      <h3>${escapeHtml(creature.name)}</h3><p class="rank-card__activity"><span class="mini-dot"></span>${creature.activeHour}時台に活発</p>
      <blockquote>${escapeHtml(creature.memo)}</blockquote>
      ${featured ? `<a class="text-link" href="creatures.html">活動リズムを見る <span aria-hidden="true">→</span></a>` : ""}</div>
    </article>`;
  }

  function renderHomeRanking() {
    const target = document.querySelector("[data-home-ranking]");
    if (!target) return;
    const sorted = [...data.creatures].sort((a, b) => totalsFor(b) - totalsFor(a));
    target.innerHTML = `<div class="featured-ranking__lead">${rankingCard(sorted[0], 1, true)}</div><div class="featured-ranking__secondary">${sorted.slice(1, 3).map((creature, index) => rankingCard(creature, index + 2, false)).join("")}</div>`;
  }

  function noteCard(note) {
    const creature = creatureById(note.creatureId);
    if (!creature) return "";
    return `<article class="note-card"><div class="note-card__meta"><span>${note.hour}時台</span><span>${escapeHtml(creature.name)}</span></div><p>${escapeHtml(note.text)}</p><small>${escapeHtml(note.source || "初期サンプルメモ")}</small></article>`;
  }

  function renderHomeNotes() {
    const target = document.querySelector("[data-home-notes]");
    if (!target) return;
    const submitted = allSubmissions().slice().reverse().slice(0, 3).map((entry) => ({
      creatureId: entry.creatureId, hour: Number(entry.hour), text: entry.comment, source: "来館者の投稿"
    }));
    const notes = [...submitted, ...data.sampleNotes].slice(0, 3);
    target.innerHTML = notes.map(noteCard).join("");
  }

  function renderCatalog() {
    const list = document.querySelector("[data-creature-list]");
    const filters = document.querySelector("[data-area-filters]");
    const sort = document.querySelector("[data-creature-sort]");
    if (!list || !filters || !sort) return;
    let activeArea = "すべて";
    filters.innerHTML = ["すべて", ...data.areas].map((area) => `<button type="button" class="filter-chip${area === activeArea ? " is-active" : ""}" data-area="${escapeHtml(area)}" aria-pressed="${area === activeArea}">${escapeHtml(area)}</button>`).join("");
    const draw = () => {
      const areaFor = (creature) => creature.area === "大水槽エリア" || creature.area === "サンゴ礁エリア" ? "大水槽・サンゴ礁" : creature.area;
      const selected = data.creatures.filter((creature) => activeArea === "すべて" || areaFor(creature) === activeArea);
      if (sort.value === "area") {
        selected.sort((a, b) => data.areas.indexOf(areaFor(a)) - data.areas.indexOf(areaFor(b)) || totalsFor(b) - totalsFor(a));
      } else {
        selected.sort((a, b) => totalsFor(b) - totalsFor(a));
      }
      list.innerHTML = selected.map((creature) => {
        const rank = [...data.creatures].sort((a, b) => totalsFor(b) - totalsFor(a)).findIndex((item) => item.id === creature.id) + 1;
        return `<article class="creature-entry${rank === 1 ? " creature-entry--first" : ""}">
          <div class="creature-entry__photo"><img src="img/${creature.image}" alt="${escapeHtml(creature.alt)}" loading="lazy"><span class="rank-badge rank-badge--${rank <= 3 ? rank : "other"}">${String(rank).padStart(2, "0")}<small>RANK</small></span></div>
          <div class="creature-entry__content"><div class="creature-entry__top"><span class="area-tag">${escapeHtml(creature.area)}</span><span class="vote-count"><strong>${totalsFor(creature)}</strong>票</span></div>
            <h3>${escapeHtml(creature.name)}</h3><p class="feed-time">えさやり・イベント <strong>${escapeHtml(creature.feeding)}</strong></p>
            ${rhythmMarkup(creature)}<blockquote>${escapeHtml(creature.memo)}</blockquote></div>
        </article>`;
      }).join("");
    };
    filters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-area]");
      if (!button) return;
      activeArea = button.dataset.area;
      filters.querySelectorAll("[data-area]").forEach((item) => {
        const isActive = item === button;
        item.classList.toggle("is-active", isActive);
        item.setAttribute("aria-pressed", String(isActive));
      });
      draw();
    });
    sort.addEventListener("change", draw);
    draw();
  }

  function fillTimeSelect(select, includeAll) {
    if (!select) return;
    const options = data.hours.map((item) => `<option value="${item.hour}">${item.hour}時台</option>`).join("");
    if (includeAll) select.insertAdjacentHTML("beforeend", options);
    else select.innerHTML = options;
  }

  function renderTimeline() {
    const target = document.querySelector("[data-timeline]");
    if (!target) return;
    target.innerHTML = data.hours.map((base) => {
      const item = hourData(base.hour);
      const badges = base.hour === 11 ? '<span class="table-badge table-badge--amber">混雑ピーク</span>'
        : base.hour === 10 ? '<span class="table-badge">活発ピーク</span>'
          : base.hour === 15 ? '<span class="table-badge">狙い目</span>' : "";
      return `<tr><th scope="row"><strong>${item.hour}</strong>時台</th>
        <td><span class="report-count">${item.reports}件</span></td>
        <td><div class="metric-cell"><span class="bar-track"><i style="width:${item.crowd / 5 * 100}%"></i></span><strong>${item.crowd.toFixed(1)}</strong></div></td>
        <td><div class="metric-cell"><span class="bar-track bar-track--active"><i style="width:${base.active}%"></i></span><strong>${base.active}%</strong></div></td>
        <td><div class="metric-cell"><span class="bar-track bar-track--rest"><i style="width:${base.rest}%"></i></span><strong>${base.rest}%</strong></div></td>
        <td><span class="time-label">${escapeHtml(base.label)}</span>${badges}</td></tr>`;
    }).join("");
  }

  function collectNotes() {
    const submitted = allSubmissions().map((entry) => ({
      creatureId: entry.creatureId,
      hour: Number(entry.hour),
      text: entry.observation ? `${entry.observation} ${entry.comment}` : entry.comment,
      source: "来館者の投稿"
    }));
    const samples = data.creatures.map((creature) => ({
      creatureId: creature.id, hour: creature.activeHour, text: creature.memo, source: "初期サンプルメモ"
    }));
    return [...submitted.reverse(), ...samples];
  }

  function renderNotes() {
    const target = document.querySelector("[data-note-list]");
    const hourFilter = document.querySelector("[data-note-hour]");
    const creatureFilter = document.querySelector("[data-note-creature]");
    if (!target || !hourFilter || !creatureFilter) return;
    fillTimeSelect(hourFilter, true);
    data.creatures.forEach((creature) => creatureFilter.insertAdjacentHTML("beforeend", `<option value="${creature.id}">${escapeHtml(creature.name)}</option>`));
    const draw = () => {
      const notes = collectNotes().filter((note) =>
        (hourFilter.value === "all" || Number(hourFilter.value) === note.hour)
        && (creatureFilter.value === "all" || creatureFilter.value === note.creatureId));
      target.innerHTML = notes.length ? notes.map((note) => {
        const creature = creatureById(note.creatureId);
        return `<article class="note-row"><div class="note-row__meta"><span class="area-tag">${escapeHtml(creature.area)}</span><span>${note.hour}時台</span></div><div><h3>${escapeHtml(creature.name)}</h3><p>${escapeHtml(note.text)}</p></div><small>${note.source}</small></article>`;
      }).join("") : '<p class="empty-state">条件に合う観察メモはありません。</p>';
    };
    hourFilter.addEventListener("change", draw);
    creatureFilter.addEventListener("change", draw);
    draw();
  }

  function initReportForm() {
    const form = document.querySelector("[data-report-form]");
    if (!form) return;
    const hourSelect = form.querySelector("[data-report-hour]");
    const creatureSelect = form.querySelector("[data-report-creature]");
    const feedback = form.querySelector("[data-report-feedback]");
    const preview = document.querySelector("[data-report-preview]");
    fillTimeSelect(hourSelect, false);
    data.creatures.forEach((creature) => creatureSelect.insertAdjacentHTML("beforeend", `<option value="${creature.id}">${escapeHtml(creature.name)}</option>`));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const values = new FormData(form);
      const submission = {
        hour: Number(values.get("hour")),
        crowd: Number(values.get("crowd")),
        creatureId: String(values.get("creature")),
        observation: String(values.get("observation") || "").trim(),
        comment: String(values.get("comment") || "").trim()
      };
      if (!writeSubmissions([...allSubmissions(), submission])) {
        feedback.textContent = "このブラウザーに保存できませんでした。設定を確認して、もう一度お試しください。";
        return;
      }
      feedback.textContent = "投稿をプレビューに反映しました。時間帯レポートとランキングにも表示されます。";
      if (preview) {
        const updatedHour = hourData(submission.hour);
        const creature = creatureById(submission.creatureId);
        preview.hidden = false;
        preview.innerHTML = `<p class="eyebrow">UPDATED PREVIEW</p><h3>投稿を集計に反映しました</h3>
          <div class="submission-preview__metrics"><p><span>${submission.hour}時台の投稿</span><strong>${updatedHour.reports}件</strong></p>
          <p><span>混雑度の目安</span><strong>${updatedHour.crowd.toFixed(1)} / 5</strong></p>
          <p><span>${escapeHtml(creature.name)}の推し票</span><strong>${totalsFor(creature)}票</strong></p></div>
          <blockquote>${escapeHtml(submission.comment)}</blockquote>`;
      }
      form.reset();
      fillTimeSelect(hourSelect, false);
    });
  }

  function initTicketForm() {
    const form = document.querySelector("[data-ticket-form]");
    if (!form) return;
    const dateInput = form.querySelector("[data-ticket-date]");
    const slot = form.querySelector("[data-ticket-slot]");
    const quantities = form.querySelector("[data-ticket-quantities]");
    const total = form.querySelector("[data-ticket-total]");
    const feedback = form.querySelector("[data-ticket-feedback]");
    const preview = document.querySelector("[data-booking-preview]");
    const priceTypes = [
      { key: "adult", label: "大人", price: 2400 },
      { key: "student", label: "中高生", price: 1500 },
      { key: "child", label: "幼児", price: 800 }
    ];
    const today = new Date();
    const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    dateInput.min = localDate;
    dateInput.value = localDate;
    slot.innerHTML = data.hours.map((item) => `<option value="${item.hour}">${item.hour}:00〜${item.hour + 1}:00</option>`).join("");
    quantities.innerHTML = priceTypes.map((type) => `<label>${type.label}<span>¥${type.price.toLocaleString("ja-JP")}</span><input type="number" name="${type.key}" min="0" max="10" value="0" inputmode="numeric" aria-label="${type.label}の枚数"></label>`).join("");
    const updateTotal = () => {
      const amount = priceTypes.reduce((sum, type) => sum + type.price * Number(form.elements[type.key].value || 0), 0);
      total.textContent = `¥${amount.toLocaleString("ja-JP")}`;
    };
    quantities.addEventListener("input", updateTotal);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const count = priceTypes.reduce((sum, type) => sum + Number(form.elements[type.key].value || 0), 0);
      if (count < 1) {
        feedback.textContent = "チケットの枚数を1枚以上選択してください。";
        return;
      }
      feedback.textContent = "";
      const selectedDate = new Date(`${dateInput.value}T00:00:00`);
      const dateLabel = new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(selectedDate);
      const selectedSlot = slot.options[slot.selectedIndex].textContent;
      preview.hidden = false;
      preview.innerHTML = `<div class="booking-preview__heading"><p class="eyebrow">CONFIRMATION PREVIEW</p><h3>予約内容をご確認ください</h3></div>
        <p><span>来館日</span><strong>${escapeHtml(dateLabel)}</strong></p><p><span>時間帯</span><strong>${escapeHtml(selectedSlot)}</strong></p>
        ${priceTypes.filter((type) => Number(form.elements[type.key].value) > 0).map((type) => `<p><span>${type.label} ${form.elements[type.key].value}枚</span><strong>¥${(type.price * Number(form.elements[type.key].value)).toLocaleString("ja-JP")}</strong></p>`).join("")}
        <div class="booking-preview__actions"><button type="button" class="button button--navy" data-booking-confirm>プレビューを完了する</button><button type="button" class="text-link" data-booking-edit>内容を変更する</button></div>`;
      preview.scrollIntoView({ behavior: "smooth", block: "nearest" });
      preview.querySelector("[data-booking-edit]").addEventListener("click", () => { preview.hidden = true; });
      preview.querySelector("[data-booking-confirm]").addEventListener("click", () => {
        const code = `PMW-${Date.now().toString(36).toUpperCase().slice(-7)}`;
        preview.innerHTML = `<div class="booking-complete"><p class="eyebrow">PREVIEW COMPLETE</p><h3>シミュレーションが完了しました。</h3><p>確認番号</p><strong>${code}</strong><small>この番号はプレビュー用です。実際の予約・チケット発行は行われていません。</small><button type="button" class="text-link" data-booking-reset>別の内容で試す</button></div>`;
        preview.querySelector("[data-booking-reset]").addEventListener("click", () => { preview.hidden = true; });
      });
    });
    updateTotal();
  }

  mountCommon();
  renderKpis();
  renderHomeRanking();
  renderHomeNotes();
  renderCatalog();
  renderTimeline();
  renderNotes();
  initReportForm();
  initTicketForm();
})();
