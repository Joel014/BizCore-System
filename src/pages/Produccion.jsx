import React, { useState, useEffect, useMemo } from 'react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import { 
    collection, addDoc, onSnapshot, query, where, 
    serverTimestamp, deleteDoc, doc, getDocs, runTransaction 
} from 'firebase/firestore';
import Swal from 'sweetalert2';
import { formatDate, formatTime } from '../utils/formatters';

const Produccion = () => {
    const { loadingData, businessId } = useData();
    const { userMetadata } = useAuth();
    
    // Check if the current user is an Admin or the Owner of the SaaS tenant
    const isAdmin = userMetadata?.rol === 'admin' || userMetadata?.rol === 'master' || userMetadata?.role === 'admin' || userMetadata?.role === 'owner';
    const [medidorAyer, setMedidorAyer] = useState('');
    const [medidorHoy, setMedidorHoy] = useState('');
    const [diferencia, setDiferencia] = useState(0);
    const [botellones, setBotellones] = useState(0);
    const [historial, setHistorial] = useState([]);
    const [loading, setLoading] = useState(false);

    // Default filter to current month 'YYYY-MM'
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [mesFilter, setMesFilter] = useState(currentMonthStr);

    useEffect(() => {
        if (!businessId) return;
        const q = query(collection(db, "produccion"), where("businessId", "==", businessId));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const items = snapshot.docs.map(doc => {
                const data = doc.data();
                // Ensure timestamp is a number for sorting (handle Firestore Timestamp objects)
                let ts = data.timestamp;
                if (ts && typeof ts === 'object' && ts.toMillis) ts = ts.toMillis();
                else if (data.createdAt && typeof data.createdAt === 'object' && data.createdAt.toMillis) ts = data.createdAt.toMillis();
                
                return { id: doc.id, ...data, sortTs: ts || 0 };
            }).sort((a, b) => b.sortTs - a.sortTs);
                
            setHistorial(items);

            // Auto-populate 'Ayer' with the most recent 'Hoy' reading if available
            // This ensures logic works even if some records are slightly out of sync
            if (items.length > 0) {
                const latestRecord = items[0];
                if (latestRecord.hoy) {
                    setMedidorAyer(String(latestRecord.hoy));
                }
            }
        });
        return () => unsubscribe();
    }, [businessId]);

    // Filter history by selected month
    const historyItems = useMemo(() => {
        if (!mesFilter) return historial;
        const [year, month] = mesFilter.split('-');

        return historial.filter(item => {
            if (!item.timestamp) return false;
            const itemDate = new Date(item.timestamp);
            return itemDate.getFullYear() === parseInt(year) && (itemDate.getMonth() + 1) === parseInt(month);
        });
    }, [historial, mesFilter]);

    // Calculate total production for the selected month
    const totalProduccionMes = useMemo(() => {
        return historyItems.reduce((acc, curr) => acc + (curr.botellones || 0), 0);
    }, [historyItems]);

    // Helper to find and update inventory stock
    const updateInventoryStock = async (itemName, qtyToAdd) => {
        try {
            const q = query(
                collection(db, "inventario"), 
                where("businessId", "==", businessId),
                where("articulo", "==", itemName)
            );
            const querySnapshot = await getDocs(q);
            
            if (!querySnapshot.empty) {
                const itemDoc = querySnapshot.docs[0];
                const itemRef = doc(db, "inventario", itemDoc.id);
                
                await runTransaction(db, async (transaction) => {
                    const sfDoc = await transaction.get(itemRef);
                    if (!sfDoc.exists()) return;
                    
                    const currentStock = Number(sfDoc.data().cantidadActual) || 0;
                    const newStock = currentStock + qtyToAdd;
                    transaction.update(itemRef, { cantidadActual: newStock });
                });
            }
        } catch (e) {
            console.error("Inventory update failed:", e);
        }
    };

    const calcular = (ayer, hoy) => {
        const valAyer = parseInt(ayer) || 0;
        const valHoy = parseInt(hoy) || 0;
        const dif = valHoy - valAyer;

        if (dif > 0) {
            setDiferencia(dif);
            setBotellones(Math.floor(dif / 5));
        } else {
            setDiferencia(0);
            setBotellones(0);
        }
    };

    const handleAyerChange = (e) => {
        setMedidorAyer(e.target.value);
        calcular(e.target.value, medidorHoy);
    };

    const handleHoyChange = (e) => {
        setMedidorHoy(e.target.value);
        calcular(medidorAyer, e.target.value);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        const valAyer = parseInt(medidorAyer);
        const valHoy = parseInt(medidorHoy);

        if (!valHoy || valHoy <= 0) {
            return Swal.fire('Error', 'Ingrese la lectura del medidor de hoy', 'warning');
        }
        if (valHoy <= valAyer) {
            return Swal.fire('Error', 'La lectura de hoy debe ser mayor a la de ayer', 'warning');
        }

        setLoading(true);
        try {
            await addDoc(collection(db, "produccion"), {
                ayer: valAyer || 0,
                hoy: valHoy,
                galones: diferencia,
                botellones: botellones,
                timestamp: Date.now(),
                createdAt: serverTimestamp(),
                usuario: 'admin',
                businessId: businessId // SaaS Tenancy Link
            });
            
            // Increment inventory stock
            await updateInventoryStock("Botellón", botellones);
            
            // Explicitly force the flow of today's reading into tomorrow's starting point
            setMedidorHoy('');
            setMedidorAyer(String(valHoy));
            setDiferencia(0);
            setBotellones(0);
            Swal.fire({ title: '¡Registrado!', text: 'Producción guardada exitosamente.', icon: 'success', timer: 1500, showConfirmButton: false });
        } catch (error) {
            console.error("Error adding document: ", error);
            Swal.fire('Error', 'No se pudo guardar el registro.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: "Esta acción no se puede deshacer.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                await deleteDoc(doc(db, "produccion", id));
                Swal.fire('Eliminado', 'El registro ha sido eliminado.', 'success');
            } catch (error) {
                console.error("Error deleting document: ", error);
                Swal.fire('Error', 'No se pudo eliminar el registro.', 'error');
            }
        }
    };

    if (loadingData) return <div className="p-4">Cargando producción...</div>;

    return (
        <div id="view-produccion" className="view active animate__animated animate__fadeIn" style={{ maxWidth: '1400px', margin: '0 auto' }}>
            {/* --- HEADER --- */}
            <div className="produccion-glass-card dashboard-welcome-card header-card-compact">
                <div className="card-header-premium">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className="glow-icon-box glow-blue" style={{ width: '45px', height: '45px', fontSize: '22px' }}>
                            <i className="bi bi-speedometer2"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0, fontSize: '22px' }}>Control de Producción</h3>
                    </div>
                    <div className="header-stat-badge">
                        <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(0,194,255,0.08)', padding: '6px 16px', borderRadius: '12px', border: '1px solid rgba(0,194,255,0.2)' }}>
                            <span style={{ fontSize: '20px', fontWeight: '800', color: '#00c2ff' }}>{new Intl.NumberFormat('en-US').format(totalProduccionMes)}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="produccion-main-grid">
                {/* --- REGISTRATION FORM --- */}
                <div className="produccion-glass-card form-section-compact">
                    <h3 className="section-title-compact">
                        <i className="bi bi-plus-circle"></i> Registro Diario
                    </h3>

                    <form onSubmit={handleSave}>
                        <div className="input-row-compact">
                            <div className="prod-input-group">
                                <label>Medidor Ayer {isAdmin && <span style={{fontSize:'10px', color:'#00c2ff'}}>(Admin)</span>}</label>
                                <input
                                    type="number"
                                    className="prod-modern-input"
                                    placeholder={isAdmin ? "Editar lectura" : "Auto-calculado"}
                                    style={{ 
                                        borderLeft: '5px solid #ff9f43', 
                                        backgroundColor: isAdmin ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.03)', 
                                        color: isAdmin ? '#fff' : 'rgba(255,255,255,0.5)', 
                                        cursor: isAdmin ? 'text' : 'not-allowed' 
                                    }}
                                    value={medidorAyer}
                                    readOnly={!isAdmin}
                                    onChange={isAdmin ? handleAyerChange : undefined}
                                    onFocus={isAdmin ? (e) => (medidorAyer === 0 || medidorAyer === '0') && setMedidorAyer('') : undefined}
                                    title={isAdmin ? "Modo Administrador: Puedes corregir la lectura anterior" : "Se carga automáticamente con el registro anterior"}
                                    inputMode="decimal"
                                />
                            </div>
                            <div className="prod-input-group">
                                <label>Medidor Hoy</label>
                                <input
                                    type="number"
                                    className="prod-modern-input"
                                    placeholder="Lectura final"
                                    style={{ borderLeft: '5px solid #00c2ff' }}
                                    value={medidorHoy}
                                    onChange={handleHoyChange}
                                    onFocus={(e) => (medidorHoy === 0 || medidorHoy === '0') && setMedidorHoy('')}
                                    required
                                    inputMode="decimal"
                                />
                            </div>
                        </div>

                        {/* KPI Display */}
                        <div className="stats-grid-compact">
                            <div className="stat-box-compact">
                                <div className="stat-label-compact">Diferencia Gal.</div>
                                <div className="stat-value-compact">{new Intl.NumberFormat('en-US').format(diferencia)}</div>
                            </div>
                            <div className="stat-box-compact green">
                                <div className="stat-label-compact">Botellones</div>
                                <div className="stat-value-compact highlight">
                                    {new Intl.NumberFormat('en-US').format(botellones)}
                                </div>
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '20px' }}>
                            <button type="submit" className="btn-premium-grad" disabled={loading} style={{ maxWidth: '300px', width: '100%', justifyContent: 'center' }}>
                                {loading ? <i className="bi bi-arrow-repeat spin"></i> : <i className="bi bi-check2-circle"></i>}
                                {loading ? 'Guardando...' : 'Registrar Producción'}
                            </button>
                        </div>
                    </form>
                </div>

                {/* --- HISTORY SECTION --- */}
                <div className="produccion-glass-card history-section-compact">
                    <div className="section-header-compact">
                        <h3 className="section-title-compact">
                            <i className="bi bi-calendar3" style={{ color: '#ff9f43' }}></i> Historial
                        </h3>

                        {/* Compact Month-Only Display Trick */}
                        <div className="month-picker-compact">
                            <div className="month-display">
                                {new Date(mesFilter + '-02').toLocaleString('es-ES', { month: 'long' })}
                                <i className="bi bi-chevron-down"></i>
                            </div>
                            <input
                                type="month"
                                className="month-input-hidden"
                                value={mesFilter}
                                onChange={(e) => setMesFilter(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="history-list-compact">
                        {historyItems.length === 0 ? (
                            <div className="empty-state-compact">
                                <i className="bi bi-database-exclamation"></i>
                                <p>No hay registros para {mesFilter}</p>
                            </div>
                        ) : (
                            historyItems.map(item => (
                                <div key={item.id} className="prod-history-row history-item-compact">
                                    <div className="date-box-compact">
                                        <div className="day">{new Date(item.timestamp).getDate()}</div>
                                        <div className="month">{new Date(item.timestamp).toLocaleString('es-ES', { month: 'short' })}</div>
                                    </div>

                                    <div className="info-box-compact">
                                        <div className="readings">
                                            <span style={{ color: '#ff9f43' }}>{new Intl.NumberFormat('en-US').format(item.ayer)}</span>
                                            <span className="arrow">→</span>
                                            <span style={{ color: '#00c2ff' }}>{new Intl.NumberFormat('en-US').format(item.hoy)}</span>
                                        </div>
                                        <div className="production">
                                            <span className="value">{new Intl.NumberFormat('en-US').format(item.botellones)}</span>
                                            <span className="unit">BOTELLONES</span>
                                        </div>
                                    </div>

                                    <button
                                        onClick={() => handleDelete(item.id)}
                                        className="btn-trash-compact"
                                    >
                                        <i className="bi bi-trash3-fill"></i>
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
};

export default Produccion;
