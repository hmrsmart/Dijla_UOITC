const DB_NAME = 'SmartUoitcOfflineQueue';
const STORE_NAME = 'scanQueue';
const DB_VERSION = 1;
let db;

export const initDB = () => {
  return new Promise((resolve, reject) => {
    if (db) return resolve(true);

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('Database error:', event.target.error);
      reject(false);
    };

    request.onsuccess = (event) => {
      db = event.target.result;
      resolve(true);
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });
};

export const queueScanForUpload = (scanData) => {
  return new Promise((resolve, reject) => {
    if (!db) return reject('DB not initialized');
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(scanData);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = (event) => {
      console.error('Error queuing scan:', event.target.error);
      reject('Error queuing scan');
    };
  });
};

export const getQueuedScans = () => {
  return new Promise((resolve, reject) => {
    if (!db) return reject('DB not initialized');
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = (event) => {
      console.error('Error getting queued scans:', event.target.error);
      reject('Error getting queued scans');
    };
  });
};

export const deleteQueuedScan = (id) => {
  return new Promise((resolve, reject) => {
    if (!db) return reject('DB not initialized');
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => {
      resolve(true);
    };

    request.onerror = (event) => {
      console.error('Error deleting queued scan:', event.target.error);
      reject('Error deleting queued scan');
    };
  });
};