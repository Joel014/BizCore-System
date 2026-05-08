import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext'; // Importar useAuth
import { formatCurrency, formatTime, formatDate } from '../utils/formatters';
import { db } from '../services/firebase';
import { doc, deleteDoc } from 'firebase/firestore';
import Skeleton from '../components/common/Skeleton';

const Historial = () => {
    const { ventas, clientes, empleados, loadingData } = useData();
    const { isAdmin, currentUser, userMetadata } = useAuth(); // Asegurar userMetadata aquí
    const [filterType, setFilterType] = useState('Todos'); // Todos, Local, Delivery, Camión, Gasto
    const [filterPeriod, setFilterPeriod] = useState('Hoy'); // Hoy, Ayer, Semana, Mes, Todo
    const [expandedId, setExpandedId] = useState(null);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [loading, setLoading] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 992);

    // 0. Window Resize Observer
    React.useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 992);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Form state for editing
    const [editMonto, setEditMonto] = useState('');
    const [editConcepto, setEditConcepto] = useState('');
    const [editCantidad, setEditCantidad] = useState('');
    const [editPrecio, setEditPrecio] = useState('');
    const [editSubtipo, setEditSubtipo] = useState('');
    const [editEstadoPago, setEditEstadoPago] = useState('');
    const [editClienteId, setEditClienteId] = useState('');
    const [editAbono, setEditAbono] = useState(0);

    const toggleExpand = (id) => {
        setExpandedId(expandedId === id ? null : id);
    };

    // Helper to determine visual styles for history items (Sync with Dashboard)
    const getHistoryVisuals = (item) => {
        const tipo = (item.tipo || '').toLowerCase();
        const subtipo = (item.subtipo || '').toLowerCase();
        const concepto = (item.concepto || '').toLowerCase();

        if (tipo === 'gasto' || item.total < 0 || concepto.includes('gasto')) {
            return { icon: 'bi-cash-stack', color: '#ff4757', bg: 'rgba(255, 71, 87, 0.1)', label: 'Gasto' };
        }
        if (subtipo === 'camion' || tipo === 'camión' || concepto.includes('camión')) {
            return { icon: 'bi-truck', color: '#00c2ff', bg: 'rgba(0, 194, 255, 0.1)', label: 'Camión' };
        }
        if (subtipo === 'delivery' || tipo === 'delivery' || concepto.includes('delivery')) {
            return { icon: 'bi-bicycle', color: 'var(--primary)', bg: 'rgba(0, 193, 182, 0.1)', label: 'Delivery' };
        }
        return { icon: 'bi-shop', color: 'var(--primary)', bg: 'rgba(0, 193, 182, 0.1)', label: 'Planta' };
    };

    // 1. Logic for Date Filtering
    const filteredByDate = useMemo(() => {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startOfYesterday = startOfToday - 86400000;
        const startOfWeek = startOfToday - (now.getDay() * 86400000);
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

        return ventas.filter(v => {
            const ts = v.timestamp || 0;
            switch (filterPeriod) {
                case 'Hoy': return ts >= startOfToday;
                case 'Ayer': return ts >= startOfYesterday && ts < startOfToday;
                case 'Semana': return ts >= startOfWeek;
                case 'Mes': return ts >= startOfMonth;
                case 'Todo': return true;
                default: return true;
            }
        });
    }, [ventas, filterPeriod]);

    // 2. Logic for Type Filtering & Role Filtering
    const historyItems = useMemo(() => {
        let items = filteredByDate;

        // --- FILTRO DE ROL INTELIGENTE POR ÁREA ---
        if (!isAdmin && currentUser?.email) {
            const userEmail = currentUser.email.toLowerCase();
            const userType = userMetadata?.type || ''; // 'camion' o 'planta'
            
            // Buscar si este usuario tiene un empleadoId asociado
            const myEmpleado = empleados?.find(e => (e.email || '').toLowerCase() === userEmail);
            const myEmpleadoId = myEmpleado?.id;

            items = items.filter(t => {
                const vendedor = (t.vendedorEmail || t.vendedor || t.usuario || '').toLowerCase();
                const wasAuthor = vendedor === userEmail || t.createdBy?.toLowerCase() === userEmail;
                const wasChofer = myEmpleadoId && t.choferId === myEmpleadoId;
                
                // Nueva Lógica: Ver todo lo de su área aunque lo registre el admin
                const subTipo = (t.subtipo || '').toLowerCase();
                const isMyArea = (userType === 'camion' && (subTipo === 'camion' || t.tipo === 'camión')) ||
                                 (userType === 'planta' && subTipo === 'local');

                return wasAuthor || wasChofer || isMyArea;
            });
        }

        if (filterType !== 'Todos') {
            items = items.filter(v => {
                const typeS = v.tipo?.toLowerCase() || '';
                const subTypeS = v.subtipo?.toLowerCase() || '';

                if (filterType === 'Gasto') return typeS === 'gasto';
                if (filterType === 'Camión') return subTypeS === 'camion';
                if (filterType === 'Delivery') return subTypeS === 'delivery';
                if (filterType === 'Local') return subTypeS === 'local';
                return true;
            });
        }
        return items.sort((a, b) => b.timestamp - a.timestamp);
    }, [filteredByDate, filterType, isAdmin, currentUser, userMetadata]);

    const handleEdit = (item) => {
        setEditingItem(item);
        setEditMonto(Math.abs(item.total || 0));
        setEditConcepto(item.concepto || item.descripcion || '');
        setEditCantidad(item.cantidad || '');
        setEditPrecio(item.precio || '');
        setEditSubtipo(item.subtipo || item.modalidad || '');
        setEditEstadoPago(item.estadoPago || 'pagado');
        setEditClienteId(item.clienteId || '');
        setEditAbono(item.abono || 0);
        setShowEditModal(true);
    };

    // Auto-calculate total when qty or price changes (only for sales)
    const handleCantidadChange = (val) => {
        setEditCantidad(val);
        if (editPrecio) setEditMonto(Number(val) * Number(editPrecio));
    };
    
    const handlePrecioChange = (val) => {
        setEditPrecio(val);
        if (editCantidad) setEditMonto(Number(val) * Number(editCantidad));
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        const Swal = (await import('sweetalert2')).default;
        
        if (!editingItem) return;
        setLoading(true);

        try {
            const updateData = {
                concepto: editConcepto,
                descripcion: editConcepto,
                updatedAt: new Date().getTime()
            };

            if (editingItem.tipo !== 'gasto') {
                updateData.total = Number(editMonto);
                updateData.cantidad = Number(editCantidad) || 1;
                updateData.precio = Number(editPrecio) || 0;
                updateData.subtipo = editSubtipo || 'local';
                updateData.estadoPago = editEstadoPago || 'pagado';
                updateData.clienteId = editClienteId || null;
                updateData.abono = Number(editAbono) || 0;
                
                // Set clientName if a client was selected
                if (editClienteId) {
                    const foundClient = clientes.find(c => c.id === editClienteId);
                    if (foundClient) {
                        updateData.clienteNombre = foundClient.nombre;
                    }
                } else {
                    updateData.clienteNombre = "Venta Genérica"; // Fallback if no client assigned
                }
            } else {
                updateData.total = -Math.abs(Number(editMonto));
            }

            await (import('firebase/firestore')).then(async ({ updateDoc, doc }) => {
                await updateDoc(doc(db, "ventas", editingItem.id), updateData);
            });

            Swal.fire({
                title: 'Actualizado',
                text: 'El registro se ha actualizado correctamente.',
                icon: 'success',
                timer: 1500,
                showConfirmButton: false
            });
            setShowEditModal(false);
        } catch (error) {
            console.error("Error updating document: ", error);
            Swal.fire('Error', 'No se pudo actualizar el registro.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        const Swal = (await import('sweetalert2')).default;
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
                await deleteDoc(doc(db, "ventas", id));
                Swal.fire({
                    title: 'Eliminado',
                    text: 'El registro ha sido eliminado correctamente.',
                    icon: 'success',
                    timer: 1500,
                    showConfirmButton: false
                });
            } catch (error) {
                console.error("Error deleting document: ", error);
                Swal.fire('Error', 'No se pudo eliminar el registro.', 'error');
            }
        }
    };

    // if (loadingData) return <div className="p-4">Cargando historial...</div>;

    return (
        <div id="view-historial" className="view active animate__animated animate__fadeIn">
            {/* 1. Header & Filters Card (Mirroring Dashboard Panel de Control) */}
            <div className="produccion-glass-card ph-header-card animate__animated animate__fadeInDown" style={{ marginBottom: '20px' }}>
                <div className="card-header-premium" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255, 255, 255, 0.05)', paddingBottom: '15px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className="glow-icon-box glow-blue" style={{ width: '45px', height: '45px', fontSize: '22px' }}>
                            <i className="bi bi-clock-history"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0, fontSize: '20px' }}>Historial Completo</h3>
                    </div>
                    <div className="ph-header-pill mobile-hidden">
                        <span style={{ fontSize: '13px', color: '#00c2ff', fontWeight: '600', background: 'rgba(0,194,255,0.1)', padding: '5px 15px', borderRadius: '20px' }}>
                            {historyItems.length} Registros
                        </span>
                    </div>
                </div>

                <div className="bizcore-filter-bar">
                    <div className="bizcore-segment-group">
                        <span className="bizcore-segment-label">Filtrar por Tipo</span>
                        <div className="bizcore-segmented-control no-scrollbar">
                            {[
                                { id: 'Todos', label: 'Todos', icon: 'bi-grid-fill' },
                                { id: 'Local', label: 'Planta', icon: 'bi-shop' },
                                { id: 'Delivery', label: 'Delivery', icon: 'bi-bicycle' },
                                { id: 'Camión', label: 'Camión', icon: 'bi-truck' },
                                { id: 'Gasto', label: 'Gastos', icon: 'bi-cash-stack' },
                                { id: 'Otros', label: 'Otros', icon: 'bi-three-dots' }
                            ].map(item => (
                                <button
                                    key={item.id}
                                    className={`bizcore-segment-item ${filterType === item.id ? 'active' : ''}`}
                                    onClick={() => setFilterType(item.id)}
                                    disabled={loadingData}
                                >
                                    <i className={`bi ${item.icon}`}></i>
                                    <span>{item.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="bizcore-segment-group">
                        <span className="bizcore-segment-label">Seleccionar Periodo</span>
                        <div className="bizcore-segmented-control no-scrollbar">
                            {[
                                { id: 'Hoy', label: 'Hoy', icon: 'bi-calendar-check' },
                                { id: 'Ayer', label: 'Ayer', icon: 'bi-calendar-minus' },
                                { id: 'Semana', label: 'Esta Semana', icon: 'bi-calendar-range' },
                                { id: 'Mes', label: 'Este Mes', icon: 'bi-calendar-month' },
                                { id: 'Todo', label: 'Todo', icon: 'bi-infinity' }
                            ].map(item => (
                                <button
                                    key={item.id}
                                    className={`bizcore-segment-item ${filterPeriod === item.id ? 'active' : ''}`}
                                    onClick={() => setFilterPeriod(item.id)}
                                    disabled={loadingData}
                                >
                                    <i className={`bi ${item.icon}`}></i>
                                    <span>{item.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* 2. History List Card */}
            <div className="produccion-glass-card history-glass-card animate__animated animate__fadeInUp">
                <div className="table-responsive-wrapper">
                    <div className="history-table-container">
                        {/* Isolated Header - Desktop Only */}
                        {!isMobile && (
                            <div className="premium-history-header">
                                <div className="ph-date">Fecha</div>
                                <div className="ph-time">Hora</div>
                                <div className="ph-type">Tipo</div>
                                <div className="ph-client">Cliente</div>
                                <div className="ph-modalidad">Modalidad</div>
                                <div className="ph-detail">Detalle / Concepto</div>
                                <div className="ph-qty">Cant</div>
                                <div className="ph-price">Precio</div>
                                <div className="ph-total">Total</div>
                                <div className="ph-actions"><i className="bi bi-gear"></i></div>
                            </div>
                        )}

                        {loadingData ? (
                            [1, 2, 3, 4, 5].map(i => (
                                <div key={i} className="premium-history-card skeleton-card">
                                    {isMobile ? (
                                        <div className="ph-mobile-content">
                                            <div className="ph-mobile-main-row">
                                                <div className="ph-mobile-left">
                                                    <Skeleton width="48px" height="48px" borderRadius="14px" />
                                                    <div className="ph-mobile-info-column">
                                                        <Skeleton width="100px" height="18px" />
                                                        <Skeleton width="80px" height="14px" />
                                                    </div>
                                                </div>
                                                <div className="ph-mobile-right-column">
                                                    <Skeleton width="70px" height="22px" />
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="ph-date"><Skeleton width="70px" height="18px" /></div>
                                            <div className="ph-time"><Skeleton width="50px" height="18px" /></div>
                                            <div className="ph-type"><Skeleton width="60px" height="24px" /></div>
                                            <div className="ph-client"><Skeleton width="100px" height="18px" /></div>
                                            <div className="ph-modalidad"><Skeleton width="80px" height="18px" /></div>
                                            <div className="ph-detail"><Skeleton width="150px" height="18px" /></div>
                                            <div className="ph-qty"><Skeleton width="30px" height="18px" /></div>
                                            <div className="ph-price"><Skeleton width="60px" height="18px" /></div>
                                            <div className="ph-total"><Skeleton width="80px" height="18px" /></div>
                                            <div className="ph-actions">
                                                <Skeleton width="64px" height="32px" borderRadius="8px" />
                                            </div>
                                        </>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div className="premium-history-list">
                                {historyItems.length === 0 ? (
                                    <div className="no-items-placeholder">
                                        <i className="bi bi-inbox"></i>
                                        <p>No se encontraron transacciones para estos filtros.</p>
                                    </div>
                                ) : (
                                    historyItems.map(item => {
                                        const formatMobileClientName = (name) => {
                                            if (!name) return '';
                                            const words = name.split(' ');
                                            if (words.length >= 2) {
                                                return `${words[0]} ${words[1].substring(0, 3)}...`;
                                            }
                                            return name;
                                        };
                                        const type = item.tipo?.toLowerCase() || 'venta';
                                        const isGasto = type === 'gasto';
                                        const isExpanded = expandedId === item.id;
                                        const visuals = getHistoryVisuals(item);

                                        return (
                                             <div
                                                key={item.id}
                                                className={`premium-history-card ${isGasto ? 'gasto' : item.subtipo} ${isExpanded ? 'expanded' : ''} animate__animated animate__fadeInUp`}
                                                onClick={() => toggleExpand(item.id)}
                                            >
                                                {isMobile ? (
                                                    /* --- MOBILE VIEW: IMAGE PARITY --- */
                                                    <div className="ph-mobile-content">
                                                        <div className="ph-mobile-main-row">
                                                            <div className="ph-mobile-left">
                                                                <div className="ph-mobile-icon-box" style={{ background: visuals.bg, color: visuals.color }}>
                                                                    <i className={`bi ${visuals.icon}`}></i>
                                                                </div>
                                                                <div className="ph-mobile-info-column">
                                                                    <span className="ph-mobile-title">
                                                                        {isGasto ? (item.concepto?.replace(/registrado/gi, '').trim() || 'Gasto') : 
                                                                         item.subtipo === 'camion' ? (formatMobileClientName(item.clienteNombre) || 'Camión') :
                                                                         item.subtipo === 'local' ? 'Planta' :
                                                                         item.subtipo === 'delivery' ? (formatMobileClientName(item.clienteNombre) || 'Delivery') :
                                                                         item.subtipo === 'otro' ? (item.concepto || item.descripcion || 'Otros') : 
                                                                         (item.concepto || 'Venta')}
                                                                    </span>
                                                                    <span className="ph-mobile-subtitle">
                                                                        {formatDate(item.timestamp)}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className="ph-mobile-right-column">
                                                                <span className={`ph-mobile-amount ${isGasto ? 'text-red' : 'text-cyan'}`}>
                                                                    {formatCurrency(item.total)}
                                                                </span>
                                                                <div className="ph-mobile-chevron">
                                                                    <i className={`bi bi-chevron-${isExpanded ? 'up' : 'down'}`}></i>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Expanded Content (Mobile) */}
                                                        {isExpanded && (
                                                            <div className="ph-mobile-expanded-content animate__animated animate__fadeIn">
                                                                <div className="ph-mobile-details-list">
                                                                    <div className="ph-mobile-detail-row">
                                                                        <span className="ph-label">Hora:</span>
                                                                        <span className="ph-value">{formatTime(item.timestamp)}</span>
                                                                    </div>
                                                                    {!isGasto && (
                                                                        <>
                                                                            {item.clienteNombre && (
                                                                                <div className="ph-mobile-detail-row">
                                                                                    <span className="ph-label">Cliente:</span>
                                                                                    <span className="ph-value">{item.clienteNombre}</span>
                                                                                </div>
                                                                            )}
                                                                            <div className="ph-mobile-detail-row">
                                                                                <span className="ph-label">Cant:</span>
                                                                                <span className="ph-value">{item.cantidad || 1}</span>
                                                                            </div>
                                                                            <div className="ph-mobile-detail-row">
                                                                                <span className="ph-label">Precio:</span>
                                                                                <span className="ph-value">{formatCurrency(item.precio || 0)}</span>
                                                                            </div>
                                                                        </>
                                                                    )}
                                                                    <div className="ph-mobile-detail-row">
                                                                        <span className="ph-label">Modalidad:</span>
                                                                        <span className="ph-value">{item.modalidad || item.subtipo || '-'}</span>
                                                                    </div>
                                                                </div>

                                                                <div className="ph-mobile-action-buttons">
                                                                    <button className="ph-mobile-btn edit" onClick={(e) => { e.stopPropagation(); handleEdit(item); }}>
                                                                        <i className="bi bi-pencil-square"></i> EDITAR
                                                                    </button>
                                                                    <button className="ph-mobile-btn delete" onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }}>
                                                                        <i className="bi bi-trash"></i> ELIMINAR
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    /* --- DESKTOP VIEW FIELDS (Direct children for CSS Grid) --- */
                                                    <>
                                                        <div className="ph-date">{formatDate(item.timestamp)}</div>
                                                        <div className="ph-time">{formatTime(item.timestamp)}</div>
                                                        <div className="ph-type">
                                                            <span className="badge" style={{ background: visuals.bg, color: visuals.color, display: 'flex', alignItems: 'center', gap: '6px', width: 'fit-content' }}>
                                                                <i className={`bi ${visuals.icon}`}></i>
                                                                {item.tipo || item.subtipo}
                                                            </span>
                                                        </div>
                                                        <div className="ph-client">
                                                            {isGasto ? '-' : (item.clienteNombre || 'Cliente Casual')}
                                                        </div>
                                                        <div className="ph-modalidad">
                                                            {isGasto ? '-' : (item.modalidad || item.subtipo || '-')}
                                                        </div>
                                                        <div className="ph-detail">
                                                            {item.concepto?.replace(/registrado/gi, '').trim() || item.descripcion?.replace(/registrado/gi, '').trim() || 'Venta'}
                                                        </div>
                                                        <div className="ph-qty">{item.cantidad || '-'}</div>
                                                        <div className="ph-price">{item.precio ? formatCurrency(item.precio) : '-'}</div>
                                                        <div className="ph-total">{formatCurrency(item.total)}</div>
                                                        <div className="ph-actions" onClick={(e) => e.stopPropagation()}>
                                                            <button className="ph-btn edit" title="Editar" onClick={() => handleEdit(item)}>
                                                                <i className="bi bi-pencil-square"></i>
                                                            </button>
                                                            <button className="ph-btn delete" title="Eliminar" onClick={() => handleDelete(item.id)}>
                                                                <i className="bi bi-trash"></i>
                                                            </button>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>
                </div>
                </div>

            {/* 3. Edit Modal via Portal */}
            {showEditModal && createPortal(
                <div className="premium-modal-overlay" onClick={(e) => e.target.className === 'premium-modal-overlay' && setShowEditModal(false)}>
                    <div className="premium-modal-content">
                        <button 
                            className="ph-modal-close"
                            onClick={() => setShowEditModal(false)}
                        >
                            <i className="bi bi-x-lg"></i>
                        </button>

                        <div style={{ textAlign: 'center', marginBottom: '25px' }}>
                            <div className={`glow-icon-box ${editingItem?.tipo === 'gasto' ? 'glow-red' : 'glow-blue'}`} style={{ margin: '0 auto 15px', width: '55px', height: '55px', fontSize: '24px' }}>
                                <i className="bi bi-pencil-square"></i>
                            </div>
                            <h3 style={{ margin: 0 }}>Editar {editingItem?.tipo === 'gasto' ? 'Gasto' : 'Venta'}</h3>
                            <p style={{ opacity: 0.6, fontSize: '13px' }}>Modifica los datos del registro</p>
                        </div>

                        <form onSubmit={handleSaveEdit} className="ph-edit-form" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                            {editingItem?.tipo !== 'gasto' && (
                                <>
                                    <div className="prod-input-group" style={{ gridColumn: '1 / -1' }}>
                                        <label>Asignar a Cliente</label>
                                        <select 
                                            className="prod-modern-input" 
                                            value={editClienteId} 
                                            onChange={(e) => setEditClienteId(e.target.value)}
                                        >
                                            <option value="">-- Sin Cliente (Venta Genérica) --</option>
                                            {clientes && clientes.map(c => (
                                                <option key={c.id} value={c.id}>{c.nombre}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="prod-input-group">
                                        <label>Modalidad / Tipo</label>
                                        <select 
                                            className="prod-modern-input" 
                                            value={editSubtipo} 
                                            onChange={(e) => setEditSubtipo(e.target.value)}
                                        >
                                            <option value="local">Local</option>
                                            <option value="delivery">Delivery</option>
                                            <option value="camion">Camión</option>
                                        </select>
                                    </div>

                                    <div className="prod-input-group">
                                        <label>Estado de Pago</label>
                                        <select 
                                            className="prod-modern-input" 
                                            value={editEstadoPago} 
                                            onChange={(e) => setEditEstadoPago(e.target.value)}
                                        >
                                            <option value="pagado">Pagado</option>
                                            <option value="pendiente">Pendiente</option>
                                        </select>
                                    </div>

                                    <div className="prod-input-group">
                                        <label>Cantidad</label>
                                        <input 
                                            type="number" 
                                            className="prod-modern-input" 
                                            value={editCantidad} 
                                            onChange={(e) => handleCantidadChange(e.target.value)} 
                                            onFocus={(e) => (editCantidad === 0 || editCantidad === '0') && setEditCantidad('')}
                                            required 
                                        />
                                    </div>

                                    <div className="prod-input-group">
                                        <label>Precio Unitario (RD$)</label>
                                        <input 
                                            type="number" 
                                            className="prod-modern-input" 
                                            value={editPrecio} 
                                            onChange={(e) => handlePrecioChange(e.target.value)} 
                                            onFocus={(e) => (editPrecio === 0 || editPrecio === '0') && setEditPrecio('')}
                                            required 
                                        />
                                    </div>
                                </>
                            )}

                            <div className="prod-input-group" style={{ gridColumn: editingItem?.tipo === 'gasto' ? '1 / -1' : 'span 1' }}>
                                <label>Monto Total (RD$)</label>
                                <input 
                                    type="number" 
                                    className="prod-modern-input" 
                                    value={editMonto} 
                                    onChange={(e) => setEditMonto(e.target.value)} 
                                    onFocus={(e) => (editMonto === 0 || editMonto === '0') && setEditMonto('')}
                                    required 
                                />
                            </div>

                            {editingItem?.tipo !== 'gasto' && (
                                <div className="prod-input-group" style={{ gridColumn: 'span 1' }}>
                                    <label>Monto Abonado (RD$)</label>
                                    <input 
                                        type="number" 
                                        className="prod-modern-input" 
                                        value={editAbono} 
                                        onChange={(e) => setEditAbono(e.target.value)} 
                                        onFocus={(e) => (editAbono === 0 || editAbono === '0') && setEditAbono('')}
                                    />
                                </div>
                            )}

                            <div className="prod-input-group" style={{ gridColumn: '1 / -1' }}>
                                <label>Comentario / Detalle</label>
                                <input 
                                    type="text" 
                                    className="prod-modern-input" 
                                    value={editConcepto} 
                                    onChange={(e) => setEditConcepto(e.target.value)} 
                                    required 
                                />
                            </div>

                            <div className="ph-modal-actions" style={{ gridColumn: '1 / -1', marginTop: '20px', display: 'flex', gap: '15px', justifyContent: 'flex-end' }}>
                                <button 
                                    type="button" 
                                    style={{ padding: '12px 25px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: '#fff', cursor: 'pointer', fontWeight: '500', transition: 'all 0.3s ease' }}
                                    onClick={() => setShowEditModal(false)}
                                    onMouseOver={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}
                                    onMouseOut={(e) => e.target.style.background = 'rgba(255,255,255,0.05)'}
                                >
                                    Cancelar
                                </button>
                                <button type="submit" className="btn-premium-grad" disabled={loading} style={{ padding: '12px 25px', borderRadius: '12px', flex: '1', maxWidth: '250px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                    <i className="bi bi-check2-circle" style={{ fontSize: '18px' }}></i>
                                    {loading ? 'Guardando...' : 'Guardar Cambios'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default Historial;
