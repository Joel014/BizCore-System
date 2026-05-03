import React, { useState, useEffect, useMemo } from 'react';
import { db, firebaseConfig } from '../services/firebase';
import { collection, onSnapshot, doc, updateDoc, query, orderBy, setDoc, serverTimestamp, getDocs, deleteDoc, where, writeBatch } from 'firebase/firestore';
import { initializeApp, deleteApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import Swal from 'sweetalert2';
import { useAuth } from '../context/AuthContext';
import { useGlobalConfig } from '../hooks/useGlobalConfig';

const getTimeLeft = (targetDate) => {
    if (!targetDate) return null;
    const diff = targetDate - Date.now();
    if (diff <= 0) return '0 H';
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (days > 0) return `${days}D ${hours}H`;
    return `${hours}H`;
};

const SuperAdmin = () => {
    const { isSuperAdmin, isMasterAdmin, currentUser } = useAuth();
    const { config: globalConfig } = useGlobalConfig();
    const [negocios, setNegocios] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    
    // Global Config Edits
    const [supportPhone, setSupportPhone] = useState('');
    const [paymentMethods, setPaymentMethods] = useState([]);

    const [activeTab, setActiveTab] = useState('todos');
    const [globalSales, setGlobalSales] = useState([]);
    const [showStructure, setShowStructure] = useState(false);

    // Registration Modal State
    const [showRegModal, setShowRegModal] = useState(false);
    const [regName, setRegName] = useState('');
    const [regEmail, setRegEmail] = useState('');
    const [regPhone, setRegPhone] = useState('');
    const [regPass, setRegPass] = useState('');
    const [regPlan, setRegPlan] = useState('basico');
    const [regLoading, setRegLoading] = useState(false);

    useEffect(() => {
        if (!isSuperAdmin) return;

        // 1. Listen for global businesses
        const qNeg = query(collection(db, "negocios"), orderBy("config.businessName", "asc"));
        const unsubscribeNeg = onSnapshot(qNeg, (snapshot) => {
            let list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            
            // Filter: If not master, only show businesses owned by this email
            if (!isMasterAdmin) {
                list = list.filter(n => n.ownerEmail?.toLowerCase() === currentUser?.email?.toLowerCase());
            }
            
            setNegocios(list);
            setLoading(false);
        });

        // 2. Listen for GLOBAL sales (across all businesses)
        const qSales = query(collection(db, "ventas"), orderBy("timestamp", "desc"));
        const unsubscribeSales = onSnapshot(qSales, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ 
                total: parseFloat(doc.data().total) || 0,
                timestamp: doc.data().timestamp?.toMillis ? doc.data().timestamp.toMillis() : (doc.data().timestamp || Date.now())
            }));
            setGlobalSales(list);
        });

        return () => {
            unsubscribeNeg();
            unsubscribeSales();
        };
    }, [isSuperAdmin]);

    useEffect(() => {
        if (globalConfig) {
            setSupportPhone(globalConfig.supportWhatsApp || '');
            setPaymentMethods(globalConfig.paymentMethods || []);
        }
    }, [globalConfig]);

    const handleRegisterBusiness = async (e) => {
        e.preventDefault();
        setRegLoading(true);

        // Sanitize data
        const emailClean = regEmail.trim().toLowerCase();
        const businessId = emailClean.split('@')[0].replace(/[^a-zA-Z0-9]/g, ''); // Generate ID from email

        try {
            // 1. Initialize secondary app to create user without logging out SuperAdmin
            const secondaryApp = initializeApp(firebaseConfig, "secondary");
            const secondaryAuth = getAuth(secondaryApp);
            
            // 2. Create User in Auth
            const userCredential = await createUserWithEmailAndPassword(secondaryAuth, emailClean, regPass);
            const user = userCredential.user;

            // 3. Create Business Document
            await setDoc(doc(db, "negocios", businessId), {
                config: {
                    businessName: regName.trim(),
                    telefonoEmpresa: regPhone.trim(),
                    plan: regPlan,
                    precioLocal: 25,
                    precioCamion: 30,
                    precioDelivery: 35,
                    precioHielo: 0,
                    precioBotellitas: 0,
                    precioBotellitasFardo: 0,
                    precioBotellonNuevo: 0,
                    frecuenciaReinicio: 'diario'
                },
                status: 'trial',
                createdAt: serverTimestamp(),
                trialEndsAt: Date.now() + (14 * 24 * 60 * 60 * 1000), // +14 Days
                ownerEmail: emailClean
            });

            // 4. Create User Metadata Document
            await setDoc(doc(db, "usuarios", emailClean), {
                email: emailClean,
                name: regName.trim(),
                role: 'owner',
                businessId: businessId,
                permissions: ['all'],
                createdAt: serverTimestamp()
            });

            // 5. Cleanup secondary app
            await signOut(secondaryAuth);
            await deleteApp(secondaryApp);

            Swal.fire('¡Éxito!', `Negocio "${regName}" registrado correctamente.`, 'success');
            setShowRegModal(false);
            setRegName(''); setRegEmail(''); setRegPhone(''); setRegPass('');
            
        } catch (error) {
            console.error(error);
            Swal.fire('Error', error.message || 'No se pudo registrar el negocio', 'error');
        } finally {
            setRegLoading(false);
        }
    };

    const stats = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayStart = today.getTime();

        const revenueToday = globalSales
            .filter(v => v.timestamp >= todayStart)
            .reduce((sum, v) => sum + v.total, 0);

        const totalRevenue = globalSales.reduce((sum, v) => sum + v.total, 0);

        const activeBasico = negocios.filter(n => n.config?.plan === 'basico' && n.status === 'active').length;
        const activeEstandar = negocios.filter(n => n.config?.plan === 'estandar' && n.status === 'active').length;
        const activePro = negocios.filter(n => n.config?.plan === 'pro' && n.status === 'active').length;

        const mrrTotal = (activeBasico * 2000) + (activeEstandar * 3500) + (activePro * 6000);

        return {
            total: negocios.length,
            basico: negocios.filter(n => n.config?.plan === 'basico').length,
            estandar: negocios.filter(n => n.config?.plan === 'estandar').length,
            pro: negocios.filter(n => n.config?.plan === 'pro').length,
            trial: negocios.filter(n => n.status === 'trial').length,
            active: negocios.filter(n => (n.status || 'active') === 'active' || n.status === 'trial').length,
            suspended: negocios.filter(n => n.status === 'suspended').length,
            revenueToday,
            totalRevenue,
            mrrTotal
        };
    }, [negocios, globalSales]);

    const filteredNegocios = useMemo(() => {
        let result = negocios.filter(n => {
            const bName = n.config?.businessName || '';
            const searchObj = searchTerm.toLowerCase();
            return bName.toLowerCase().includes(searchObj) || n.id.toLowerCase().includes(searchObj);
        });

        if (activeTab === 'basico') result = result.filter(n => n.config?.plan === 'basico');
        if (activeTab === 'estandar') result = result.filter(n => n.config?.plan === 'estandar');
        if (activeTab === 'pro') result = result.filter(n => n.config?.plan === 'pro');
        if (activeTab === 'trial') result = result.filter(n => n.status === 'trial');
        if (activeTab === 'suspendidos') result = result.filter(n => n.status === 'suspended');
        if (activeTab === 'activos') result = result.filter(n => (n.status || 'active') === 'active' || n.status === 'trial');

        return result;
    }, [negocios, searchTerm, activeTab]);

    const handleTogglePlan = async (negocio) => {
        const currentPlan = negocio.config?.plan || 'basico';
        
        const { value: newPlan } = await Swal.fire({
            title: 'Cambiar Nivel de Suscripción',
            input: 'select',
            inputOptions: {
                'basico': 'Plan Básico (RD$ 2,000)',
                'estandar': 'Plan Estándar (RD$ 3,500)',
                'pro': 'Plan Pro (RD$ 6,000)'
            },
            inputValue: currentPlan,
            showCancelButton: true,
            confirmButtonText: 'Actualizar Plan',
            cancelButtonText: 'Cancelar',
            background: '#1a1d2d',
            color: '#fff',
            confirmButtonColor: '#ff9f43',
            inputValidator: (value) => {
                if (!value) return 'Debes seleccionar un plan';
            }
        });

        if (newPlan && newPlan !== currentPlan) {
            try {
                await updateDoc(doc(db, "negocios", negocio.id), {
                    "config.plan": newPlan
                });
                Swal.fire({ title: 'Actualizado', text: `Plan cambiado a ${newPlan.toUpperCase()}`, icon: 'success', background: '#1a1d2d', color: '#fff' });
            } catch (error) {
                console.error(error);
                Swal.fire('Error', 'No se pudo actualizar el plan', 'error');
            }
        }
    };

    const handleToggleStatus = async (negocio) => {
        const currentStatus = negocio.status || 'active';
        const newStatus = currentStatus === 'active' ? 'suspended' : 'active';

        const result = await Swal.fire({
            title: `${newStatus === 'active' ? 'Renovar' : 'Suspender'} Acceso`,
            text: `¿Seguro que deseas ${newStatus === 'active' ? 'reactivar (Añade +30 Días)' : 'suspender'} el acceso a "${negocio.config?.businessName || negocio.id}"?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: newStatus === 'active' ? '#2ecc71' : '#e74c3c',
            confirmButtonText: `Sí, ${newStatus === 'active' ? 'renovar' : 'suspender'}`,
            cancelButtonText: 'Cancelar',
            background: '#0e2036',
            color: '#fff'
        });

        if (result.isConfirmed) {
            try {
                const updatePayload = { status: newStatus };
                if (newStatus === 'active') {
                    // Inject 30 days of active subscription
                    updatePayload.nextBillingDate = Date.now() + (30 * 24 * 60 * 60 * 1000);
                }

                await updateDoc(doc(db, "negocios", negocio.id), updatePayload);
                Swal.fire({ title: 'Éxito', text: `Negocio ${newStatus === 'active' ? 'renovado (+30 días)' : 'suspendido'}`, icon: 'success', background: '#0e2036', color: '#fff' });
            } catch (error) {
                console.error(error);
                Swal.fire('Error', 'No se pudo actualizar el estado', 'error');
            }
        }
    };

    const handleDeleteBusiness = async (negocio) => {
        const result = await Swal.fire({
            title: '¿ELIMINAR ESTE NEGOCIO?',
            text: `Esta acción es IRREVERSIBLE. Se eliminará el negocio "${negocio.config?.businessName || negocio.id}" y TODOS sus usuarios. Los datos de ventas y clientes quedarán huérfanos.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, ELIMINAR TODO',
            cancelButtonText: 'Cancelar',
            background: '#0e2036',
            color: '#fff'
        });

        if (result.isConfirmed) {
            try {
                Swal.fire({ title: 'Eliminando...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

                // 1. Find and delete linked users (usuarios)
                const qUsers = query(collection(db, "usuarios"), where("businessId", "==", negocio.id));
                const userSnapshot = await getDocs(qUsers);
                const batch = writeBatch(db);
                userSnapshot.forEach((userDoc) => {
                    batch.delete(userDoc.ref);
                });
                await batch.commit();

                // 2. Delete Business Document
                await deleteDoc(doc(db, "negocios", negocio.id));

                Swal.fire({ title: 'Eliminado', text: 'El negocio y sus usuarios han sido eliminados.', icon: 'success', background: '#0e2036', color: '#fff' });
            } catch (error) {
                console.error(error);
                Swal.fire('Error', 'No se pudo eliminar el negocio: ' + error.message, 'error');
            }
        }
    };

    if (!isSuperAdmin) {
        return <div className="p-4 text-center">No tienes permisos para acceder a esta área.</div>;
    }

    // --- MIGRATION TOOL (CROSS-PROJECT) ---
    const handleMigrateData = async () => {
        const { value: formValues } = await Swal.fire({
            title: 'Sincronización Inter-Planetaria 🚀',
            html: `
                <div style="font-size: 13px; color: var(--text-muted); margin-bottom: 20px; line-height: 1.5; text-align: left;">
                    Tus miles de registros están guardados físicamente en el servidor antiguo de "AWA Clásico".
                    <br><br>
                    Esta herramienta abrirá un puente interdimensional entre tu servidor viejo y este nuevo servidor corporativo para transferir todo.
                </div>
                <div style="text-align: left; display: flex; flex-direction: column; gap: 10px;">
                    <div>
                        <label style="font-size: 12px; color: var(--primary); font-weight: bold;">1. ID del Nuevo Negocio (Ej: admin)</label>
                        <input id="swal-bizid" class="prod-modern-input" style="width: 100%; box-sizing: border-box;" placeholder="Ej: admin">
                    </div>
                    <div>
                        <label style="font-size: 12px; color: var(--primary); font-weight: bold;">2. Tu Correo en el Sistema Viejo</label>
                        <input id="swal-email" type="email" class="prod-modern-input" style="width: 100%; box-sizing: border-box;" placeholder="joelrsanchez.14@gmail.com" value="${currentUser?.email || ''}">
                    </div>
                    <div>
                        <label style="font-size: 12px; color: var(--primary); font-weight: bold;">3. Tu Antigua Contraseña</label>
                        <input id="swal-pass" type="password" class="prod-modern-input" style="width: 100%; box-sizing: border-box;" placeholder="••••••••">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Iniciar Sincronización',
            cancelButtonText: 'Cancelar',
            background: 'var(--bg-main)',
            color: 'white',
            customClass: { popup: 'premium-modal' },
            preConfirm: () => {
                const bizId = document.getElementById('swal-bizid').value;
                const email = document.getElementById('swal-email').value;
                const pass = document.getElementById('swal-pass').value;
                if (!bizId || !email || !pass) {
                    Swal.showValidationMessage('Por favor completa todos los campos.');
                    return false;
                }
                return { bizId, email, pass };
            }
        });

        if (!formValues) return;

        Swal.fire({
            title: 'Conectando Servidores...',
            text: 'Abriendo puente de transferencia. Por favor no cierres esta ventana.',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        try {
            const { initializeApp, getApps } = await import('firebase/app');
            const { getAuth, signInWithEmailAndPassword } = await import('firebase/auth');
            const { getFirestore, collection, getDocs, writeBatch } = await import('firebase/firestore');

            const legacyConfig = {
                apiKey: "AIzaSyCojK8pGgNKb9AhUHo50rgYiW769t_ljmk",
                authDomain: "sistemaventasagua.firebaseapp.com",
                projectId: "sistemaventasagua",
                storageBucket: "sistemaventasagua.firebasestorage.app",
                messagingSenderId: "699153205855",
                appId: "1:699153205855:web:33455493ba6e40b4d029ea"
            };

            // Avoid double initialization if someone clicks twice without refreshing
            const apps = getApps();
            let legacyApp = apps.find(a => a.name === "legacyAWA");
            if (!legacyApp) {
                legacyApp = initializeApp(legacyConfig, "legacyAWA");
            }

            const legacyAuth = getAuth(legacyApp);
            const legacyDb = getFirestore(legacyApp);

            Swal.update({ title: 'Autenticando en Servidor Antiguo...' });
            
            // Login to old database to bypass security rules there
            await signInWithEmailAndPassword(legacyAuth, formValues.email, formValues.pass);

            Swal.update({ title: 'Extrayendo miles de registros...' });

            const collectionsToMigrate = ['ventas', 'clientes', 'empleados', 'ruta_dia', 'asistencia_mensual', 'produccion'];
            let totalDocsToUpdate = 0;
            const batchedUpdates = []; // Will hold { collection, docId, data }

            for (const collName of collectionsToMigrate) {
                const querySnapshot = await getDocs(collection(legacyDb, collName));
                querySnapshot.docs.forEach(docSnap => {
                    const data = docSnap.data();
                    data.businessId = formValues.bizId;
                    
                    // Asegurar que abono esté en 0 para evitar que el 'merge: true' 
                    // mantenga abonos de prueba de V2 que no existían en V1.
                    if (collName === 'ventas') {
                        data.abono = 0;
                    }
                    
                    // Target correct collection terminology
                    let targetColl = collName;
                    if (collName === 'ruta_dia') targetColl = 'ruta'; // Map if name changed
                    if (collName === 'asistencia_mensual') targetColl = 'asistencia';

                    batchedUpdates.push({
                        collection: targetColl,
                        docId: docSnap.id,
                        data: data
                    });
                    totalDocsToUpdate++;
                });
            }

            if (totalDocsToUpdate === 0) {
                return Swal.fire('Sin datos', 'La bóveda antigua está vacía o ya migraste todo.', 'info');
            }

            Swal.update({ title: `Inyectando ${totalDocsToUpdate} registros a BizCore v2...` });

            const chunkSize = 500;
            for (let i = 0; i < batchedUpdates.length; i += chunkSize) {
                const chunk = batchedUpdates.slice(i, i + chunkSize);
                const batch = writeBatch(db); // Current v2 Database
                chunk.forEach(item => {
                    const docRef = doc(db, item.collection, item.docId);
                    batch.set(docRef, item.data, { merge: true });
                });
                await batch.commit();
            }

            // Also copy their old 'config' -> 'profile' if it exists to their new User config?
            // Optional: for now, core data is most critical!

            Swal.fire('¡Sincronización Exitosa! 🚀', `Se han teletransportado ${totalDocsToUpdate} registros a la cuenta "${formValues.bizId}" del nuevo sistema.`, 'success');

        } catch (error) {
            console.error(error);
            Swal.fire('Fallo de Conexión', 'Hubo un problema al conectar con el servidor antiguo: ' + error.message, 'error');
        }
    };

    const handleSaveGlobalConfig = async () => {
        try {
            await updateDoc(doc(db, "global_config", "settings"), {
                supportWhatsApp: supportPhone,
                paymentMethods: paymentMethods
            });
            Swal.fire({ title: 'Configuración Guardada', text: 'Los cambios se aplicarán a todos los clientes instantáneamente.', icon: 'success', background: '#0e2036', color: '#fff' });
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo guardar la configuración', 'error');
        }
    };

    const addPaymentMethod = () => {
        const newMethod = {
            id: 'm-' + Date.now(),
            bankName: 'Socio Nuevo',
            type: 'Cta. Ahorros',
            account: '000-000-0',
            owner: 'Nombre Titular',
            logo: 'https://cdn-icons-png.flaticon.com/512/2830/2830284.png'
        };
        setPaymentMethods([...paymentMethods, newMethod]);
    };

    const removePaymentMethod = (id) => {
        setPaymentMethods(paymentMethods.filter(m => m.id !== id));
    };

    const updateMethod = (id, field, value) => {
        setPaymentMethods(paymentMethods.map(m => m.id === id ? { ...m, [field]: value } : m));
    };

    return (
        <div id="view-superadmin" className="view active animate__animated animate__fadeIn" style={{ maxWidth: '1400px', margin: '0 auto', paddingBottom: '100px' }}>
            
            {/* --- HERO HEADER V2 --- */}
            <div className="superadmin-hero-card animate__animated animate__fadeInDown" style={{
                background: 'linear-gradient(135deg, rgba(235, 120, 39, 0.15) 0%, rgba(255, 159, 67, 0.05) 100%)',
                borderRadius: '25px', padding: '20px', marginBottom: '20px', border: '1px solid rgba(255, 159, 67, 0.2)', position: 'relative', overflow: 'hidden'
            }}>
                <div style={{ position: 'absolute', top: '-50px', right: '-50px', width: '200px', height: '200px', background: 'radial-gradient(circle, rgba(255, 159, 67, 0.2) 0%, transparent 70%)', filter: 'blur(40px)' }}></div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'relative', zIndex: 2 }}>
                    
                    {/* Top: Logo & Title */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className={`glow-icon-box ${isMasterAdmin ? 'glow-orange' : 'glow-blue'}`} style={{ width: '50px', height: '50px', flexShrink: 0 }}>
                            <i className={`bi ${isMasterAdmin ? 'bi-shield-shaded' : 'bi-building-fill'}`} style={{ fontSize: '24px' }}></i>
                        </div>
                        <div>
                            <h2 className="premium-title" style={{ margin: 0, fontWeight: '900', color: 'white', fontSize: '22px' }}>
                                {isMasterAdmin ? 'Command Center' : 'Gestión Multi-Planta'}
                            </h2>
                            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '4px' }}>
                                <span className="badge-premium-mini" style={{ padding: '3px 8px', fontSize: '9px' }}>{isMasterAdmin ? 'V 2.1' : 'PRO'}</span>
                                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '12px', fontWeight: '500' }}>
                                    {isMasterAdmin ? 'Master Dashboard' : 'Control Centralizado de Plantas'}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Middle: Financial Stats */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '12px' }}>
                        <div style={{ background: 'linear-gradient(135deg, rgba(0, 193, 182, 0.1) 0%, rgba(0, 193, 182, 0.02) 100%)', borderRadius: '15px', padding: '15px', textAlign: 'center', border: '1px solid rgba(0, 193, 182, 0.3)' }}>
                            <span style={{ fontSize: '10px', color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '5px', fontWeight: '900' }}>MRR (Mensual)</span>
                            <span style={{ color: 'white', fontSize: '22px', fontWeight: '900', letterSpacing: '-0.5px' }}>${stats.mrrTotal.toLocaleString()}</span>
                        </div>
                        <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '15px', padding: '15px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '5px' }}>Ingresos Hoy (Bruto)</span>
                            <span style={{ color: 'var(--primary)', fontSize: '22px', fontWeight: '900', letterSpacing: '-0.5px' }}>${stats.revenueToday.toLocaleString()}</span>
                        </div>
                        <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '15px', padding: '15px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '5px' }}>Ventas Totales (Bruto)</span>
                            <span style={{ color: 'white', fontSize: '22px', fontWeight: '900', letterSpacing: '-0.5px' }}>${stats.totalRevenue.toLocaleString()}</span>
                        </div>
                    </div>
                    
                    {/* Bottom: Segmentation Scroller */}
                    <div className="hide-scrollbar" style={{ 
                        display: 'flex', gap: '15px', overflowX: 'auto', padding: '12px', 
                        background: 'rgba(0,0,0,0.2)', borderRadius: '15px', whiteSpace: 'nowrap', WebkitOverflowScrolling: 'touch'
                    }}>
                        <style>{`.hide-scrollbar::-webkit-scrollbar { display: none; }`}</style>
                        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', paddingRight: '15px', borderRight: '1px solid rgba(255,255,255,0.1)' }}>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 'bold' }}>BÁSICOS</span>
                            <span style={{ fontSize: '18px', color: '#3498db', fontWeight: '900' }}>{stats.basico}</span>
                        </div>
                        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', paddingRight: '15px', borderRight: '1px solid rgba(255,255,255,0.1)' }}>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 'bold' }}>ESTÁNDAR</span>
                            <span style={{ fontSize: '18px', color: '#9b59b6', fontWeight: '900' }}>{stats.estandar}</span>
                        </div>
                        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', paddingRight: '15px', borderRight: '1px solid rgba(255,255,255,0.1)' }}>
                            <span style={{ fontSize: '10px', color: '#f39c12', fontWeight: 'bold' }}>PRO</span>
                            <span style={{ fontSize: '18px', color: '#f39c12', fontWeight: '900' }}>{stats.pro}</span>
                        </div>
                        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', paddingRight: '15px', borderRight: '1px solid rgba(255,255,255,0.1)' }}>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 'bold' }}>TRIAL</span>
                            <span style={{ fontSize: '18px', color: '#e74c3c', fontWeight: '900' }}>{stats.trial}</span>
                        </div>
                        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 'bold' }}>ACTIVOS</span>
                            <span style={{ fontSize: '18px', color: 'white', fontWeight: '900' }}>{stats.active}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* --- SEARCH, TABS & ACTIONS BLOCK --- */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '25px', width: '100%' }}>
                
                {/* 1. Tabs - Horizontal Scroll */}
                <div className="premium-tabs-container hide-scrollbar" style={{ display: 'flex', gap: '8px', overflowX: 'auto', whiteSpace: 'nowrap', WebkitOverflowScrolling: 'touch', paddingBottom: '5px' }}>
                    <button className={`tab-btn ${activeTab === 'todos' ? 'active' : ''}`} style={{ flexShrink: 0 }} onClick={() => setActiveTab('todos')}><i className="bi bi-layers"></i> Todas</button>
                    <button className={`tab-btn ${activeTab === 'activos' ? 'active' : ''}`} style={{ flexShrink: 0 }} onClick={() => setActiveTab('activos')}><i className="bi bi-check-circle-fill"></i> Activas</button>
                    <button className={`tab-btn ${activeTab === 'suspendidos' ? 'active' : ''}`} style={{ flexShrink: 0 }} onClick={() => setActiveTab('suspendidos')}><i className="bi bi-slash-circle"></i> Suspendidas</button>
                    
                    {isMasterAdmin && (
                        <>
                            <button className={`tab-btn ${activeTab === 'basico' ? 'active' : ''}`} style={{ flexShrink: 0 }} onClick={() => setActiveTab('basico')}><i className="bi bi-box"></i> Básicos</button>
                            <button className={`tab-btn ${activeTab === 'estandar' ? 'active' : ''}`} style={{ flexShrink: 0 }} onClick={() => setActiveTab('estandar')}><i className="bi bi-lightning-charge"></i> Estándar</button>
                            <button className={`tab-btn ${activeTab === 'pro' ? 'active' : ''}`} style={{ flexShrink: 0 }} onClick={() => setActiveTab('pro')}><i className="bi bi-gem"></i> Planes PRO</button>
                            <button className={`tab-btn ${activeTab === 'trial' ? 'active' : ''}`} style={{ flexShrink: 0 }} onClick={() => setActiveTab('trial')}><i className="bi bi-hourglass-split"></i> Demos/Pruebas</button>
                            <button className={`tab-btn ${activeTab === 'config' ? 'active' : ''}`} style={{ flexShrink: 0, borderLeft: '1px solid rgba(255,255,255,0.1)', paddingLeft: '15px' }} onClick={() => setActiveTab('config')}><i className="bi bi-gear-fill" style={{ color: 'var(--primary)' }}></i> Ajustes SaaS</button>
                        </>
                    )}
                </div>

                {/* 2. Search Box */}
                <div style={{ position: 'relative', width: '100%' }}>
                    <i className="bi bi-search" style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}></i>
                    <input 
                        type="text" 
                        className="prod-modern-input search-with-icon" 
                        placeholder="Buscar por nombre o ID de negocio..." 
                        style={{ width: '100%', margin: 0, height: '48px', background: 'rgba(255,255,255,0.05)', borderRadius: '15px', border: '1px solid rgba(255,255,255,0.05)', paddingLeft: '45px' }}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                {/* 3. Action Buttons Grid */}
                {isMasterAdmin && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <button 
                            className="btn-saas-action" 
                            style={{ background: showStructure ? 'var(--primary)' : 'rgba(255,255,255,0.05)', height: '48px', borderRadius: '12px', width: '100%', fontSize: '14px' }}
                            onClick={() => setShowStructure(!showStructure)}
                        >
                            <i className={`bi ${showStructure ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                            {showStructure ? 'Ocultar Estructura de Planes' : 'Ver Estructura de Planes'}
                        </button>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', width: '100%' }}>
                            <button 
                                className="btn-saas-action" 
                                style={{ background: 'linear-gradient(135deg, var(--secondary), #0e2036)', color: 'white', height: '48px', borderRadius: '12px', border: 'none', fontWeight: 'bold', fontSize: '13px' }}
                                onClick={handleMigrateData}
                            >
                                <i className="bi bi-box-arrow-in-down"></i> Migrar V1
                            </button>
                            <button 
                                className="btn-saas-action" 
                                style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))', color: 'white', height: '48px', borderRadius: '12px', border: 'none', fontWeight: 'bold', fontSize: '13px' }}
                                onClick={() => setShowRegModal(true)}
                            >
                                <i className="bi bi-plus-circle-fill"></i> Crear Nuevo
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* --- GLOBAL CONFIGURATION VIEW --- */}
            {activeTab === 'config' && (
                <div className="animate__animated animate__fadeIn">
                    <div className="produccion-glass-card no-hover" style={{ padding: '30px', borderRadius: '25px', border: '1px solid rgba(0, 193, 182, 0.3)', marginBottom: '40px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
                            <h3 style={{ color: 'white', margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <i className="bi bi-credit-card-2-back-fill" style={{ color: 'var(--primary)' }}></i>
                                Configuración de Pagos y Soporte
                            </h3>
                            <button className="btn-premium-grad" onClick={handleSaveGlobalConfig} style={{ height: '40px', padding: '0 20px', borderRadius: '10px' }}>
                                <i className="bi bi-cloud-upload-fill"></i> Guardar Todo
                            </button>
                        </div>

                        <div className="saas-config-grid" style={{ 
                            display: 'grid', 
                            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', 
                            gap: '25px' 
                        }}>
                            {/* WhatsApp Support Section */}
                            <div className="saas-config-section" style={{ background: 'rgba(255,255,255,0.02)', padding: '25px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.05)', position: 'relative', overflow: 'hidden' }}>
                                <div style={{ position: 'absolute', top: '-10px', right: '-10px', width: '60px', height: '60px', background: 'radial-gradient(circle, rgba(37, 211, 102, 0.1) 0%, transparent 70%)', filter: 'blur(20px)' }}></div>
                                <label style={{ color: 'var(--text-muted)', fontSize: '11px', textTransform: 'uppercase', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '15px', letterSpacing: '1px' }}>
                                    <i className="bi bi-whatsapp" style={{ color: '#25d366', fontSize: '16px' }}></i>
                                    WhatsApp de Soporte Global
                                </label>
                                <div className="modern-input-group">
                                    <div style={{ position: 'relative' }}>
                                        <span style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: '#25d366', fontWeight: 'bold', fontSize: '14px' }}>+</span>
                                        <input 
                                            type="text" 
                                            className="prod-modern-input"
                                            value={supportPhone} 
                                            onChange={(e) => setSupportPhone(e.target.value)}
                                            placeholder="Ej: 18091234567"
                                            style={{ height: '50px', paddingLeft: '30px', fontSize: '15px', fontWeight: '700', borderRadius: '12px' }}
                                        />
                                    </div>
                                    <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '10px', marginTop: '10px', lineHeight: '1.4' }}>
                                        <i className="bi bi-info-circle" style={{ marginRight: '5px' }}></i>
                                        Este número sincroniza todos los botones de soporte del sistema automáticamente.
                                    </p>
                                </div>
                            </div>
                            
                            {/* Payment Methods Manager */}
                            <div style={{ gridColumn: '1 / -1', marginTop: '10px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', padding: '0 5px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div className="glow-icon-box glow-blue" style={{ width: '30px', height: '30px' }}>
                                            <i className="bi bi-bank" style={{ fontSize: '14px' }}></i>
                                        </div>
                                        <label style={{ color: 'white', fontSize: '13px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Cuentas para Activaciones</label>
                                    </div>
                                    <button className="btn-saas-action" onClick={addPaymentMethod} style={{ fontSize: '11px', height: '34px', padding: '0 15px', borderRadius: '10px', background: 'rgba(0, 193, 182, 0.1)', border: '1px solid rgba(0, 193, 182, 0.2)', color: 'var(--primary)' }}>
                                        <i className="bi bi-plus-lg"></i> Nuevo Banco
                                    </button>
                                </div>

                                <div className="bank-methods-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
                                    {paymentMethods.map(method => (
                                        <div key={method.id} className="bank-method-card animate__animated animate__zoomIn" style={{ 
                                            background: 'rgba(255,255,255,0.03)', padding: '20px', borderRadius: '20px', 
                                            border: '1px solid rgba(255,255,255,0.05)', position: 'relative',
                                            transition: 'transform 0.3s ease, border-color 0.3s ease'
                                        }}>
                                            {/* Bank Card Header */}
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '18px' }}>
                                                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
                                                    <img src={method.logo || 'https://cdn-icons-png.flaticon.com/512/2830/2830284.png'} alt="Bank" style={{ width: '22px', height: '22px', objectFit: 'contain' }} />
                                                </div>
                                                <div style={{ flex: 1 }}>
                                                    <input 
                                                        className="invisible-input"
                                                        style={{ height: '24px', fontSize: '14px', fontWeight: '900', background: 'transparent', color: 'white', width: '100%', padding: '0' }} 
                                                        value={method.bankName} 
                                                        onChange={(e) => updateMethod(method.id, 'bankName', e.target.value)} 
                                                        placeholder="Nombre del Banco"
                                                    />
                                                    <div style={{ fontSize: '10px', color: 'var(--primary)', fontWeight: 'bold', textTransform: 'uppercase', marginTop: '2px' }}>Datos de Transferencia</div>
                                                </div>
                                                <button 
                                                    onClick={() => removePaymentMethod(method.id)}
                                                    className="btn-trash-mini"
                                                    style={{ background: 'rgba(231, 76, 60, 0.1)', color: '#e74c3c', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.3s' }}
                                                >
                                                    <i className="bi bi-trash3-fill"></i>
                                                </button>
                                            </div>
                                            
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                <div style={{ display: 'grid', gridTemplateColumns: '85px 1fr', gap: '10px' }}>
                                                    <div className="mini-labeled-input">
                                                        <label style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '4px', fontWeight: 'bold' }}>Tipo</label>
                                                        <input 
                                                            className="prod-modern-input"
                                                            style={{ height: '36px', fontSize: '11px', background: 'rgba(255,255,255,0.02)', padding: '0 8px' }} 
                                                            value={method.type} 
                                                            onChange={(e) => updateMethod(method.id, 'type', e.target.value)} 
                                                            placeholder="Tipo"
                                                        />
                                                    </div>
                                                    <div className="mini-labeled-input">
                                                        <label style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '4px', fontWeight: 'bold' }}>Número Cuenta</label>
                                                        <input 
                                                            className="prod-modern-input"
                                                            style={{ height: '36px', fontSize: '12px', background: 'rgba(255,255,255,0.02)', fontWeight: 'bold', letterSpacing: '0.5px' }} 
                                                            value={method.account} 
                                                            onChange={(e) => updateMethod(method.id, 'account', e.target.value)} 
                                                            placeholder="000-000000-0"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="mini-labeled-input">
                                                    <label style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '4px', fontWeight: 'bold' }}>Titular Recibe</label>
                                                    <input 
                                                        className="prod-modern-input"
                                                        style={{ height: '36px', fontSize: '11px', background: 'rgba(255,255,255,0.02)' }} 
                                                        value={method.owner} 
                                                        onChange={(e) => updateMethod(method.id, 'owner', e.target.value)} 
                                                        placeholder="Nombre del Titular"
                                                    />
                                                </div>

                                                <div className="mini-labeled-input">
                                                    <label style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '4px', fontWeight: 'bold' }}>Logo Favicon (URL)</label>
                                                    <input 
                                                        className="prod-modern-input"
                                                        style={{ height: '32px', fontSize: '10px', background: 'rgba(0,0,0,0.1)', color: 'rgba(255,255,255,0.4)', padding: '0 10px' }} 
                                                        value={method.logo} 
                                                        onChange={(e) => updateMethod(method.id, 'logo', e.target.value)} 
                                                        placeholder="https://.../favicon.ico"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {showStructure && (
                <div className="animate__animated animate__fadeIn" style={{ marginBottom: '40px' }}>
                    <div className="produccion-glass-card" style={{ padding: '30px', borderRadius: '25px', border: '1px solid rgba(255,159,67,0.3)' }}>
                        <h3 style={{ color: 'white', marginBottom: '25px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <i className="bi bi-grid-3x3-gap-fill" style={{ color: 'var(--primary)' }}></i>
                            Arquitectura de Planes BizCore
                        </h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                            {/* Básico */}
                            <div className="structure-col" style={{ background: 'rgba(255,255,255,0.02)', padding: '20px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.05)' }}>
                                <h4 style={{ color: '#aaa', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Nivel 1: BÁSICO</h4>
                                <div style={{ fontSize: '20px', fontWeight: '800', color: 'white', margin: '10px 0' }}>RD$ 2,000/mes</div>
                                <ul style={{ listStyle: 'none', padding: 0, fontSize: '13px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <li><i className="bi bi-check2" style={{ color: 'var(--primary)' }}></i> Gestión de Clientes</li>
                                    <li><i className="bi bi-check2" style={{ color: 'var(--primary)' }}></i> Control de Pedidos (Planta)</li>
                                    <li><i className="bi bi-check2" style={{ color: 'var(--primary)' }}></i> Ventas en <strong>Camión</strong></li>
                                    <li><i className="bi bi-check2" style={{ color: 'var(--primary)' }}></i> <strong>Historial de Ventas</strong></li>
                                    <li><i className="bi bi-check2" style={{ color: 'var(--primary)' }}></i> Configuración Básica</li>
                                </ul>
                            </div>
                            {/* Estándar */}
                            <div className="structure-col" style={{ background: 'rgba(235, 120, 39, 0.05)', padding: '20px', borderRadius: '20px', border: '1px solid rgba(235, 120, 39, 0.2)' }}>
                                <h4 style={{ color: 'var(--primary)', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Nivel 2: ESTÁNDAR ⚡</h4>
                                <div style={{ fontSize: '20px', fontWeight: '800', color: 'white', margin: '10px 0' }}>RD$ 3,500/mes</div>
                                <ul style={{ listStyle: 'none', padding: 0, fontSize: '13px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <li style={{ color: 'white' }}><i className="bi bi-plus-lg" style={{ color: 'var(--primary)' }}></i> Todo lo del Básico</li>
                                    <li><i className="bi bi-check2" style={{ color: 'var(--primary)' }}></i> <strong>Control de Empleados</strong></li>
                                    <li><i className="bi bi-check2" style={{ color: 'var(--primary)' }}></i> <strong>2 Usuarios (Operadores)</strong></li>
                                    <li><i className="bi bi-check2" style={{ color: 'var(--primary)' }}></i> Asistencia & Nómina</li>
                                    <li><i className="bi bi-check2" style={{ color: 'var(--primary)' }}></i> <strong>Rutas de Delivery</strong></li>
                                    <li><i className="bi bi-check2" style={{ color: 'var(--primary)' }}></i> Gastos Operativos</li>
                                </ul>
                            </div>
                            {/* Pro */}
                            <div className="structure-col" style={{ background: 'linear-gradient(135deg, rgba(235, 120, 39, 0.1), rgba(255, 215, 0, 0.05))', padding: '20px', borderRadius: '20px', border: '1px solid #ffd70044' }}>
                                <h4 style={{ color: '#ffd700', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Nivel 3: PRO 💎</h4>
                                <div style={{ fontSize: '20px', fontWeight: '800', color: 'white', margin: '10px 0' }}>RD$ 6,000/mes</div>
                                <ul style={{ listStyle: 'none', padding: 0, fontSize: '13px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <li style={{ color: 'white' }}><i className="bi bi-stars" style={{ color: '#ffd700' }}></i> Todo lo anterior</li>
                                    <li><i className="bi bi-check2" style={{ color: '#ffd700' }}></i> <strong>5 Usuarios (Operadores)</strong></li>
                                    <li><i className="bi bi-check2" style={{ color: '#ffd700' }}></i> <strong>Reportes Financieros</strong></li>
                                    <li><i className="bi bi-check2" style={{ color: '#ffd700' }}></i> Control de Producción</li>
                                    <li><i className="bi bi-check2" style={{ color: '#ffd700' }}></i> <strong>Inventario & Proveedores</strong></li>
                                    <li><i className="bi bi-check2" style={{ color: '#ffd700' }}></i> Soporte VIP</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Business List */}
            <div className="clientes-main-grid animate__animated animate__fadeInUp">
                {loading ? (
                    <div className="p-4 text-center">Cargando negocios...</div>
                ) : filteredNegocios.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '100px 20px', gridColumn: '1 / -1', opacity: 0.5 }}>
                        <i className="bi bi-inboxes" style={{ fontSize: '50px', marginBottom: '15px', display: 'block' }}></i>
                        <p>No se encontraron negocios en esta categoría</p>
                    </div>
                ) : filteredNegocios.map(n => {
                    const status = n.status || 'active';
                    const plan = n.config?.plan || 'basico';
                    
                    const planIcons = {
                        basico: 'bi-building',
                        estandar: 'bi-truck',
                        pro: 'bi-gem'
                    };

                    const planColors = {
                        basico: 'glow-blue',
                        estandar: 'glow-orange',
                        pro: 'glow-gold'
                    };
                    
                    return (
                        <div key={n.id} className={`produccion-glass-card saas-card ${status === 'suspended' ? 'suspended' : ''} ${plan === 'pro' ? 'pro-gold' : (plan === 'estandar' ? 'estandar-orange' : '')}`} style={{ 
                            padding: '16px', borderRadius: '20px', transition: 'all 0.3s ease', position: 'relative', overflow: 'hidden'
                        }}>
                            {plan === 'pro' && <div className="pro-glow-corner"></div>}
                            
                            {/* Card Header */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', position: 'relative', zIndex: 2 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <div className={`glow-icon-box ${status === 'suspended' ? 'glow-red' : (planColors[plan] || 'glow-blue')}`} style={{ width: '40px', height: '40px' }}>
                                        <i className={`bi ${status === 'suspended' ? 'bi-lock-fill' : (planIcons[plan] || 'bi-building')}`} style={{ fontSize: '18px' }}></i>
                                    </div>
                                    <div>
                                        <h4 style={{ color: 'white', margin: 0, fontSize: '15px', fontWeight: '800' }}>{n.config?.businessName || 'Nuevo Registro'}</h4>
                                        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', margin: 0, fontFamily: 'monospace' }}>ID: {n.id}</p>
                                    </div>
                                </div>
                                <div className={`badge-status ${status}`} style={{ fontSize: '10px', padding: '4px 10px', borderRadius: '10px' }}>
                                    {status.toUpperCase()}
                                </div>
                            </div>

                            {/* Plan & Contact & Timing Data Row */}
                            <div style={{ 
                                background: 'rgba(0,0,0,0.15)', borderRadius: '12px', padding: '10px', 
                                display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)', gap: '5px', marginBottom: '16px', position: 'relative', zIndex: 2 
                            }}>
                                <div>
                                    <span style={{ fontSize: '8px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '2px' }}>PLAN ACTIVO</span>
                                    <strong style={{ fontSize: '11px' }} className={plan === 'pro' ? 'text-gold' : (plan === 'estandar' ? 'text-primary' : '')}>{plan.toUpperCase()}</strong>
                                </div>
                                <div style={{ borderLeft: '1px solid rgba(255,255,255,0.05)', paddingLeft: '5px' }}>
                                    <span style={{ fontSize: '8px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '2px' }}>WHATSAPP</span>
                                    <strong style={{ fontSize: '10px', color: 'white' }}>{n.config?.telefonoEmpresa || 'N/A'}</strong>
                                </div>
                                <div style={{ borderLeft: '1px solid rgba(255,255,255,0.05)', paddingLeft: '5px' }}>
                                    <span style={{ fontSize: '8px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '2px' }}>
                                        {status === 'trial' ? 'FIN PRUEBA' : (status === 'suspended' ? 'ESTADO' : 'TIEMPO')}
                                    </span>
                                    <strong style={{ fontSize: '11px', color: status === 'suspended' ? '#e74c3c' : (status === 'trial' ? '#f39c12' : '#2ecc71') }}>
                                        {status === 'suspended' ? 'EXPIRADO' : (
                                            getTimeLeft(status === 'trial' ? n.trialEndsAt : n.nextBillingDate) || 'ILIMITADO'
                                        )}
                                    </strong>
                                </div>
                            </div>

                            {/* Actions Row */}
                            <div style={{ display: 'grid', gridTemplateColumns: isMasterAdmin ? 'minmax(0, 1.2fr) minmax(0, 1fr) auto' : '1fr', gap: '8px', position: 'relative', zIndex: 2 }}>
                                {isMasterAdmin && (
                                    <button className="btn-saas-action plan" style={{ height: '42px', fontSize: '11px', borderRadius: '10px', margin: 0, padding: '0 5px' }} onClick={() => handleTogglePlan(n)}>
                                        <i className="bi bi-stars"></i> Plan
                                    </button>
                                )}
                                <button className={`btn-saas-action status ${status}`} style={{ height: '42px', fontSize: '11px', borderRadius: '10px', margin: 0, padding: '0 5px' }} onClick={() => handleToggleStatus(n)}>
                                    <i className={`bi ${status === 'active' ? 'bi-slash-circle' : 'bi-check-circle'}`}></i>
                                    {status === 'active' ? 'Suspender' : 'Activar'}
                                </button>
                                {isMasterAdmin && (
                                    <button className="btn-saas-action" style={{ height: '42px', width: '42px', borderRadius: '10px', margin: 0, background: 'rgba(231, 76, 60, 0.1)', color: '#e74c3c', border: '1px solid rgba(231, 76, 60, 0.2)' }} onClick={() => handleDeleteBusiness(n)}>
                                        <i className="bi bi-trash3-fill"></i>
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* --- REGISTRATION MODAL --- */}
            {showRegModal && (
                <div className="premium-modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(14, 32, 54, 0.9)', zIndex: 9999, display: 'flex', justifyContent: 'center', alignItems: 'center', backdropFilter: 'blur(10px)' }}>
                    <div className="produccion-glass-card animate__animated animate__zoomIn" style={{ width: '95%', maxWidth: '500px', padding: '40px', position: 'relative', border: '1px solid var(--border)' }}>
                        <button 
                            onClick={() => setShowRegModal(false)}
                            style={{ position: 'absolute', top: '20px', right: '20px', background: 'none', border: 'none', color: 'rgba(255,255,255,0.3)', fontSize: '24px', cursor: 'pointer' }}
                        >
                            <i className="bi bi-x-lg"></i>
                        </button>

                        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
                            <div className="glow-icon-box glow-green" style={{ margin: '0 auto 15px', width: '60px', height: '60px', fontSize: '28px' }}>
                                <i className="bi bi-building-add"></i>
                            </div>
                            <h3 style={{ margin: 0, fontSize: '24px', fontWeight: '800', color: 'white' }}>Registrar Planta</h3>
                            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginTop: '5px' }}>Configura el nuevo negocio y el acceso del dueño</p>
                        </div>

                        <form onSubmit={handleRegisterBusiness} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                            <div className="prod-input-group">
                                <label style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)', marginBottom: '5px', display: 'block' }}>Nombre de la Planta</label>
                                <input type="text" className="prod-modern-input" value={regName} onChange={(e) => setRegName(e.target.value)} required placeholder="Ej: Agua Manantial Viva" style={{ width: '100%' }} />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                                <div className="prod-input-group">
                                    <label style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)', marginBottom: '5px', display: 'block' }}>WhatsApp Contacto</label>
                                    <input type="text" className="prod-modern-input" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} required placeholder="809-000-0000" style={{ width: '100%' }} />
                                </div>
                                <div className="prod-input-group">
                                    <label style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)', marginBottom: '5px', display: 'block' }}>Plan Inicial</label>
                                    <select className="prod-modern-input" value={regPlan} onChange={(e) => setRegPlan(e.target.value)} style={{ width: '100%', appearance: 'auto', paddingRight: '10px' }}>
                                        <option value="basico">Básico</option>
                                        <option value="estandar">Estándar</option>
                                        <option value="pro">Pro</option>
                                    </select>
                                </div>
                            </div>

                            <div className="prod-input-group">
                                <label style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)', marginBottom: '5px', display: 'block' }}>Email del Dueño (Login)</label>
                                <input type="email" className="prod-modern-input" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} required placeholder="correo@cliente.com" style={{ width: '100%' }} />
                            </div>

                            <div className="prod-input-group">
                                <label style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)', marginBottom: '5px', display: 'block' }}>Contraseña Provisional</label>
                                <input type="password" className="prod-modern-input" value={regPass} onChange={(e) => setRegPass(e.target.value)} required placeholder="••••••••" style={{ width: '100%' }} />
                            </div>

                            <button 
                                type="submit" 
                                className="btn-premium-grad" 
                                style={{ background: 'linear-gradient(135deg, #2ecc71, #27ae60)', border: 'none', height: '50px', marginTop: '10px', fontSize: '15px' }}
                                disabled={regLoading}
                            >
                                {regLoading ? 'Registrando...' : 'Crear Cuenta y Negocio'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SuperAdmin;
