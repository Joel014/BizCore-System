import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../context/DataContext';
import { db } from '../services/firebase';
import {
    collection, addDoc, deleteDoc, doc, updateDoc,
    serverTimestamp, onSnapshot
} from 'firebase/firestore';
import Swal from 'sweetalert2';

const Inventario = () => {
    const { inventario, proveedores, loadingData: globalLoading, businessId } = useData();
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(false);

    // Responsive State
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Form State
    const [showForm, setShowForm] = useState(false);
    const [articulo, setArticulo] = useState('');
    const [categoria, setCategoria] = useState('');
    const [cantidadActual, setCantidadActual] = useState('');
    const [puntoReorden, setPuntoReorden] = useState('');
    const [unidad, setUnidad] = useState('Unidades');
    const [editingId, setEditingId] = useState(null);

    // Ajuste de Stock State
    const [showAjusteModal, setShowAjusteModal] = useState(false);
    const [ajusteItem, setAjusteItem] = useState(null);
    const [ajusteCantidad, setAjusteCantidad] = useState('');
    const [tipoAjuste, setTipoAjuste] = useState('entrada'); // 'entrada' o 'salida'

    // Filtrado de Inventario
    const filteredInventario = useMemo(() => {
        return inventario.filter(i =>
            i.articulo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            i.categoria?.toLowerCase().includes(searchTerm.toLowerCase())
        ).sort((a, b) => a.articulo.localeCompare(b.articulo));
    }, [inventario, searchTerm]);

    const itemsBajoStock = inventario.filter(i => i.cantidadActual <= i.puntoReorden);

    const handleSave = async (e) => {
        e.preventDefault();
        if (!articulo || !categoria) return Swal.fire('Error', 'El nombre del artículo y la categoría son obligatorios', 'warning');

        setLoading(true);
        try {
            const data = {
                articulo,
                categoria,
                cantidadActual: Number(cantidadActual) || 0,
                puntoReorden: Number(puntoReorden) || 0,
                unidad,
                updatedAt: serverTimestamp()
            };

            if (editingId) {
                await updateDoc(doc(db, "inventario", editingId), data);
            } else {
                await addDoc(collection(db, "inventario"), {
                    ...data,
                    businessId,
                    createdAt: serverTimestamp()
                });
            }

            resetForm();
            setShowForm(false);
            Swal.fire({ title: '¡Éxito!', text: 'Artículo guardado', icon: 'success', timer: 1500, showConfirmButton: false });
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo guardar el artículo', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleAjusteStock = async (e) => {
        e.preventDefault();
        if (!ajusteItem || !ajusteCantidad) return;

        setLoading(true);
        const cantidad = Number(ajusteCantidad);
        const nuevaCantidad = tipoAjuste === 'entrada'
            ? (Number(ajusteItem.cantidadActual) || 0) + cantidad
            : Math.max(0, (Number(ajusteItem.cantidadActual) || 0) - cantidad);

        try {
            await updateDoc(doc(db, "inventario", ajusteItem.id), {
                cantidadActual: nuevaCantidad,
                updatedAt: serverTimestamp()
            });

            // Registrar el movimiento
            await addDoc(collection(db, "movimientos"), {
                businessId,
                productId: ajusteItem.id,
                date: new Date().toISOString(),
                type: tipoAjuste === 'entrada' ? 'IN' : 'OUT',
                reason: 'AJUSTE',
                quantity: cantidad,
                notes: `Ajuste manual desde inventario`,
                createdAt: serverTimestamp()
            });

            setShowAjusteModal(false);
            setAjusteCantidad('');
            setAjusteItem(null);
            Swal.fire({ title: 'Stock Actualizado', icon: 'success', timer: 1500, showConfirmButton: false });
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo actualizar el stock', 'error');
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setArticulo('');
        setCategoria('');
        setCantidadActual('');
        setPuntoReorden('');
        setUnidad('Unidades');
        setEditingId(null);
    };

    const handleEdit = (i) => {
        setArticulo(i.articulo);
        setCategoria(i.categoria || '');
        setCantidadActual(i.cantidadActual || '');
        setPuntoReorden(i.puntoReorden || '');
        setUnidad(i.unidad || 'Unidades');
        setEditingId(i.id);
        setShowForm(true);
    };

    const openAjusteModal = (item) => {
        setAjusteItem(item);
        setTipoAjuste('entrada');
        setAjusteCantidad('');
        setShowAjusteModal(true);
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: '¿Eliminar artículo?',
            text: "Se borrará del inventario permanentemente",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar'
        });

        if (result.isConfirmed) {
            try {
                await deleteDoc(doc(db, "inventario", id));
                Swal.fire('Eliminado', 'Artículo borrado', 'success');
            } catch (error) {
                Swal.fire('Error', 'No se pudo eliminar', 'error');
            }
        }
    };

    if (globalLoading) return <div className="p-4" style={{ color: 'white' }}>Cargando datos...</div>;

    return (
        <div id="view-inventario" className="view active animate__animated animate__fadeIn" style={{ 
            padding: isMobile ? '15px' : 'clamp(20px, 3vw, 40px)', 
            maxWidth: '1400px', 
            margin: '0 auto' 
        }}>
            {/* --- HEADER & KPIs --- */}
            <div className="produccion-glass-card" style={{ 
                padding: isMobile ? '15px' : '25px', 
                marginBottom: isMobile ? '20px' : '25px', 
                marginTop: isMobile ? '10px' : '20px' 
            }}>
                <div className="card-header-premium" style={{ 
                    display: 'flex', 
                    flexDirection: isMobile ? 'column' : 'row',
                    justifyContent: 'space-between', 
                    alignItems: isMobile ? 'flex-start' : 'center', 
                    marginBottom: '15px', 
                    borderBottom: '1px solid rgba(255,255,255,0.05)', 
                    paddingBottom: '15px',
                    gap: isMobile ? '15px' : '0'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div className="glow-icon-box glow-blue" style={{ width: '40px', height: '40px', fontSize: '20px' }}>
                            <i className="bi bi-box-seam"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0, fontSize: isMobile ? '18px' : '22px' }}>Inventario</h3>
                    </div>

                    <button className="btn-premium-grad" style={{ 
                        width: isMobile ? '100%' : 'auto', 
                        padding: '8px 20px', 
                        fontSize: '13px', 
                        margin: 0, 
                        borderRadius: '10px' 
                    }} onClick={() => setShowForm(!showForm)}>
                        <i className={`bi ${showForm ? 'bi-x-lg' : 'bi-plus-lg'}`}></i> {isMobile ? (showForm ? 'Cerrar' : 'Nuevo Artículo') : (showForm ? 'Cerrar' : 'Nuevo Artículo')}
                    </button>
                </div>

                {/* KPI Cards */}
                <div style={{ 
                    display: 'grid', 
                    gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(auto-fit, minmax(200px, 1fr))', 
                    gap: isMobile ? '8px' : '15px', 
                    marginBottom: '20px' 
                }}>
                    <div style={{ background: 'rgba(255,255,255,0.03)', padding: isMobile ? '10px' : '15px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                        <div style={{ fontSize: 'clamp(10px, 3vw, 12px)', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '3px' }}>Artículos</div>
                        <div style={{ fontSize: 'clamp(18px, 5vw, 24px)', fontWeight: '800', color: 'white' }}>{inventario.length}</div>
                    </div>
                    <div style={{ 
                        background: itemsBajoStock.length > 0 ? 'rgba(231, 76, 60, 0.1)' : 'rgba(46, 204, 113, 0.1)', 
                        padding: isMobile ? '10px' : '15px', 
                        borderRadius: '12px', 
                        border: itemsBajoStock.length > 0 ? '1px solid rgba(231, 76, 60, 0.3)' : '1px solid rgba(46, 204, 113, 0.3)' 
                    }}>
                        <div style={{ fontSize: 'clamp(10px, 3vw, 12px)', color: itemsBajoStock.length > 0 ? '#e74c3c' : '#2ecc71', textTransform: 'uppercase', marginBottom: '3px' }}>
                            {itemsBajoStock.length > 0 ? <><i className="bi bi-exclamation-triangle-fill"></i> Alertas</> : <><i className="bi bi-check-circle-fill"></i> Todo OK</>}
                        </div>
                        <div style={{ fontSize: 'clamp(18px, 5vw, 24px)', fontWeight: '800', color: itemsBajoStock.length > 0 ? '#e74c3c' : '#2ecc71' }}>{itemsBajoStock.length}</div>
                    </div>
                </div>

                <div style={{ position: 'relative', width: '100%' }}>
                    <i className="bi bi-search" style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '14px' }}></i>
                    <input
                        type="text"
                        className="prod-modern-input search-with-icon"
                        placeholder="Buscar artículo..."
                        style={{ width: '100%', height: '45px', fontSize: '14px', margin: 0, paddingLeft: '45px' }}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* --- FLOATING MODAL FORM (CREAR/EDITAR) --- */}
            {showForm && createPortal(
                <div className="premium-modal-overlay" onClick={(e) => e.target.className === 'premium-modal-overlay' && setShowForm(false)}>
                    <div className="premium-modal-content" style={{ 
                        maxWidth: '550px', 
                        width: isMobile ? '92%' : '100%',
                        padding: isMobile ? '20px' : '30px'
                    }}>
                        <button
                            onClick={() => { resetForm(); setShowForm(false); }}
                            style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '22px', cursor: 'pointer' }}
                        >
                            <i className="bi bi-x-lg"></i>
                        </button>

                        <div style={{ textAlign: 'center', marginBottom: isMobile ? '20px' : '25px' }}>
                            <div className="glow-icon-box glow-blue" style={{ margin: '0 auto 12px', width: '50px', height: '50px', fontSize: '24px' }}>
                                <i className={`bi ${editingId ? 'bi-pencil-square' : 'bi-plus-circle-fill'}`}></i>
                            </div>
                            <h3 style={{ margin: 0, fontSize: isMobile ? '20px' : '22px', fontWeight: '800' }}>{editingId ? 'Editar Artículo' : 'Nuevo Artículo'}</h3>
                        </div>

                        <form onSubmit={handleSave} style={{ 
                            display: 'grid', 
                            gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', 
                            gap: isMobile ? '15px' : '18px' 
                        }}>
                            <div className="prod-input-group" style={{ gridColumn: isMobile ? 'unset' : 'span 2' }}>
                                <label style={{ fontSize: '12px' }}><i className="bi bi-box"></i> Nombre del Artículo</label>
                                <input type="text" className="prod-modern-input" value={articulo} onChange={(e) => setArticulo(e.target.value)} required placeholder="Ej: Tapas Blancas de 5 Galones" style={{ height: '42px', fontSize: '14px' }} />
                            </div>

                            <div className="prod-input-group">
                                <label style={{ fontSize: '12px' }}><i className="bi bi-bookmark-fill"></i> Categoría</label>
                                <input type="text" className="prod-modern-input" value={categoria} onChange={(e) => setCategoria(e.target.value)} required placeholder="Plásticos, Agua..." style={{ height: '42px', fontSize: '14px' }} />
                            </div>

                            <div className="prod-input-group">
                                <label style={{ fontSize: '12px' }}><i className="bi bi-rulers"></i> Unidad</label>
                                <select className="prod-modern-input" value={unidad} onChange={(e) => setUnidad(e.target.value)} style={{ height: '42px', fontSize: '14px', background: 'rgba(15, 23, 42, 0.6)', color: 'white', border: '1px solid var(--border)' }}>
                                    <option value="Unidades">Unidades</option>
                                    <option value="Cajas">Cajas</option>
                                    <option value="Sacos">Sacos</option>
                                    <option value="Libras">Libras</option>
                                    <option value="Galones">Galones</option>
                                    <option value="Rollos">Rollos</option>
                                </select>
                            </div>

                            <div className="prod-input-group">
                                <label style={{ fontSize: '12px' }}><i className="bi bi-123"></i> Stock Actual</label>
                                <input 
                                    type="number" 
                                    className="prod-modern-input" 
                                    value={cantidadActual} 
                                    onChange={(e) => setCantidadActual(e.target.value)} 
                                    onFocus={(e) => (cantidadActual === 0 || cantidadActual === '0') && setCantidadActual('')}
                                    placeholder="0" 
                                    style={{ height: '42px', fontSize: '14px' }} 
                                />
                            </div>

                            <div className="prod-input-group">
                                <label style={{ fontSize: '12px' }}><i className="bi bi-exclamation-triangle-fill" style={{ color: '#f1c40f' }}></i> Alarma Reorden</label>
                                <input 
                                    type="number" 
                                    className="prod-modern-input" 
                                    value={puntoReorden} 
                                    onChange={(e) => setPuntoReorden(e.target.value)} 
                                    onFocus={(e) => (puntoReorden === 0 || puntoReorden === '0') && setPuntoReorden('')}
                                    placeholder="0" 
                                    style={{ height: '42px', fontSize: '14px' }} 
                                />
                            </div>

                            <div style={{ 
                                gridColumn: isMobile ? 'unset' : 'span 2', 
                                display: 'flex', 
                                flexDirection: isMobile ? 'column' : 'row',
                                gap: '10px', 
                                marginTop: '10px' 
                            }}>
                                <button type="submit" className="btn-premium-grad" style={{ flex: 2, margin: 0, height: '45px', fontSize: '14px' }} disabled={loading}>
                                    {loading ? 'Guardando...' : editingId ? 'Guardar Cambios' : 'Crear Artículo'}
                                </button>
                                <button type="button" className="btn-action-glass" style={{ flex: 1, height: '45px', background: 'rgba(255,255,255,0.05)', fontSize: '14px' }} onClick={() => { resetForm(); setShowForm(false); }}>
                                    Cancelar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* --- MODAL AJUSTE DE STOCK --- */}
            {showAjusteModal && ajusteItem && createPortal(
                <div className="premium-modal-overlay" onClick={(e) => e.target.className === 'premium-modal-overlay' && setShowAjusteModal(false)}>
                    <div className="premium-modal-content" style={{ 
                        maxWidth: '400px', 
                        width: isMobile ? '92%' : '100%',
                        padding: isMobile ? '20px' : '30px'
                    }}>
                        <button onClick={() => setShowAjusteModal(false)} style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '22px', cursor: 'pointer' }}>
                            <i className="bi bi-x-lg"></i>
                        </button>
                        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '800' }}>Actualizar Stock</h3>
                            <p style={{ color: '#00c1b6', fontSize: '13px', marginTop: '5px', fontWeight: '600' }}>{ajusteItem.articulo}</p>
                        </div>

                        <form onSubmit={handleAjusteStock}>
                            <div className="prod-input-group" style={{ marginBottom: '15px' }}>
                                <label style={{ fontSize: '12px' }}>Tipo de Ajuste</label>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <button type="button" onClick={() => setTipoAjuste('entrada')} className={`btn-action-glass ${tipoAjuste === 'entrada' ? 'active' : ''}`} style={{ flex: 1, height: '40px', background: tipoAjuste === 'entrada' ? '#2ecc71' : 'rgba(255,255,255,0.05)', color: tipoAjuste === 'entrada' ? 'black' : 'white', fontWeight: '800' }}>Sumar (+)</button>
                                    <button type="button" onClick={() => setTipoAjuste('salida')} className={`btn-action-glass ${tipoAjuste === 'salida' ? 'active' : ''}`} style={{ flex: 1, height: '40px', background: tipoAjuste === 'salida' ? '#e74c3c' : 'rgba(255,255,255,0.05)', color: 'white', fontWeight: '800' }}>Restar (-)</button>
                                </div>
                            </div>

                            <div className="prod-input-group">
                                <label style={{ fontSize: '12px' }}>Cantidad</label>
                                <input 
                                    type="number" 
                                    className="prod-modern-input" 
                                    value={ajusteCantidad} 
                                    onChange={(e) => setAjusteCantidad(e.target.value)} 
                                    onFocus={(e) => (ajusteCantidad === 0 || ajusteCantidad === '0') && setAjusteCantidad('')}
                                    required 
                                    placeholder="Ej: 50" 
                                    min="1" 
                                    autoFocus 
                                    style={{ height: '42px', fontSize: '14px' }} 
                                />
                            </div>

                            <button type="submit" className="btn-premium-grad" style={{ width: '100%', marginTop: '20px', height: '45px', fontSize: '14px' }} disabled={loading}>
                                {loading ? 'Actualizando...' : 'Confirmar Ajuste'}
                            </button>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* --- INVENTARIO GRID --- */}
            <div style={{ 
                display: 'grid', 
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(320px, 1fr))', 
                gap: isMobile ? '15px' : '20px' 
            }}>
                {filteredInventario.map(i => {
                    const isLow = i.cantidadActual <= i.puntoReorden;
                    return (
                        <div key={i.id} className="produccion-glass-card client-card" style={{ 
                            padding: isMobile ? '15px' : '18px', 
                            borderLeft: isLow ? '4px solid #e74c3c' : '4px solid #2ecc71'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                                <div style={{ flex: 1 }}>
                                    <h4 style={{ margin: '0 0 4px 0', fontSize: isMobile ? '16px' : '17px', fontWeight: '800', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        {i.articulo}
                                        {isLow && <i className="bi bi-exclamation-circle-fill" style={{ color: '#e74c3c', fontSize: '14px' }}></i>}
                                    </h4>
                                    <p style={{ margin: 0, fontSize: '12px', color: '#00c1b6', fontWeight: '700', marginBottom: '12px' }}>
                                        <i className="bi bi-tag-fill"></i> {i.categoria}
                                    </p>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                        <div style={{ background: isLow ? 'rgba(231, 76, 60, 0.1)' : 'rgba(255,255,255,0.03)', padding: '8px', borderRadius: '10px', textAlign: 'center', border: isLow ? '1px solid rgba(231, 76, 60, 0.2)' : '1px solid rgba(255,255,255,0.05)' }}>
                                            <div style={{ fontSize: '9px', color: isLow ? '#e74c3c' : 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700' }}>En Stock</div>
                                            <div style={{ fontWeight: '800', fontSize: isMobile ? '15px' : '16px', color: isLow ? '#e74c3c' : 'white' }}>{i.cantidadActual} {i.unidad}</div>
                                        </div>
                                        <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px', borderRadius: '10px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.05)' }}>
                                            <div style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '700' }}>Reorden</div>
                                            <div style={{ fontWeight: '800', fontSize: isMobile ? '12px' : '14px', color: 'rgba(255,255,255,0.7)' }}>{i.puntoReorden}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="client-actions" style={{ 
                                display: 'grid', 
                                gridTemplateColumns: '1fr auto auto', 
                                gap: '8px', 
                                marginTop: '12px', 
                                borderTop: '1px solid rgba(255,255,255,0.05)', 
                                paddingTop: '12px' 
                            }}>
                                <button className="btn-action-glass" onClick={() => openAjusteModal(i)} style={{ color: '#f1c40f', height: '36px', fontSize: '11px', fontWeight: '700' }}>
                                    <i className="bi bi-plus-slash-minus"></i> Stock
                                </button>
                                <button className="btn-action-glass" onClick={() => handleEdit(i)} title="Editar" style={{ color: '#2ecc71', width: '36px', height: '36px', fontSize: '14px' }}>
                                    <i className="bi bi-pencil-square"></i>
                                </button>
                                <button className="btn-action-glass" onClick={() => handleDelete(i.id)} title="Eliminar" style={{ color: '#e74c3c', width: '36px', height: '36px', fontSize: '14px' }}>
                                    <i className="bi bi-trash-fill"></i>
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {filteredInventario.length === 0 && (
                <div style={{ textAlign: 'center', padding: isMobile ? '60px 20px' : '100px 20px', background: 'rgba(255,255,255,0.02)', borderRadius: '30px', marginTop: '20px' }}>
                    <i className="bi bi-box-x" style={{ fontSize: '40px', opacity: 0.2 }}></i>
                    <p style={{ color: 'var(--text-muted)', fontSize: '16px' }}>No hay artículos</p>
                </div>
            )}
        </div>
    );
};

export default Inventario;
