import React, { useState, useMemo, useEffect } from 'react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import { 
    collection, addDoc, serverTimestamp, doc, 
    updateDoc, increment, query, where, getDocs, 
    runTransaction 
} from 'firebase/firestore';
import Swal from 'sweetalert2';
import { useNavigate } from 'react-router-dom';

const Camion = () => {
    const { config, clientes, empleados, activeVentasCamion, loadingData, businessId } = useData();
    const { currentUser } = useAuth();
    const navigate = useNavigate();

    const [qtyCamion, setQtyCamion] = useState('');
    const [qtyVacios, setQtyVacios] = useState('');
    const [selectedClientId, setSelectedClientId] = useState('');
    const [selectedChoferId, setSelectedChoferId] = useState('');
    const [comment, setComment] = useState('');
    const [loading, setLoading] = useState(false);

    // Filter active drivers
    const choferes = useMemo(() => {
        if (!empleados) return [];
        return empleados.filter(e => e.activo !== false);
    }, [empleados]);

    // Calculate "Total Hoy" for Truck sales (quantity of bottles) - Robust Parity
    const totalHoy = useMemo(() => {
        return activeVentasCamion
            .filter(v => (v.subtipo || '').toLowerCase() === 'camion' || (v.tipo || '').toLowerCase() === 'camión' || (v.concepto || '').toLowerCase().includes('camión'))
            .reduce((acc, curr) => acc + (parseInt(curr.cantidad) || 0), 0);
    }, [activeVentasCamion]);

    // Helper to find and update inventory stock
    const updateInventoryStock = async (itemName, qtyToDeduct) => {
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
                    const newStock = Math.max(0, currentStock - qtyToDeduct);
                    transaction.update(itemRef, { cantidadActual: newStock });
                });
            }
        } catch (e) {
            console.error("Inventory deduction failed:", e);
        }
    };

    const handleVentaCamion = async () => {
        const qty = parseInt(qtyCamion);
        if (isNaN(qty) || qty <= 0) {
            Swal.fire('Error', 'Ingresa una cantidad mayor a 0 para camión', 'warning');
            return;
        }

        // 1. Determine Pricing and Client Info
        let finalPrice = config?.precioCamion || 30;
        let clienteNombre = 'Casual';
        let clientDetails = '';

        const clientObj = clientes?.find(c => c.id === selectedClientId);
        if (clientObj) {
            clienteNombre = clientObj.nombre;
            finalPrice = parseFloat(clientObj.precioEspecial) || finalPrice;
            clientDetails = ` | Cliente: ${clientObj.nombre} (${clientObj.direccion || ''})`;
        }

        // 2. Modality Prompt (Con Ayudante / Solo)
        const modalityResult = await Swal.fire({
            title: '🚚 Modalidad de Venta',
            text: '¿Cómo se realizó este despacho?',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: '<i class="bi bi-people-fill"></i> Con Acompañado',
            cancelButtonText: '<i class="bi bi-person-fill"></i> Solo',
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: 'var(--secondary)',
            reverseButtons: true,
            background: 'var(--bg-main)',
            color: 'var(--text-main)',
            customClass: { popup: 'premium-modal' }
        });

        // If dismissed (clicked outside or esc), abort
        if (modalityResult.dismiss === Swal.DismissReason.backdrop || modalityResult.dismiss === Swal.DismissReason.esc) return;

        const modeVal = modalityResult.isConfirmed ? 'Acompañado' : 'Solo';

        // 3. Payment Status Prompt
        const payResult = await Swal.fire({
            title: '💰 Estado de Pago',
            text: '¿El cliente pagó este pedido ahora?',
            icon: 'info',
            showCancelButton: true,
            confirmButtonText: '✅ SÍ, PAGADO',
            cancelButtonText: '❌ NO, FIADO',
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: '#ff4757',
            background: '#0e2036',
            color: '#fff',
            customClass: { popup: 'premium-modal' }
        });

        if (payResult.dismiss === Swal.DismissReason.backdrop || payResult.dismiss === Swal.DismissReason.esc) return;

        const estadoPago = payResult.isConfirmed ? 'pagado' : 'pendiente';
        const finalComment = comment.trim();
        const descripcion = modeVal + (finalComment ? ` - ${finalComment}` : '');
        const totalCalculado = qty * finalPrice;
        const vacios = parseInt(qtyVacios) || 0;
        const hora = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

        setLoading(true);
        try {
            const ventaData = {
                businessId,
                timestamp: Date.now(),
                createdAt: serverTimestamp(),
                vendedor: currentUser?.email || 'sistema',
                hora,
                tipo: 'venta',
                subtipo: 'camion',
                concepto: 'Venta Camión',
                detalles: (descripcion || '-') + clientDetails,
                cantidad: qty,
                botellonesVacios: vacios,
                precioUnitario: finalPrice,
                total: totalCalculado,
                clienteId: selectedClientId || null,
                clienteNombre,
                estadoPago,
                modalidad: modeVal,
                choferId: selectedChoferId || null,
                empleadoId: selectedChoferId || null
            };

            await addDoc(collection(db, "ventas"), ventaData);
            
            // Create system notification
            await addDoc(collection(db, "notificaciones"), {
                businessId,
                type: 'sistema',
                title: 'Venta Registrada',
                message: `Se registró una venta de camión (${qty} bot.) por ${totalCalculado} RD$.`,
                target: '/historial',
                timestamp: Date.now(),
                icon: 'bi-cart-check-fill'
            });
            
            // Deduct from inventory (Botellón)
            await updateInventoryStock("Botellón", qty);

            if (selectedChoferId) {
                const chofer = empleados?.find(e => e.id === selectedChoferId);
                if (chofer) {
                    const comisionPorBotellon = parseFloat(chofer.comisionBotellon) || 0;
                    const comisionTotal = qty * comisionPorBotellon;
                    const todayStr = new Date().toDateString();
                    const incrementDay = (todayStr !== chofer.lastWorkDate) ? 1 : 0;

                    await updateDoc(doc(db, "empleados", selectedChoferId), {
                        comisionesAcum: increment(comisionTotal),
                        diasTrabajadosAcum: increment(incrementDay),
                        lastWorkDate: todayStr
                    });
                }
            }

            Swal.fire({
                icon: 'success',
                title: 'Venta Registrada',
                toast: true,
                position: 'top-end',
                showConfirmButton: false,
                timer: 3000,
                background: 'var(--bg-card)',
                color: 'var(--text-main)'
            });

            // Reset only if the component is still mounted
            setQtyCamion('');
            setQtyVacios('');
            setComment('');
            setSelectedChoferId('');
            setSelectedClientId('');

        } catch (error) {
            console.error("Error registering camion sale:", error);
            Swal.fire('Error', 'No se pudo registrar la venta', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div id="view-camion" className="view active notranslate animate__animated animate__fadeIn" style={{ maxWidth: '800px', margin: '0 auto' }}>
            {/* Header Card */}
            <div className="produccion-glass-card ph-header-card animate__animated animate__fadeInDown" style={{ marginBottom: '25px' }}>
                <div className="card-header-premium" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className="glow-icon-box glow-blue" style={{ width: '45px', height: '45px', fontSize: '22px', flexShrink: 0 }}>
                            <i className="bi bi-truck"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0, fontSize: '22px' }}>Venta Camión</h3>
                    </div>
                    <div className="badge-total-hoy" title="Ventas del Periodo" style={{ background: 'rgba(0,193,182,0.1)', color: 'var(--primary)', padding: '5px 15px', borderRadius: '12px', fontSize: '18px', fontWeight: '800', boxShadow: '0 0 15px rgba(0,193,182,0.15)' }}>
                        {totalHoy}
                    </div>
                </div>
            </div>

            {/* Form Card */}
            <div className="produccion-glass-card animate__animated animate__fadeInUp" style={{ padding: '25px' }}>
                <div className="camion-form-grid">

                    {/* Cliente Selection */}
                    <div className="prod-input-group">
                        <div className="label-row-between" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                            <label htmlFor="clienteCamionSelector" style={{ margin: 0 }}>Cliente</label>
                            <button
                                onClick={() => navigate('/clientes')}
                                className="btn-action-glass"
                                style={{ width: 'auto', padding: '3px 12px', color: 'var(--primary)' }}
                            >
                                <i className="bi bi-gear-fill"></i> Gestionar
                            </button>
                        </div>
                        <select
                            id="clienteCamionSelector"
                            className="prod-modern-input"
                            value={selectedClientId || ''}
                            onChange={(e) => setSelectedClientId(e.target.value)}
                        >
                            <option value="">Cliente Casual ({config?.precioCamion || 30} RD$)</option>
                            {clientes?.map(c => (
                                <option key={c.id} value={c.id}>
                                    {c.nombre} - RD${c.precioEspecial || config?.precioCamion || 30}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Qty Inputs Grid */}
                    <div className="input-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                        <div className="prod-input-group" style={{ margin: 0 }}>
                            <label htmlFor="qtyCamion">Llenos ({config?.precioCamion || 35} RD$)</label>
                            <input
                                type="number"
                                id="qtyCamion"
                                className="prod-modern-input"
                                placeholder="Cant."
                                value={qtyCamion}
                                onChange={(e) => setQtyCamion(e.target.value)}
                                inputMode="decimal"
                            />
                        </div>
                        <div className="prod-input-group" style={{ margin: 0 }}>
                            <label htmlFor="qtyCamionVacios">Vacíos Recogidos</label>
                            <input
                                type="number"
                                id="qtyCamionVacios"
                                className="prod-modern-input"
                                placeholder="Cant."
                                value={qtyVacios}
                                onChange={(e) => setQtyVacios(e.target.value)}
                                inputMode="decimal"
                            />
                        </div>
                    </div>

                    {/* Optional Comment */}
                    <div className="prod-input-group" style={{ marginBottom: '15px' }}>
                        <label htmlFor="commentCamion">Comentario (Opcional)</label>
                        <input
                            type="text"
                            id="commentCamion"
                            className="prod-modern-input"
                            placeholder="Añada detalles extra si es necesario..."
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                        />
                    </div>

                    {/* Main Action Button */}
                    <button
                        className="btn-premium-grad full-width"
                        id="btnCamion"
                        onClick={handleVentaCamion}
                        disabled={loading}
                        style={{ height: '54px', fontSize: '16px', borderRadius: '12px', marginTop: '10px' }}
                    >
                        {loading ? (
                            <><span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Procesando...</>
                        ) : (
                            <><i className="bi bi-check-circle-fill desktop-hide" style={{ marginRight: '8px' }}></i>
                                <span className="desktop-hide" style={{ fontSize: '15px' }}>Registrar Venta</span>
                                <span className="mobile-hide">Vender</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Camion;
