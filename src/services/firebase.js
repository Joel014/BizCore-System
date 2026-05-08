import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
    apiKey: "AIzaSyBdN982EPLn-C89-Ph59tWhbj9qaEB9U_A",
    authDomain: "bizcore-saas-prod.firebaseapp.com",
    projectId: "bizcore-saas-prod",
    storageBucket: "bizcore-saas-prod.firebasestorage.app",
    messagingSenderId: "247308204928",
    appId: "1:247308204928:web:eb0aa869bfa7dcb8d49f65"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({ prompt: 'select_account' });

export { app, firebaseConfig };
