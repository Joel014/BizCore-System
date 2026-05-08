import React, { useState, useMemo } from 'react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import { 
    collection, addDoc, serverTimestamp, 
    query, where, getDocs, runTransaction, doc 
} from 'firebase/firestore';
import Swal from 'sweetalert2';
import Skeleton from '../components/common/Skeleton';

const Planta = () => {
    const { config, empleados, activeVentasPlanta, loadingData, businessId } = useData();
    const { currentUser } = useAuth();

    // Local Sales State
    const [qtyLocal, setQtyLocal] = useState('');

    // Other Services State
    const [descOtro, setDescOtro] = useState('');
    const [priceOtro, setPriceOtro] = useState('');
    const [qtyOtro, setQtyOtro] = useState('');

    // Delivery States (mapped by driver ID)
    const [deliveryQtys, setDeliveryQtys] = useState({});

    // Filter active delivery personnel (only those with 'Delivery' cargo)
    const activeRepartidores = useMemo(() => {
        return empleados.filter(e => e.active !== false && e.cargo === 'Delivery');
    }, [empleados]);

    // --- Statistics for the Selected Period (Phase 102) ---
    const localTotalBottles = useMemo(() => {
        return activeVentasPlanta
            .filter(v => v.subtipo === 'local')
            .reduce((acc, curr) => acc + (parseInt(curr.cantidad) || 0), 0);
    }, [activeVentasPlanta]);

    const otrosTotalQty = useMemo(() => {
        return activeVentasPlanta
            .filter(v => v.subtipo === 'otro')
            .reduce((acc, curr) => acc + (parseInt(curr.cantidad) || 0), 0);
    }, [activeVentasPlanta]);
    
    // Helper to find and update inventory stock
    const updateInventoryStock = async (itemName, quantityToDeduct) => {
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
                    const newStock = Math.max(0, currentStock - quantityToDeduct);
                    transaction.update(itemRef, { cantidadActual: newStock });
                });
            }
        } catch (e) {
            console.error("Inventory deduction failed for", itemName, e);
        }
    };

    const handleVentaLocal = async () => {
        const qty = parseInt(qtyLocal) || 1;
        const price = config.precioLocal !== undefined ? config.precioLocal : 25;

        const venta = {
            businessId,
            fecha: new Date().toISOString(),
            timestamp: Date.now(),
            createdAt: serverTimestamp(),
            tipo: 'venta',
            subtipo: 'local',
            concepto: 'Venta Local',
            cantidad: qty,
            precioUnitario: price,
            total: qty * price,
            detalle: 'Venta Local',
            usuario: currentUser?.email || 'unknown'
        };

        try {
            await addDoc(collection(db, "ventas"), venta);
            await updateInventoryStock("Botellón", qty);
            
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'success',
                title: 'Venta registrada',
                showConfirmButton: false,
                timer: 3000
            });
            setQtyLocal('');
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo guardar la venta', 'error');
        }
    };

    const handleOtroServicio = async () => {
        const desc = descOtro.trim();
        const price = parseFloat(priceOtro) || 0;
        const qty = parseInt(qtyOtro) || 1;

        if (!desc) {
            Swal.fire('Aviso', 'Falta descripción', 'warning');
            return;
        }

        const venta = {
            businessId,
            fecha: new Date().toISOString(),
            timestamp: Date.now(),
            createdAt: serverTimestamp(),
            tipo: 'venta',
            subtipo: 'otro',
            concepto: 'Otros',
            cantidad: qty,
            precioUnitario: price,
            total: qty * price,
            detalle: desc,
            usuario: currentUser?.email || 'unknown'
        };

        try {
            await addDoc(collection(db, "ventas"), venta);
            await updateInventoryStock(desc, qty);
            
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'success',
                title: 'Servicio registrado',
                showConfirmButton: false,
                timer: 3000
            });
            setDescOtro('');
            setPriceOtro('');
            setQtyOtro('');
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo guardar el servicio', 'error');
        }
    };

    const handleDelivery = async (emp) => {
        const qtyStr = deliveryQtys[emp.id];
        const qty = parseInt(qtyStr);
        if (!qty || qty <= 0) {
            Swal.fire('Aviso', 'Ingresa una cantidad válida', 'warning');
            return;
        }

        const price = config.precioDelivery !== undefined ? config.precioDelivery : 25;
        const venta = {
            businessId,
            fecha: new Date().toISOString(),
            timestamp: Date.now(),
            createdAt: serverTimestamp(),
            tipo: 'venta',
            subtipo: 'delivery',
            concepto: 'Delivery',
            cantidad: qty,
            precioUnitario: price,
            total: qty * price,
            detalle: `Delivery: ${emp.nombre}`,
            repartidorId: emp.id,
            usuario: currentUser?.email || 'unknown'
        };

        try {
            await addDoc(collection(db, "ventas"), venta);
            await updateInventoryStock("Botellón", qty);
            
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'success',
                title: 'Delivery registrado',
                showConfirmButton: false,
                timer: 3000
            });
            setDeliveryQtys(prev => ({ ...prev, [emp.id]: '' }));
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo guardar el delivery', 'error');
        }
    };

    const handleDeliveryQtyChange = (id, val) => {
        setDeliveryQtys(prev => ({ ...prev, [id]: val }));
    };

    const getPeriodTotalForDelivery = (repartidorId) => {
        return activeVentasPlanta
            .filter(v => {
                const sub = (v.subtipo || '').toLowerCase();
                return sub === 'delivery' && v.repartidorId === repartidorId;
            })
            .reduce((acc, curr) => acc + (parseInt(curr.cantidad) || 0), 0);
    };

    const handleAddRepartidor = async () => {
        const result = await Swal.fire({
            title: 'Nuevo Personal de Delivery',
            input: 'text',
            inputLabel: 'Nombre del Delivery',
            showCancelButton: true,
            confirmButtonText: 'Crear',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: '#ff4757',
            background: '#0e2036',
            color: '#fff'
        });

        if (result.isConfirmed && result.value && result.value.trim()) {
            try {
                await addDoc(collection(db, "empleados"), {
                    businessId,
                    nombre: result.value.trim(),
                    activo: true,
                    carga: 0,
                    cargo: 'Delivery',
                    createdAt: serverTimestamp()
                });
                Swal.fire({ title: '¡Éxito!', text: 'Delivery agregado', icon: 'success', background: '#0e2036', color: '#fff' });
            } catch (error) {
                console.error(error);
                Swal.fire({ title: 'Error', text: 'No se pudo agregar el repartidor', icon: 'error', background: '#0e2036', color: '#fff' });
            }
        }
    };

    return (
        <div id="view-planta" className="view active animate__animated animate__fadeIn" style={{ maxWidth: '1400px', margin: '0 auto' }}>
            <div className="produccion-glass-card ph-header-card animate__animated animate__fadeInDown" style={{ marginBottom: '30px' }}>
                <div className="card-header-premium" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '20px', flexWrap: 'wrap', gap: '15px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className="glow-icon-box glow-blue" style={{ width: '45px', height: '45px', fontSize: '22px', flexShrink: 0 }}>
                            <i className="bi bi-water"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0, fontSize: '22px' }}>Gestión de Ventas Planta</h3>
                    </div>
                </div>
            </div>

            <div className="planta-main-grid animate__animated animate__fadeInUp">
                {/* Tarjeta Planta (Mismo tamaño y estilo) */}
                <div className="produccion-glass-card" style={{ padding: '25px' }}>
                    <div className="card-header-premium" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '15px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box glow-blue" style={{ width: '40px', height: '40px', fontSize: '20px' }}>
                                <i className="bi bi-shop"></i>
                            </div>
                            <h3 className="premium-title" style={{ margin: 0, fontSize: '20px' }}>Venta Local</h3>
                        </div>
                        <div className="header-controls-mobile-show" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ background: 'rgba(0,193,182,0.1)', padding: '5px 12px', borderRadius: '10px', color: 'var(--primary)', fontWeight: 'bold' }}>
                                {loadingData ? <Skeleton width="40px" height="20px" /> : localTotalBottles}
                            </div>
                        </div>
                    </div>

                    <div className="quick-actions">
                        <div className="prod-input-group" style={{ margin: 0 }}>
                            <label htmlFor="qtyLocal" style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>Cantidad de Botellones</span>
                                <span style={{ color: 'var(--primary)' }}>{config.precioLocal !== undefined ? config.precioLocal : 25} RD$ c/u</span>
                            </label>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'nowrap', alignItems: 'center', width: '100%' }}>
                                <input
                                    type="number"
                                    id="qtyLocal"
                                    className="prod-modern-input"
                                    style={{ flex: 1, minWidth: '0', margin: 0 }}
                                    placeholder="Cant."
                                    value={qtyLocal}
                                    onChange={(e) => setQtyLocal(e.target.value)}
                                    onFocus={(e) => (qtyLocal === 0 || qtyLocal === '0') && setQtyLocal('')}
                                    min="0"
                                    inputMode="decimal"
                                />
                                <button className="btn-premium-grad btn-compact-venta" id="btnLocal" onClick={handleVentaLocal} style={{ margin: 0 }} disabled={loadingData}>
                                    <span>Vender</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Sección Delivery (Repartidores) */}
                <div className="produccion-glass-card" id="card-delivery-planta" style={{ padding: '25px' }}>
                    <div className="card-header-premium" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '15px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box glow-blue" style={{ width: '40px', height: '40px', fontSize: '20px' }}>
                                <i className="bi bi-bicycle"></i>
                            </div>
                            <h3 className="premium-title" style={{ margin: 0, fontSize: '20px' }}>Delivery</h3>
                        </div>
                        <button className="btn-action-glass" id="btnAddRepartidor" onClick={handleAddRepartidor} style={{ width: 'auto', padding: '5px 15px', color: 'var(--primary)' }} disabled={loadingData}>
                            <i className="bi bi-person-plus"></i> Nuevo
                        </button>
                    </div>

                    <div id="repartidoresList" className="repartidores-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '15px' }}>
                        {loadingData ? (
                            [1, 2, 3].map(i => (
                                <div key={i} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '12px', padding: '15px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                                    <Skeleton width="100px" height="20px" className="mb-2" />
                                    <Skeleton width="100%" height="38px" />
                                </div>
                            ))
                        ) : activeRepartidores.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', textAlign: 'center', gridColumn: '1 / -1' }}>No hay repartidores activos configurados.</p>
                        ) : (
                            activeRepartidores.map(emp => {
                                const periodDelivery = getPeriodTotalForDelivery(emp.id);
                                return (
                                    <div key={emp.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '12px', padding: '15px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                                        <div className="emp-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <span style={{ fontWeight: '600', color: 'white' }}>{emp.nombre}</span>
                                            <div className="badge-total-hoy" title="Ventas del Periodo" style={{ background: 'rgba(0,193,182,0.1)', color: 'var(--primary)', padding: '2px 10px', borderRadius: '8px', fontSize: '14px', fontWeight: '800' }}>
                                                {periodDelivery}
                                            </div>
                                        </div>
                                        <div className="emp-actions" style={{ display: 'flex', gap: '10px' }}>
                                            <input
                                                type="number"
                                                id={`qty-${emp.id}`}
                                                placeholder="Cant."
                                                className="prod-modern-input"
                                                style={{ flex: 1, padding: '8px' }}
                                                value={deliveryQtys[emp.id] || ''}
                                                onChange={(e) => handleDeliveryQtyChange(emp.id, e.target.value)}
                                                onFocus={(e) => (deliveryQtys[emp.id] === 0 || deliveryQtys[emp.id] === '0') && handleDeliveryQtyChange(emp.id, '')}
                                            />
                                            <button className="btn-premium-grad" onClick={() => handleDelivery(emp)} style={{ width: '45px', padding: 0, margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }} disabled={loadingData}>
                                                <i className="bi bi-plus-lg"></i>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Otro Servicio */}
                <div className="produccion-glass-card" style={{ padding: '25px' }}>
                    <div className="card-header-premium" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '15px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box glow-blue" style={{ width: '40px', height: '40px', fontSize: '20px' }}>
                                <i className="bi bi-stars"></i>
                            </div>
                            <h3 className="premium-title" style={{ margin: 0, fontSize: '20px' }}>Otro Servicio</h3>
                        </div>
                        <div className="header-controls-mobile-show" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ background: 'rgba(0,193,182,0.1)', padding: '5px 12px', borderRadius: '10px', color: 'var(--primary)', fontWeight: 'bold' }}>
                                {loadingData ? <Skeleton width="40px" height="20px" /> : otrosTotalQty}
                            </div>
                        </div>
                    </div>

                    {/* Quick Actions Panel */}
                    <div className="quick-services-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '10px', marginBottom: '20px' }}>
                        {[
                            { label: 'Hielo', price: config.precioHielo !== undefined ? config.precioHielo : 0, icon: 'bi-snow' },
                            { label: 'Botellita (Un)', price: config.precioBotellitas !== undefined ? config.precioBotellitas : 0, icon: 'bi-droplet' },
                            { label: 'Botellita (Far)', price: config.precioBotellitasFardo !== undefined ? config.precioBotellitasFardo : 0, icon: 'bi-box-fill' },
                            { label: 'Botellón Nuevo', price: config.precioBotellonNuevo !== undefined ? config.precioBotellonNuevo : 0, icon: 'bi-plus-circle' }
                        ].filter(service => service.price > 0).map(service => (
                            <button
                                key={service.label}
                                onClick={() => {
                                    setDescOtro(service.label);
                                    setPriceOtro(service.price.toString());
                                    setQtyOtro('1');
                                }}
                                style={{
                                    background: 'rgba(255,255,255,0.05)',
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    padding: '10px',
                                    borderRadius: '12px',
                                    color: 'white',
                                    fontSize: '12px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: '5px',
                                    transition: 'all 0.2s',
                                    minWidth: '0'
                                }}
                                onMouseOver={(e) => e.currentTarget.style.background = 'rgba(0,193,182,0.15)'}
                                onMouseOut={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                            >
                                <i className={`bi ${service.icon}`} style={{ fontSize: '18px', color: 'var(--primary)' }}></i>
                                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%', textAlign: 'center' }}>{service.label}</span>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>${service.price}</span>
                            </button>
                        ))}
                    </div>

                    <div className="quick-actions" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '15px' }}>
                        <div className="prod-input-group" style={{ margin: 0, gridColumn: 'span 2' }}>
                            <label htmlFor="descOtro">Descripción</label>
                            <input
                                type="text"
                                id="descOtro"
                                placeholder="Ej: Funda de Hielo"
                                className="prod-modern-input"
                                value={descOtro}
                                onChange={(e) => setDescOtro(e.target.value)}
                            />
                        </div>
                        <div className="prod-input-group" style={{ margin: 0 }}>
                            <label htmlFor="priceOtro">Precio</label>
                            <input
                                type="number"
                                id="priceOtro"
                                placeholder="RD$"
                                className="prod-modern-input"
                                value={priceOtro}
                                onChange={(e) => setPriceOtro(e.target.value)}
                                onFocus={(e) => (priceOtro === 0 || priceOtro === '0') && setPriceOtro('')}
                            />
                        </div>
                        <div className="prod-input-group" style={{ margin: 0 }}>
                            <label htmlFor="qtyOtro">Cant.</label>
                            <input
                                type="number"
                                id="qtyOtro"
                                className="prod-modern-input"
                                value={qtyOtro}
                                onChange={(e) => setQtyOtro(e.target.value)}
                                onFocus={(e) => (qtyOtro === 0 || qtyOtro === '0') && setQtyOtro('')}
                            />
                        </div>
                    </div>
                    
                    {/* Botón Acción (Fuera de la grilla) */}
                    <div className="btn-center-desktop" style={{ marginTop: '20px' }}>
                        <button className="btn-premium-grad full-width" id="btnOtro" onClick={handleOtroServicio} style={{ margin: 0 }}>
                            <i className="bi bi-plus-lg desktop-hide" style={{ marginRight: '5px' }}></i>
                            <span className="desktop-hide">Agregar Servicio</span>
                            <span className="mobile-hide">Vender</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Planta;
