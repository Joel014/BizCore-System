import { useState, useEffect } from 'react';
import { db } from '../services/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';

const DEFAULT_CONFIG = {
    supportWhatsApp: '18093453949',
    paymentMethods: [
        {
            id: 'pop1',
            bankName: 'Banco Popular',
            type: 'Cta. Corriente',
            account: '809-775647-1',
            owner: 'BizCore Solutions SRL',
            logo: 'https://www.popularenlinea.com/favicon.ico'
        },
        {
            id: 'bhd1',
            bankName: 'Banco BHD',
            type: 'Cta. Ahorros',
            account: '123-456789-0',
            owner: 'Joel Sanchez',
            logo: 'https://www.bhd.com.do/favicon.ico'
        }
    ]
};

export const useGlobalConfig = () => {
    const [config, setConfig] = useState(DEFAULT_CONFIG);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const docRef = doc(db, 'global_config', 'settings');
        
        const unsubscribe = onSnapshot(docRef, (snapshot) => {
            if (snapshot.exists()) {
                setConfig(snapshot.data());
            } else {
                // Initialize if not exists
                setDoc(docRef, DEFAULT_CONFIG);
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    return { config, loading };
};
