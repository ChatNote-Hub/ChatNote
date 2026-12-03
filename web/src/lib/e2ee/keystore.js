const DATABASE = "chatnote-e2ee";
const STORE = "identity";
const SELF = "self";

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(mode, action) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export function loadIdentity() {
  return run("readonly", (store) => store.get(SELF)).catch(() => null);
}

export function saveIdentity(identity) {
  return run("readwrite", (store) => store.put(identity, SELF));
}

export function forgetIdentity() {
  return run("readwrite", (store) => store.delete(SELF)).catch(() => undefined);
}
