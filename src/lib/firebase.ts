import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore, doc, getDocFromServer } from 'firebase/firestore';

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;

export async function getFirebase() {
  if (app) return { app, auth, db };

  try {
    const response = await fetch('/firebase-applet-config.json');
    if (!response.ok) throw new Error('Firebase config not found');
    const config = await response.json();
    
    if (!getApps().length) {
      app = initializeApp(config);
    } else {
      app = getApps()[0];
    }
    
    auth = getAuth(app);
    
    // Explicitly use the database ID from config if provided
    const databaseId = config.firestoreDatabaseId || '(default)';
    db = getFirestore(app, databaseId);

    return { app, auth, db };
  } catch (error) {
    console.error('Error initializing Firebase:', error);
    throw error;
  }
}

// Fallback for types or quick access if already init
export { auth, db };
