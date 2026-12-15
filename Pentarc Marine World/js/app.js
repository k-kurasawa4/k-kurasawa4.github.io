(function () {
  "use strict";

  const data = window.PENTARC_DATA;
  const storageKey = "pentarc-preview-reports";
  const page = document.body.dataset.page;
  const activityStates = ["活発", "お休み", "どちらともいえない"];
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function creatureById(id) {
    return data.creatures.find((creature) => creature.id === id);
  }

  function normalizeSubmission(entry) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const hour = Number(entry.hour);
    const crowd = Number(entry.crowd);
    const creatureId = String(entry.creatureId || "");
    const observation = typeof entry.observation === "string" ? entry.observation.trim().slice(0, 180) : "";
    const comment = typeof entry.comment === "string" ? entry.comment.trim().slice(0, 180) : "";
    const createdAt = typeof entry.createdAt === "string" && Number.isFinite(Date.parse(entry.createdAt))
      ? entry.createdAt : "";
    if (!Number.isInteger(hour) || !data.hours.some((item) => item.hour === hour)
      || !Number.isInteger(crowd) || crowd < 1 || crowd > 5
      || !creatureById(creatureId) || !comment) return null;
    return {
      hour,
      crowd,
      creatureId,
      observation,
      comment,
      activity: activityStates.includes(entry.activity) ? entry.activity : "",
      createdAt,
      id: typeof entry.id === "string" ? entry.id : ""
    };
  }

  const reportStore = {
    read() {
      try {
        const saved = localStorage.getItem(storageKey);
        if (!saved) return [];
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) throw new TypeError("Preview report data is not an array.");
        return parsed.map(normalizeSubmission).filter(Boolean);
      } catch (error) {
        console.error("Could not read preview reports from local storage.", error);
        return [];
      }
    },
    append(submission) {
      try {
        const saved = localStorage.getItem(storageKey);
        const parsed = saved ? JSON.parse(saved) : [];
        if (!Array.isArray(parsed)) throw new TypeError("Preview report data is not an array.");
        localStorage.setItem(storageKey, JSON.stringify([...parsed, submission]));
        return true;
      } catch (error) {
        console.error("Could not save preview report to local storage.", error);
        return false;
      }
    }
  };

  function allSubmissions() {
    return reportStore.read();
  }

  function aggregateReports(submissions) {
    const reports = submissions || allSubmissions();
    const hours = data.hours.map((base) => {
      const baseReports = Number.isFinite(Number(base.reports)) ? Math.max(0, Number(base.reports)) : 0;
      const baseCrowd = Number.isFinite(Number(base.crowd)) ? clamp(Number(base.crowd), 1, 5) : 0;
      const baseActive = Number.isFinite(Number(base.active)) ? clamp(Number(base.active), 0, 100) : 0;
      const baseRest = Number.isFinite(Number(base.rest)) ? clamp(Number(base.rest), 0, 100) : 0;
      const submitted = reports.filter((entry) => entry.hour === base.hour);
      const count = baseReports + submitted.length;
      const crowdTotal = baseCrowd * baseReports + submitted.reduce((sum, entry) => sum + entry.crowd, 0);
      const activeTotal = baseActive * baseReports / 100
        + submitted.filter((entry) => entry.activity === "活発").length;
      const restTotal = baseRest * baseReports / 100
        + submitted.filter((entry) => entry.activity === "お休み").length;
      return {
        ...base,
        reports: count,
        crowd: count ? crowdTotal / count : 0,
        active: count ? Math.round(activeTotal / count * 100) : 0,
        rest: count ? Math.round(restTotal / count * 100) : 0
      };
    });
    const validHours = hours.filter((item) => item.reports > 0);
    const peak = validHours.reduce((best, item) => !best || item.crowd > best.crowd ? item : best, null);
    const calm = validHours.reduce((best, item) => !best || item.crowd < best.crowd ? item : best, null);
    const active = validHours.reduce((best, item) => !best || item.active > best.active ? item : best, null);
    const votes = Object.fromEntries(data.creatures.map((creature) => [creature.id, creature.votes]));
    reports.forEach((entry) => {
      if (Object.prototype.hasOwnProperty.call(votes, entry.creatureId)) votes[entry.creatureId] += 1;
    });
    return { hours, peak, calm, active, votes };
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
        return `<div class="rhythm__period rhythm__period--${status}"><span>${escapeHtml(period.label)} <small>${escapeHtml(period.range)}</small></span><strong>${label}</strong></div>`;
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
    </a><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav" aria-label="メニューを開く"><span></span><span></span><span></span></button>
    <nav class="site-nav" id="primary-nav" aria-label="メインナビゲーション">${links.map(([key, href, label]) =>
      `<a href="${href}"${key === page ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
      <a class="nav-ticket" href="visit.html#ticket">料金シミュレーション <span aria-hidden="true">↗</span></a>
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
    if (!toggle || !nav) return;
    const setMenuOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
      nav.classList.toggle("site-nav--open", open);
    };
    toggle.addEventListener("click", () => setMenuOpen(toggle.getAttribute("aria-expanded") !== "true"));
    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) setMenuOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    });
  }

  function renderTimeRanges() {
    const first = data.hours[0];
    const last = data.hours[data.hours.length - 1];
    if (!first || !last) return;
    document.querySelectorAll("[data-hours-range]").forEach((target) => {
      target.textContent = `${first.hour}時台〜${last.hour}時台`;
    });
  }

  function renderKpis() {
    const target = document.querySelector("[data-kpis]");
    if (!target) return;
    const summary = aggregateReports();
    const items = [
      { label: "混雑ピーク", record: summary.peak, value: (item) => `混雑度 ${item.crowd.toFixed(1)} / 5`, note: "人が集まりやすい時間" },
      { label: "ゆったり観覧の狙い目", record: summary.calm, value: (item) => `混雑度 ${item.crowd.toFixed(1)} / 5`, note: "比較的ゆっくり見られる時間" },
      { label: "一番活発な時間", record: summary.active, value: (item) => `活発率 ${item.active}%`, note: "生きものがよく動く時間" }
    ];
    target.innerHTML = items.map((item, index) => `<article class="kpi-card"><div class="kpi-card__top"><span>0${index + 1}</span><span>${item.label}</span></div><strong>${item.record ? `${item.record.hour}時台` : "データなし"}</strong><p>${item.record ? item.value(item.record) : "投稿データがありません"}</p><small>${item.note}</small></article>`).join("");
  }

  function latestSubmissionFor(creatureId) {
    return allSubmissions().filter((entry) => entry.creatureId === creatureId)
      .map((entry, index) => ({ entry, index }))
      .sort((a, b) => {
        const dateA = Date.parse(a.entry.createdAt);
        const dateB = Date.parse(b.entry.createdAt);
        if (Number.isFinite(dateA) && Number.isFinite(dateB)) return dateB - dateA;
        if (Number.isFinite(dateA)) return -1;
        if (Number.isFinite(dateB)) return 1;
        return b.index - a.index;
      })[0]?.entry;
  }

  function rankingCard(creature, rank, featured, votes) {
    const latest = latestSubmissionFor(creature.id);
    const memo = latest ? latest.comment : creature.memo;
    return `<article class="rank-card${featured ? " rank-card--featured" : ""}">
      <a class="rank-card__image" href="creatures.html"><img src="img/${creature.image}" alt="${escapeHtml(creature.alt)}" loading="lazy"><span class="rank-badge rank-badge--${rank <= 3 ? rank : "other"}">${String(rank).padStart(2, "0")}<small>RANK</small></span></a>
      <div class="rank-card__body"><div class="rank-card__meta"><span class="area-tag">${escapeHtml(creature.area)}</span><span class="vote-count"><strong>${votes[creature.id] || 0}</strong>票</span></div>
      <h3>${escapeHtml(creature.name)}</h3><p class="rank-card__activity"><span class="mini-dot"></span>${creature.activeHour}時台に活発</p>
      <blockquote>${escapeHtml(memo)}</blockquote>
      ${featured ? `<a class="text-link" href="creatures.html">活動リズムを見る <span aria-hidden="true">→</span></a>` : ""}</div>
    </article>`;
  }

  function renderHomeRanking() {
    const target = document.querySelector("[data-home-ranking]");
    if (!target) return;
    const votes = aggregateReports().votes;
    const sorted = [...data.creatures].sort((a, b) => votes[b.id] - votes[a.id]);
    target.innerHTML = `<div class="featured-ranking__lead">${rankingCard(sorted[0], 1, true, votes)}</div><div class="featured-ranking__secondary">${sorted.slice(1, 3).map((creature, index) => rankingCard(creature, index + 2, false, votes)).join("")}</div>`;
  }

  function noteCard(note) {
    const creature = creatureById(note.creatureId);
    if (!creature) return "";
    return `<article class="note-card"><div class="note-card__meta"><span>${note.hour}時台</span><span>${escapeHtml(creature.name)}</span></div><p>${escapeHtml(note.text)}</p><small>${escapeHtml(note.source || "初期サンプルメモ")}</small></article>`;
  }

  function orderedSubmissions() {
    return allSubmissions().map((entry, index) => ({ entry, index })).sort((a, b) => {
      const dateA = Date.parse(a.entry.createdAt);
      const dateB = Date.parse(b.entry.createdAt);
      if (Number.isFinite(dateA) && Number.isFinite(dateB)) return dateB - dateA;
      if (Number.isFinite(dateA)) return -1;
      if (Number.isFinite(dateB)) return 1;
      return b.index - a.index;
    }).map(({ entry }) => entry);
  }

  function renderHomeNotes() {
    const target = document.querySelector("[data-home-notes]");
    if (!target) return;
    const submitted = orderedSubmissions().slice(0, 3).map((entry) => ({
      creatureId: entry.creatureId, hour: entry.hour,
      text: entry.observation ? `${entry.observation} ${entry.comment}` : entry.comment,
      source: "来館者の投稿"
    }));
    const notes = [...submitted, ...data.sampleNotes].slice(0, 3);
    target.innerHTML = notes.map(noteCard).join("");
  }

  function renderCatalog() {
    const list = document.querySelector("[data-creature-list]");
    const filters = document.querySelector("[data-area-filters]");
    const sort = document.querySelector("[data-creature-sort]");
    if (!list || !filters || !sort) return null;
    let activeArea = "すべて";
    filters.innerHTML = ["すべて", ...data.areas].map((area) => `<button type="button" class="filter-chip${area === activeArea ? " is-active" : ""}" data-area="${escapeHtml(area)}" aria-pressed="${area === activeArea}">${escapeHtml(area)}</button>`).join("");
    const areaFor = (creature) => creature.area === "大水槽エリア" || creature.area === "サンゴ礁エリア" ? "大水槽・サンゴ礁" : creature.area;
    const draw = () => {
      const votes = aggregateReports().votes;
      const selected = data.creatures.filter((creature) => activeArea === "すべて" || areaFor(creature) === activeArea);
      selected.sort((a, b) => sort.value === "area"
        ? data.areas.indexOf(areaFor(a)) - data.areas.indexOf(areaFor(b)) || votes[b.id] - votes[a.id]
        : votes[b.id] - votes[a.id]);
      const ranking = [...data.creatures].sort((a, b) => votes[b.id] - votes[a.id]);
      list.innerHTML = selected.map((creature) => {
        const rank = ranking.findIndex((item) => item.id === creature.id) + 1;
        return `<article class="creature-entry${rank === 1 ? " creature-entry--first" : ""}">
          <div class="creature-entry__photo"><img src="img/${creature.image}" alt="${escapeHtml(creature.alt)}" loading="lazy"><span class="rank-badge rank-badge--${rank <= 3 ? rank : "other"}">${String(rank).padStart(2, "0")}<small>RANK</small></span></div>
          <div class="creature-entry__content"><div class="creature-entry__top"><span class="area-tag">${escapeHtml(creature.area)}</span><span class="vote-count"><strong>${votes[creature.id] || 0}</strong>票</span></div>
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
    return draw;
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
    const summary = aggregateReports();
    target.innerHTML = summary.hours.map((item) => {
      const badges = [
        item.hour === summary.peak?.hour ? '<span class="table-badge table-badge--amber">混雑ピーク</span>' : "",
        item.hour === summary.calm?.hour ? '<span class="table-badge">狙い目</span>' : "",
        item.hour === summary.active?.hour ? '<span class="table-badge">活発ピーク</span>' : ""
      ].join("");
      const label = String(item.label || "")
        .replace(/混雑ピーク|一番活発な時間|ゆったり観覧の狙い目/g, "")
        .replace(/^[・、\s]+|[・、\s]+$/g, "");
      return `<tr><th scope="row"><strong>${item.hour}</strong>時台</th>
        <td><span class="report-count">${item.reports}件</span></td>
        <td><div class="metric-cell"><span class="bar-track"><i style="width:${clamp(item.crowd / 5 * 100, 0, 100)}%"></i></span><strong>${item.crowd.toFixed(1)}</strong></div></td>
        <td><div class="metric-cell"><span class="bar-track bar-track--active"><i style="width:${clamp(item.active, 0, 100)}%"></i></span><strong>${item.active}%</strong></div></td>
        <td><div class="metric-cell"><span class="bar-track bar-track--rest"><i style="width:${clamp(item.rest, 0, 100)}%"></i></span><strong>${item.rest}%</strong></div></td>
        <td><span class="time-label">${escapeHtml(label)}</span>${badges}</td></tr>`;
    }).join("");
  }

  function collectNotes() {
    const submitted = orderedSubmissions().map((entry) => ({
      creatureId: entry.creatureId,
      hour: entry.hour,
      text: entry.observation ? `${entry.observation} ${entry.comment}` : entry.comment,
      source: "来館者の投稿"
    }));
    const samples = data.creatures.map((creature) => ({
      creatureId: creature.id, hour: creature.activeHour, text: creature.memo, source: "初期サンプルメモ"
    }));
    return [...submitted, ...samples];
  }

  function renderNotes() {
    const target = document.querySelector("[data-note-list]");
    const hourFilter = document.querySelector("[data-note-hour]");
    const creatureFilter = document.querySelector("[data-note-creature]");
    if (!target || !hourFilter || !creatureFilter) return null;
    fillTimeSelect(hourFilter, true);
    data.creatures.forEach((creature) => creatureFilter.insertAdjacentHTML("beforeend", `<option value="${creature.id}">${escapeHtml(creature.name)}</option>`));
    const draw = () => {
      const notes = collectNotes().filter((note) =>
        (hourFilter.value === "all" || Number(hourFilter.value) === note.hour)
        && (creatureFilter.value === "all" || creatureFilter.value === note.creatureId));
      target.innerHTML = notes.length ? notes.map((note) => {
        const creature = creatureById(note.creatureId);
        return `<article class="note-row"><div class="note-row__meta"><span class="area-tag">${escapeHtml(creature.area)}</span><span>${note.hour}時台</span></div><div><h3>${escapeHtml(creature.name)}</h3><p>${escapeHtml(note.text)}</p></div><small>${escapeHtml(note.source)}</small></article>`;
      }).join("") : '<p class="empty-state">条件に合う観察メモはありません。</p>';
    };
    hourFilter.addEventListener("change", draw);
    creatureFilter.addEventListener("change", draw);
    draw();
    return draw;
  }

  function initReportForm() {
    const form = document.querySelector("[data-report-form]");
    if (!form) return;
    const hourSelect = form.querySelector("[data-report-hour]");
    const creatureSelect = form.querySelector("[data-report-creature]");
    const feedback = form.querySelector("[data-report-feedback]");
    const preview = document.querySelector("[data-report-preview]");
    const submitButton = form.querySelector('[type="submit"]');
    fillTimeSelect(hourSelect, false);
    data.creatures.forEach((creature) => creatureSelect.insertAdjacentHTML("beforeend", `<option value="${creature.id}">${escapeHtml(creature.name)}</option>`));
    let submitting = false;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (submitting || !form.reportValidity()) return;
      const values = new FormData(form);
      const submission = normalizeSubmission({
        hour: values.get("hour"),
        crowd: values.get("crowd"),
        creatureId: values.get("creature"),
        activity: values.get("activity"),
        observation: values.get("observation"),
        comment: values.get("comment"),
        createdAt: new Date().toISOString(),
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      });
      if (!submission || !activityStates.includes(values.get("activity"))) {
        feedback.textContent = "入力内容を確認してください。";
        return;
      }
      submitting = true;
      submitButton.disabled = true;
      feedback.textContent = "";
      if (!reportStore.append(submission)) {
        feedback.textContent = "このブラウザーに保存できませんでした。設定を確認して、もう一度お試しください。";
        submitting = false;
        submitButton.disabled = false;
        return;
      }
      window.dispatchEvent(new Event("pentarc:reports-updated"));
      const updatedHour = aggregateReports().hours.find((item) => item.hour === submission.hour);
      const votes = aggregateReports().votes;
      const creature = creatureById(submission.creatureId);
      feedback.textContent = "投稿をプレビューに反映しました。時間帯レポートとランキングにも表示されます。";
      if (preview) {
        preview.hidden = false;
        preview.innerHTML = `<p class="eyebrow">UPDATED PREVIEW</p><h3>投稿を集計に反映しました</h3>
          <div class="submission-preview__metrics"><p><span>投稿日時</span><strong>${escapeHtml(new Intl.DateTimeFormat("ja-JP", { dateStyle: "short", timeStyle: "short" }).format(new Date(submission.createdAt)))}</strong></p>
          <p><span>${submission.hour}時台の投稿</span><strong>${updatedHour.reports}件</strong></p>
          <p><span>混雑度の目安</span><strong>${updatedHour.crowd.toFixed(1)} / 5</strong></p>
          <p><span>${escapeHtml(creature.name)}の推し票</span><strong>${votes[creature.id]}票</strong></p></div>
          <blockquote>${escapeHtml(submission.comment)}</blockquote>`;
      }
      form.reset();
      submitting = false;
      submitButton.disabled = false;
    });
  }

  function localDateString(date) {
    const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return offsetDate.toISOString().slice(0, 10);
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
    const submitButton = form.querySelector('[type="submit"]');
    const priceTypes = [
      { key: "adult", label: "大人", price: 2400 },
      { key: "student", label: "中高生", price: 1500 },
      { key: "child", label: "幼児", price: 800 }
    ];
    const today = new Date();
    dateInput.min = localDateString(today);
    dateInput.value = dateInput.min;
    slot.innerHTML = data.hours.map((item) => `<option value="${item.hour}">${item.hour}:00〜${item.hour + 1}:00</option>`).join("");
    quantities.innerHTML = priceTypes.map((type) => `<label>${type.label}<span>¥${type.price.toLocaleString("ja-JP")}</span><input type="number" name="${type.key}" min="0" max="10" step="1" value="0" required inputmode="numeric" aria-label="${type.label}の枚数"></label>`).join("");
    const countTickets = () => priceTypes.reduce((sum, type) => sum + Number(form.elements[type.key].value || 0), 0);
    const calculateTotal = () => priceTypes.reduce((sum, type) => sum + type.price * Number(form.elements[type.key].value || 0), 0);
    const updateTotal = () => {
      total.textContent = `¥${calculateTotal().toLocaleString("ja-JP")}`;
    };
    quantities.addEventListener("input", updateTotal);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (dateInput.value < localDateString(new Date())) {
        feedback.textContent = "来館日は今日以降の日付を選択してください。";
        dateInput.setCustomValidity("過去の日付は選択できません。");
        dateInput.reportValidity();
        return;
      }
      dateInput.setCustomValidity("");
      if (countTickets() < 1) {
        feedback.textContent = "チケットの枚数を1枚以上選択してください。";
        return;
      }
      feedback.textContent = "";
      const selectedDate = new Date(`${dateInput.value}T00:00:00`);
      const dateLabel = new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(selectedDate);
      const selectedSlot = slot.options[slot.selectedIndex].textContent;
      const amount = calculateTotal();
      const ticketCount = countTickets();
      preview.hidden = false;
      preview.innerHTML = `<div class="booking-preview__heading"><p class="eyebrow">CONFIRMATION PREVIEW</p><h3>シミュレーション内容をご確認ください</h3></div>
        <p><span>来館日</span><strong>${escapeHtml(dateLabel)}</strong></p><p><span>時間帯</span><strong>${escapeHtml(selectedSlot)}</strong></p>
        ${priceTypes.filter((type) => Number(form.elements[type.key].value) > 0).map((type) => `<p><span>${type.label} ${Number(form.elements[type.key].value)}枚</span><strong>¥${(type.price * Number(form.elements[type.key].value)).toLocaleString("ja-JP")}</strong></p>`).join("")}
        <p><span>合計 ${ticketCount}名</span><strong>¥${amount.toLocaleString("ja-JP")}</strong></p>
        <div class="booking-preview__actions"><button type="button" class="button button--navy" data-booking-confirm>プレビューを完了する</button><button type="button" class="text-link" data-booking-edit>内容を変更する</button></div>`;
      preview.scrollIntoView({ behavior: "smooth", block: "nearest" });
      preview.querySelector("[data-booking-edit]").addEventListener("click", () => { preview.hidden = true; });
      preview.querySelector("[data-booking-confirm]").addEventListener("click", (confirmEvent) => {
        const confirmButton = confirmEvent.currentTarget;
        confirmButton.disabled = true;
        submitButton.disabled = true;
        const code = `PMW-${Date.now().toString(36).toUpperCase().slice(-7)}`;
        preview.innerHTML = `<div class="booking-complete"><p class="eyebrow">PREVIEW COMPLETE</p><h3>シミュレーションが完了しました。</h3><p>確認番号</p><strong>${code}</strong><small>この番号はプレビュー用です。実際の予約・チケット発行は行われていません。</small><button type="button" class="text-link" data-booking-reset>別の内容で試す</button></div>`;
        preview.querySelector("[data-booking-reset]").addEventListener("click", () => {
          preview.hidden = true;
          submitButton.disabled = false;
        });
      });
    });
    dateInput.addEventListener("input", () => dateInput.setCustomValidity(""));
    updateTotal();
  }

  mountCommon();
  renderTimeRanges();
  renderKpis();
  renderHomeRanking();
  renderHomeNotes();
  const redrawCatalog = renderCatalog();
  renderTimeline();
  const redrawNotes = renderNotes();
  initReportForm();
  initTicketForm();
  window.addEventListener("pentarc:reports-updated", () => {
    renderKpis();
    renderHomeRanking();
    renderHomeNotes();
    renderTimeline();
    if (redrawCatalog) redrawCatalog();
    if (redrawNotes) redrawNotes();
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== storageKey) return;
    renderKpis();
    renderHomeRanking();
    renderHomeNotes();
    renderTimeline();
    if (redrawCatalog) redrawCatalog();
    if (redrawNotes) redrawNotes();
  });
})();
