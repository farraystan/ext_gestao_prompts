// PromptVault — Storage Layer
// Única camada de persistência via chrome.storage.local

const Storage = (() => {
  const KEYS = { PROMPTS: 'pv_prompts', CATEGORIES: 'pv_categories' };

  // Utilitário interno para leitura genérica
  function _get(key) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => resolve(result[key] ?? null));
    });
  }

  function _set(key, value) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set({ [key]: value }, () => {
        if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
        resolve(true);
      });
    });
  }

  // ── Prompts ──────────────────────────────────────────────────────────────

  async function getPrompts() {
    const data = await _get(KEYS.PROMPTS);
    return data ?? [];
  }

  async function savePrompts(prompts) {
    return _set(KEYS.PROMPTS, prompts);
  }

  async function addPrompt(prompt) {
    const prompts = await getPrompts();
    prompts.unshift(prompt);
    return savePrompts(prompts);
  }

  async function updatePrompt(id, changes) {
    const prompts = await getPrompts();
    const idx = prompts.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    prompts[idx] = { ...prompts[idx], ...changes, updatedAt: new Date().toISOString() };
    await savePrompts(prompts);
    return true;
  }

  async function deletePrompt(id) {
    const prompts = await getPrompts();
    return savePrompts(prompts.filter((p) => p.id !== id));
  }

  // ── Categories ───────────────────────────────────────────────────────────

  async function getCategories() {
    const data = await _get(KEYS.CATEGORIES);
    return data ?? ['Geral'];
  }

  async function saveCategories(categories) {
    return _set(KEYS.CATEGORIES, categories);
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  function createPrompt({ title, content, category = 'Geral', tags = [] }) {
    const now = new Date().toISOString();
    return {
      id: `pv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      content: content.trim(),
      category,
      tags,
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };
  }

  // ── Export / Import ──────────────────────────────────────────────────────

  async function exportAll() {
    const [prompts, categories] = await Promise.all([getPrompts(), getCategories()]);
    return JSON.stringify({ version: 1, prompts, categories, exportedAt: new Date().toISOString() }, null, 2);
  }

  async function importAll(jsonString) {
    const data = JSON.parse(jsonString);
    if (!Array.isArray(data.prompts)) throw new Error('Formato inválido');
    await savePrompts(data.prompts);
    if (Array.isArray(data.categories)) await saveCategories(data.categories);
    return data.prompts.length;
  }

  return { getPrompts, savePrompts, addPrompt, updatePrompt, deletePrompt, getCategories, saveCategories, createPrompt, exportAll, importAll };
})();
window.Storage = Storage;
