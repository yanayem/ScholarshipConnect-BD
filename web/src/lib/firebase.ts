import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, Auth } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDV2ZZJNm0usC2OBE0dM1bjrmL7UurH06M",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "scholarships-bd.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "scholarships-bd",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "scholarships-bd.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "1092212923801",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:1092212923801:android:070c4b1d3fab9411f0c708",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-FX0EV392R7"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

let authInstance: Auth;
try {
  authInstance = getAuth(app);
} catch (e) {
  console.warn("Firebase Auth warning during initialization:", e);
  authInstance = {} as Auth;
}

export const auth = authInstance;
export default app;
