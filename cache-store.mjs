import { manageExternalCache } from "./cache-directory.mjs";

function openStore(name, store) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store, { keyPath: "key" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("无法打开缓存"));
  });
}

export const openReaderStateDb = () => openStore("researchlens-reader-state", "sessions");
export const openPdfCache = () => openStore("researchlens-pdf-cache", "pdfs");

// Resolve on commit, so a late transaction abort cannot look like a successful
// deletion. Visit one record at a time instead of loading every PDF into RAM.
async function useStore(open, name, mode, operation) {
  const db = await open();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(name, mode);
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error("缓存操作已中止"));
      operation(tx.objectStore(name));
    });
  } finally { db.close(); }
}

export async function pruneTemporaryPdfs(now = Date.now()) {
  const cutoff = now - 60 * 60 * 1000;
  await useStore(openPdfCache, "pdfs", "readwrite", store => {
    store.openCursor().onsuccess = event => {
      const cursor = event.target.result;
      if (!cursor) return;
      if ((cursor.value.createdAt || 0) < cutoff) cursor.delete();
      cursor.continue();
    };
  });
}

async function manageStore(open, name, remove) {
  const result = { count: 0, bytes: 0 };
  await useStore(open, name, remove ? "readwrite" : "readonly", store => {
    if (remove) {
      store.count().onsuccess = event => { result.count = event.target.result; };
      store.clear();
      return;
    }
    store.openCursor().onsuccess = event => {
      const cursor = event.target.result;
      if (!cursor) return;
      const record = cursor.value;
      result.count++;
      result.bytes += name === "pdfs" ? record.data?.byteLength || record.data?.size || 0
        : new Blob([JSON.stringify(record)]).size;
      cursor.continue();
    };
  });
  return result;
}

async function manageCaches(remove) {
  const operations = [
    ["文献记录", manageStore(openReaderStateDb, "sessions", remove)],
    ["临时 PDF", manageStore(openPdfCache, "pdfs", remove)],
    ["目录副本", manageExternalCache(remove)]
  ];
  return Promise.all(operations.map(async ([label, operation]) => {
    try { return { label, ...await operation }; }
    catch (error) { return { label, error: error.message || "操作失败" }; }
  }));
}

export const getCacheUsage = () => manageCaches(false);
export const withCacheLock = operation => navigator.locks.request("researchlens-cache", operation);

// A reader that was already open when the user cleared all caches must not
// recreate the session from memory on scroll, pagehide, or batch completion.
export async function cacheGeneration() {
  return (await chrome.storage.local.get({ cacheGeneration: "" })).cacheGeneration;
}

export function clearAllCaches() {
  return withCacheLock(async () => {
    await chrome.storage.local.set({ cacheGeneration: crypto.randomUUID() });
    return manageCaches(true);
  });
}
