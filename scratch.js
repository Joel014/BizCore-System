import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyBdN982EPLn-C89-Ph59tWhbj9qaEB9U_A",
    authDomain: "bizcore-saas-prod.firebaseapp.com",
    projectId: "bizcore-saas-prod",
    storageBucket: "bizcore-saas-prod.firebasestorage.app",
    messagingSenderId: "247308204928",
    appId: "1:247308204928:web:eb0aa869bfa7dcb8d49f65"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkProduccion() {
    const q = collection(db, "produccion");
    const snapshot = await getDocs(q);
    const docs = snapshot.docs.map(d => d.data());
    console.log(`Total produccion records: ${docs.length}`);
    const withoutBusinessId = docs.filter(d => !d.businessId);
    console.log(`Records without businessId: ${withoutBusinessId.length}`);
    
    // Check if any exist for joel's business (assuming he's using it)
    const distinctBusinesses = new Set(docs.map(d => d.businessId).filter(Boolean));
    console.log(`Distinct businessIds:`, Array.from(distinctBusinesses));
}

checkProduccion().catch(console.error).finally(() => process.exit(0));
