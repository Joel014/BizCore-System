import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../context/DataContext';
import { db } from '../services/firebase';
import {
    collection, addDoc, deleteDoc, doc, updateDoc,
    serverTimestamp, query, where, getDocs, writeBatch
} from 'firebase/firestore';
import Swal from 'sweetalert2';

const Clientes = () => {
    const { clientes, loadingData, config, ventas, businessId } = useData();
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(false);
    const [isSticky, setIsSticky] = useState(false);
    const [searchSource, setSearchSource] = useState(null);

    // Scroll Listener for Sticky Search
    React.useEffect(() => {
        const mainContent = document.querySelector('.main-content');
        const handleScroll = (e) => {
            if (e.target.scrollTop > 200) {
                setIsSticky(true);
            } else {
                setIsSticky(false);
            }
        };

        if (mainContent) {
            mainContent.addEventListener('scroll', handleScroll);
            if (mainContent.scrollTop > 200) setIsSticky(true);
            return () => mainContent.removeEventListener('scroll', handleScroll);
        }
    }, []);

    // Reset search source when search is cleared
    React.useEffect(() => {
        if (!searchTerm) {
            setSearchSource(null);
            const mainContent = document.querySelector('.main-content');
            if (mainContent) setIsSticky(mainContent.scrollTop > 200);
        }
    }, [searchTerm]);

    const isStickyActive = isSticky || (searchSource === 'sticky' && searchTerm !== '');
    const hideMainCard = searchSource === 'sticky' && searchTerm !== '';

    // Form State
    const [showForm, setShowForm] = useState(false);
    const [nombre, setNombre] = useState('');
    const [telefono, setTelefono] = useState('');
    const [direccion, setDireccion] = useState('');
    const [precioEspecial, setPrecioEspecial] = useState('');
    const [stockBotellones, setStockBotellones] = useState(0);
    const [editingId, setEditingId] = useState(null);

    // Filtered Clients
    const filteredClientes = useMemo(() => {
        return clientes.filter(c =>
            c.nombre?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            c.direccion?.toLowerCase().includes(searchTerm.toLowerCase())
        ).sort((a, b) => a.nombre.localeCompare(b.nombre));
    }, [clientes, searchTerm]);

    const handleSave = async (e) => {
        e.preventDefault();
        if (!nombre) return Swal.fire('Error', 'El nombre es obligatorio', 'warning');

        setLoading(true);
        try {
            const data = {
                nombre,
                telefono: telefono || '',
                direccion: direccion || '',
                precioEspecial: Number(precioEspecial) || null,
                stockBotellones: Number(stockBotellones) || 0,
                updatedAt: serverTimestamp()
            };

            if (editingId) {
                await updateDoc(doc(db, "clientes", editingId), data);
                setEditingId(null);
            } else {
                await addDoc(collection(db, "clientes"), {
                    ...data,
                    businessId,
                    createdAt: serverTimestamp(),
                    lat: null,
                    lng: null
                });
            }

            resetForm();
            setShowForm(false);
            Swal.fire({ title: '¡Éxito!', text: 'Cliente guardado', icon: 'success', timer: 1500, showConfirmButton: false });
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo guardar el cliente', 'error');
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setNombre('');
        setTelefono('');
        setDireccion('');
        setPrecioEspecial('');
        setStockBotellones(0);
        setEditingId(null);
    };

    const handleEdit = (c) => {
        setNombre(c.nombre);
        setTelefono(c.telefono || '');
        setDireccion(c.direccion || '');
        setPrecioEspecial(c.precioEspecial || '');
        setStockBotellones(c.stockBotellones || 0);
        setEditingId(c.id);
        setShowForm(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: '¿Eliminar cliente?',
            text: "Se borrarán sus datos permanentemente",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: '#e74c3c',
            confirmButtonText: 'Sí, eliminar',
            background: '#0e2036',
            color: '#fff'
        });

        if (result.isConfirmed) {
            try {
                await deleteDoc(doc(db, "clientes", id));
                Swal.fire({ title: 'Eliminado', text: 'Cliente borrado correctamente', icon: 'success', background: '#0e2036', color: '#fff' });
            } catch (error) {
                Swal.fire({ title: 'Error', text: 'No se pudo eliminar', icon: 'error', background: '#0e2036', color: '#fff' });
            }
        }
    };

    const handleAddToRoute = async (cliente) => {
        try {
            const q = query(
                collection(db, "ruta_dia"), 
                where("businessId", "==", businessId),
                where("clienteId", "==", cliente.id)
            );
            const snap = await getDocs(q);

            if (!snap.empty) {
                return Swal.fire('Info', 'Este cliente ya está en la ruta', 'info');
            }

            await addDoc(collection(db, "ruta_dia"), {
                businessId,
                clienteId: cliente.id,
                nombre: cliente.nombre,
                direccion: cliente.direccion,
                telefono: cliente.telefono,
                precio: cliente.precioEspecial || config.precioCamion || 30,
                lat: cliente.lat || null,
                lng: cliente.lng || null,
                estado: 'pendiente',
                createdAt: serverTimestamp()
            });

            // Create system notification
            await addDoc(collection(db, "notificaciones"), {
                businessId,
                type: 'ruta',
                title: 'Nuevo Cliente en Ruta',
                message: `Se ha añadido a ${cliente.nombre} a la ruta de hoy.`,
                target: '/ruta',
                timestamp: Date.now(),
                icon: 'bi-truck'
            });

            setSearchTerm('');
            if (document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
            }
            Swal.fire({ icon: 'success', title: 'Añadido a ruta', timer: 1000, showConfirmButton: false });
        } catch (error) {
            Swal.fire('Error', 'No se pudo añadir a la ruta', 'error');
        }
    };

    const handleSaldarDeudas = async (cliente) => {
        const deudas = ventas.filter(v => v.clienteId === cliente.id && v.estadoPago === 'pendiente');
        const totalDeuda = deudas.reduce((sum, v) => sum + (v.total || 0), 0);

        if (totalDeuda === 0) {
            return Swal.fire('Sin deudas', 'Este cliente no tiene deudas pendientes', 'info');
        }

        const result = await Swal.fire({
            title: `Saldar Deuda: ${cliente.nombre}`,
            html: `<p>Total pendiente: <b>RD$ ${totalDeuda}</b></p><p>¿Confirmas el pago total de ${deudas.length} ventas?</p>`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sí, saldar todo',
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const batch = writeBatch(db);
                deudas.forEach(v => {
                    const vRef = doc(db, "ventas", v.id);
                    batch.update(vRef, { estadoPago: 'pagado', pagadoEn: serverTimestamp() });
                });
                await batch.commit();
                Swal.fire('¡Éxito!', 'Deudas saldadas correctamente', 'success');
            } catch (error) {
                Swal.fire('Error', 'No se pudo saldar la deuda', 'error');
            } finally {
                setLoading(false);
            }
        }
    };

    const handleSetLocation = async (cliente) => {
        if (!navigator.geolocation) {
            return Swal.fire('Error', 'Tu navegador no soporta geolocalización', 'error');
        }

        Swal.fire({
            title: 'Obteniendo ubicación...',
            text: 'Por favor espera',
            allowOutsideClick: false,
            didOpen: () => {
                Swal.showLoading();
            }
        });

        navigator.geolocation.getCurrentPosition(async (position) => {
            try {
                const { latitude, longitude } = position.coords;
                await updateDoc(doc(db, "clientes", cliente.id), {
                    lat: latitude,
                    lng: longitude,
                    updatedAt: serverTimestamp()
                });
                Swal.fire('¡Éxito!', 'Ubicación actualizada correctamente', 'success');
            } catch (error) {
                Swal.fire('Error', 'No se pudo guardar la ubicación', 'error');
            }
        }, (error) => {
            Swal.fire('Error', 'No se pudo obtener la ubicación actual', 'error');
        });
    };

    const handleViewMap = (cliente) => {
        if (!cliente.lat || !cliente.lng) {
            return Swal.fire('Sin ubicación', 'Este cliente no tiene una ubicación guardada', 'warning');
        }
        const url = `https://www.google.com/maps?q=${cliente.lat},${cliente.lng}`;
        window.open(url, '_blank');
    };

    if (loadingData) return <div className="p-4">Cargando clientes...</div>;

    return (
        <div id="view-clientes" className="view active animate__animated animate__fadeIn" style={{ maxWidth: '1400px', margin: '0 auto' }}>
            <div className="produccion-glass-card ph-header-card animate__animated animate__fadeInDown" style={{ opacity: hideMainCard ? 0 : 1, pointerEvents: hideMainCard ? 'none' : 'auto', transition: 'opacity 0.3s' }}>
                <div className="card-header-premium" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className="glow-icon-box glow-blue">
                            <i className="bi bi-people-fill"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0 }}>Clientes</h3>
                    </div>
                    <div className="badge-total-hoy" style={{ background: 'rgba(0,193,182,0.1)', color: 'var(--primary)' }}>
                        {clientes.length} Registros
                    </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '20px', paddingBottom: '10px' }}>
                    <button className="btn-premium-grad" style={{ margin: 0 }} onClick={() => setShowForm(!showForm)}>
                        <i className={`bi ${showForm ? 'bi-x-lg' : 'bi-plus-lg'}`}></i> {showForm ? 'Cerrar' : 'Nuevo Cliente'}
                    </button>
                    <div style={{ position: 'relative', width: '100%' }}>
                        <i className="bi bi-search" style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}></i>
                        <input
                            type="text"
                            className="prod-modern-input search-with-icon"
                            placeholder="Buscar por nombre o sector..."
                            style={{ width: '100%', margin: 0 }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onFocus={() => setSearchSource('main')}
                        />
                    </div>
                </div>
            </div>

            {/* --- STICKY SEARCH BAR (EDGE TO EDGE) --- */}
            <div className={`sticky-search-bar ${isStickyActive ? 'visible' : ''}`}>
                <div style={{ width: '100%', maxWidth: '1400px', margin: '0 auto', display: 'flex', alignItems: 'center', gap: '20px' }}>
                    <button className="btn-premium-grad" style={{ width: 'auto', padding: '0 20px', height: '50px', fontSize: '14px', margin: 0, borderRadius: '15px', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '8px' }} onClick={() => setShowForm(!showForm)}>
                       <i className={`bi ${showForm ? 'bi-x-lg' : 'bi-plus-lg'}`}></i> <span className="mobile-hide">{showForm ? 'Cerrar' : 'Nuevo'}</span>
                    </button>
                    <div style={{ position: 'relative', width: '100%' }}>
                        <i className="bi bi-search" style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}></i>
                        <input
                            type="text"
                            className="prod-modern-input search-with-icon"
                            placeholder="Buscar cliente..."
                            style={{ width: '100%', height: '50px', fontSize: '15px', margin: 0, borderRadius: '15px', background: 'rgba(15, 17, 26, 0.6)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onFocus={() => setSearchSource('sticky')}
                        />
                    </div>
                </div>
            </div>

            {/* --- FLOATING MODAL FORM --- */}
            {showForm && createPortal(
                <div className="premium-modal-overlay" onClick={(e) => e.target.className === 'premium-modal-overlay' && setShowForm(false)}>
                    <div className="premium-modal-content">
                        <button
                            onClick={() => { resetForm(); setShowForm(false); }}
                            style={{ position: 'absolute', top: '20px', right: '20px', background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '24px', cursor: 'pointer' }}
                        >
                            <i className="bi bi-x-lg"></i>
                        </button>

                        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
                            <div className="glow-icon-box glow-blue" style={{ margin: '0 auto 15px', width: '60px', height: '60px', fontSize: '28px' }}>
                                <i className={`bi ${editingId ? 'bi-pencil-square' : 'bi-person-plus-fill'}`}></i>
                            </div>
                            <h3 style={{ margin: 0, fontSize: '24px', fontWeight: '800' }}>{editingId ? 'Editar Cliente' : 'Nuevo Cliente'}</h3>
                            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginTop: '5px' }}>{editingId ? 'Actualiza los datos del cliente seleccionado' : 'Ingresa los datos para registrar un nuevo cliente'}</p>
                        </div>

                        <form onSubmit={handleSave} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                            <div className="prod-input-group" style={{ gridColumn: 'span 2' }}>
                                <label><i className="bi bi-person-fill"></i> Nombre Completo</label>
                                <input type="text" className="prod-modern-input" value={nombre} onChange={(e) => setNombre(e.target.value)} required placeholder="Ej: Juan Pérez" />
                            </div>

                            <div className="prod-input-group">
                                <label><i className="bi bi-telephone-fill"></i> Teléfono</label>
                                <input type="text" className="prod-modern-input" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="809-000-0000" />
                            </div>

                            <div className="prod-input-group">
                                <label><i className="bi bi-currency-dollar"></i> Precio (DOP)</label>
                                <input 
                                    type="number" 
                                    className="prod-modern-input" 
                                    value={precioEspecial} 
                                    onChange={(e) => setPrecioEspecial(e.target.value)} 
                                    onFocus={(e) => (precioEspecial === 0 || precioEspecial === '0' || precioEspecial === '') && setPrecioEspecial('')}
                                    placeholder={`${config.precioCamion || 30}`} 
                                />
                            </div>

                            <div className="prod-input-group" style={{ gridColumn: 'span 2' }}>
                                <label><i className="bi bi-geo-alt-fill"></i> Sector / Dirección</label>
                                <input type="text" className="prod-modern-input" value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Ej: Los Prados, C/ Duarte #10" />
                            </div>

                            <div className="prod-input-group" style={{ gridColumn: 'span 2' }}>
                                <label><i className="bi bi-box-seam-fill"></i> Stock de Botellones prestados</label>
                                <input 
                                    type="number" 
                                    className="prod-modern-input" 
                                    value={stockBotellones} 
                                    onChange={(e) => setStockBotellones(e.target.value)} 
                                    onFocus={(e) => (stockBotellones === 0 || stockBotellones === '0') && setStockBotellones('')}
                                />
                            </div>

                            <div style={{ gridColumn: 'span 2', display: 'flex', gap: '15px', marginTop: '10px' }}>
                                <button type="submit" className="btn-premium-grad" style={{ flex: 2, margin: 0 }} disabled={loading}>
                                    {loading ? 'Guardando...' : editingId ? 'Guardar Cambios' : 'Registrar Cliente'}
                                </button>
                                <button type="button" className="btn-action-glass" style={{ flex: 1, height: 'auto', background: 'rgba(255,255,255,0.05)' }} onClick={() => { resetForm(); setShowForm(false); }}>
                                    Cancelar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* --- CLIENTS GRID --- */}
            <div className="clientes-main-grid animate__animated animate__fadeInUp" style={{ marginTop: '30px' }}>
                {filteredClientes.map(c => {
                    const deudas = ventas.filter(v => v.clienteId === c.id && (v.estadoPago === 'pendiente' || v.estado === 'pendiente'));
                    const totalVenta = deudas.reduce((sum, v) => sum + (parseFloat(v.total) || 0), 0);
                    const totalAbonado = deudas.reduce((sum, v) => sum + (parseFloat(v.abono) || 0), 0);
                    const balancePendiente = totalVenta - totalAbonado;
                    const tieneDeuda = balancePendiente > 0;

                    return (
                        <div key={c.id} className="produccion-glass-card client-card" style={{ borderLeft: tieneDeuda ? '4px solid #ff4757' : '4px solid var(--primary)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                <div style={{ flex: 1, paddingRight: '10px' }}>
                                    <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: 'white', lineHeight: '1.2' }}>{c.nombre}</h4>
                                    <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                                        <i className="bi bi-geo-alt-fill"></i> {c.direccion || 'Sin dirección'}
                                    </p>
                                </div>
                                
                                <div style={{ display: 'flex', gap: '6px', background: 'rgba(255,255,255,0.03)', padding: '5px', borderRadius: '12px' }}>
                                     <button className="btn-action-glass" onClick={() => handleSetLocation(c)} title="Fijar Ubicación" style={{ background: 'rgba(255, 71, 87, 0.1)', color: '#ff4757', width: '34px', height: '34px', padding: 0, borderRadius: '10px', border: '1px solid rgba(255, 71, 87, 0.1)' }}>
                                         <i className="bi bi-geo-alt-fill" style={{ fontSize: '15px' }}></i>
                                     </button>
                                     <button className="btn-action-glass" onClick={() => handleViewMap(c)} title="Ver en Mapa" style={{ background: 'rgba(0, 194, 255, 0.1)', color: '#00c2ff', width: '34px', height: '34px', padding: 0, borderRadius: '10px', border: '1px solid rgba(0, 194, 255, 0.1)' }}>
                                         <i className="bi bi-map-fill" style={{ fontSize: '15px' }}></i>
                                     </button>
                                </div>
                            </div>

                            {tieneDeuda && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '10px' }}>
                                    <div style={{ display: 'inline-block', background: 'rgba(231, 76, 60, 0.1)', color: '#e74c3c', padding: '3px 8px', borderRadius: '6px', fontSize: '10px', fontWeight: '900', width: 'fit-content' }}>
                                        DEBE RD$ {totalVenta}
                                    </div>
                                    <div style={{ display: 'inline-block', background: 'rgba(255, 165, 2, 0.1)', color: '#ffa502', padding: '3px 8px', borderRadius: '6px', fontSize: '10px', fontWeight: '900', width: 'fit-content' }}>
                                        SALDO RD$ {balancePendiente}
                                    </div>
                                </div>
                            )}

                            <div style={{ display: 'flex', gap: '10px', marginBottom: '12px' }}>
                                <div style={{ flex: 1, background: 'rgba(255,255,255,0.03)', padding: '8px 12px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Precio</span>
                                    <span style={{ fontWeight: '800', fontSize: '14px', color: 'white' }}>RD$ {c.precioEspecial || config.precioCamion || 30}</span>
                                </div>
                                <div style={{ flex: 1, background: 'rgba(255,255,255,0.03)', padding: '8px 12px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Stock</span>
                                    <span style={{ fontWeight: '800', fontSize: '14px', color: 'white' }}>{c.stockBotellones || 0}</span>
                                </div>
                            </div>

                            <div className="client-actions" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px', marginBottom: c.telefono ? '12px' : '0' }}>
                                <button className="btn-action-glass" onClick={() => handleAddToRoute(c)} title="Añadir a Ruta" style={{ background: 'rgba(255, 165, 2, 0.1)', color: '#ffa502', border: '1px solid rgba(255, 165, 2, 0.1)', height: '40px', padding: 0 }}>
                                    <i className="bi bi-truck" style={{ fontSize: '18px' }}></i>
                                </button>
                                 <button className="btn-action-glass" onClick={() => { 
                                     Swal.fire({
                                         title: 'Registrar Abono',
                                         text: 'Vaya al Panel de Control > Gestor de Cobros para registrar un abono para este cliente.',
                                         icon: 'info',
                                         confirmButtonText: 'Entendido'
                                     });
                                 }} title="Registrar Abono" style={{ background: 'rgba(241, 196, 15, 0.1)', color: '#f1c40f', border: '1px solid rgba(241, 196, 15, 0.1)', height: '40px', padding: 0 }}>
                                     <i className="bi bi-plus-circle-dotted" style={{ fontSize: '18px' }}></i>
                                 </button>
                                <button className="btn-action-glass" onClick={() => handleSaldarDeudas(c)} title="Saldar Deudas" style={{ background: 'rgba(0, 193, 182, 0.1)', color: 'var(--primary)', border: '1px solid rgba(0, 193, 182, 0.1)', height: '40px', padding: 0 }}>
                                    <i className="bi bi-cash-stack" style={{ fontSize: '18px' }}></i>
                                </button>
                                <button className="btn-action-glass" onClick={() => handleEdit(c)} title="Editar" style={{ background: 'rgba(0, 194, 255, 0.1)', color: '#00c2ff', border: '1px solid rgba(0, 194, 255, 0.1)', height: '40px', padding: 0 }}>
                                    <i className="bi bi-pencil-square" style={{ fontSize: '18px' }}></i>
                                </button>
                                <button className="btn-action-glass" onClick={() => handleDelete(c.id)} title="Eliminar" style={{ background: 'rgba(255, 71, 87, 0.1)', color: '#ff4757', border: '1px solid rgba(255, 71, 87, 0.1)', height: '40px', padding: 0 }}>
                                    <i className="bi bi-trash-fill" style={{ fontSize: '18px' }}></i>
                                </button>
                            </div>

                            {c.telefono && (
                                <a
                                    href={`https://wa.me/1${c.telefono.replace(/-/g, '')}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn-outline"
                                    style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', color: '#25D366', fontSize: '12px', padding: '8px', borderRadius: '10px', border: '1px solid rgba(37, 211, 102, 0.2)', textDecoration: 'none', background: 'rgba(37, 211, 102, 0.05)' }}
                                >
                                    <i className="bi bi-whatsapp" style={{ fontSize: '14px' }}></i> {c.telefono}
                                </a>
                            )}
                        </div>
                    );
                })}
            </div>

            {filteredClientes.length === 0 && (
                <div style={{ textAlign: 'center', padding: '100px 20px', background: 'rgba(255,255,255,0.02)', borderRadius: '30px', marginTop: '30px' }}>
                    <i className="bi bi-person-x" style={{ fontSize: '50px', opacity: 0.2 }}></i>
                    <p style={{ color: 'var(--text-muted)', fontSize: '18px' }}>No se encontraron clientes que coincidan con "{searchTerm}"</p>
                </div>
            )}
        </div>
    );
};

export default Clientes;
