import React, { useMemo, useEffect } from 'react';
import { useData } from '../context/DataContext';
import { formatCurrency, formatTime, sanitizePhone } from '../utils/formatters';
import Swal from 'sweetalert2';
import { db } from '../services/firebase';
import { doc, updateDoc, writeBatch, serverTimestamp, collection, query, where, getDocs } from 'firebase/firestore';


const Dashboard = ({ setActiveTab }) => {
    const { ventasDelDia, ventas, clientes, loadingData, config } = useData();

    // Helper to determine visual styles and labels for transactions
    const getActivityVisuals = (venta) => {
        const tipo = (venta.tipo || '').toLowerCase();
        const subtipo = (venta.subtipo || '').toLowerCase();
        const concepto = (venta.concepto || '').toLowerCase();
        const desc = (venta.descripcion || '').toLowerCase();

        // 1. Is it a Gasto?
        if (tipo === 'gasto' || venta.total < 0 || concepto.includes('gasto') || venta.categoria === 'Gasto') {

            // Smartly abbreviate long categories so they don't break the UI
            let cat = (venta.categoria || venta.descripcion || 'Gasto').replace(/registrado/gi, '').trim();

            // Handle specific known long words gracefully first
            if (cat.toLowerCase().includes('mantenimiento')) {
                cat = cat.replace(/mantenimiento/gi, 'Mtto.');
            }

            // General safeguard for any remaining long strings in mobile view
            if (cat.length > 18) {
                cat = cat.substring(0, 15) + '...';
            }

            return {
                icon: 'bi-cash-stack',
                colorClass: 'danger',
                colorCode: '#ff4757',
                bgCode: 'rgba(255, 71, 87, 0.1)',
                title: 'Gasto',
                subtitle: cat
            };
        }

        // 2. Is it a Truck Sale (Camión)?
        if (subtipo === 'camion' || tipo === 'camión' || concepto.includes('camión') || concepto.includes('camion')) {
            // Extract "Solo" or "Ayudante" from details/description
            let modalidad = 'Camión';
            const fullDesc = (venta.detalles || venta.descripcion || '').toLowerCase();
            if (fullDesc.includes('solo') || (venta.modalidad || '').toLowerCase() === 'solo') modalidad = 'Solo';
            else if (fullDesc.includes('ayudante') || fullDesc.includes('acompañado') || (venta.modalidad || '').toLowerCase() === 'acompañado') modalidad = 'Acompañado';

            return {
                icon: 'bi-truck',
                colorClass: 'info',
                colorCode: '#00c2ff', // Brighter, more vibrant blue
                bgCode: 'rgba(0, 194, 255, 0.1)',
                title: venta.clienteNombre || 'Cliente Casual',
                subtitle: modalidad
            };
        }

        // 3. Is it a Delivery?
        if (subtipo === 'delivery' || tipo === 'delivery' || concepto.includes('delivery')) {
            return {
                icon: 'bi-bicycle',
                colorClass: 'success',
                colorCode: 'var(--primary)',
                bgCode: 'rgba(0, 193, 182, 0.1)',
                title: venta.clienteNombre || venta.concepto || 'Delivery',
                subtitle: venta.detalles || 'Ruta'
            };
        }

        // 4. Default to Planta / Local / General Sales
        return {
            icon: 'bi-shop',
            colorClass: 'primary',
            colorCode: 'var(--primary)',
            bgCode: 'rgba(0, 193, 182, 0.1)', // Primary color with opacity
            title: venta.concepto || 'Venta Planta',
            subtitle: venta.subtipo || 'Local'
        };
    };
    const [drawerOpen, setDrawerOpen] = React.useState(false);
    const [selectedDebtorId, setSelectedDebtorId] = React.useState(null);

    // Touch handlers for Drawer swipe-to-close
    const [touchStartX, setTouchStartX] = React.useState(null);
    const [touchCurrentX, setTouchCurrentX] = React.useState(null);

    const handleTouchStart = (e) => {
        setTouchStartX(e.targetTouches[0].clientX);
    };

    const handleTouchMove = (e) => {
        setTouchCurrentX(e.targetTouches[0].clientX);
    };

    const handleTouchEnd = () => {
        if (!touchStartX || !touchCurrentX) return;
        const diffX = touchCurrentX - touchStartX;

        // Swipe Right (at least 70px threshold)
        if (diffX > 70) {
            setDrawerOpen(false);
        }

        setTouchStartX(null);
        setTouchCurrentX(null);
    };

    // Calculate Stats
    // Expose utility functions to window for SweetAlert2
    useEffect(() => {
        window.payAllDebts = (clientId, clientName) => {
            Swal.fire({
                title: '¿Saldar todo?',
                text: `¿Estás seguro de marcar todas las deudas de ${clientName} como pagadas?`,
                icon: 'warning',
                showCancelButton: true
            }).then(async (result) => {
                if (result.isConfirmed) {
                    try {
                        Swal.showLoading();
                        
                        // Extraer facturas pendientes localmente
                        const deudas = ventas.filter(v => v.clienteId === clientId && v.estadoPago === "pendiente");

                        if (deudas.length === 0) {
                            Swal.fire('Info', 'No hay deudas pendientes.', 'info');
                            return;
                        }

                        const batch = writeBatch(db);
                        deudas.forEach(v => {
                            const docRef = doc(db, "ventas", v.id);
                            batch.update(docRef, {
                                estadoPago: 'pagado',
                                pagadoEl: serverTimestamp()
                            });
                        });

                        await batch.commit();
                        Swal.fire({
                            icon: 'success',
                            title: 'Saldado',
                            text: `Todas las deudas de ${clientName} han sido saldadas.`,
                            timer: 2000,
                            showConfirmButton: false
                        });
                    } catch (error) {
                        console.error("Error saldando deudas:", error);
                        Swal.fire('Error', 'No se pudo procesar el pago.', 'error');
                    }
                }
            });
        };

        window.markAsPaid = (id) => {
            Swal.fire({
                title: '¿Pagar factura?',
                text: '¿Deseas marcar esta factura individual como pagada?',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Sí, pagar'
            }).then(async (result) => {
                if (result.isConfirmed) {
                    try {
                        const docRef = doc(db, "ventas", id);
                        await updateDoc(docRef, {
                            estadoPago: 'pagado',
                            pagadoEl: serverTimestamp()
                        });
                        Swal.fire({
                            icon: 'success',
                            title: 'Pagado',
                            timer: 1500,
                            showConfirmButton: false
                        });
                    } catch (error) {
                        console.error("Error pagando factura:", error);
                    }
                }
            });
        };

        window.cobrarWhatsApp = (clientId, total) => {
            const client = clientes.find(c => c.id === clientId);
            if (!client || !client.telefono) {
                Swal.fire({
                    title: 'Atención',
                    text: 'El cliente no tiene un teléfono registrado.',
                    icon: 'warning'
                });
                return;
            }
            const phone = sanitizePhone(client.telefono);
            const msg = `¡Hola ${client.nombre}! 👋\n\nTe saludamos de *Agua AWA* 💧\n\nTe escribimos para recordarte que tienes un balance pendiente de *${formatCurrency(total)}*.\n\nCualquier duda, estamos a tu disposición. ¡Gracias por tu preferencia! ✨`;
            const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
            window.open(url, '_blank');
        };

        window.registrarAbonoGlobal = async (activeDebtorId, clientIdName) => {
            const groupDebts = ventas.filter(v => (v.clienteId || 'casual') === activeDebtorId && (v.estadoPago?.toLowerCase() === 'pendiente' || v.estado?.toLowerCase() === 'pendiente'));
            
            if (!groupDebts || groupDebts.length === 0) {
                 return Swal.fire('Error', 'Este cliente no tiene facturas pendientes', 'error');
            }

            const total = groupDebts.reduce((sum, v) => sum + (parseFloat(v.total) || 0) - (parseFloat(v.abono) || 0), 0);

            const { value: montoStr } = await Swal.fire({
                title: 'Abonar a la Cuenta',
                text: `Balance pendiente: ${formatCurrency(total)}`,
                input: 'number',
                inputLabel: 'Monto del Abono Global',
                inputPlaceholder: 'Ingresa el monto...',
                showCancelButton: true,
                confirmButtonText: 'Distribuir Abono',
                cancelButtonText: 'Cancelar',
                background: 'var(--bg-card)',
                color: 'white',
                confirmButtonColor: 'var(--primary)',
                inputAttributes: {
                    min: 1,
                    max: total,
                    step: 'any'
                },
                validationMessage: 'Monto inválido'
            });

            if (montoStr) {
                const monto = parseFloat(montoStr);
                if (isNaN(monto) || monto <= 0 || monto > total) {
                    return Swal.fire('Error', 'Monto no válido o excede la deuda total', 'error');
                }

                try {
                    Swal.fire({ title: 'Procesando...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                    const sortedDebts = [...groupDebts].sort((a, b) => new Date(a.timestamp || 0) - new Date(b.timestamp || 0));
                    
                    const batch = writeBatch(db);
                    let abonoRestante = monto;

                    for (const v of sortedDebts) {
                        if (abonoRestante <= 0) break;
                        
                        const docRef = doc(db, "ventas", v.id);
                        const vTotal = parseFloat(v.total) || 0;
                        const vAbonoActual = parseFloat(v.abono) || 0;
                        const vBalance = vTotal - vAbonoActual;
                        
                        if (vBalance <= 0) continue;

                        let montoAplicar = 0;
                        let nuevoAbono = 0;
                        let estadoFinal = 'pendiente';

                        if (abonoRestante >= vBalance) {
                            montoAplicar = vBalance;
                            nuevoAbono = vTotal;
                            estadoFinal = 'pagado';
                        } else {
                            montoAplicar = abonoRestante;
                            nuevoAbono = vAbonoActual + abonoRestante;
                        }

                        abonoRestante -= montoAplicar;

                        batch.update(docRef, {
                            abono: nuevoAbono,
                            estadoPago: estadoFinal,
                            pagadoEl: estadoFinal === 'pagado' ? serverTimestamp() : null,
                            lastAbonoDate: serverTimestamp()
                        });
                    }

                    await batch.commit();

                    Swal.fire({
                        icon: 'success',
                        title: 'Abono Distribuido',
                        text: `Se ha abonado ${formatCurrency(monto)} a la cuenta de ${clientIdName}.`,
                        timer: 2000,
                        showConfirmButton: false
                    });
                } catch (error) {
                    console.error("Error distribuyendo abono:", error);
                    Swal.fire('Error', 'Hubo un error guardando el abono', 'error');
                }
            }
        };

        return () => {
            delete window.payAllDebts;
            delete window.markAsPaid;
            delete window.cobrarWhatsApp;
            delete window.registrarAbonoGlobal;
        };
    }, [clientes, ventas]);

    const stats = useMemo(() => {
        let totalVentas = 0;
        let totalGastos = 0;
        let totalBotellones = 0;
        let deudaGeneradaHoy = 0;

        ventasDelDia.forEach(v => {
            const monto = parseFloat(v.total) || 0;
            const absMonto = Math.abs(monto);
            const tipo = (v.tipo || '').toLowerCase();
            const subtipo = (v.subtipo || v.subTipo || '').toLowerCase();
            const concepto = (v.concepto || '').toLowerCase();
            const categoria = (v.categoria || '').toLowerCase();
            const descripcion = (v.descripcion || '').toLowerCase();

            // Unified Robust Gasto Logic (Sync with showDetails)
            const isGasto = tipo === 'gasto' || subtipo === 'gasto' || monto < 0 ||
                concepto.includes('gasto') || descripcion.includes('gasto') || categoria === 'gasto';

            if (isGasto) {
                totalGastos += absMonto;
            } else if (monto > 0) {
                // 2. It's an Income/Venta
                totalVentas += monto;

                // Track unpaid balance from today's sales
                const status = (v.estadoPago || v.estado || '').toLowerCase().trim();
                if (status === 'pendiente') {
                    const balance = monto - (parseFloat(v.abono) || 0);
                    deudaGeneradaHoy += Math.max(0, balance);
                }

                // 3. Count Bottles (Robust check)
                const isBottleSale =
                    v.cantidad &&
                    (subtipo === 'local' || subtipo === 'camion' || subtipo === 'delivery' ||
                        concepto.includes('botellón') || concepto.includes('venta') ||
                        tipo === 'local' || tipo === 'camión' || tipo === 'delivery');

                if (isBottleSale) {
                    totalBotellones += parseInt(v.cantidad) || 0;
                }
            }
        });

        // Global Pending Debt (Accounts Receivable) - Reflecting Abonos
        const totalDeuda = ventas.reduce((sum, v) => {
            const status = (v.estadoPago || v.estado || '').toLowerCase().trim();
            if (status === 'pendiente') {
                const balance = (parseFloat(v.total) || 0) - (parseFloat(v.abono) || 0);
                return sum + Math.max(0, balance);
            }
            return sum;
        }, 0);

        return {
            ventas: totalVentas,
            gastos: totalGastos,
            neto: totalVentas - totalGastos - deudaGeneradaHoy,
            botellones: totalBotellones,
            porCobrar: totalDeuda,
            deudaHoy: deudaGeneradaHoy
        };
    }, [ventasDelDia, ventas]);

    const showDetails = (type) => {
        let title = '';
        let html = '';
        let icon = 'info';

        const todayActivities = ventasDelDia;

        // Helper for consistent detail filtering
        const isGasto = (v) => {
            const t = (v.tipo || '').toLowerCase();
            const s = (v.subtipo || v.subTipo || '').toLowerCase();
            const c = (v.concepto || '').toLowerCase();
            const cat = (v.categoria || '').toLowerCase();
            return t === 'gasto' || s === 'gasto' || v.monto < 0 || v.total < 0 || c.includes('gasto') || v.descripcion?.toLowerCase().includes('gasto') || cat === 'gasto';
        };

        switch (type) {
            case 'ventas':
                title = 'Detalle de Ventas';
                icon = undefined; // Remove standard SWAL icon for space
                const sales = todayActivities.filter(v => !isGasto(v));
                html = `
                    <div style="text-align: left; max-height: 480px; overflow-y: auto; padding-right: 5px;">
                        <div class="detail-header-card success">
                            <span class="label">Total Reportado</span>
                            <span class="value">${formatCurrency(sales.reduce((acc, s) => acc + (parseFloat(s.total) || 0), 0))}</span>
                        </div>
                        <div style="display: flex; flex-direction: column; gap: 12px;">
                            ${sales.map(s => {
                    const visuals = getActivityVisuals(s);
                    return `
                                <div class="detail-card-item">
                                    <div class="d-flex align-items-center gap-3" style="min-width: 0; flex: 1;">
                                        <div class="detail-icon-box" style="background: ${visuals.bgCode}; color: ${visuals.colorCode};">
                                            <i class="bi ${visuals.icon}"></i>
                                        </div>
                                        <div style="min-width: 0; flex: 1;">
                                            <div class="detail-title">${s.concepto || visuals.title}</div>
                                            <div class="detail-subtitle">
                                                <span>${s.clienteNombre || 'Cliente Casual'}</span> • <span>${formatTime(s.timestamp)}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="detail-amount-badge success">
                                        ${formatCurrency(s.total)}
                                    </div>
                                </div>
                                `;
                }).join('')}
                            ${sales.length === 0 ? '<div style="text-align:center; padding: 40px; opacity: 0.5;">No hay ventas registradas en este periodo.</div>' : ''}
                        </div>
                    </div>
                `;
                break;
            case 'gastos':
                title = 'Detalle de Gastos';
                icon = undefined;
                const expenses = todayActivities.filter(v => isGasto(v));
                html = `
                    <div style="text-align: left; max-height: 480px; overflow-y: auto; padding-right: 5px;">
                        <div class="detail-header-card danger">
                            <span class="label">Total Gastos</span>
                            <span class="value">${formatCurrency(expenses.reduce((acc, e) => acc + Math.abs(parseFloat(e.total) || 0), 0))}</span>
                        </div>
                        <div style="display: flex; flex-direction: column; gap: 12px;">
                            ${expenses.map(e => `
                                <div class="detail-card-item">
                                    <div class="d-flex align-items-center gap-3" style="min-width: 0; flex: 1;">
                                        <div class="detail-icon-box" style="background: rgba(255, 71, 87, 0.1); color: #ff4757;">
                                            <i class="bi bi-wallet2"></i>
                                        </div>
                                        <div style="min-width: 0; flex: 1;">
                                            <div class="detail-title">${(e.descripcion || e.concepto || 'Gasto').replace(/registrado/gi, '').trim()}</div>
                                            <div class="detail-subtitle">
                                                ${formatTime(e.timestamp)} • ${(e.categoria || 'General').replace(/registrado/gi, '').trim()}
                                            </div>
                                        </div>
                                    </div>
                                    <div class="detail-amount-badge danger">
                                        -${formatCurrency(Math.abs(e.total))}
                                    </div>
                                </div>
                            `).join('')}
                            ${expenses.length === 0 ? '<div style="text-align:center; padding: 40px; opacity: 0.5;">No hay gastos registrados en este periodo.</div>' : ''}
                        </div>
                    </div>
                `;
                break;
            case 'botellones':
                title = 'Desglose de Botellones';
                icon = 'info';
                
                const breakdown = {
                    'Local': 0,
                    'Camión': 0,
                    'Delivery': 0
                };

                todayActivities.forEach(v => {
                    const monto = parseFloat(v.total) || 0;
                    if (monto <= 0) return; // Ignore expenses/returns

                    const t = (v.tipo || '').toLowerCase();
                    const s = (v.subtipo || v.subTipo || '').toLowerCase();
                    const c = (v.concepto || '').toLowerCase();

                    const isBottleSale = v.cantidad && (
                        s === 'local' || s === 'camion' || s === 'delivery' ||
                        c.includes('botellón') || c.includes('venta') ||
                        t === 'local' || t === 'camión' || t === 'delivery' || t === 'venta'
                    );

                    if (isBottleSale) {
                        const qty = parseInt(v.cantidad) || 0;
                        if (s === 'camion' || t === 'camión' || c.includes('camión')) {
                            breakdown['Camión'] += qty;
                        } else if (s === 'delivery' || t === 'delivery' || c.includes('delivery')) {
                            breakdown['Delivery'] += qty;
                        } else {
                            breakdown['Local'] += qty;
                        }
                    }
                });

                html = `
                    <div style="text-align: left;">
                        <div style="display: flex; flex-direction: column; gap: 15px; padding: 10px;">
                            <div style="display: flex; justify-content: space-between; background: rgba(255,255,255,0.05); padding: 12px; border-radius: 10px; border-left: 4px solid var(--primary);">
                                <span>Venta Local (Planta)</span>
                                <span style="font-weight: bold; color: var(--primary); font-size: 18px;">${breakdown['Local']}</span>
                            </div>
                            <div style="display: flex; justify-content: space-between; background: rgba(255,255,255,0.05); padding: 12px; border-radius: 10px; border-left: 4px solid #00c2ff;">
                                <span>Delivery / Moto</span>
                                <span style="font-weight: bold; color: #00c2ff; font-size: 18px;">${breakdown['Delivery']}</span>
                            </div>
                            <div style="display: flex; justify-content: space-between; background: rgba(255,255,255,0.05); padding: 12px; border-radius: 10px; border-left: 4px solid #ff9f43;">
                                <span>Venta en Camión</span>
                                <span style="font-weight: bold; color: #ff9f43; font-size: 18px;">${breakdown['Camión']}</span>
                            </div>
                            <div style="margin-top: 10px; padding: 15px; background: rgba(0, 193, 182, 0.1); border-radius: 12px; display: flex; justify-content: space-between; align-items: center; border: 1px solid rgba(0, 193, 182, 0.2);">
                                <span style="font-weight: 800; color: white;">TOTAL BOTELLONES</span>
                                <span style="font-size: 22px; font-weight: 900; color: var(--primary);">${breakdown['Local'] + breakdown['Delivery'] + breakdown['Camión']}</span>
                            </div>
                        </div>
                    </div>
                `;
                break;
            case 'neto':
                title = 'Resumen Neto';
                html = `
                    <div class="net-summary-container">
                        <div class="net-summary-row">
                            <div class="label-group">
                                <i class="bi bi-plus-circle-fill" style="color: var(--success);"></i>
                                <span class="label">Ventas del periodo (+)</span>
                            </div>
                            <span class="amount" style="color: var(--success);">${formatCurrency(stats.ventas)}</span>
                        </div>
                        
                        <div class="net-summary-row">
                            <div class="label-group">
                                <i class="bi bi-dash-circle-fill" style="color: var(--danger);"></i>
                                <span class="label">Gastos del periodo (-)</span>
                            </div>
                            <span class="amount" style="color: var(--danger);">${formatCurrency(stats.gastos)}</span>
                        </div>
                        
                        <div class="net-summary-row">
                            <div class="label-group">
                                <i class="bi bi-clock-history" style="color: #ffa502;"></i>
                                <span class="label">Por Cobrar / Créditos (-)</span>
                            </div>
                            <span class="amount" style="color: #ffa502;">${formatCurrency(stats.deudaHoy)}</span>
                        </div>

                        <div class="net-result-card">
                            <div class="result-label">Total Neto (Efectivo)</div>
                            <div class="result-value">${formatCurrency(stats.neto)}</div>
                        </div>

                        <p class="net-note">
                            * El Total Neto refleja el efectivo real generado hoy (Ventas menos Gastos y Créditos otorgados).
                        </p>
                    </div>
                `;
                break;
            case 'cobros':
                setDrawerOpen(true);
                return; // Logic handled by Drawer

            default:
                title = 'Información';
                html = '<p>No hay detalles adicionales disponibles para esta sección.</p>';
        }

        Swal.fire({
            title: title,
            html: html,
            icon: icon,
            background: 'var(--bg-main)',
            color: 'var(--text-main)',
            confirmButtonColor: 'var(--primary)',
            width: '600px',
            customClass: {
                popup: 'premium-modal'
            }
        });
    };

    if (loadingData) {
        return <div className="p-4">Cargando datos...</div>;
    }

    return (
        <div id="view-dashboard" className="view active animate__animated animate__fadeIn">
            <style>{`
                /* Fail-proof Mobile Drawer CSS */
                .drawer-content-split {
                    display: grid;
                    grid-template-columns: 280px 1fr;
                    height: calc(100vh - 86px);
                    width: 100%;
                }
                .debt-master-list {
                    border-right: 1px solid rgba(255,255,255,0.05);
                    overflow-y: auto;
                    padding: 15px;
                    background: transparent;
                }
                .debt-detail-view {
                    overflow-y: auto;
                    padding: 25px;
                    padding-bottom: 120px; /* Crucial for mobile bottom-nav clearance */
                    background: rgba(255,255,255,0.02);
                }

                @media (max-width: 768px) {
                    .drawer-content-split {
                        display: flex !important;
                        flex-direction: column !important;
                        grid-template-columns: none !important;
                    }
                    .debt-master-list {
                        width: 100% !important;
                        flex: 0 0 auto !important; /* Don't grow, don't shrink */
                        height: 120px !important;
                        border-right: none !important;
                        border-bottom: 1px solid rgba(255,255,255,0.05) !important;
                        display: flex !important;
                        flex-direction: row !important;
                        flex-wrap: nowrap !important;
                        overflow-x: auto !important;
                        overflow-y: hidden !important;
                        -webkit-overflow-scrolling: touch;
                        padding: 10px !important;
                    }
                    .debt-master-card {
                        flex: 0 0 auto !important;
                        width: 140px !important;
                        margin-right: 10px !important;
                        margin-bottom: 0 !important;
                    }
                    .debt-detail-view {
                        flex: 1 1 auto !important; /* Take remaining space */
                        min-height: 0 !important; /* Safari hack */
                        padding: 20px !important;
                        padding-bottom: 150px !important; /* Massive padding for scroll clearance */
                    }
                    .debt-detail-actions {
                        flex-direction: column !important;
                        gap: 12px !important;
                    }
                    .debt-detail-actions button {
                        width: 100% !important;
                        margin-bottom: 0 !important;
                    }
                }
            `}</style>
            <div className="produccion-glass-card dashboard-welcome-card">
                <div className="card-header-premium">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className="glow-icon-box glow-blue" style={{ width: '45px', height: '45px', fontSize: '22px' }}>
                            <i className="bi bi-speedometer2"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0, fontSize: '22px' }}>Panel de Control</h3>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <span style={{ fontSize: '14px', color: 'var(--primary)', fontWeight: '600', background: 'rgba(0,193,182,0.1)', padding: '5px 15px', borderRadius: '20px' }}>Vista General</span>
                    </div>
                </div>
            </div>

            <div className="stats-grid">
                {/* Gross Sales Card */}
                <div className="produccion-glass-card stat-card stat-success" onClick={() => showDetails('ventas')}>
                    <div className="glow-icon-box">
                        <i className="bi bi-cash"></i>
                    </div>
                    <div className="stat-details">
                        <div className="label">Ventas Totales</div>
                        <div className="value">{formatCurrency(stats.ventas)}</div>
                    </div>
                </div>

                {/* Expenses Card */}
                <div className="produccion-glass-card stat-card stat-danger" onClick={() => showDetails('gastos')}>
                    <div className="glow-icon-box">
                        <i className="bi bi-wallet2"></i>
                    </div>
                    <div className="stat-details">
                        <div className="label">Gastos</div>
                        <div className="value">{formatCurrency(stats.gastos)}</div>
                    </div>
                </div>

                {/* Net Profit Card */}
                <div className="produccion-glass-card stat-card stat-info" onClick={() => showDetails('neto')}>
                    <div className="glow-icon-box">
                        <i className="bi bi-piggy-bank"></i>
                    </div>
                    <div className="stat-details">
                        <div className="label">Ganancia Neta (Caja)</div>
                        <div className="value">{formatCurrency(stats.neto)}</div>
                    </div>
                </div>

                {/* Bottles Card */}
                <div className="produccion-glass-card stat-card stat-primary" onClick={() => showDetails('botellones')}>
                    <div className="glow-icon-box">
                        <i className="bi bi-droplet-fill"></i>
                    </div>
                    <div className="stat-details">
                        <div className="label">Botellones Venta</div>
                        <div className="value">{stats.botellones}</div>
                    </div>
                </div>

                {/* Stock Card (Placeholder) */}
                <div className="produccion-glass-card stat-card stat-warning" onClick={() => showDetails('stock')}>
                    <div className="glow-icon-box">
                        <i className="bi bi-box-seam"></i>
                    </div>
                    <div className="stat-details">
                        <div className="label">Planta de stock</div>
                        <div className="value">--</div>
                        <div className="stat-change">
                            Prod: 0 - Menos: 0
                        </div>
                    </div>
                </div>

                {/* Debt Card */}
                <div className="produccion-glass-card stat-card stat-warning" onClick={() => showDetails('cobros')}>
                    <div className="glow-icon-box">
                        <i className="bi bi-exclamation-circle-fill"></i>
                    </div>
                    <div className="stat-details">
                        <div className="label">Por Cobrar</div>
                        <div className="value" style={{ color: '#ffa502' }}>{formatCurrency(stats.porCobrar)}</div>
                    </div>
                </div>
            </div>

            <div className="produccion-glass-card" style={{ padding: '20px' }}>
                <div className="card-header-premium" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '15px' }}>
                    <h3 className="premium-title" style={{ margin: 0, fontSize: '18px' }}>
                        <i className="bi bi-activity" style={{ color: 'var(--primary)', marginRight: '8px' }}></i>
                        Actividad Reciente
                    </h3>
                </div>
                <div id="recentActivityList">
                    {ventasDelDia.length === 0 ? (
                        <p style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                            No hay actividad reciente.
                        </p>
                    ) : (
                        ventasDelDia.slice(0, 5).map(venta => {
                            const visuals = getActivityVisuals(venta);
                            const isNegative = venta.total < 0 || visuals.colorClass === 'danger';
                            const formattedTotal = formatCurrency(Math.abs(parseFloat(venta.total) || 0));

                            return (
                                <div key={venta.id} className="activity-item" style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    padding: '16px 0',
                                    borderBottom: '1px solid var(--border)',
                                    alignItems: 'center',
                                    transition: 'all 0.2s ease',
                                }}>
                                    <div style={{ display: 'flex', gap: '15px', alignItems: 'center', flex: 1, minWidth: 0, paddingRight: '10px' }}>
                                        <div style={{
                                            width: '45px',
                                            height: '45px',
                                            borderRadius: '12px',
                                            background: visuals.bgCode,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: visuals.colorCode,
                                            fontSize: '20px',
                                            boxShadow: `0 4px 10px ${visuals.bgCode}`,
                                            flexShrink: 0
                                        }}>
                                            <i className={`bi ${visuals.icon}`}></i>
                                        </div>
                                        <div style={{ minWidth: 0, flex: 1 }}>
                                            <div style={{ fontWeight: '700', fontSize: '15px', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {visuals.title}
                                            </div>
                                            <div style={{ color: 'var(--text-muted)', fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: '2px' }}>
                                                <i className="bi bi-clock" style={{ marginRight: '4px' }}></i>
                                                {formatTime(venta.timestamp)} • <span style={{ textTransform: 'capitalize' }}>{visuals.subtitle}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div style={{
                                        fontWeight: '800',
                                        color: isNegative ? 'var(--danger)' : visuals.colorCode,
                                        fontSize: '16px',
                                        background: isNegative ? 'rgba(255, 71, 87, 0.05)' : visuals.bgCode,
                                        padding: '6px 12px',
                                        borderRadius: '8px',
                                        border: `1px solid ${isNegative ? 'rgba(255, 71, 87, 0.2)' : visuals.bgCode}`,
                                        whiteSpace: 'nowrap'
                                    }}>
                                        {isNegative ? '-' : '+'}{formattedTotal}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
            {/* Ultra-Premium Lateral Debt Drawer */}
            <div
                className={`premium-drawer ${drawerOpen ? 'open' : ''}`}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                style={{
                    position: 'fixed',
                    top: 0,
                    right: 0,
                    transform: drawerOpen ? 'translateX(0)' : 'translateX(100%)',
                    width: '100vw',
                    maxWidth: window.innerWidth > 768 ? '700px' : '450px',
                    height: '100dvh',
                    background: 'rgba(10, 20, 30, 0.95)',
                    backdropFilter: 'blur(30px) saturate(180%)',
                    zIndex: 10000,
                    boxShadow: '-10px 0 30px rgba(0,0,0,0.5)',
                    transition: 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                    display: 'flex',
                    flexDirection: 'column',
                    borderLeft: '1px solid rgba(255,255,255,0.1)'
                }}>
                <div className="drawer-header" style={{ padding: '25px', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div className="glow-icon-box glow-orange" style={{ width: '35px', height: '35px', fontSize: '18px', background: 'rgba(255, 165, 2, 0.1)', color: '#ffa502' }}>
                            <i className="bi bi-wallet2"></i>
                        </div>
                        <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: '#fff' }}>Gestor de Cobros</h3>
                    </div>
                    <button onClick={() => setDrawerOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '24px', cursor: 'pointer', padding: '5px' }}>
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <div className="drawer-content-split">
                    {/* Master List (Left/Top) */}
                    <div
                        className="debt-master-list"
                        onTouchStart={e => e.stopPropagation()}
                        onTouchMove={e => e.stopPropagation()}
                        onTouchEnd={e => e.stopPropagation()}
                    >
                        {(() => {
                            try {
                                return Object.values(ventas.reduce((acc, v) => {
                                    if (v.estadoPago?.toLowerCase() === 'pendiente' || v.estado?.toLowerCase() === 'pendiente') {
                                        const id = v.clienteId || 'casual';
                                        if (!acc[id]) acc[id] = { id, nombre: v.clienteNombre || 'Directo', total: 0, abonado: 0 };
                                        acc[id].total += (parseFloat(v.total) || 0);
                                        acc[id].abonado += (parseFloat(v.abono) || 0);
                                    }
                                    return acc;
                                }, {})).sort((a, b) => (b.total - b.abonado) - (a.total - a.abonado)).map(debtor => {
                                    const balance = debtor.total - debtor.abonado;
                                    return (
                                        <div
                                            key={debtor.id}
                                            className="debt-master-card"
                                            onClick={() => setSelectedDebtorId(debtor.id)}
                                            style={{
                                                padding: '12px',
                                                borderRadius: '10px',
                                                marginBottom: '8px',
                                                cursor: 'pointer',
                                                background: selectedDebtorId === debtor.id ? 'rgba(255, 165, 2, 0.15)' : 'rgba(255,255,255,0.05)',
                                                border: selectedDebtorId === debtor.id ? '1px solid #ffa502' : '1px solid rgba(255,255,255,0.1)',
                                                transition: 'all 0.2s',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                justifyContent: 'center'
                                            }}
                                        >
                                            <div style={{ fontWeight: '600', fontSize: '14px', color: selectedDebtorId === debtor.id ? '#ffa502' : '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{debtor.nombre}</div>
                                            <div style={{ fontSize: '12px', color: '#ffa502', fontWeight: '800' }}>{formatCurrency(balance)}</div>
                                        </div>
                                    );
                                });
                            } catch (err) {
                                return <div style={{ color: 'red', fontSize: '12px', padding: '10px' }}>Error: {err.toString()}</div>;
                            }
                        })()}
                    </div>

                    {/* Detail View (Right) */}
                    <div className="debt-detail-view">
                        {(() => {
                            try {
                                // Determine which debtor to show
                                const debtorsList = Object.keys(ventas.reduce((acc, v) => {
                                    if (v.estadoPago?.toLowerCase() === 'pendiente' || v.estado?.toLowerCase() === 'pendiente') {
                                        acc[v.clienteId || 'casual'] = true;
                                    }
                                    return acc;
                                }, {}));

                                const activeDebtorId = selectedDebtorId || (debtorsList.length > 0 ? debtorsList[0] : null);

                                if (!activeDebtorId) {
                                    return (
                                        <div style={{ height: '200px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0.5, color: 'white' }}>
                                            <i className="bi bi-person-check" style={{ fontSize: '60px', marginBottom: '20px' }}></i>
                                            <span style={{ textAlign: 'center' }}>No hay deudas pendientes registradas en el sistema.</span>
                                        </div>
                                    );
                                }

                                const groupDebts = ventas.filter(v => (v.clienteId || 'casual') === activeDebtorId && (v.estadoPago?.toLowerCase() === 'pendiente' || v.estado?.toLowerCase() === 'pendiente'));
                                const total = groupDebts.reduce((sum, v) => sum + (parseFloat(v.total) || 0), 0);
                                const debtorName = groupDebts[0]?.clienteNombre || 'Cliente Directo';

                                return (
                                    <div>
                                        <div style={{ marginBottom: '30px' }}>
                                            <h2 style={{ fontSize: '24px', fontWeight: '800', margin: '0 0 5px 0' }}>{debtorName}</h2>
                                            <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Balance pendiente acumulado</div>
                                        </div>

                                        {/* Debt Thermometer / KPI */}
                                        {(() => {
                                            const totalFacturado = groupDebts.reduce((sum, v) => sum + (parseFloat(v.total) || 0), 0);
                                            const totalAbonado = groupDebts.reduce((sum, v) => sum + (parseFloat(v.abono) || 0), 0);
                                            const balancePendiente = totalFacturado - totalAbonado;
                                            const progressBarWidth = totalFacturado > 0 ? (balancePendiente / totalFacturado) * 100 : 0;

                                            return (
                                                <div className="produccion-glass-card" style={{ padding: '20px', marginBottom: '25px', border: '1px solid rgba(255, 71, 87, 0.3)', background: 'linear-gradient(135deg, rgba(255, 71, 87, 0.05), transparent)' }}>
                                                    <div style={{ paddingBottom: '12px' }}>
                                                        <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)', marginBottom: '5px' }}>Balance Pendiente</div>
                                                        <div style={{ fontSize: '32px', fontWeight: '900', color: '#ff4757', whiteSpace: 'nowrap' }}>{formatCurrency(balancePendiente)}</div>
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '15px' }}>
                                                        <div style={{ fontSize: '13px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>Monto Facturado: <span style={{ color: 'white', fontWeight: 'bold' }}>{formatCurrency(totalFacturado)}</span></div>
                                                        <div style={{ fontSize: '13px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>Total Abonado: <span style={{ color: 'var(--success)', fontWeight: 'bold' }}>{formatCurrency(totalAbonado)}</span></div>
                                                    </div>
                                                    <div style={{ height: '6px', width: '100%', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', marginTop: '15px', overflow: 'hidden' }}>
                                                        <div style={{ height: '100%', width: `${Math.min(100, Math.max(5, progressBarWidth))}%`, background: '#ff4757', borderRadius: '3px', boxShadow: '0 0 10px #ff4757', transition: 'width 0.5s ease' }}></div>
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {/* Action Buttons */}
                                        <div className="debt-detail-actions" style={{ display: 'flex', gap: '8px', marginBottom: '35px' }}>
                                            <button
                                                onClick={() => window.registrarAbonoGlobal(activeDebtorId, debtorName)}
                                                style={{ flex: 1, padding: '12px 6px', background: 'rgba(255, 165, 2, 0.1)', border: '1px solid #ffa502', color: '#ffa502', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '13px', textTransform: 'uppercase', transition: 'all 0.2s' }}
                                            >
                                                <i className="bi bi-piggy-bank" style={{ fontSize: '16px' }}></i> Abonar
                                            </button>
                                            <button
                                                onClick={() => window.payAllDebts(activeDebtorId, debtorName)}
                                                style={{ flex: 1, padding: '12px 6px', background: 'linear-gradient(135deg, #00c1b6 0%, #009688 100%)', color: 'white', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '13px', textTransform: 'uppercase', boxShadow: '0 4px 15px rgba(0, 193, 182, 0.25)', transition: 'all 0.2s' }}
                                            >
                                                <i className="bi bi-cash-stack" style={{ fontSize: '16px' }}></i> Saldar
                                            </button>
                                            <button
                                                onClick={() => window.cobrarWhatsApp(activeDebtorId, total)}
                                                style={{ flex: 1, padding: '12px 6px', background: 'linear-gradient(135deg, #25d366 0%, #128c7e 100%)', color: 'white', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '13px', textTransform: 'uppercase', boxShadow: '0 4px 15px rgba(37, 211, 102, 0.2)', transition: 'all 0.2s' }}
                                            >
                                                <i className="bi bi-whatsapp" style={{ fontSize: '16px' }}></i> Cobra
                                            </button>
                                        </div>

                                        {/* Timeline of Invoices */}
                                        <h4 style={{ fontSize: '14px', color: 'var(--text-muted)', marginBottom: '15px', textTransform: 'uppercase', letterSpacing: '1px' }}>Facturas Individuales</h4>
                                        <div className="debt-timeline">
                                            {groupDebts.map((v, idx) => {
                                                const totalVenta = parseFloat(v.total) || 0;
                                                const abonoVenta = parseFloat(v.abono) || 0;
                                                const restaVenta = totalVenta - abonoVenta;

                                                return (
                                                    <div key={v.id} style={{
                                                        display: 'flex',
                                                        gap: '15px',
                                                        marginBottom: '15px',
                                                        padding: '15px',
                                                        background: 'rgba(255,255,255,0.03)',
                                                        borderRadius: '12px',
                                                        border: '1px solid rgba(255,255,255,0.05)'
                                                    }}>
                                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '40px' }}>
                                                            <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ff4757', boxShadow: '0 0 8px #ff4757' }}></div>
                                                            {idx !== groupDebts.length - 1 && <div style={{ flex: 1, width: '2px', background: 'rgba(255,255,255,0.1)', margin: '5px 0' }}></div>}
                                                        </div>
                                                        <div style={{ flex: 1 }}>
                                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                                                <span style={{ fontSize: '13px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{new Date(v.timestamp).toLocaleDateString()}</span>
                                                                <div style={{ textAlign: 'right' }}>
                                                                    <div style={{ fontSize: '14px', fontWeight: '800', color: restaVenta > 0 ? '#ff4757' : 'var(--primary)' }}>
                                                                        Saldo: {formatCurrency(restaVenta)}
                                                                    </div>
                                                                    {abonoVenta > 0 && (
                                                                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                                                            De {formatCurrency(totalVenta)} (Abonado: {formatCurrency(abonoVenta)})
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div style={{ fontSize: '14px', marginBottom: '12px', color: 'rgba(255,255,255,0.8)' }}>
                                                                {v.cantidad || 0} Botellones - {v.detalles || v.concepto}
                                                            </div>
                                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                                <button
                                                                    onClick={() => window.markAsPaid(v.id)}
                                                                    style={{ flex: 1, background: 'rgba(46, 213, 115, 0.1)', border: '1px solid var(--success)', color: 'var(--success)', padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                                                                >
                                                                    Pagar esta factura
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )
                            } catch (err) {
                                return <div style={{ color: 'red', fontSize: '14px', padding: '20px' }}>Error rendering details: {err.toString()}</div>;
                            }
                        })()}
                    </div>
                </div>
            </div>

            {/* Backdrop */}
            {drawerOpen && (
                <div
                    onClick={() => setDrawerOpen(false)}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100vw',
                        height: '100vh',
                        background: 'rgba(0,0,0,0.4)',
                        backdropFilter: 'blur(4px)',
                        zIndex: 9999
                    }}
                />
            )}
        </div>
    );
};


export default Dashboard;
