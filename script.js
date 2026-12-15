(() => {
  "use strict";

  const STORAGE_KEY = "welltrackFinalProjectData";
  const WATER_GOAL = 2000;
  const EXERCISE_GOAL = 30;

  const defaultData = {
    water: [],
    exercise: [],
    reminders: [],
    sleep: null,
    profile: { name: "", age: "" }
  };

  let data = loadData();

  function loadData() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || typeof saved !== "object") return structuredClone(defaultData);
      return {
        water: Array.isArray(saved.water) ? saved.water : [],
        exercise: Array.isArray(saved.exercise) ? saved.exercise : [],
        reminders: Array.isArray(saved.reminders) ? saved.reminders : [],
        sleep: saved.sleep || null,
        profile: { ...defaultData.profile, ...(saved.profile || {}) }
      };
    } catch (error) {
      console.warn("Unable to read saved WellTrack data:", error);
      return structuredClone(defaultData);
    }
  }

  function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    renderAll();
  }

  function todayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function todayRecords(items) {
    return items.filter(item => item.date === todayKey());
  }

  function safeText(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function showToast(message) {
    const toastElement = document.getElementById("appToast");
    document.getElementById("toastMessage").textContent = message;
    if (window.bootstrap && toastElement) {
      bootstrap.Toast.getOrCreateInstance(toastElement, { delay: 2600 }).show();
    } else {
      alert(message);
    }
  }

  function makeId() {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function renderList(elementId, items, formatter, emptyMessage) {
    const list = document.getElementById(elementId);
    if (!items.length) {
      list.innerHTML = `<li class="empty-state">${safeText(emptyMessage)}</li>`;
      return;
    }
    list.innerHTML = items.map(item => `
      <li class="record-item" data-search="${safeText(formatter(item).toLowerCase())}">
        <div>${formatter(item)}</div>
        <button type="button" class="btn btn-sm btn-outline-danger delete-record" data-list="${elementId}" data-id="${safeText(item.id)}" aria-label="Delete record">Delete</button>
      </li>`).join("");
  }

  function renderAll() {
    const waterToday = todayRecords(data.water);
    const exerciseToday = todayRecords(data.exercise);
    const waterTotal = waterToday.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const exerciseTotal = exerciseToday.reduce((sum, item) => sum + Number(item.minutes || 0), 0);
    const waterPct = Math.min(100, Math.round((waterTotal / WATER_GOAL) * 100));
    const exercisePct = Math.min(100, Math.round((exerciseTotal / EXERCISE_GOAL) * 100));
    const overallPct = Math.round((waterPct + exercisePct) / 2);

    document.getElementById("waterSummary").textContent = `${waterTotal.toLocaleString()} ml`;
    document.getElementById("exerciseSummary").textContent = `${exerciseTotal} min`;
    document.getElementById("sleepSummary").textContent = data.sleep ? `${data.sleep.duration.toFixed(1)} hrs` : "Not recorded";
    document.getElementById("progressSummary").textContent = `${overallPct}%`;
    document.getElementById("waterProgress").textContent = `${waterTotal.toLocaleString()} / ${WATER_GOAL.toLocaleString()} ml`;
    document.getElementById("waterPercent").textContent = `${waterPct}%`;
    document.getElementById("waterBar").style.width = `${waterPct}%`;
    document.getElementById("waterBar").setAttribute("aria-valuenow", waterPct);
    document.getElementById("waterGoalBar").style.width = `${waterPct}%`;
    document.getElementById("exerciseGoalBar").style.width = `${exercisePct}%`;
    document.getElementById("waterGoalStatus").textContent = `${waterPct}%`;
    document.getElementById("exerciseGoalStatus").textContent = `${exercisePct}%`;
    document.getElementById("waterGoalText").textContent = `Daily goal: ${WATER_GOAL.toLocaleString()} ml`;

    renderList("waterList", waterToday, item => `${Number(item.amount).toLocaleString()} ml <span class="record-meta">· ${safeText(item.time)}</span>`, "No water records yet.");
    renderList("exerciseList", exerciseToday, item => `${safeText(item.name)} <span class="record-meta">· ${Number(item.minutes)} min · ${safeText(item.time)}</span>`, "No exercise records yet.");
    renderList("reminderList", data.reminders, item => `${safeText(item.text)} <span class="record-meta">· ${safeText(item.time)}</span>`, "No reminders added yet.");

    if (data.sleep) {
      document.getElementById("sleepResult").textContent = `Latest record: ${data.sleep.start} to ${data.sleep.end} — ${data.sleep.duration.toFixed(1)} hours.`;
    }
    document.getElementById("profileName").value = data.profile.name || "";
    document.getElementById("profileAge").value = data.profile.age || "";
    applySearch();
  }

  function applySearch() {
    const term = ($("#recordSearch").val() || "").trim().toLowerCase();
    $(".record-item").each(function () {
      const text = ($(this).text() + " " + ($(this).attr("data-search") || "")).toLowerCase();
      $(this).toggle(text.includes(term));
    });
  }

  function init() {
    document.getElementById("todayLabel").textContent = new Date().toLocaleDateString(undefined, {
      weekday: "long", year: "numeric", month: "long", day: "numeric"
    });

    $("#recordSearch").on("input", applySearch);

    $("#waterForm").on("submit", function (event) {
      event.preventDefault();
      const amount = Number($("#waterAmount").val());
      if (!Number.isInteger(amount) || amount < 1 || amount > 5000) {
        showToast("Please enter a water amount from 1 to 5,000 ml.");
        return;
      }
      data.water.push({ id: makeId(), amount, date: todayKey(), time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
      saveData();
      this.reset();
      showToast("Water intake saved.");
    });

    $("#exerciseForm").on("submit", function (event) {
      event.preventDefault();
      const name = $("#activityName").val().trim();
      const minutes = Number($("#exerciseMinutes").val());
      if (!name || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
        showToast("Enter an activity and a duration from 1 to 1,440 minutes.");
        return;
      }
      data.exercise.push({ id: makeId(), name, minutes, date: todayKey(), time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
      saveData();
      this.reset();
      showToast("Exercise activity saved.");
    });

    $("#sleepForm").on("submit", function (event) {
      event.preventDefault();
      const start = $("#sleepStart").val();
      const end = $("#sleepEnd").val();
      if (!start || !end || start === end) {
        showToast("Please enter different sleep and wake-up times.");
        return;
      }
      const [startHour, startMinute] = start.split(":").map(Number);
      const [endHour, endMinute] = end.split(":").map(Number);
      let startTotal = startHour * 60 + startMinute;
      let endTotal = endHour * 60 + endMinute;
      if (endTotal < startTotal) endTotal += 24 * 60;
      data.sleep = { start, end, duration: (endTotal - startTotal) / 60, date: todayKey() };
      saveData();
      showToast("Sleep record saved.");
    });

    $("#reminderForm").on("submit", function (event) {
      event.preventDefault();
      const text = $("#reminderText").val().trim();
      const time = $("#reminderTime").val();
      if (!text || !time) {
        showToast("Please enter a reminder and time.");
        return;
      }
      data.reminders.push({ id: makeId(), text, time });
      saveData();
      this.reset();
      showToast("Reminder added.");
    });

    $("#profileForm").on("submit", function (event) {
      event.preventDefault();
      const name = $("#profileName").val().trim();
      const age = $("#profileAge").val();
      if (age && (Number(age) < 1 || Number(age) > 120)) {
        showToast("Please enter a valid age.");
        return;
      }
      data.profile = { name, age };
      saveData();
      document.getElementById("profileMessage").textContent = name ? `Profile saved for ${name}.` : "Profile information saved on this device.";
      showToast("Profile saved.");
    });

    $(document).on("click", ".delete-record", function () {
      const listId = $(this).data("list");
      const id = String($(this).data("id"));
      const key = { waterList: "water", exerciseList: "exercise", reminderList: "reminders" }[listId];
      if (!key) return;
      data[key] = data[key].filter(item => String(item.id) !== id);
      saveData();
      showToast("Record deleted.");
    });

    $("#confirmClearData").on("click", function () {
      localStorage.removeItem(STORAGE_KEY);
      data = structuredClone(defaultData);
      document.getElementById("sleepResult").textContent = "Your latest sleep duration will appear here.";
      document.getElementById("profileMessage").textContent = "Your profile information is stored on this device.";
      renderAll();
      const modal = bootstrap.Modal.getInstance(document.getElementById("clearDataModal"));
      if (modal) modal.hide();
      showToast("All WellTrack data has been cleared.");
    });

    renderAll();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
