import { initializeApp } from 'firebase/app';
import { getFirestore, setLogLevel } from 'firebase/firestore';
import config from '../firebase-applet-config.json';

// Silence verbose internal Firestore backoff error messages
try {
  setLogLevel('silent');
} catch {}

const app = initializeApp({
  apiKey: config.apiKey,
  authDomain: config.authDomain,
  projectId: config.projectId,
  storageBucket: config.storageBucket,
  messagingSenderId: config.messagingSenderId,
  appId: config.appId,
  measurementId: config.measurementId
});

let dbInstance;
try {
  if (config.firestoreDatabaseId && config.firestoreDatabaseId.trim()) {
    dbInstance = getFirestore(app, config.firestoreDatabaseId.trim());
  } else {
    dbInstance = getFirestore(app);
  }
} catch (e) {
  console.warn('Firestore database init failed, falling back to default:', e);
  dbInstance = getFirestore(app);
}

export const db = dbInstance;
export default app;
