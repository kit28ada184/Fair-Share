const STORAGE_KEY = "fairshare-state-v1";

const CATEGORIES = [
  { id: "food", label: "Food", icon: "🍽️" },
  { id: "travel", label: "Travel", icon: "🚗" },
  { id: "petrol", label: "Petrol", icon: "⛽" },
  { id: "rent", label: "Rent", icon: "🏠" },
  { id: "groceries", label: "Groceries", icon: "🛒" },
  { id: "entertainment", label: "Entertainment", icon: "🎬" },
  { id: "other", label: "Other", icon: "➕" },
];

function categoryIcon(id) {
  const found = CATEGORIES.find((c) => c.id === id);
  return found ? found.icon : "💸";
}

let state = loadState() || { people: [], expenses: [], currentUser: null };
let selectedCategory = null;
let detailsExpanded = false;

// ---------- DOM references ----------
const personForm = document.getElementById("person-form");
const personNameInput = document.getElementById("person-name");
const peopleList = document.getElementById("people-list");
const peopleEmpty = document.getElementById("people-empty");
const whoamiWrap = document.getElementById("whoami-wrap");
const whoamiSelect = document.getElementById("whoami-select");

const expenseForm = document.getElementById("expense-form");
const expenseDesc = document.getElementById("expense-desc");
const expenseAmount = document.getElementById("expense-amount");
const expensePayer = document.getElementById("expense-payer");
const categoryList = document.getElementById("category-list");
const splitCheckboxes = document.getElementById("split-checkboxes");
const expenseEmpty = document.getElementById("expense-empty");

const expenseListEl = document.getElementById("expense-list");
const expenseListEmpty = document.getElementById("expense-list-empty");
const expenseCountEl = document.getElementById("expense-count");
const expenseTotalEl = document.getElementById("expense-total");

const yourBalanceEl = document.getElementById("your-balance");
const viewDetailsBtn = document.getElementById("view-details-btn");

const settleSub = document.getElementById("settle-sub");
const settleBody = document.getElementById("settle-body");

const resetBtn = document.getElementById("reset-btn");

// ---------- Persistence ----------
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// ---------- Helpers ----------
function formatMoney(n) {
  return "₹" + n.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function initials(name) {
  return name.trim().charAt(0).toUpperCase();
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Category picker ----------
function renderCategoryPicker() {
  categoryList.innerHTML = "";
  CATEGORIES.forEach((cat) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "category-pill" + (selectedCategory === cat.id ? " selected" : "");
    pill.innerHTML = `<span aria-hidden="true">${cat.icon}</span> ${cat.label}`;
    pill.addEventListener("click", () => {
      selectedCategory = selectedCategory === cat.id ? null : cat.id;
      renderCategoryPicker();
    });
    categoryList.appendChild(pill);
  });
}

// ---------- Adding a person ----------
personForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = personNameInput.value.trim();
  if (!name) return;
  if (state.people.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    personNameInput.value = "";
    return; // no duplicates
  }
  state.people.push({ name, upiId: "" });
  if (!state.currentUser) state.currentUser = name;
  personNameInput.value = "";
  saveState();
  renderAll();
});

function removePerson(name) {
  state.people = state.people.filter((p) => p.name !== name);
  state.expenses = state.expenses
    .map((ex) => ({ ...ex, splitBetween: ex.splitBetween.filter((n) => n !== name) }))
    .filter((ex) => ex.payer !== name && ex.splitBetween.length > 0);
  if (state.currentUser === name) {
    state.currentUser = state.people.length ? state.people[0].name : null;
  }
  saveState();
  renderAll();
}

function renderPeople() {
  peopleList.innerHTML = "";
  state.people.forEach((p) => {
    const li = document.createElement("li");
    li.className = "chip";
    li.innerHTML = `<span>${escapeHtml(p.name)}</span>`;
    const removeBtn = document.createElement("button");
    removeBtn.setAttribute("aria-label", `Remove ${p.name}`);
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => removePerson(p.name));
    li.appendChild(removeBtn);
    peopleList.appendChild(li);
  });
  peopleEmpty.style.display = state.people.length ? "none" : "block";

  // "You are" selector, only meaningful with 1+ people
  if (state.people.length >= 1) {
    whoamiWrap.style.display = "flex";
    whoamiSelect.innerHTML = "";
    state.people.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.name;
      opt.textContent = p.name;
      if (p.name === state.currentUser) opt.selected = true;
      whoamiSelect.appendChild(opt);
    });
  } else {
    whoamiWrap.style.display = "none";
  }
}

whoamiSelect.addEventListener("change", () => {
  state.currentUser = whoamiSelect.value;
  saveState();
  renderSummary();
});

// ---------- Expense form ----------
function renderExpenseFormOptions() {
  const enoughPeople = state.people.length >= 2;
  expenseForm.style.display = enoughPeople ? "flex" : "none";
  expenseEmpty.style.display = enoughPeople ? "none" : "block";
  if (!enoughPeople) return;

  const currentPayer = expensePayer.value;
  expensePayer.innerHTML = `<option value="" disabled ${currentPayer ? "" : "selected"}>Select who paid</option>`;
  state.people.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.name;
    opt.textContent = p.name;
    if (p.name === currentPayer) opt.selected = true;
    expensePayer.appendChild(opt);
  });

  splitCheckboxes.innerHTML = "";
  state.people.forEach((p) => {
    const label = document.createElement("label");
    label.className = "checkbox-pill";
    label.innerHTML = `<input type="checkbox" value="${escapeHtml(p.name)}" checked /> ${escapeHtml(p.name)}`;
    splitCheckboxes.appendChild(label);
  });
}

expenseForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const description = expenseDesc.value.trim();
  const amount = parseFloat(expenseAmount.value);
  const payer = expensePayer.value;
  const splitBetween = Array.from(
    splitCheckboxes.querySelectorAll("input[type=checkbox]:checked")
  ).map((cb) => cb.value);

  if (!description || !amount || amount <= 0 || !payer || splitBetween.length === 0) return;

  state.expenses.push({
    id: uid(),
    description,
    amount,
    payer,
    category: selectedCategory,
    splitBetween,
  });

  expenseDesc.value = "";
  expenseAmount.value = "";
  selectedCategory = null;
  renderCategoryPicker();
  saveState();
  renderAll();
});

// ---------- Expense summary list ----------
function renderExpenseList() {
  expenseListEl.innerHTML = "";
  expenseListEmpty.style.display = state.expenses.length ? "none" : "block";

  const total = state.expenses.reduce((sum, ex) => sum + ex.amount, 0);
  expenseCountEl.textContent = `${state.expenses.length} ${state.expenses.length === 1 ? "expense" : "expenses"}`;
  expenseTotalEl.textContent = `${formatMoney(total)} total`;

  state.expenses.slice().reverse().forEach((ex) => {
    const li = document.createElement("li");
    li.className = "expense-row";
    const splitNote =
      ex.splitBetween.length === state.people.length
        ? "Split evenly"
        : `Split between ${ex.splitBetween.length}`;
    li.innerHTML = `
      <span class="expense-icon" aria-hidden="true">${categoryIcon(ex.category)}</span>
      <span class="expense-info">
        <span class="expense-desc">${escapeHtml(ex.description)}</span>
        <span class="expense-meta">${escapeHtml(ex.payer)} paid · ${escapeHtml(splitNote)}</span>
      </span>
      <span class="expense-amount">${formatMoney(ex.amount)}</span>
      <span class="expense-chevron" aria-hidden="true">›</span>
    `;
    expenseListEl.appendChild(li);
  });
}

// ---------- Settlement math ----------
function computeSettlement() {
  const balances = {};
  state.people.forEach((p) => (balances[p.name] = 0));

  state.expenses.forEach((ex) => {
    const share = ex.amount / ex.splitBetween.length;
    balances[ex.payer] = (balances[ex.payer] || 0) + ex.amount;
    ex.splitBetween.forEach((person) => {
      balances[person] = (balances[person] || 0) - share;
    });
  });

  const creditors = [];
  const debtors = [];
  Object.entries(balances).forEach(([name, amount]) => {
    const rounded = Math.round(amount * 100) / 100;
    if (rounded > 0.01) creditors.push({ name, amount: rounded });
    else if (rounded < -0.01) debtors.push({ name, amount: -rounded });
  });

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const transactions = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amount = Math.min(debtor.amount, creditor.amount);
    transactions.push({ from: debtor.name, to: creditor.name, amount });
    debtor.amount -= amount;
    creditor.amount -= amount;
    if (debtor.amount < 0.01) i++;
    if (creditor.amount < 0.01) j++;
  }

  return { transactions, balances };
}

function getUpiId(name) {
  const person = state.people.find((p) => p.name === name);
  return person ? person.upiId : "";
}

function setUpiId(name, upiId) {
  const person = state.people.find((p) => p.name === name);
  if (person) person.upiId = upiId;
  saveState();
}

function buildUpiLink(payeeName, amount) {
  const upiId = getUpiId(payeeName);
  if (!upiId) return null;
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: amount.toFixed(2),
    cu: "INR",
  });
  return `upi://pay?${params.toString()}`;
}

// ---------- Balance summary (top card) ----------
function renderSummary() {
  const { balances } = computeSettlement();

  if (!state.currentUser || state.people.length === 0) {
    yourBalanceEl.textContent = "Add people to see this";
    yourBalanceEl.className = "balance-value";
    return;
  }

  const amount = Math.round((balances[state.currentUser] || 0) * 100) / 100;
  if (amount > 0.01) {
    yourBalanceEl.textContent = `You're owed ${formatMoney(amount)}`;
    yourBalanceEl.className = "balance-value owed";
  } else if (amount < -0.01) {
    yourBalanceEl.textContent = `You owe ${formatMoney(-amount)}`;
    yourBalanceEl.className = "balance-value owe";
  } else {
    yourBalanceEl.textContent = "You're settled up";
    yourBalanceEl.className = "balance-value even";
  }
}

viewDetailsBtn.addEventListener("click", () => {
  detailsExpanded = !detailsExpanded;
  renderSettle();
});

// ---------- Settle up card ---------
function renderSettle() {
  const { transactions } = computeSettlement();

  if (state.expenses.length === 0) {
    settleSub.textContent = "Add expenses to see who owes who.";
    settleBody.innerHTML = "";
    return;
  }

  if (transactions.length === 0) {
    settleSub.textContent = "Everyone's even.";
    settleBody.innerHTML = `<div class="settle-focus"><span class="settled-stamp">All settled</span></div>`;
    return;
  }

  settleSub.textContent = transactions.length === 1
    ? "One payment to settle everything."
    : `${transactions.length} payments to settle everything.`;

  // Show the largest transaction big & focused, like the mockup;
  // if there's more than one, list the rest compactly below, or all of them if "View details" is on.
  const shown = detailsExpanded ? transactions : transactions.slice(0, 1);
  const rest = detailsExpanded ? [] : transactions.slice(1);

  settleBody.innerHTML = "";

  shown.forEach((t) => {
    const wrap = document.createElement("div");
    wrap.className = "settle-focus";

    const upiLink = buildUpiLink(t.to, t.amount);
    const upiId = getUpiId(t.to);

    wrap.innerHTML = `
      <div class="avatar-row">
        <span class="avatar"><span class="avatar-circle">${escapeHtml(initials(t.from))}</span> ${escapeHtml(t.from)}</span>
        <span class="avatar-arrow" aria-hidden="true">→</span>
        <span class="avatar"><span class="avatar-circle">${escapeHtml(initials(t.to))}</span> ${escapeHtml(t.to)}</span>
      </div>
      <p class="settle-amount">${formatMoney(t.amount)}</p>
      ${upiLink
        ? `<a class="btn btn-ink btn-full" href="${upiLink}">Pay via UPI</a>`
        : `<button type="button" class="btn btn-ink btn-full" disabled>Pay via UPI</button>`
      }
      <div class="upi-id-row">
        ${upiId
          ? `<span>UPI ID: ${escapeHtml(upiId)}</span><button type="button" class="copy-upi-btn" data-name="${escapeHtml(t.to)}" aria-label="Copy UPI ID">⧉</button>`
          : `<button type="button" class="link-btn add-upi-btn" data-name="${escapeHtml(t.to)}">+ Add ${escapeHtml(t.to)}'s UPI ID</button>`
        }
      </div>
    `;
    settleBody.appendChild(wrap);
  });

  if (rest.length) {
    const listWrap = document.createElement("div");
    listWrap.className = "settle-list-multi";
    rest.forEach((t) => {
      const row = document.createElement("div");
      row.className = "settle-row-compact";
      row.innerHTML = `
        <span>${escapeHtml(t.from)} → ${escapeHtml(t.to)}</span>
        <span>${formatMoney(t.amount)}</span>
      `;
      listWrap.appendChild(row);
    });
    settleBody.appendChild(listWrap);
  }

  // Wire up copy + add-UPI buttons
  settleBody.querySelectorAll(".copy-upi-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const name = btn.dataset.name;
      const upiId = getUpiId(name);
      if (upiId && navigator.clipboard) {
        navigator.clipboard.writeText(upiId);
        btn.textContent = "✓";
        setTimeout(() => (btn.textContent = "⧉"), 1200);
      }
    });
  });

  settleBody.querySelectorAll(".add-upi-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const name = btn.dataset.name;
      const upiId = prompt(`UPI ID for ${name} (e.g. name@bank):`);
      if (upiId && upiId.trim()) {
        setUpiId(name, upiId.trim());
        renderSettle();
      }
    });
  });
}

// ---------- Reset ----------
resetBtn.addEventListener("click", () => {
  if (!state.expenses.length) return;
  if (!confirm("Clear all logged expenses? People stay, but the ledger empties out.")) return;
  state.expenses = [];
  saveState();
  renderAll();
});

// ---------- Init ----------
function renderAll() {
  renderPeople();
  renderExpenseFormOptions();
  renderExpenseList();
  renderSummary();
  renderSettle();
}

renderCategoryPicker();
renderAll();