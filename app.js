// ====== Config ======
const STORAGE_KEY = "helpdesk_tickets_v1";

// ====== State ======
let tickets = loadTickets();

// ====== Helpers ======
function nowISO() {
  return new Date().toISOString();
}
function formatDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleString("pt-BR");
}

function loadTickets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
function saveTickets() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
}

function nextId() {
  // simples e suficiente p/ 1º semestre
  const max = tickets.reduce((acc, t) => Math.max(acc, t.id), 0);
  return max + 1;
}

function statusLabel(status) {
  switch (status) {
    case "ABERTO": return "Aberto";
    case "EM_ANDAMENTO": return "Em andamento";
    case "FINALIZADO": return "Finalizado";
    default: return status;
  }
}

function statusBadgeClass(status) {
  switch (status) {
    case "ABERTO": return "badge badge--open";
    case "EM_ANDAMENTO": return "badge badge--doing";
    case "FINALIZADO": return "badge badge--done";
    default: return "badge";
  }
}

function priorityRank(p) {
  if (p === "Alta") return 3;
  if (p === "Média") return 2;
  return 1; // Baixa
}

// ====== DOM ======
const form = document.getElementById("ticketForm");
const resetBtn = document.getElementById("resetBtn");
const tbody = document.getElementById("ticketsTbody");
const statusFilter = document.getElementById("statusFilter");
const searchInput = document.getElementById("searchInput");
const statsEl = document.getElementById("stats");
const clearStorageBtn = document.getElementById("clearStorageBtn");

// Modal
const modal = document.getElementById("modal");
const modalBody = document.getElementById("modalBody");
const closeModalBtn = document.getElementById("closeModalBtn");
const modalCancelBtn = document.getElementById("modalCancelBtn");

// ====== Render ======
function renderStats() {
  const open = tickets.filter(t => t.status === "ABERTO").length;
  const doing = tickets.filter(t => t.status === "EM_ANDAMENTO").length;
  const done = tickets.filter(t => t.status === "FINALIZADO").length;
  statsEl.textContent = `Abertos: ${open} | Em andamento: ${doing} | Finalizados: ${done}`;
}

function applyFilters(list) {
  const status = statusFilter.value;
  const q = searchInput.value.trim().toLowerCase();

  let filtered = [...list];

  if (status !== "ALL") {
    filtered = filtered.filter(t => t.status === status);
  }
  if (q) {
    filtered = filtered.filter(t =>
      t.title.toLowerCase().includes(q) ||
      t.requester.toLowerCase().includes(q)
    );
  }

  // exemplo de ordenação: prioridade alta primeiro, depois data
  filtered.sort((a, b) => {
    const pr = priorityRank(b.priority) - priorityRank(a.priority);
    if (pr !== 0) return pr;
    return new Date(b.openedAt) - new Date(a.openedAt);
  });

  return filtered;
}

function renderTable() {
  const list = applyFilters(tickets);

  tbody.innerHTML = "";
  if (list.length === 0) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td colspan="6" class="small">Nenhum chamado encontrado.</td>`;
    tbody.appendChild(tr);
    return;
  }

  for (const t of list) {
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${t.id}</td>
      <td>${escapeHtml(t.title)}</td>
      <td>${escapeHtml(t.priority)}</td>
      <td><span class="${statusBadgeClass(t.status)}">${statusLabel(t.status)}</span></td>
      <td>${formatDate(t.openedAt)}</td>
      <td>
        <div class="actions">
          <button class="iconBtn" data-action="details" data-id="${t.id}">Detalhes</button>
          <button class="iconBtn" data-action="status" data-id="${t.id}">Status</button>
          <button class="iconBtn" data-action="finish" data-id="${t.id}">Finalizar</button>
          <button class="iconBtn btn--danger" data-action="delete" data-id="${t.id}">Excluir</button>
        </div>
      </td>
    `;

    tbody.appendChild(tr);
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderAll() {
  renderStats();
  renderTable();
}

// ====== CRUD ======
function createTicket(data) {
  const ticket = {
    id: nextId(),
    title: data.title,
    description: data.description,
    category: data.category,
    priority: data.priority,
    requester: data.requester,
    status: "ABERTO",
    openedAt: nowISO(),
    closedAt: null,
    notes: ""
  };
  tickets.push(ticket);
  saveTickets();
  renderAll();
}

function updateStatus(id, newStatus) {
  const t = tickets.find(x => x.id === id);
  if (!t) return;

  t.status = newStatus;
  if (newStatus === "FINALIZADO") {
    t.closedAt = nowISO();
  } else {
    t.closedAt = null;
  }
  saveTickets();
  renderAll();
}

function addNote(id, note) {
  const t = tickets.find(x => x.id === id);
  if (!t) return;
  t.notes = note ?? "";
  saveTickets();
}

function removeTicket(id) {
  tickets = tickets.filter(t => t.id !== id);
  saveTickets();
  renderAll();
}

// ====== Modal ======
function openModal(html) {
  modalBody.innerHTML = html;
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
}
function closeModal() {
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  modalBody.innerHTML = "";
}

// ====== Events ======
form.addEventListener("submit", (e) => {
  e.preventDefault();

  const title = document.getElementById("title").value.trim();
  const description = document.getElementById("description").value.trim();
  const category = document.getElementById("category").value;
  const priority = document.getElementById("priority").value;
  const requester = document.getElementById("requester").value.trim();

  if (!title || !description || !category || !priority || !requester) {
    alert("Preencha todos os campos.");
    return;
  }

  createTicket({ title, description, category, priority, requester });
  form.reset();
});

resetBtn.addEventListener("click", () => form.reset());

statusFilter.addEventListener("change", renderTable);
searchInput.addEventListener("input", renderTable);

clearStorageBtn.addEventListener("click", () => {
  const ok = confirm("Isso vai apagar TODOS os chamados. Continuar?");
  if (!ok) return;
  tickets = [];
  saveTickets();
  renderAll();
});

tbody.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const action = btn.dataset.action;
  const id = Number(btn.dataset.id);
  const t = tickets.find(x => x.id === id);
  if (!t) return;

  if (action === "details") {
    openModal(`
      <div class="kv"><div class="kv__k">ID</div><div class="kv__v">${t.id}</div></div>
      <div class="kv"><div class="kv__k">Título</div><div class="kv__v">${escapeHtml(t.title)}</div></div>
      <div class="kv"><div class="kv__k">Descrição</div><div class="kv__v">${escapeHtml(t.description)}</div></div>
      <div class="kv"><div class="kv__k">Categoria</div><div class="kv__v">${escapeHtml(t.category)}</div></div>
      <div class="kv"><div class="kv__k">Prioridade</div><div class="kv__v">${escapeHtml(t.priority)}</div></div>
      <div class="kv"><div class="kv__k">Solicitante</div><div class="kv__v">${escapeHtml(t.requester)}</div></div>
      <div class="kv"><div class="kv__k">Status</div><div class="kv__v">${statusLabel(t.status)}</div></div>
      <div class="kv"><div class="kv__k">Abertura</div><div class="kv__v">${formatDate(t.openedAt)}</div></div>
      <div class="kv"><div class="kv__k">Fechamento</div><div class="kv__v">${formatDate(t.closedAt)}</div></div>

      <div style="margin-top:12px;">
        <div class="small" style="margin-bottom:6px;">Observações do atendimento</div>
        <textarea id="noteBox" rows="4" placeholder="Ex.: Troquei o cabo, testei e voltou.">${escapeHtml(t.notes || "")}</textarea>
        <div style="display:flex; gap:10px; margin-top:10px;">
          <button class="btn btn--primary" id="saveNoteBtn">Salvar observação</button>
        </div>
      </div>
    `);

    // ligar botão salvar observação dentro do modal
    const saveNoteBtn = document.getElementById("saveNoteBtn");
    saveNoteBtn.addEventListener("click", () => {
      const note = document.getElementById("noteBox").value;
      addNote(id, note);
      alert("Observação salva!");
    });

    return;
  }

  if (action === "status") {
    const choice = prompt(
      "Digite o novo status: ABERTO, EM_ANDAMENTO ou FINALIZADO",
      t.status
    );
    if (!choice) return;
    const s = choice.trim().toUpperCase();

    if (!["ABERTO", "EM_ANDAMENTO", "FINALIZADO"].includes(s)) {
      alert("Status inválido.");
      return;
    }
    updateStatus(id, s);
    return;
  }

  if (action === "finish") {
    updateStatus(id, "FINALIZADO");
    return;
  }

  if (action === "delete") {
    const ok = confirm(`Excluir o chamado #${id}?`);
    if (!ok) return;
    removeTicket(id);
  }
});

// Modal close
closeModalBtn.addEventListener("click", closeModal);
modalCancelBtn.addEventListener("click", closeModal);
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});

// ====== Init ======
renderAll();

localStorage.getItem("chamados")