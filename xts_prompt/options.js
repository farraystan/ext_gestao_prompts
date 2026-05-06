/* PromptVault - options.js completo */
/* Requer storage.js com:
getPrompts(), savePrompts()
getCategories(), saveCategories()
*/

(() => {
  "use strict";

  /* =========================
     Estado
  ========================= */
  let prompts = [];
  let categories = [];
  let editingId = null;

  const state = {
    search: "",
    filterCat: ""
  };

  /* =========================
     Helpers
  ========================= */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  const uid = () =>
    "p_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const esc = (v = "") =>
    v.replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[m]));

  const nowIso = () => new Date().toISOString();

  const formatDate = (iso) => {
    try {
      return new Date(iso).toLocaleDateString("pt-BR");
    } catch {
      return "-";
    }
  };

  const normalizeTags = (txt) =>
    txt
      .split(",")
      .map(v => v.trim())
      .filter(Boolean);

  function toast(msg = "Concluído") {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");

    clearTimeout(el._t);
    el._t = setTimeout(() => {
      el.classList.remove("show");
    }, 2200);
  }

  /* =========================
     Init
  ========================= */
  async function init() {
    await loadAll();
    bindEvents();
    renderAll();
  }

  async function loadAll() {
    prompts = await Storage.getPrompts() || [];
    categories = await Storage.getCategories() || [];

    if (!Array.isArray(categories) || categories.length === 0) {
      categories = ["Geral"];
      await Storage.saveCategories(categories);
    }

    if (!Array.isArray(prompts)) prompts = [];
  }

  async function persist() {
    await Storage.savePrompts(prompts);
    await Storage.saveCategories(categories);
  }

  /* =========================
     Navegação views
  ========================= */
  function switchView(name) {
    $$(".nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.view === name);
    });

    $$(".view").forEach(v => v.classList.remove("active"));
    $("#view-" + name).classList.add("active");
  }

  /* =========================
     Render geral
  ========================= */
  function renderAll() {
    renderStats();
    renderCategoryOptions();
    renderPromptTable();
    renderCategoryList();
  }

  function renderStats() {
    $("#stat-total").textContent = prompts.length;
    $("#stat-favs").textContent = prompts.filter(p => p.favorite).length;
    $("#stat-cats").textContent = categories.length;
    $("#prompt-count").textContent = filteredPrompts().length;
  }

  function renderCategoryOptions() {
    const opts = categories.map(c =>
      `<option value="${esc(c)}">${esc(c)}</option>`
    ).join("");

    $("#f-category").innerHTML = opts || `<option>Geral</option>`;

    $("#opt-filter-cat").innerHTML =
      `<option value="">Todas categorias</option>` + opts;
  }

  function filteredPrompts() {
    return prompts.filter(p => {
      const q = state.search.toLowerCase();

      const searchMatch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        (p.tags || []).join(" ").toLowerCase().includes(q);

      const catMatch =
        !state.filterCat || p.category === state.filterCat;

      return searchMatch && catMatch;
    }).sort((a, b) =>
      new Date(b.updatedAt || b.createdAt) -
      new Date(a.updatedAt || a.createdAt)
    );
  }

  function renderPromptTable() {
    const tbody = $("#prompt-tbody");
    const data = filteredPrompts();

    tbody.innerHTML = "";

    if (!data.length) {
      $("#table-empty").hidden = false;
      return;
    }

    $("#table-empty").hidden = true;

    data.forEach(p => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td class="col-fav">${p.favorite ? "★" : ""}</td>
        <td>${esc(p.title)}</td>
        <td>${esc(p.category)}</td>
        <td>${esc((p.tags || []).join(", "))}</td>
        <td>${formatDate(p.updatedAt || p.createdAt)}</td>
        <td class="col-actions">
          <button class="row-btn" data-copy="${p.id}">Copiar</button>
          <button class="row-btn" data-edit="${p.id}">Editar</button>
          <button class="row-btn danger" data-del="${p.id}">Excluir</button>
        </td>
      `;

      tbody.appendChild(tr);
    });
  }

  function renderCategoryList() {
    const ul = $("#cat-list");

    ul.innerHTML = categories.map(cat => `
      <li class="cat-item">
        <span>${esc(cat)}</span>
        ${
          cat !== "Geral"
            ? `<button class="row-btn danger" data-del-cat="${esc(cat)}">Remover</button>`
            : ""
        }
      </li>
    `).join("");
  }

  /* =========================
     Form Prompt
  ========================= */
  function openForm(edit = null) {
    $("#form-panel").hidden = false;

    if (edit) {
      editingId = edit.id;

      $("#form-title").textContent = "Editar Prompt";
      $("#f-title").value = edit.title || "";
      $("#f-category").value = edit.category || "Geral";
      $("#f-content").value = edit.content || "";
      $("#f-tags").value = (edit.tags || []).join(", ");
      $("#f-favorite").checked = !!edit.favorite;
    } else {
      editingId = null;

      $("#form-title").textContent = "Novo Prompt";
      $("#f-title").value = "";
      $("#f-category").value = categories[0] || "Geral";
      $("#f-content").value = "";
      $("#f-tags").value = "";
      $("#f-favorite").checked = false;
    }

    $("#f-title").focus();
  }

  function closeForm() {
    $("#form-panel").hidden = true;
    editingId = null;
  }

  async function savePromptForm() {
    const title = $("#f-title").value.trim();
    const category = $("#f-category").value;
    const content = $("#f-content").value.trim();
    const tags = normalizeTags($("#f-tags").value);
    const favorite = $("#f-favorite").checked;

    if (!title || !content) {
      toast("Preencha título e conteúdo");
      return;
    }

    if (editingId) {
      const p = prompts.find(x => x.id === editingId);

      if (p) {
        p.title = title;
        p.category = category;
        p.content = content;
        p.tags = tags;
        p.favorite = favorite;
        p.updatedAt = nowIso();
      }
    } else {
      prompts.unshift({
        id: uid(),
        title,
        category,
        content,
        tags,
        favorite,
        createdAt: nowIso(),
        updatedAt: nowIso()
      });
    }

    await persist();
    closeForm();
    renderAll();
    toast("Prompt salvo");
  }

  /* =========================
     Categorias
  ========================= */
  async function addCategory() {
    const val = $("#cat-input").value.trim();

    if (!val) return;

    if (categories.includes(val)) {
      toast("Categoria já existe");
      return;
    }

    categories.push(val);
    $("#cat-input").value = "";

    await persist();
    renderAll();
    toast("Categoria adicionada");
  }

  async function removeCategory(name) {
    if (name === "Geral") return;

    categories = categories.filter(c => c !== name);

    prompts.forEach(p => {
      if (p.category === name) p.category = "Geral";
    });

    await persist();
    renderAll();
    toast("Categoria removida");
  }

  /* =========================
     Ações Prompt
  ========================= */
  async function deletePrompt(id) {
    prompts = prompts.filter(p => p.id !== id);
    await persist();
    renderAll();
    toast("Prompt removido");
  }

  async function copyPrompt(id) {
    const p = prompts.find(x => x.id === id);
    if (!p) return;

    await navigator.clipboard.writeText(p.content);
    toast("Prompt copiado");
  }

  /* =========================
     Import / Export
  ========================= */
  function exportJson() {
    const data = {
      prompts,
      categories,
      exportedAt: nowIso()
    };

    const blob = new Blob(
      [JSON.stringify(data, null, 2)],
      { type: "application/json" }
    );

    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "promptvault-backup.json";
    a.click();

    URL.revokeObjectURL(a.href);

    toast("Backup exportado");
  }
  async function renderShortcutPanel() { const wrap = document.getElementById("shortcut-panel"); if (!wrap) return; const prompts = await Storage.getPrompts(); const cfg = await chrome.storage.local.get(["pv_shortcuts"]); const shortcuts = cfg.pv_shortcuts || {}; wrap.innerHTML = ""; for (let i = 1; i <= 4; i++) { const slot = `slot${i}`; const row = document.createElement("div"); row.className = "shortcut-row"; const label = document.createElement("div"); label.className = "shortcut-label"; label.textContent = `Atalho ${i}`; const key = document.createElement("div"); key.className = "shortcut-key"; key.textContent = `Ctrl + Shift + ${i}`; const select = document.createElement("select"); select.className = "shortcut-select"; const empty = document.createElement("option"); empty.value = ""; empty.textContent = "Nenhum prompt"; select.appendChild(empty); prompts.forEach(p => { const op = document.createElement("option"); op.value = p.id; op.textContent = p.title; if (shortcuts[slot] === p.id) op.selected = true; select.appendChild(op); }); select.addEventListener("change", async () => { shortcuts[slot] = select.value; await chrome.storage.local.set({ pv_shortcuts: shortcuts }); toast("Atalho salvo"); }); row.append(label, key, select); wrap.appendChild(row); } } function toast(msg) { const el = document.getElementById("toast"); if (!el) return; el.textContent = msg; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 1400); } document.addEventListener("DOMContentLoaded", () => { renderShortcutPanel(); });

  async function importJson(file) {
    if (!file) return;

    const txt = await file.text();
    const data = JSON.parse(txt);

    prompts = Array.isArray(data.prompts) ? data.prompts : [];
    categories = Array.isArray(data.categories)
      ? data.categories
      : ["Geral"];

    if (!categories.includes("Geral")) {
      categories.unshift("Geral");
    }

    await persist();
    renderAll();
    toast("Backup importado");
  }

  async function clearAll() {
    prompts = [];
    categories = ["Geral"];

    await persist();
    renderAll();
    toast("Dados limpos");
  }

  /* =========================
     Eventos
  ========================= */
  function bindEvents() {
    /* Views */
    $$(".nav-item").forEach(btn => {
      btn.addEventListener("click", () => {
        switchView(btn.dataset.view);
      });
    });

    /* Busca */
    $("#opt-search").addEventListener("input", e => {
      state.search = e.target.value;
      renderAll();
    });

    $("#opt-filter-cat").addEventListener("change", e => {
      state.filterCat = e.target.value;
      renderAll();
    });

    /* Prompt form */
    $("#btn-new-prompt").onclick = () => openForm();
    $("#btn-cancel-form").onclick = closeForm;
    $("#btn-cancel-form2").onclick = closeForm;
    $("#btn-save-prompt").onclick = savePromptForm;

    /* Tabela delegada */
    $("#prompt-tbody").addEventListener("click", e => {
      const t = e.target;

      if (t.dataset.copy) copyPrompt(t.dataset.copy);

      if (t.dataset.edit) {
        const p = prompts.find(x => x.id === t.dataset.edit);
        if (p) openForm(p);
      }

      if (t.dataset.del) {
        deletePrompt(t.dataset.del);
      }
    });

    /* Categorias */
    $("#btn-add-cat").onclick = addCategory;

    $("#cat-list").addEventListener("click", e => {
      const btn = e.target.closest("[data-del-cat]");
      if (btn) removeCategory(btn.dataset.delCat);
    });

    /* IO */
    $("#btn-export").onclick = exportJson;

    $("#input-import").addEventListener("change", e => {
      importJson(e.target.files[0]);
      e.target.value = "";
    });

    $("#btn-clear-all").onclick = clearAll;

    /* ESC */
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") closeForm();
    });
  }

  init();
})();