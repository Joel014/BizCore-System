import React, { createContext, useState, useEffect, useContext } from 'react';
import { collection, onSnapshot, query, where, orderBy, doc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from './AuthContext';

const DataContext = createContext();

export const useData = () => useContext(DataContext);

export const DataProvider = ({ children }) => {
    const auth = useAuth();
    
    // Safety check: if auth is not yet available, don't crash
    if (!auth || Object.keys(auth).length === 0) {
        return children; // O podrías retornar un cargando si prefieres
    }

    const { currentUser, businessId, simulatedPlan, isSuperAdmin, isAdmin } = auth;
    
    // Demo data for Simulation Mode
    const DEMO_CONFIG = {
        precioLocal: 25,
        precioCamion: 30,
        precioDelivery: 35,
        precioHielo: 0,
        precioBotellitas: 0,
        precioBotellitasFardo: 0,
        precioBotellonNuevo: 0,
        telefonoEmpresa: "809-000-0000",
        resetFrequencyPlanta: "daily",
        resetFrequencyCamion: "daily",
        plan: simulatedPlan || "basico"
    };

    const DEMO_PROFILE = {
        businessName: `Empresa Demo (${simulatedPlan?.toUpperCase()})`,
        photoBase64: null
    };

    // Global State (replacing window globals)
    const [config, setConfig] = useState({
        precioLocal: 25,
        precioCamion: 30,
        precioDelivery: 35,
        precioHielo: 0,
        precioBotellitas: 0,
        precioBotellitasFardo: 0,
        precioBotellonNuevo: 0,
        telefonoEmpresa: "",
        resetFrequencyPlanta: "daily",
        resetFrequencyCamion: "daily",
        plan: "pro"
    });

    const [ventas, setVentas] = useState([]);
    const [ventasDelDia, setVentasDelDia] = useState([]);
    const [activeVentasPlanta, setActiveVentasPlanta] = useState([]);
    const [activeVentasCamion, setActiveVentasCamion] = useState([]);
    const [empleados, setEmpleados] = useState([]);
    const [clientes, setClientes] = useState([]);
    const [asistencia, setAsistencia] = useState([]);
    const [inventario, setInventario] = useState([]);
    const [proveedores, setProveedores] = useState([]);
    const [rutaDia, setRutaDia] = useState([]);
    const [profile, setProfile] = useState({
        businessName: 'Mi Negocio',
        photoBase64: null
    });
    const [businessStatus, setBusinessStatus] = useState('active');
    const [notifications, setNotifications] = useState([]);
    const [globalNotifications, setGlobalNotifications] = useState([]);
    const [loadingData, setLoadingData] = useState(true);

    // 0. Time-based reset logic (Midnight Refresh)
    const [todayStartTime, setTodayStartTime] = useState(() => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    });

    useEffect(() => {
        const updateMidnight = () => {
            const now = new Date();
            const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
            const msToMidnight = tomorrow.getTime() - now.getTime();
            
            return setTimeout(() => {
                const d = new Date();
                d.setHours(0, 0, 0, 0);
                setTodayStartTime(d.getTime());
                // After reaching midnight, schedule the next one
                updateMidnight();
            }, msToMidnight + 100); // 100ms buffer to ensure date flip
        };

        const timerId = updateMidnight();
        return () => clearTimeout(timerId);
    }, []);

    useEffect(() => {
        if (!currentUser || !businessId) {
            setVentas([]);
            setVentasDelDia([]);
            setActiveVentasPlanta([]);
            setActiveVentasCamion([]);
            setEmpleados([]);
            setClientes([]);
            setAsistencia([]);
            setInventario([]);
            setProveedores([]);
            setRutaDia([]);
            setLoadingData(false);
            return;
        }

        // 1. Business Config & Profile Listener
        const businessDocRef = doc(db, "negocios", businessId);
        const unsubscribeBusiness = onSnapshot(businessDocRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                if (data.config) setConfig(prev => ({ ...prev, ...data.config }));
                setProfile(prev => ({ 
                    ...prev, 
                    ...data.profile,
                    businessName: data.profile?.businessName || data.config?.businessName || prev.businessName 
                }));
                if (data.status) setBusinessStatus(data.status);
            }
            // If it's a new business, we shouldn't wait for sales to stop loading
            setLoadingData(false);
        }, (error) => {
            console.warn("Retrying business config in 2s...");
            // Silently retry or just stop loading to show empty state
            setLoadingData(false);
        });

        // 2. Employees Listener (Filtered)
        const qEmp = query(collection(db, "empleados"), where("businessId", "==", businessId));
        const unsubscribeEmpleados = onSnapshot(qEmp, (snapshot) => {
            const empList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setEmpleados(empList);
        });

        // 3. Clientes Listener (Filtered)
        const qCli = query(collection(db, "clientes"), where("businessId", "==", businessId));
        const unsubscribeClientes = onSnapshot(qCli, (snapshot) => {
            const clientList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setClientes(clientList);
        });

        // 4. Sales Listener (Filtered by businessId)
        const qVentas = query(
            collection(db, "ventas"),
            where("businessId", "==", businessId)
        );

        const unsubscribeVentas = onSnapshot(qVentas, (snapshot) => {
            const allVentas = snapshot.docs.map(docSnap => {
                const data = docSnap.data();
                // Timestamp normalization
                let ts = data.timestamp;
                if (ts && typeof ts === 'object' && ts.toMillis) ts = ts.toMillis();
                else if (ts && typeof ts === 'object' && ts.seconds) ts = ts.seconds * 1000;
                else if (typeof ts === 'string') { const p = new Date(ts).getTime(); ts = isNaN(p) ? null : p; }
                else if (typeof ts === 'number' && ts < 1e12) ts = ts * 1000;
                if (!ts && data.createdAt) {
                    const ca = data.createdAt;
                    if (typeof ca === 'object' && ca.toMillis) ts = ca.toMillis();
                    else if (typeof ca === 'object' && ca.seconds) ts = ca.seconds * 1000;
                }
                const tipo = (data.tipo || '').toLowerCase();
                const subtipo = (data.subtipo || '').toLowerCase();
                const totalVal = parseFloat(data.total) || 0;
                const cantVal = parseInt(data.cantidad) || 0;
                let precio = parseFloat(data.precio || data.precioUnitario) || 0;
                if (!precio && totalVal && cantVal > 0) precio = Math.abs(totalVal) / cantVal;
                let modalidad = data.modalidad || '';
                if (!modalidad && subtipo === 'camion') {
                    if (data.detalles?.includes('Solo')) modalidad = 'Solo';
                    else if (data.detalles?.includes('Ayudante') || data.detalles?.includes('Acompañado')) modalidad = 'Acompañado';
                }
                return { id: docSnap.id, ...data, timestamp: ts || 0, total: totalVal, cantidad: cantVal, precio, modalidad, tipo, subtipo };
            }).sort((a, b) => b.timestamp - a.timestamp);

            // Operators see all sales of their business (not just their own)
            setVentas(allVentas);
            setVentasDelDia(allVentas.filter(v => {
                const d = v.fecha?.toDate ? v.fecha.toDate() : (v.fecha ? new Date(v.fecha) : new Date(v.timestamp || 0));
                const hoy = new Date();
                return d.getDate() === hoy.getDate() && d.getMonth() === hoy.getMonth() && d.getFullYear() === hoy.getFullYear();
            }));
            setLoadingData(false);
        }, (error) => {
            console.error("Error loading sales:", error);
            setLoadingData(false);
        });

        // 5. Attendance Listener (Filtered)
        const qAsis = query(collection(db, "asistencia"), where("businessId", "==", businessId));
        const unsubscribeAsistencia = onSnapshot(qAsis, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setAsistencia(list);
        });

        // 6. Inventario Listener (Filtered)
        const qInv = query(collection(db, "inventario"), where("businessId", "==", businessId));
        const unsubscribeInventario = onSnapshot(qInv, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setInventario(list);
        });

        // 7. Proveedores Listener (Filtered)
        const qProv = query(collection(db, "proveedores"), where("businessId", "==", businessId));
        const unsubscribeProveedores = onSnapshot(qProv, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setProveedores(list);
        });

        // 8. Ruta Día Listener (Filtered)
        const qRuta = query(collection(db, "ruta_dia"), where("businessId", "==", businessId));
        const unsubscribeRuta = onSnapshot(qRuta, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            const sortedList = list.sort((a, b) => {
                const timeA = a.createdAt?.toMillis?.() || a.timestamp || 0;
                const timeB = b.createdAt?.toMillis?.() || b.timestamp || 0;
                return timeA - timeB;
            });
            setRutaDia(sortedList);
        }, (error) => {
            console.error("Error loading ruta_dia:", error);
        });

        // 9. Notifications Listener (Action-based)
        const qNotifs = query(
            collection(db, "notificaciones"), 
            where("businessId", "==", businessId),
            orderBy("timestamp", "desc")
        );
        const unsubscribeNotifs = onSnapshot(qNotifs, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setNotifications(list);
        });
        
        // 10. Global Notifications Listener (Master -> Clients)
        const qNotif = query(collection(db, "global_notifications"), orderBy("timestamp", "desc"));
        const unsubscribeGlobalNotif = onSnapshot(qNotif, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setGlobalNotifications(list);
        });

        return () => {
            unsubscribeBusiness();
            unsubscribeEmpleados();
            unsubscribeClientes();
            unsubscribeVentas();
            unsubscribeAsistencia();
            unsubscribeInventario();
            unsubscribeProveedores();
            unsubscribeRuta();
            unsubscribeNotifs();
            unsubscribeGlobalNotif();
        };
    }, [currentUser, businessId]);

    // DERIVED DATA (Resets automatically when todayStartTime or sales change)
    useEffect(() => {
        if (!ventas || !ventas.length) {
            setVentasDelDia([]);
            setActiveVentasPlanta([]);
            setActiveVentasCamion([]);
            return;
        }

        const now = new Date();
        const getStartTime = (freq) => {
            let start = new Date();
            start.setHours(0, 0, 0, 0);
            const freqLower = (freq || '').toLowerCase();
            
            if (freqLower === 'fortnightly' || freqLower === 'quincenal') {
                if (now.getDate() <= 15) start.setDate(1);
                else start.setDate(16);
            } else if (freqLower === 'monthly' || freqLower === 'mensual') {
                start.setDate(1);
            }
            // Por defecto es daily (hoy)
            return start.getTime();
        };

        const startTimePlanta = getStartTime(config.resetFrequencyPlanta || 'daily');
        const startTimeCamion = getStartTime(config.resetFrequencyCamion || 'daily');

        setVentasDelDia(ventas.filter(v => v.timestamp >= todayStartTime));
        setActiveVentasPlanta(ventas.filter(v => v.timestamp >= startTimePlanta));
        setActiveVentasCamion(ventas.filter(v => v.timestamp >= startTimeCamion));
    }, [ventas, todayStartTime, config.resetFrequencyPlanta, config.resetFrequencyCamion]);

    const toggleAsistenciaManual = async (dateKey, role) => {
        const { setDoc, deleteDoc } = await import('firebase/firestore');
        const docId = `${businessId}_${dateKey}_${role}`;
        const docRef = doc(db, "asistencia", docId);

        const existing = asistencia.find(a => a.id === docId);
        if (existing) {
            await deleteDoc(docRef);
        } else {
            await setDoc(docRef, { businessId, dateKey, role, timestamp: Date.now() });
        }
    };

    const isSimulating = isSuperAdmin && simulatedPlan;
    const baseConfig = isSimulating ? DEMO_CONFIG : config;

    // Apply strict 0-policy for restricted features in Basic plan (Real or Simulated)
    const effectiveConfig = (baseConfig.plan === 'basico')
        ? { 
            ...baseConfig, 
            precioHielo: 0, 
            precioBotellitas: 0, 
            precioBotellitasFardo: 0 
          }
        : baseConfig;

    const value = {
        config: effectiveConfig,
        ventas,
        ventasDelDia,
        activeVentasPlanta,
        activeVentasCamion,
        empleados,
        clientes,
        asistencia,
        inventario,
        proveedores,
        profile: isSimulating ? DEMO_PROFILE : profile,
        toggleAsistenciaManual,
        loadingData,
        businessId,
        businessStatus: isSimulating ? 'active' : businessStatus,
        rutaDia, setRutaDia,
        notifications,
        globalNotifications
    };

    return (
        <DataContext.Provider value={value}>
            {children}
        </DataContext.Provider>
    );
};
