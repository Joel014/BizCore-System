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

const playTimerSound = () => {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        const ctx = new AudioContext();

        const playNote = (freq, startTime, duration) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, ctx.currentTime + startTime);
            
            gain.gain.setValueAtTime(0, ctx.currentTime + startTime);
            gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + startTime + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + startTime + duration);
            
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + startTime);
            osc.stop(ctx.currentTime + startTime + duration);
        };

        // Play a premium double chime
        playNote(880, 0, 0.4);      // A5
        playNote(1108.73, 0.15, 0.6); // C#6
    } catch(e) {
        console.error('Audio error', e);
    }
};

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
    const [filtros, setFiltros] = useState([]);
    const [cleaningAssistant, setCleaningAssistant] = useState(null); // { id, step, remaining, washTime, rinseTime, filterName }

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

    // Listener for Filters
    useEffect(() => {
        if (!businessId) return;
        const q = query(collection(db, "mantenimiento_filtros"), where("businessId", "==", businessId));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setFiltros(list);
        });
        return () => unsubscribe();
    }, [businessId]);

    // Cleaning Assistant Ticking Logic
    useEffect(() => {
        if (!cleaningAssistant) return;

        const interval = setInterval(() => {
            setCleaningAssistant(prev => {
                if (!prev || prev.remaining <= 0) return prev;
                return { ...prev, remaining: prev.remaining - 1 };
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [cleaningAssistant]);

    // Play sound when timer hits 0
    useEffect(() => {
        if (cleaningAssistant && cleaningAssistant.remaining === 0) {
            playTimerSound();
        }
    }, [cleaningAssistant?.remaining]);

    const handleOpenWashConfig = async (filter) => {
        const { value: formValues } = await Swal.fire({
            title: '<span style="font-size: 24px; font-weight: 800;">Configurar Lavado</span>',
            html: `
                <div style="color: rgba(255,255,255,0.5); margin-bottom: 25px;">${filter.name}</div>
                <div style="display: flex; flex-direction: column; gap: 15px;">
                    <div style="background: rgba(255,255,255,0.03); padding: 20px; border-radius: 15px; display: flex; justify-content: space-between; align-items: center; border: 1px solid rgba(255,255,255,0.05);">
                        <span style="font-size: 13px; font-weight: 700; color: rgba(255,255,255,0.7);">1. RETROLAVADO (Min)</span>
                        <input id="wash-min" type="number" value="${filter.tiempoLavado || 10}" style="width: 70px; background: #0f172a; border: 1px solid rgba(255,255,255,0.2); color: white; border-radius: 8px; padding: 5px; text-align: center; font-weight: 800;">
                    </div>
                    <div style="background: rgba(255,255,255,0.03); padding: 20px; border-radius: 15px; display: flex; justify-content: space-between; align-items: center; border: 1px solid rgba(255,255,255,0.05);">
                        <span style="font-size: 13px; font-weight: 700; color: rgba(255,255,255,0.7);">2. ENJUAGUE (Min)</span>
                        <input id="rinse-min" type="number" value="${filter.tiempoEnjuague || 5}" style="width: 70px; background: #0f172a; border: 1px solid rgba(255,255,255,0.2); color: white; border-radius: 8px; padding: 5px; text-align: center; font-weight: 800;">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'INICIAR',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#00c1b6',
            background: '#0f172a',
            color: 'white',
            customClass: {
                confirmButton: 'swal-btn-premium',
                popup: 'swal-popup-rounded'
            },
            preConfirm: () => {
                return {
                    wash: parseInt(document.getElementById('wash-min').value) || 10,
                    rinse: parseInt(document.getElementById('rinse-min').value) || 5
                };
            }
        });

        if (formValues) {
            setCleaningAssistant({
                id: filter.id,
                filterName: filter.name,
                step: 1,
                washTime: formValues.wash,
                rinseTime: formValues.rinse,
                remaining: formValues.wash * 60
            });
        }
    };

    const handleNextAssistantStep = async () => {
        if (!cleaningAssistant) return;

        if (cleaningAssistant.step === 1) {
            // Move to Step 2
            setCleaningAssistant(prev => ({
                ...prev,
                step: 2,
                remaining: prev.rinseTime * 60
            }));
        } else {
            // Finish
            const filterId = cleaningAssistant.id;
            setCleaningAssistant(null);
            
            try {
                const filterRef = doc(db, "mantenimiento_filtros", filterId);
                await runTransaction(db, async (transaction) => {
                    transaction.update(filterRef, { lastMaintenance: Date.now() });
                });
                
                Swal.fire({
                    title: '<span style="font-size: 28px; font-weight: 800;">¡Excelente!</span>',
                    text: 'Mantenimiento registrado con éxito.',
                    icon: 'success',
                    confirmButtonText: 'OK',
                    confirmButtonColor: '#00c1b6',
                    background: '#0f172a',
                    color: 'white',
                    customClass: { popup: 'swal-popup-rounded' }
                });
            } catch (e) {
                console.error(e);
            }
        }
    };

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

    // --- FILTER MAINTENANCE ACTIONS ---
    const handleAddFilter = async () => {
        const { value: formValues } = await Swal.fire({
            title: 'Configurar Nuevo Filtro',
            html: `
                <div style="text-align: left; display: flex; flex-direction: column; gap: 15px;">
                    <div class="prod-input-group">
                        <label style="color: var(--primary); font-weight: 700;">Nombre del Filtro</label>
                        <input id="swal-filter-name" class="prod-modern-input" placeholder="Ej: Filtro de Carbón" style="width: 100%;">
                    </div>
                    <div class="prod-input-group">
                        <label style="color: var(--primary); font-weight: 700;">Tipo de Material</label>
                        <select id="swal-filter-type" class="prod-modern-input" style="width: 100%; appearance: auto;">
                            <option value="arena">Arena / Grava</option>
                            <option value="carbón">Carbón Activado</option>
                            <option value="resina">Resina Catiónica</option>
                            <option value="sedimento">Sedimento / Pulidores</option>
                            <option value="otro">Otro Material</option>
                        </select>
                    </div>
                    <div class="swal-timer-inputs">
                        <div class="prod-input-group">
                            <label style="color: var(--primary); font-weight: 700;">Lavado (min)</label>
                            <input id="swal-filter-wash" type="number" class="prod-modern-input" value="5" style="width: 100%;">
                        </div>
                        <div class="prod-input-group">
                            <label style="color: #00c1b6; font-weight: 700;">Enjuague (min)</label>
                            <input id="swal-filter-rinse" type="number" class="prod-modern-input" value="2" style="width: 100%;">
                        </div>
                    </div>
                    <div class="prod-input-group">
                        <label style="color: #ff9f43; font-weight: 700;">Frecuencia Ideal (Días)</label>
                        <input id="swal-filter-freq" type="number" class="prod-modern-input" value="3" style="width: 100%;" placeholder="Ej: 3">
                        <small style="color: rgba(255,255,255,0.4); font-size: 11px;">Cada cuántos días debe hacerse el lavado</small>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Guardar Filtro',
            cancelButtonText: 'Cancelar',
            background: 'var(--bg-main)',
            color: 'white',
            preConfirm: () => {
                const name = document.getElementById('swal-filter-name').value;
                const type = document.getElementById('swal-filter-type').value;
                const wash = parseInt(document.getElementById('swal-filter-wash').value) || 5;
                const rinse = parseInt(document.getElementById('swal-filter-rinse').value) || 2;
                const freq = parseInt(document.getElementById('swal-filter-freq').value) || 3;
                if (!name) return Swal.showValidationMessage('El nombre es obligatorio');
                return { name, type, wash, rinse, freq };
            }
        });

        if (formValues) {
            try {
                await addDoc(collection(db, "mantenimiento_filtros"), {
                    businessId,
                    name: formValues.name,
                    type: formValues.type,
                    tiempoLavado: formValues.wash,
                    tiempoEnjuague: formValues.rinse,
                    frecuenciaMantenimiento: formValues.freq,
                    lastMaintenance: Date.now(),
                    createdAt: serverTimestamp()
                });
                Swal.fire({ title: '¡Filtro Añadido!', icon: 'success', timer: 1500, showConfirmButton: false });
            } catch (error) {
                console.error(error);
                Swal.fire('Error', 'No se pudo añadir el filtro', 'error');
            }
        }
    };

    const handleCancelWash = () => {
        setCleaningAssistant(null);
    };

    const handleDeleteFilter = async (id) => {
        const result = await Swal.fire({
            title: '¿Eliminar Filtro?',
            text: "Esta acción borrará el historial de este filtro permanentemente.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, borrar',
            cancelButtonColor: '#ff4757',
            background: 'var(--bg-main)',
            color: 'white'
        });

        if (result.isConfirmed) {
            try {
                await deleteDoc(doc(db, "mantenimiento_filtros", id));
                Swal.fire('Eliminado', '', 'success');
            } catch (error) {
                Swal.fire('Error', 'No se pudo eliminar', 'error');
            }
        }
    };

    const getFilterStatus = (lastDate, frequencyDays = 3) => {
        // diffDays is how many days have passed since the last maintenance
        const diffDays = Math.max(0, Math.floor((Date.now() - lastDate) / (1000 * 60 * 60 * 24)));
        
        // Calculate health: 100% when diffDays is 0. 
        // Decreases linearly based on the frequency defined.
        let health = 100 - Math.floor((diffDays / frequencyDays) * 100);
        if (health < 0) health = 0; // Don't go below 0%
        if (health > 100) health = 100;

        let label = 'Óptimo';
        let color = '#00c1b6'; // Emerald
        let pulse = false;

        if (health === 0) {
            label = 'Crítico'; color = '#ff4757'; pulse = true; // Red
        } else if (health <= 30) {
            label = 'Atención Requerida'; color = '#ff9f43'; pulse = true; // Orange
        } else if (health <= 60) {
            label = 'Estado Medio'; color = '#00c2ff'; pulse = false; // Blue
        }

        return { label, color, health, pulse };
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

                {/* --- FILTER MAINTENANCE SECTION (Phase 102) --- */}
                <div className="filter-maintenance-section animate__animated animate__fadeInUp" style={{ gridColumn: '1 / -1' }}>
                    <div className="produccion-glass-card no-hover" style={{ padding: 'min(25px, 5vw)' }}>
                        <div className="filter-section-header">
                            <div className="filter-header-title-box">
                                <div className="glow-icon-box glow-emerald" style={{ width: '42px', height: '42px', fontSize: '18px', background: 'rgba(0, 193, 182, 0.1)', color: '#00c1b6', border: '1px solid rgba(0, 193, 182, 0.2)' }}>
                                    <i className="bi bi-shield-check"></i>
                                </div>
                                <h3 className="filter-header-title">
                                    <span className="mobile-hide">Mantenimiento de Filtros</span>
                                    <span className="desktop-hide">Filtros</span>
                                </h3>
                            </div>
                            <button className="btn-add-filter" onClick={handleAddFilter}>
                                <i className="bi bi-plus-lg"></i>
                                <span className="btn-text">Añadir Filtro</span>
                            </button>
                        </div>

                        {filtros.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '40px', background: 'rgba(255,255,255,0.02)', borderRadius: '20px', border: '1px dashed rgba(255,255,255,0.1)' }}>
                                <i className="bi bi-funnel" style={{ fontSize: '30px', color: 'rgba(255,255,255,0.1)', marginBottom: '10px', display: 'block' }}></i>
                                <p style={{ color: 'rgba(255,255,255,0.3)', margin: 0, fontSize: '13px' }}>No hay filtros registrados en la planta.</p>
                            </div>
                        ) : (
                            <div className="filter-grid">
                                {filtros.map(filter => {
                                    const freq = filter.frecuenciaMantenimiento || 3;
                                    const status = getFilterStatus(filter.lastMaintenance, freq);
                                    const daysElapsed = Math.floor((Date.now() - filter.lastMaintenance) / (1000 * 60 * 60 * 24));
                                    
                                    return (
                                        <div key={filter.id} className="filter-card-premium animate__animated animate__zoomIn" style={{ '--status-color': status.color }}>
                                            
                                            <div className="filter-info-premium">
                                                <span className="filter-type-label">{filter.type || 'Filtro'}</span>
                                                <h4 className="filter-name">{filter.name}</h4>
                                            </div>

                                            <div className="health-container">
                                                <div className="health-header">
                                                    <span>Salud del Medio</span>
                                                    <span className="health-value" style={{ color: status.color }}>{status.health}%</span>
                                                </div>
                                                <div className="health-bar-track">
                                                    <div className="health-bar-fill" style={{ width: `${status.health}%`, '--status-color': status.color }}></div>
                                                </div>
                                            </div>

                                            <div className="filter-stats-grid">
                                                <div className="stat-premium">
                                                    <i className="bi bi-clock-history"></i>
                                                    <span>Hace {daysElapsed === 0 ? 'hoy' : `${daysElapsed} días`}</span>
                                                </div>
                                                <div className="stat-premium">
                                                    <i className="bi bi-calendar-check"></i>
                                                    <span>Frec. {freq} días</span>
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', gap: '12px' }}>
                                                <button 
                                                    className="btn-maint-action-premium" 
                                                    onClick={() => handleOpenWashConfig(filter)}
                                                >
                                                    <i className="bi bi-arrow-repeat"></i> Retrolavado
                                                </button>
                                                <button 
                                                    className="btn-delete-premium" 
                                                    onClick={() => handleDeleteFilter(filter.id)}
                                                    title="Eliminar Filtro"
                                                >
                                                    <i className="bi bi-trash3"></i>
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

            </div>

            {/* CLEANING ASSISTANT MODAL (PREMIUM) */}
            {cleaningAssistant && (
                <div className="assistant-overlay-premium animate__animated animate__fadeIn">
                    <div className="assistant-modal-premium animate__animated animate__zoomIn">
                        <div className="assistant-header-premium">
                            <h2 className="assistant-title-premium">Asistente de Limpieza</h2>
                            <div className="assistant-subtitle-premium">{cleaningAssistant.filterName}</div>
                        </div>

                        <div className="progress-container-premium">
                            <div className="progress-line-track">
                                <div className="progress-line-fill" style={{ width: cleaningAssistant.step === 2 ? '100%' : '0%' }}></div>
                            </div>
                            <div className={`step-node-premium ${cleaningAssistant.step >= 1 ? 'active' : ''}`}>1</div>
                            <div className={`step-node-premium ${cleaningAssistant.step >= 2 ? 'active' : ''}`}>2</div>
                        </div>

                        <div className="timer-box-premium">
                            <div className="timer-stage-premium">
                                {cleaningAssistant.step === 1 ? 'Retrolavado' : 'Enjuague Rápido'}
                            </div>
                            <div className="digital-clock-premium">
                                {Math.floor(cleaningAssistant.remaining / 60).toString().padStart(2, '0')}:
                                {(cleaningAssistant.remaining % 60).toString().padStart(2, '0')}
                            </div>
                            <div className="instruction-premium">
                                <i className="bi bi-arrow-left-right"></i>
                                {cleaningAssistant.step === 1 ? 'Mueva a BACKWASH.' : 'Mueva a RINSE.'}
                            </div>
                        </div>

                        <div className="assistant-actions-premium">
                            <button className="btn-cancel-premium" onClick={handleCancelWash}>Cancelar</button>
                            <button className="btn-next-premium" onClick={handleNextAssistantStep}>
                                {cleaningAssistant.step === 1 ? 'Siguiente' : 'Finalizar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Produccion;
