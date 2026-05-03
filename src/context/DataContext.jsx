import React, { createContext, useState, useEffect, useContext } from 'react';
import { collection, onSnapshot, query, where, orderBy, doc } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from './AuthContext';

const DataContext = createContext();

export const useData = () => useContext(DataContext);

export const DataProvider = ({ children }) => {
    const { currentUser, businessId, simulatedPlan, isSuperAdmin, isAdmin } = useAuth();
    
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

        // 4. Sales Listener (Filtered & Optimized)
        const qVentas = query(
            collection(db, "ventas"), 
            where("businessId", "==", businessId)
        );
        const unsubscribeVentas = onSnapshot(qVentas, (snapshot) => {
            const allVentasRaw = snapshot.docs.map(docSnap => {
                const data = docSnap.data();
                let ts = data.timestamp;

                // 1. Precise Timestamp Parsing (Fix for ghost transactions)
                if (ts && typeof ts === 'object' && ts.toMillis) {
                    ts = ts.toMillis();
                } else if (ts && typeof ts === 'object' && ts.seconds) {
                    ts = ts.seconds * 1000;
                } else if (typeof ts === 'string') {
                    const parsed = new Date(ts).getTime();
                    ts = isNaN(parsed) ? null : parsed;
                } else if (typeof ts === 'number') {
                    // Check if in seconds (e.g., 1712246400) vs ms (1712246400000)
                    if (ts < 1e12) ts = ts * 1000;
                }

                // 2. Fallback to createdAt if timestamp is missing
                if (!ts && data.createdAt) {
                    const ca = data.createdAt;
                    if (typeof ca === 'object' && ca.toMillis) ts = ca.toMillis();
                    else if (typeof ca === 'object' && ca.seconds) ts = ca.seconds * 1000;
                    else if (typeof ca === 'number') ts = ca < 1e12 ? ca * 1000 : ca;
                }

                // 3. Robust Naming Logic (User requirement)
                const tipo = (data.tipo || '').toLowerCase();
                const subtipo = (data.subtipo || '').toLowerCase();
                const conceptoOriginal = data.concepto || data.descripcion;
                
                let conceptoCalculado = conceptoOriginal;
                if (!conceptoCalculado || conceptoCalculado === 'Transacción') {
                    if (tipo === 'gasto' || data.categoria) conceptoCalculado = 'Gasto';
                    else if (subtipo === 'local') conceptoCalculado = 'Venta Local';
                    else if (subtipo === 'delivery') conceptoCalculado = 'Delivery';
                    else if (subtipo === 'camion') conceptoCalculado = 'Venta Camión';
                    else conceptoCalculado = 'Venta Otros';
                }

                // 4. Normalized Price & Modality (Camion/Ruta parity)
                const totalVal = parseFloat(data.total) || 0;
                const cantVal = parseInt(data.cantidad) || 0;
                let precio = parseFloat(data.precio || data.precioUnitario) || 0;
                
                // Mathematical fallback for missing precioUnitario in historical records
                if (!precio && totalVal) {
                    const divisor = cantVal > 0 ? cantVal : 1;
                    precio = Math.abs(totalVal) / divisor;
                }

                let modalidad = data.modalidad || '';
                if (!modalidad && subtipo === 'camion') {
                    if (data.detalles?.includes('Solo')) modalidad = 'Solo';
                    else if (data.detalles?.includes('Ayudante') || data.detalles?.includes('Acompañado')) modalidad = 'Acompañado';
                }

                return {
                    id: docSnap.id,
                    ...data,
                    timestamp: ts || 0, // Fallback to 0 (History) instead of Date.now() (Today)
                    total: totalVal,
                    cantidad: cantVal,
                    precio: precio,
                    modalidad: modalidad,
                    tipo: tipo,
                    subtipo: subtipo,
                    concepto: conceptoCalculado
                };
            });

            // Sort manually to avoid index requirement in Firestore
            let allVentas = allVentasRaw.sort((a, b) => b.timestamp - a.timestamp);
            
            // SECURITY/SCOPE FILTER: Fine-grained visibility
            if (!isAdmin && currentUser?.email) {
                const userEmail = currentUser.email.toLowerCase();
                allVentas = allVentas.filter(v => {
                    const tipo = (v.tipo || '').toLowerCase();
                    
                    // Rule 1: Gastos (Expenses) are private. Operators only see expenses they registered.
                    if (tipo === 'gasto') {
                        const vendedor = (v.vendedor || '').toLowerCase();
                        const usuario = (v.usuario || '').toLowerCase();
                        const createdBy = (v.createdBy || '').toLowerCase();
                        return vendedor === userEmail || usuario === userEmail || createdBy === userEmail;
                    }
                    
                    // Rule 2: Ventas (Sales) are public within the business. 
                    // This allows operators to see sales registered by the admin.
                    return true;
                });
            }

            setVentas(allVentas);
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
            // Sort manually to avoid index requirement
            const sortedList = list.sort((a, b) => {
                const timeA = a.createdAt?.toMillis?.() || a.timestamp || 0;
                const timeB = b.createdAt?.toMillis?.() || b.timestamp || 0;
                return timeA - timeB;
            });
            console.log(`RutaDia updated (${businessId}):`, sortedList.length, "items");
            setRutaDia(sortedList);
        }, (error) => {
            console.error("Error loading ruta_dia:", error);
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
            if (freq === 'fortnightly') {
                if (now.getDate() <= 15) start.setDate(1);
                else start.setDate(16);
            } else if (freq === 'monthly') {
                start.setDate(1);
            }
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
        rutaDia, setRutaDia
    };

    return (
        <DataContext.Provider value={value}>
            {children}
        </DataContext.Provider>
    );
};
