// Offline drafts for the profile wizard and the application flow.
// Stored in IndexedDB so drafts survive reloads, lost connections and closed tabs, and so files
// (Blob/File objects) can be kept without converting them. Falls back to memory when IndexedDB is
// unavailable (old browsers, some private modes, tests).
const DB_NAME = 'yuvatha-drafts'
const STORE = 'drafts'
const memory = new Map()
let databasePromise = null

function openDatabase() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  if (!databasePromise) {
    databasePromise = new Promise((resolve) => {
      let request
      try {
        request = indexedDB.open(DB_NAME, 1)
      } catch {
        resolve(null)
        return
      }
      request.onupgradeneeded = () => request.result.createObjectStore(STORE)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
      request.onblocked = () => resolve(null)
    })
  }
  return databasePromise
}

function run(mode, action) {
  return openDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        if (!database) {
          resolve(undefined)
          return
        }
        const transaction = database.transaction(STORE, mode)
        const request = action(transaction.objectStore(STORE))
        transaction.oncomplete = () => resolve(request?.result)
        transaction.onerror = () => reject(transaction.error)
        transaction.onabort = () => reject(transaction.error)
      }),
  )
}

// Drafts belong to one signed-in student: the key includes their id so a shared phone does not
// show one person's draft to another.
export function draftKey(kind, userId, id = '') {
  return [kind, userId || 'anonymous', id].filter(Boolean).join(':')
}

export async function saveDraft(key, value) {
  const record = { value, savedAt: new Date().toISOString() }
  memory.set(key, record)
  try {
    await run('readwrite', (store) => store.put(record, key))
  } catch {
    // Quota or private-mode errors: the in-memory copy still protects this session.
  }
  return record
}

export async function loadDraft(key) {
  try {
    const stored = await run('readonly', (store) => store.get(key))
    if (stored) return stored
  } catch {
    // Fall through to memory.
  }
  return memory.get(key) || null
}

export async function deleteDraft(key) {
  memory.delete(key)
  try {
    await run('readwrite', (store) => store.delete(key))
  } catch {
    // Nothing more to do; the memory copy is already gone.
  }
}

// Every draft whose key starts with `prefix`, newest first.
export async function listDrafts(prefix) {
  const found = new Map()
  for (const [key, record] of memory) if (key.startsWith(prefix)) found.set(key, record)
  try {
    const database = await openDatabase()
    if (database) {
      await new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE, 'readonly')
        const request = transaction.objectStore(STORE).openCursor()
        request.onsuccess = () => {
          const cursor = request.result
          if (!cursor) return
          if (String(cursor.key).startsWith(prefix)) found.set(String(cursor.key), cursor.value)
          cursor.continue()
        }
        transaction.oncomplete = resolve
        transaction.onerror = () => reject(transaction.error)
      })
    }
  } catch {
    // Return whatever memory holds.
  }
  return [...found]
    .map(([key, record]) => ({ key, ...record }))
    .sort((first, second) => String(second.savedAt).localeCompare(String(first.savedAt)))
}

// Remove every draft, for example when a student signs out on a shared device.
export async function clearDrafts() {
  memory.clear()
  try {
    await run('readwrite', (store) => store.clear())
  } catch {
    // Ignore: there is nothing to clear.
  }
}
