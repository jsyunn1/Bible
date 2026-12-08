(() => {
  "use strict";

  const STORAGE_KEY = "daily_qt_entries_v1";
  const PREFS_KEY = "daily_qt_prefs_v1";
  const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];

  // =========================================
  // State
  // =========================================
  let entries = loadEntries();
  let prefs = loadPrefs();
  let currentDateStr = getTodayDateStr();
  let calendarViewYear = Number(currentDateStr.slice(0, 4));
  let calendarViewMonth = Number(currentDateStr.slice(5, 7)) - 1; // 0-indexed
  let activePassageId = null;
  let isEditingPassage = false;
  let autoSaveTimer = null;
  let toastTimer = null;

  // =========================================
  // DOM Elements
  // =========================================
  const el = {
    // Header & Nav
    btnPrevDay: document.getElementById("btn-prev-day"),
    btnNextDay: document.getElementById("btn-next-day"),
    btnToday: document.getElementById("btn-today"),
    btnDateLabel: document.getElementById("btn-date-label"),
    currentDateText: document.getElementById("current-date-text"),
    datePickerInput: document.getElementById("date-picker-input"),
    printDateLine: document.getElementById("print-date-line"),

    btnCopyHeader: document.getElementById("btn-copy-header"),
    btnCopyFooter: document.getElementById("btn-copy-footer"),
    btnPrint: document.getElementById("btn-print"),
    btnTheme: document.getElementById("btn-theme"),
    iconMoon: document.getElementById("icon-moon"),
    iconSun: document.getElementById("icon-sun"),

    // Mobile Sidebar
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebar-backdrop"),
    btnToggleSidebar: document.getElementById("btn-toggle-sidebar"),
    btnCloseSidebar: document.getElementById("btn-close-sidebar"),

    // Calendar & Stats
    btnCalPrev: document.getElementById("btn-cal-prev"),
    btnCalNext: document.getElementById("btn-cal-next"),
    calMonthLabel: document.getElementById("calendar-month-label"),
    calGrid: document.getElementById("calendar-grid"),
    statStreak: document.getElementById("stat-streak"),
    statMonth: document.getElementById("stat-month"),
    statTotal: document.getElementById("stat-total"),

    // History & Backup
    historySearch: document.getElementById("history-search"),
    historyList: document.getElementById("history-list"),
    btnExportJson: document.getElementById("btn-export-json"),
    btnImportJson: document.getElementById("btn-import-json"),
    inputImportFile: document.getElementById("input-import-file"),

    // Scripture Card
    fieldScriptureRef: document.getElementById("field-scripture-ref"),
    fieldScriptureText: document.getElementById("field-scripture-text"),
    passageReaderView: document.getElementById("passage-reader-view"),
    passageEditorView: document.getElementById("passage-editor-view"),
    passageVerses: document.getElementById("passage-verses"),
    btnFontDec: document.getElementById("btn-font-dec"),
    btnFontInc: document.getElementById("btn-font-inc"),
    btnPassagePicker: document.getElementById("btn-passage-picker"),
    btnToggleEditPassage: document.getElementById("btn-toggle-edit-passage"),
    btnDoneEditPassage: document.getElementById("btn-done-edit-passage"),
    btnLoadTodayDefault: document.getElementById("btn-load-today-default"),
    btnApplySuggestedTopic: document.getElementById("btn-apply-suggested-topic"),

    // 4 Core QT Fields
    qtForm: document.getElementById("qt-form"),
    fieldTopic: document.getElementById("field-topic"),
    fieldSummary: document.getElementById("field-summary"),
    fieldApplication: document.getElementById("field-application"),
    fieldPrayer: document.getElementById("field-prayer"),
    countSummary: document.getElementById("count-summary"),
    countApplication: document.getElementById("count-application"),
    countPrayer: document.getElementById("count-prayer"),

    // Footer Actions
    saveStatus: document.getElementById("save-status"),
    saveStatusText: document.getElementById("save-status-text"),
    btnClearEntry: document.getElementById("btn-clear-entry"),
    btnSave: document.getElementById("btn-save"),

    // Modal
    passageModal: document.getElementById("passage-modal"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    btnCloseModal: document.getElementById("btn-close-modal"),
    passageSearch: document.getElementById("passage-search"),
    passageList: document.getElementById("passage-list"),

    // Toast
    toast: document.getElementById("toast")
  };

  // =========================================
  // Date & Storage Helpers
  // =========================================
  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function toDateStr(dateObj) {
    return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
  }

  function parseDateStr(dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function getTodayDateStr() {
    return toDateStr(new Date());
  }

  function formatKoreanDate(dateStr) {
    const d = parseDateStr(dateStr);
    const weekday = WEEKDAYS_KO[d.getDay()];
    return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${weekday}요일`;
  }

  function formatShortDate(dateStr) {
    const d = parseDateStr(dateStr);
    const weekday = WEEKDAYS_KO[d.getDay()];
    return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} (${weekday})`;
  }

  function formatTimeKo(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return "";
    const hours = d.getHours();
    const ampm = hours < 12 ? "오전" : "오후";
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    return `${ampm} ${h12}:${pad2(d.getMinutes())}`;
  }

  function addDays(dateStr, delta) {
    const d = parseDateStr(dateStr);
    d.setDate(d.getDate() + delta);
    return toDateStr(d);
  }

  function loadEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function persistEntries() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      showToast("브라우저 저장 공간에 기록을 저장하지 못했습니다.");
    }
  }

  function loadPrefs() {
    const defaults = { theme: "light", scriptureFontSize: 1.04 };
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return defaults;
      return { ...defaults, ...JSON.parse(raw) };
    } catch {
      return defaults;
    }
  }

  function persistPrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage error for prefs
    }
  }

  function hasMeaningfulContent(entry) {
    if (!entry) return false;
    return Boolean(
      (entry.topic && entry.topic.trim()) ||
      (entry.summary && entry.summary.trim()) ||
      (entry.application && entry.application.trim()) ||
      (entry.prayer && entry.prayer.trim())
    );
  }

  function getRecommendedPassageForDate(dateStr) {
    if (!Array.isArray(DAILY_PASSAGES) || DAILY_PASSAGES.length === 0) return null;
    const d = parseDateStr(dateStr);
    const index = (d.getDate() - 1) % DAILY_PASSAGES.length;
    return DAILY_PASSAGES[index];
  }

  function findPassageById(id) {
    if (id == null || !Array.isArray(DAILY_PASSAGES)) return null;
    return DAILY_PASSAGES.find((p) => p.id === id) || null;
  }

  // =========================================
  // Theme & Typography Preferences
  // =========================================
  function applyPrefs() {
    const isDark = prefs.theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    el.iconMoon.classList.toggle("hidden", isDark);
    el.iconSun.classList.toggle("hidden", !isDark);
    el.btnTheme.title = isDark ? "낮 묵상 모드로 전환" : "밤 묵상 모드로 전환";

    const clampedSize = Math.max(0.88, Math.min(1.36, Number(prefs.scriptureFontSize) || 1.04));
    prefs.scriptureFontSize = Number(clampedSize.toFixed(2));
    document.documentElement.style.setProperty("--scripture-size", `${prefs.scriptureFontSize}rem`);
  }

  // =========================================
  // Toast Helper
  // =========================================
  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("visible");
    }, 2400);
  }

  // =========================================
  // Auto-grow Textareas & Counters
  // =========================================
  function autoResize(textarea) {
    textarea.style.height = "auto";
    const nextHeight = Math.max(132, textarea.scrollHeight);
    textarea.style.height = `${nextHeight}px`;
  }

  function updateCharCounts() {
    el.countSummary.textContent = `${el.fieldSummary.value.length}자`;
    el.countApplication.textContent = `${el.fieldApplication.value.length}자`;
    el.countPrayer.textContent = `${el.fieldPrayer.value.length}자`;
  }

  // =========================================
  // Render Scripture Card
  // =========================================
  function renderPassageReader() {
    const preset = findPassageById(activePassageId);
    const customText = el.fieldScriptureText.value.trim();

    el.passageVerses.innerHTML = "";

    if (customText) {
      const lines = customText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      lines.forEach((line) => {
        const p = document.createElement("p");
        p.className = "verse-line";
        p.title = "클릭하여 주요내용에 인용하기";
        p.textContent = line;
        p.addEventListener("click", () => quoteVerseToSummary(line));
        el.passageVerses.appendChild(p);
      });
    } else if (preset) {
      preset.verses.forEach((v) => {
        const p = document.createElement("p");
        p.className = "verse-line";
        p.title = "클릭하여 주요내용에 인용하기";

        const num = document.createElement("span");
        num.className = "verse-num";
        num.textContent = v.num;

        p.appendChild(num);
        p.appendChild(document.createTextNode(v.text));
        p.addEventListener("click", () => {
          const refBase = preset.ref.split(":")[0];
          quoteVerseToSummary(`"${v.text}" (${refBase} ${v.num}절)`);
        });
        el.passageVerses.appendChild(p);
      });
    } else {
      const empty = document.createElement("p");
      empty.className = "passage-empty-note";
      empty.textContent = "읽으실 성경 본문이 비어 있습니다. '추천 말씀'을 선택하거나 '직접 입력'을 눌러 본문을 적어보세요.";
      el.passageVerses.appendChild(empty);
    }

    // Show quick suggested-topic button when preset exists and topic is empty
    const showSuggestBtn = Boolean(preset && !el.fieldTopic.value.trim());
    el.btnApplySuggestedTopic.classList.toggle("hidden", !showSuggestBtn);
    if (preset) {
      el.btnApplySuggestedTopic.dataset.suggestedTopic = preset.title;
    }
  }

  function setPassageEditMode(editing) {
    isEditingPassage = editing;
    el.passageEditorView.classList.toggle("hidden", !editing);
    el.passageReaderView.classList.toggle("hidden", editing);
    el.btnToggleEditPassage.textContent = editing ? "읽기 모드" : "직접 입력";

    if (editing) {
      // Pre-fill textarea from preset if currently empty so user can edit easily
      if (!el.fieldScriptureText.value.trim() && activePassageId != null) {
        const preset = findPassageById(activePassageId);
        if (preset) {
          el.fieldScriptureText.value = preset.verses.map((v) => `${v.num} ${v.text}`).join("\n");
        }
      }
      el.fieldScriptureText.focus();
    } else {
      renderPassageReader();
    }
  }

  function quoteVerseToSummary(quoteText) {
    const existing = el.fieldSummary.value;
    const prefix = existing && !existing.endsWith("\n") ? "\n" : "";
    el.fieldSummary.value = `${existing}${prefix}${quoteText}\n`;
    autoResize(el.fieldSummary);
    updateCharCounts();
    scheduleAutoSave();
    showToast("선택한 구절을 '주요내용'에 추가했습니다.");
  }

  // =========================================
  // Load & Save Entry for Current Date
  // =========================================
  function loadDate(dateStr) {
    // Flush any pending auto-save before switching dates
    if (autoSaveTimer) {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = null;
      saveCurrentEntry({ silent: true });
    }

    currentDateStr = dateStr;
    const d = parseDateStr(dateStr);
    calendarViewYear = d.getFullYear();
    calendarViewMonth = d.getMonth();

    const formatted = formatKoreanDate(dateStr);
    el.currentDateText.textContent = formatted;
    el.datePickerInput.value = dateStr;
    el.printDateLine.textContent = formatted;

    const saved = entries[dateStr];
    const defaultPassage = getRecommendedPassageForDate(dateStr);

    if (saved) {
      activePassageId = saved.passageId != null ? saved.passageId : null;
      el.fieldScriptureRef.value = saved.scriptureRef || (defaultPassage ? defaultPassage.ref : "");
      el.fieldScriptureText.value = saved.scriptureText || "";
      el.fieldTopic.value = saved.topic || "";
      el.fieldSummary.value = saved.summary || "";
      el.fieldApplication.value = saved.application || "";
      el.fieldPrayer.value = saved.prayer || "";
      setSaveStatus("saved", `저장됨 · ${formatTimeKo(saved.updatedAt)}`);
    } else {
      activePassageId = defaultPassage ? defaultPassage.id : null;
      el.fieldScriptureRef.value = defaultPassage ? defaultPassage.ref : "";
      el.fieldScriptureText.value = "";
      el.fieldTopic.value = "";
      el.fieldSummary.value = "";
      el.fieldApplication.value = "";
      el.fieldPrayer.value = "";
      setSaveStatus("idle", "오늘의 묵상을 시작해보세요");
    }

    setPassageEditMode(false);
    renderPassageReader();
    updateCharCounts();
    autoResize(el.fieldSummary);
    autoResize(el.fieldApplication);
    autoResize(el.fieldPrayer);

    renderCalendar();
    renderStats();
    renderHistoryList();
  }

  function setSaveStatus(state, text) {
    el.saveStatus.classList.remove("saved", "dirty");
    if (state === "saved") el.saveStatus.classList.add("saved");
    if (state === "dirty") el.saveStatus.classList.add("dirty");
    el.saveStatusText.textContent = text;
  }

  function collectFormEntry() {
    return {
      date: currentDateStr,
      scriptureRef: el.fieldScriptureRef.value.trim(),
      scriptureText: el.fieldScriptureText.value.trim(),
      passageId: el.fieldScriptureText.value.trim() ? null : activePassageId,
      topic: el.fieldTopic.value.trim(),
      summary: el.fieldSummary.value.trim(),
      application: el.fieldApplication.value.trim(),
      prayer: el.fieldPrayer.value.trim(),
      updatedAt: new Date().toISOString()
    };
  }

  function saveCurrentEntry({ silent = false } = {}) {
    const entry = collectFormEntry();
    const hasContent = hasMeaningfulContent(entry);

    if (!hasContent) {
      // If user emptied all 4 fields, remove entry so calendar reflects clean state
      if (entries[currentDateStr]) {
        delete entries[currentDateStr];
        persistEntries();
        renderCalendar();
        renderStats();
        renderHistoryList();
      }
      setSaveStatus("idle", "작성된 묵상 내용이 없습니다");
      if (!silent) {
        showToast("오늘 말씀 주제나 묵상 내용을 입력해 주세요.");
      }
      return;
    }

    entries[currentDateStr] = entry;
    persistEntries();
    setSaveStatus("saved", `자동 저장됨 · ${formatTimeKo(entry.updatedAt)}`);
    renderCalendar();
    renderStats();
    renderHistoryList();

    if (!silent) {
      showToast("오늘의 말씀 묵상이 저장되었습니다.");
    }
  }

  function scheduleAutoSave() {
    setSaveStatus("dirty", "작성 중...");
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => {
      autoSaveTimer = null;
      saveCurrentEntry({ silent: true });
    }, 550);
  }

  // =========================================
  // Calendar & Stats
  // =========================================
  function renderCalendar() {
    const year = calendarViewYear;
    const month = calendarViewMonth;
    const todayStr = getTodayDateStr();

    el.calMonthLabel.textContent = `${year}년 ${month + 1}월`;
    el.calGrid.innerHTML = "";

    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < firstDayOfWeek; i++) {
      const spacer = document.createElement("div");
      spacer.className = "cal-day empty";
      el.calGrid.appendChild(spacer);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${pad2(month + 1)}-${pad2(day)}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day";
      btn.textContent = String(day);
      btn.setAttribute("aria-label", formatKoreanDate(dateStr));

      if (dateStr === todayStr) btn.classList.add("is-today");
      if (dateStr === currentDateStr) btn.classList.add("is-selected");
      if (hasMeaningfulContent(entries[dateStr])) btn.classList.add("has-entry");

      btn.addEventListener("click", () => {
        loadDate(dateStr);
        closeMobileSidebar();
      });

      el.calGrid.appendChild(btn);
    }
  }

  function renderStats() {
    const recordedDates = Object.keys(entries).filter((k) => hasMeaningfulContent(entries[k]));
    const recordedSet = new Set(recordedDates);

    // Total
    el.statTotal.textContent = `${recordedDates.length}편`;

    // Current real month count
    const todayStr = getTodayDateStr();
    const monthPrefix = todayStr.slice(0, 7);
    const monthCount = recordedDates.filter((d) => d.startsWith(monthPrefix)).length;
    el.statMonth.textContent = `${monthCount}일`;

    // Streak: count consecutive days ending today, or ending yesterday if today is not yet written
    let streak = 0;
    let cursor = recordedSet.has(todayStr) ? todayStr : addDays(todayStr, -1);
    while (recordedSet.has(cursor)) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    el.statStreak.textContent = `${streak}일`;
  }

  // =========================================
  // History Archive List
  // =========================================
  function renderHistoryList() {
    const query = el.historySearch.value.trim().toLowerCase();
    const list = Object.values(entries)
      .filter((entry) => hasMeaningfulContent(entry))
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .filter((entry) => {
        if (!query) return true;
        const haystack = [
          entry.date,
          entry.scriptureRef,
          entry.topic,
          entry.summary,
          entry.application,
          entry.prayer
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(query);
      });

    el.historyList.innerHTML = "";

    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "history-empty";
      empty.textContent = query
        ? "검색 결과가 없습니다."
        : "아직 저장된 묵상 기록이 없습니다.\n오늘의 첫 묵상을 남겨보세요.";
      el.historyList.appendChild(empty);
      return;
    }

    list.forEach((entry) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-item";
      if (entry.date === currentDateStr) btn.classList.add("active");

      const top = document.createElement("div");
      top.className = "history-item-top";

      const dateSpan = document.createElement("span");
      dateSpan.textContent = formatShortDate(entry.date);

      const refSpan = document.createElement("span");
      refSpan.className = "history-item-ref";
      refSpan.textContent = entry.scriptureRef || "본문 미지정";

      top.appendChild(dateSpan);
      top.appendChild(refSpan);

      const topicDiv = document.createElement("div");
      topicDiv.className = "history-item-topic";
      topicDiv.textContent = entry.topic || "(주제 없음)";

      const snippetDiv = document.createElement("div");
      snippetDiv.className = "history-item-snippet";
      snippetDiv.textContent = entry.summary || entry.application || entry.prayer || "";

      btn.appendChild(top);
      btn.appendChild(topicDiv);
      if (snippetDiv.textContent) btn.appendChild(snippetDiv);

      btn.addEventListener("click", () => {
        loadDate(entry.date);
        closeMobileSidebar();
      });

      el.historyList.appendChild(btn);
    });
  }

  // =========================================
  // Passage Picker Modal
  // =========================================
  function renderPassageModalList() {
    const q = el.passageSearch.value.trim().toLowerCase();
    const filtered = DAILY_PASSAGES.filter((p) => {
      if (!q) return true;
      const preview = p.verses.map((v) => v.text).join(" ");
      return (
        p.ref.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        preview.toLowerCase().includes(q)
      );
    });

    el.passageList.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "history-empty";
      empty.textContent = "일치하는 추천 말씀이 없습니다.";
      el.passageList.appendChild(empty);
      return;
    }

    filtered.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "passage-option";

      const head = document.createElement("div");
      head.className = "passage-option-head";

      const ref = document.createElement("span");
      ref.className = "passage-option-ref";
      ref.textContent = p.ref;

      const title = document.createElement("span");
      title.className = "passage-option-title";
      title.textContent = p.title;

      head.appendChild(ref);
      head.appendChild(title);

      const preview = document.createElement("div");
      preview.className = "passage-option-preview";
      preview.textContent = p.verses[0]?.text || "";

      btn.appendChild(head);
      btn.appendChild(preview);

      btn.addEventListener("click", () => {
        activePassageId = p.id;
        el.fieldScriptureRef.value = p.ref;
        el.fieldScriptureText.value = "";
        setPassageEditMode(false);
        renderPassageReader();
        if (hasMeaningfulContent(collectFormEntry())) {
          scheduleAutoSave();
        }
        closePassageModal();
        showToast(`${p.ref} 말씀을 불러왔습니다.`);
      });

      el.passageList.appendChild(btn);
    });
  }

  function openPassageModal() {
    el.passageSearch.value = "";
    renderPassageModalList();
    el.passageModal.classList.remove("hidden");
    el.passageSearch.focus();
  }

  function closePassageModal() {
    el.passageModal.classList.add("hidden");
  }

  // =========================================
  // Copy for Sharing & Backup Export/Import
  // =========================================
  function buildShareText() {
    const ref = el.fieldScriptureRef.value.trim() || "(본문 미입력)";
    const topic = el.fieldTopic.value.trim() || "-";
    const summary = el.fieldSummary.value.trim() || "-";
    const application = el.fieldApplication.value.trim() || "-";
    const prayer = el.fieldPrayer.value.trim() || "-";

    return [
      `📖 매일 말씀 묵상 (${formatKoreanDate(currentDateStr)})`,
      `본문: ${ref}`,
      "",
      "[오늘 말씀 주제]",
      topic,
      "",
      "[주요내용]",
      summary,
      "",
      "[나의 적용]",
      application,
      "",
      "[기도하는 내용]",
      prayer
    ].join("\n");
  }

  async function copyShareText() {
    const text = buildShareText();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error("Clipboard API unavailable");
      }
      showToast("나눔 형식으로 클립보드에 복사되었습니다.");
    } catch {
      // Fallback for file:// or restricted environments
      const temp = document.createElement("textarea");
      temp.value = text;
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      document.body.appendChild(temp);
      temp.select();
      try {
        document.execCommand("copy");
        showToast("나눔 형식으로 클립보드에 복사되었습니다.");
      } catch {
        showToast("복사에 실패했습니다. 직접 선택해 복사해 주세요.");
      }
      document.body.removeChild(temp);
    }
  }

  function exportBackupJson() {
    const count = Object.keys(entries).filter((k) => hasMeaningfulContent(entries[k])).length;
    if (count === 0) {
      showToast("내보낼 묵상 기록이 아직 없습니다.");
      return;
    }

    const payload = {
      app: "매일 말씀 묵상",
      version: 1,
      exportedAt: new Date().toISOString(),
      entries
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daily-qt-backup-${getTodayDateStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`총 ${count}편의 묵상 기록을 백업 파일로 저장했습니다.`);
  }

  function importBackupJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = parsed && parsed.entries && typeof parsed.entries === "object"
          ? parsed.entries
          : parsed;

        if (!incoming || typeof incoming !== "object") {
          throw new Error("Invalid format");
        }

        let importedCount = 0;
        Object.entries(incoming).forEach(([dateKey, item]) => {
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && item && typeof item === "object") {
            entries[dateKey] = {
              date: dateKey,
              scriptureRef: String(item.scriptureRef || ""),
              scriptureText: String(item.scriptureText || ""),
              passageId: item.passageId ?? null,
              topic: String(item.topic || ""),
              summary: String(item.summary || ""),
              application: String(item.application || ""),
              prayer: String(item.prayer || ""),
              updatedAt: item.updatedAt || new Date().toISOString()
            };
            importedCount += 1;
          }
        });

        if (importedCount === 0) {
          showToast("가져올 수 있는 유효한 묵상 기록이 없습니다.");
          return;
        }

        persistEntries();
        loadDate(currentDateStr);
        showToast(`${importedCount}편의 묵상 기록을 불러왔습니다.`);
      } catch {
        showToast("백업 파일을 읽지 못했습니다. 올바른 JSON 파일인지 확인해 주세요.");
      }
    };
    reader.readAsText(file, "utf-8");
  }

  // =========================================
  // Mobile Sidebar Controls
  // =========================================
  function openMobileSidebar() {
    el.sidebar.classList.add("open");
    el.sidebarBackdrop.classList.remove("hidden");
  }

  function closeMobileSidebar() {
    el.sidebar.classList.remove("open");
    el.sidebarBackdrop.classList.add("hidden");
  }

  // =========================================
  // Event Listeners
  // =========================================
  function bindEvents() {
    // Date Navigation
    el.btnPrevDay.addEventListener("click", () => loadDate(addDays(currentDateStr, -1)));
    el.btnNextDay.addEventListener("click", () => loadDate(addDays(currentDateStr, 1)));
    el.btnToday.addEventListener("click", () => loadDate(getTodayDateStr()));
    el.btnDateLabel.addEventListener("click", () => {
      if (typeof el.datePickerInput.showPicker === "function") {
        el.datePickerInput.showPicker();
      } else {
        el.datePickerInput.focus();
        el.datePickerInput.click();
      }
    });
    el.datePickerInput.addEventListener("change", () => {
      if (el.datePickerInput.value) {
        loadDate(el.datePickerInput.value);
      }
    });

    // Calendar Navigation
    el.btnCalPrev.addEventListener("click", () => {
      calendarViewMonth -= 1;
      if (calendarViewMonth < 0) {
        calendarViewMonth = 11;
        calendarViewYear -= 1;
      }
      renderCalendar();
    });
    el.btnCalNext.addEventListener("click", () => {
      calendarViewMonth += 1;
      if (calendarViewMonth > 11) {
        calendarViewMonth = 0;
        calendarViewYear += 1;
      }
      renderCalendar();
    });

    // Mobile Sidebar
    el.btnToggleSidebar.addEventListener("click", openMobileSidebar);
    el.btnCloseSidebar.addEventListener("click", closeMobileSidebar);
    el.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    // Header Utilities
    el.btnCopyHeader.addEventListener("click", copyShareText);
    el.btnCopyFooter.addEventListener("click", copyShareText);
    el.btnPrint.addEventListener("click", () => window.print());
    el.btnTheme.addEventListener("click", () => {
      prefs.theme = prefs.theme === "dark" ? "light" : "dark";
      persistPrefs();
      applyPrefs();
    });

    // Scripture Card Controls
    el.btnFontDec.addEventListener("click", () => {
      prefs.scriptureFontSize = (prefs.scriptureFontSize || 1.04) - 0.08;
      persistPrefs();
      applyPrefs();
    });
    el.btnFontInc.addEventListener("click", () => {
      prefs.scriptureFontSize = (prefs.scriptureFontSize || 1.04) + 0.08;
      persistPrefs();
      applyPrefs();
    });
    el.btnPassagePicker.addEventListener("click", openPassageModal);
    el.btnToggleEditPassage.addEventListener("click", () => setPassageEditMode(!isEditingPassage));
    el.btnDoneEditPassage.addEventListener("click", () => setPassageEditMode(false));

    el.btnLoadTodayDefault.addEventListener("click", () => {
      const def = getRecommendedPassageForDate(currentDateStr);
      if (def) {
        activePassageId = def.id;
        el.fieldScriptureRef.value = def.ref;
        el.fieldScriptureText.value = "";
        setPassageEditMode(false);
        renderPassageReader();
        if (hasMeaningfulContent(collectFormEntry())) {
          scheduleAutoSave();
        }
        showToast(`오늘의 추천 말씀(${def.ref})을 불러왔습니다.`);
      }
    });

    el.btnApplySuggestedTopic.addEventListener("click", () => {
      const suggested = el.btnApplySuggestedTopic.dataset.suggestedTopic;
      if (suggested) {
        el.fieldTopic.value = suggested;
        el.btnApplySuggestedTopic.classList.add("hidden");
        scheduleAutoSave();
        el.fieldTopic.focus();
      }
    });

    el.fieldScriptureRef.addEventListener("input", () => {
      if (hasMeaningfulContent(collectFormEntry())) {
        scheduleAutoSave();
      }
    });

    el.fieldScriptureText.addEventListener("input", () => {
      if (el.fieldScriptureText.value.trim()) {
        activePassageId = null;
      }
      if (hasMeaningfulContent(collectFormEntry())) {
        scheduleAutoSave();
      }
    });

    // 4 Core QT Fields Auto-Save & Auto-Resize
    el.fieldTopic.addEventListener("input", () => {
      el.btnApplySuggestedTopic.classList.toggle("hidden", Boolean(el.fieldTopic.value.trim()));
      scheduleAutoSave();
    });

    [el.fieldSummary, el.fieldApplication, el.fieldPrayer].forEach((textarea) => {
      textarea.addEventListener("input", () => {
        autoResize(textarea);
        updateCharCounts();
        scheduleAutoSave();
      });
    });

    // Form Submit & Clear
    el.qtForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (autoSaveTimer) {
        clearTimeout(autoSaveTimer);
        autoSaveTimer = null;
      }
      saveCurrentEntry({ silent: false });
    });

    el.btnClearEntry.addEventListener("click", () => {
      const hasAny =
        el.fieldTopic.value.trim() ||
        el.fieldSummary.value.trim() ||
        el.fieldApplication.value.trim() ||
        el.fieldPrayer.value.trim();

      if (!hasAny) {
        showToast("이미 비어 있습니다.");
        return;
      }

      if (!window.confirm(`${formatKoreanDate(currentDateStr)}의 묵상 기록을 모두 비우시겠습니까?`)) {
        return;
      }

      el.fieldTopic.value = "";
      el.fieldSummary.value = "";
      el.fieldApplication.value = "";
      el.fieldPrayer.value = "";
      autoResize(el.fieldSummary);
      autoResize(el.fieldApplication);
      autoResize(el.fieldPrayer);
      updateCharCounts();

      delete entries[currentDateStr];
      persistEntries();
      setSaveStatus("idle", "기록을 비웠습니다");
      renderPassageReader();
      renderCalendar();
      renderStats();
      renderHistoryList();
      showToast("해당 날짜의 묵상 기록을 비웠습니다.");
    });

    // History Search & Backup
    el.historySearch.addEventListener("input", renderHistoryList);
    el.btnExportJson.addEventListener("click", exportBackupJson);
    el.btnImportJson.addEventListener("click", () => el.inputImportFile.click());
    el.inputImportFile.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      importBackupJson(file);
      el.inputImportFile.value = "";
    });

    // Modal Controls
    el.btnCloseModal.addEventListener("click", closePassageModal);
    el.modalBackdrop.addEventListener("click", closePassageModal);
    el.passageSearch.addEventListener("input", renderPassageModalList);

    // Keyboard Shortcuts
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!el.passageModal.classList.contains("hidden")) {
          closePassageModal();
        }
        closeMobileSidebar();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (autoSaveTimer) {
          clearTimeout(autoSaveTimer);
          autoSaveTimer = null;
        }
        saveCurrentEntry({ silent: false });
      }
    });
  }

  // =========================================
  // Initialize
  // =========================================
  applyPrefs();
  bindEvents();
  loadDate(currentDateStr);
})();
