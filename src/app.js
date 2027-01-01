
"use strict";

const STORAGE_KEY = "km-smart-savings-v1";
const GOAL_AMOUNT = 66795;
const CHALLENGE_YEAR = 2027;

const $ = id => document.getElementById(id);

let deposits = [];
let isDark = true;

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getChallengeDay(date = new Date()) {
  if (date.getFullYear() !== CHALLENGE_YEAR) return 0;

  const start = new Date(CHALLENGE_YEAR, 0, 1);
  const current = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  return Math.floor((current - start) / 86400000) + 1;
}

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const data = saved ? JSON.parse(saved) : [];

    deposits = Array.isArray(data)
      ? data.filter(item =>
          item &&
          typeof item.id === "string" &&
          Number.isFinite(item.amount) &&
          item.amount > 0 &&
          typeof item.date === "string"
        )
      : [];
  } catch {
    deposits = [];
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(deposits));
    return true;
  } catch {
    showMessage("Could not save data. Check browser storage.", true);
    return false;
  }
}

function money(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(amount);
}

function showMessage(message, error = false) {
  const element = $("formMessage");
  element.textContent = message;
  element.style.color = error ? "#ff8585" : "#36d6a0";
}

function renderDashboard() {
  const total = deposits.reduce((sum, item) => sum + item.amount, 0);
  const now = new Date();

  const monthly = deposits
    .filter(item => {
      const date = new Date(item.date + "T00:00:00");
      return date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth();
    })
    .reduce((sum, item) => sum + item.amount, 0);

  const percentage = Math.min((total / GOAL_AMOUNT) * 100, 100);
  const remaining = Math.max(GOAL_AMOUNT - total, 0);

  $("totalSavings").textContent = money(total);
  $("monthlySavings").textContent = money(monthly);
  $("depositCount").textContent = deposits.length;
  $("goalAmount").textContent = money(GOAL_AMOUNT);
  $("goalProgress").textContent = percentage.toFixed(1) + "% of your goal";
  $("progressBar").style.width = percentage + "%";
  $("remainingAmount").textContent =
    remaining > 0 ? money(remaining) + " remaining" : "Goal completed!";

  renderChallenge();
  renderHistory();
}

function renderChallenge() {
  const now = new Date();
  const day = getChallengeDay(now);

  const challengeDeposits = deposits.filter(item =>
    item.challengeYear === CHALLENGE_YEAR &&
    Number.isInteger(item.challengeDay) &&
    item.challengeDay >= 1 &&
    item.challengeDay <= 365
  );

  const completedDays = new Set(
    challengeDeposits.map(item => item.challengeDay)
  ).size;

  const percentage = (completedDays / 365) * 100;

  $("challengeDate").textContent =
    now.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });

  $("dailyTarget").textContent = day > 0 ? money(day) : "—";
  $("challengeDay").textContent =
    day > 0 ? `Day ${day} of 365` : "2027 challenge has ended";

  $("challengeProgress").style.width = percentage + "%";
  $("challengeSaved").textContent =
    `${completedDays} of 365 days completed`;

  const button = $("dailySaveButton");
  const message = $("challengeMessage");

  const alreadySaved = day > 0 && challengeDeposits.some(item =>
    item.challengeDay === day
  );

  button.disabled = day === 0 || alreadySaved;

  if (alreadySaved) {
    button.textContent = "Today's Savings Completed ✓";
    message.textContent = "You have already saved today's amount.";
  } else if (day === 0) {
    button.textContent = "Challenge Unavailable";
    message.textContent = "This challenge runs during 2027.";
  } else {
    button.textContent = `Save Today's ${money(day)}`;
    message.textContent = "Complete today's savings target.";
  }
}

function saveDailyChallenge() {
  const day = getChallengeDay();

  if (day === 0) return;

  const alreadySaved = deposits.some(item =>
    item.challengeYear === CHALLENGE_YEAR &&
    item.challengeDay === day
  );

  if (alreadySaved) {
    renderChallenge();
    return;
  }

  const deposit = {
    id: Date.now().toString() + "-" +
      Math.random().toString(36).slice(2, 8),
    amount: day,
    note: `Daily Challenge 2027 - Day ${day}`,
    date: localDateString(),
    challengeYear: CHALLENGE_YEAR,
    challengeDay: day
  };

  deposits.push(deposit);

  if (!saveData()) {
    deposits.pop();
    return;
  }

  renderDashboard();
}

function renderHistory() {
  const container = $("depositHistory");
  container.replaceChildren();

  const sorted = [...deposits].sort((a, b) =>
    b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
  );

  if (sorted.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No deposits yet. Start saving today!";
    container.appendChild(empty);
    return;
  }

  sorted.forEach(item => {
    const row = document.createElement("div");
    row.className = "history-item";

    const details = document.createElement("div");

    const date = document.createElement("small");
    date.textContent = item.date;

    const note = document.createElement("div");
    note.textContent = item.note || "Savings deposit";

    details.append(date, note);

    const right = document.createElement("div");
    right.style.textAlign = "right";

    const amount = document.createElement("strong");
    amount.textContent = "+" + money(item.amount);

    const actions = document.createElement("div");

    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => editDeposit(item.id));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Delete";
    remove.style.marginLeft = "8px";
    remove.addEventListener("click", () => deleteDeposit(item.id));

    actions.append(edit, remove);
    right.append(amount, actions);
    row.append(details, right);
    container.appendChild(row);
  });
}

function addDeposit() {
  const amount = Number($("depositAmount").value);
  const note = $("depositNote").value.trim();

  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
    showMessage("Please enter a valid amount.", true);
    return;
  }

  const deposit = {
    id: Date.now().toString() + "-" +
      Math.random().toString(36).slice(2, 8),
    amount: Math.round(amount * 100) / 100,
    note,
    date: localDateString()
  };

  deposits.push(deposit);

  if (!saveData()) {
    deposits.pop();
    return;
  }

  $("depositAmount").value = "";
  $("depositNote").value = "";

  showMessage("Deposit saved successfully!");
  renderDashboard();
}

function editDeposit(id) {
  const item = deposits.find(entry => entry.id === id);
  if (!item) return;

  const input = prompt("Enter updated amount (₹):", item.amount);
  if (input === null) return;

  const amount = Number(input);

  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
    alert("Please enter a valid amount.");
    return;
  }

  const oldAmount = item.amount;
  item.amount = Math.round(amount * 100) / 100;

  if (!saveData()) {
    item.amount = oldAmount;
    return;
  }

  renderDashboard();
}

function deleteDeposit(id) {
  if (!confirm("Are you sure you want to delete this deposit?")) return;

  const oldDeposits = deposits;
  deposits = deposits.filter(item => item.id !== id);

  if (!saveData()) {
    deposits = oldDeposits;
    return;
  }

  renderDashboard();
}

function toggleTheme() {
  isDark = !isDark;

  document.documentElement.style.setProperty(
    "--bg", isDark ? "#101827" : "#f1f5f9"
  );
  document.documentElement.style.setProperty(
    "--panel", isDark ? "#1a2639" : "#ffffff"
  );
  document.documentElement.style.setProperty(
    "--text", isDark ? "#edf3ff" : "#172033"
  );
  document.documentElement.style.setProperty(
    "--muted", isDark ? "#94a3b8" : "#64748b"
  );

  document.body.style.background = isDark ? "#101827" : "#f1f5f9";
  document.body.style.color = isDark ? "#edf3ff" : "#172033";
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  navigator.serviceWorker.register("./sw.js")
    .then(registration => {
      console.log("Service Worker registered:", registration.scope);
    })
    .catch(error => {
      console.error("Service Worker registration failed:", error);
    });
}

function startApp() {
  loadData();

  $("depositButton").addEventListener("click", addDeposit);
  $("dailySaveButton").addEventListener("click", saveDailyChallenge);
  $("themeToggle").addEventListener("click", toggleTheme);

  renderDashboard();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startApp);
} else {
  startApp();
}

window.addEventListener("load", registerServiceWorker);
