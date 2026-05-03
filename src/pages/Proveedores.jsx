import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../context/DataContext';
import { db } from '../services/firebase';
import {
    collection, addDoc, deleteDoc, doc, updateDoc,
    serverTimestamp, onSnapshot
} from 'firebase/firestore';
import Swal from 'sweetalert2';

const Proveedores = () => {
    const { proveedores, loadingData: globalLoading, businessId } = useData();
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
    const [nombre, setNombre] = useState('');
    const [telefono, setTelefono] = useState('');
    const [direccion, setDireccion] = useState('');
    const [email, setEmail] = useState('');
    const [categoriaMaterial, setCategoriaMaterial] = useState('');
    const [editingId, setEditingId] = useState(null);

    // Filtered Suppliers
    const filteredProveedores = useMemo(() => {
        return proveedores.filter(p =>
            p.nombre?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.categoriaMaterial?.toLowerCase().includes(searchTerm.toLowerCase())
        ).sort((a, b) => a.nombre.localeCompare(b.nombre));
    }, [proveedores, searchTerm]);

    const handleSave = async (e) => {
        e.preventDefault();
        if (!nombre || !categoriaMaterial) return Swal.fire('Error', 'Nombre y Categoría son obligatorios', 'warning');

        setLoading(true);
        try {
            const data = {
                nombre,
                telefono: telefono || '',
                direccion: direccion || '',
                email: email || '',
                categoriaMaterial: categoriaMaterial || '',
                updatedAt: serverTimestamp()
            };

            if (editingId) {
                await updateDoc(doc(db, "proveedores", editingId), data);
            } else {
                await addDoc(collection(db, "proveedores"), {
                    ...data,
                    businessId,
                    createdAt: serverTimestamp()
                });
            }

            resetForm();
            setShowForm(false);
            Swal.fire({ title: '¡Éxito!', text: 'Proveedor guardado', icon: 'success', timer: 1500, showConfirmButton: false });
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo guardar el proveedor', 'error');
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setNombre('');
        setTelefono('');
        setDireccion('');
        setEmail('');
        setCategoriaMaterial('');
        setEditingId(null);
    };

    const handleEdit = (p) => {
        setNombre(p.nombre);
        setTelefono(p.telefono || '');
        setDireccion(p.direccion || '');
        setEmail(p.email || '');
        setCategoriaMaterial(p.categoriaMaterial || '');
        setEditingId(p.id);
        setShowForm(true);
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: '¿Eliminar proveedor?',
            text: "Se borrarán sus datos permanentemente",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar'
        });

        if (result.isConfirmed) {
            try {
                await deleteDoc(doc(db, "proveedores", id));
                Swal.fire('Eliminado', 'Proveedor borrado', 'success');
            } catch (error) {
                Swal.fire('Error', 'No se pudo eliminar', 'error');
            }
        }
    };

    if (globalLoading) return <div className="p-4" style={{ color: 'white' }}>Cargando datos...</div>;

    return (
        <div id="view-proveedores" className="view active animate__animated animate__fadeIn" style={{ 
            padding: isMobile ? '15px' : 'clamp(20px, 3vw, 40px)', 
            maxWidth: '1400px', 
            margin: '0 auto' 
        }}>
            {/* --- HEADER & SEARCH --- */}
            <div className="produccion-glass-card" style={{ 
                padding: isMobile ? '15px' : '25px', 
                marginBottom: isMobile ? '15px' : '25px', 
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
                            <i className="bi bi-truck-flatbed"></i>
                        </div>
                        <div>
                            <h3 className="premium-title" style={{ margin: 0, fontSize: isMobile ? '18px' : '22px' }}>Proveedores</h3>
                            {isMobile && (
                                <span style={{ color: 'var(--primary)', fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                    {proveedores.length} Registrados
                                </span>
                            )}
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', width: isMobile ? '100%' : 'auto' }}>
                        {!isMobile && (
                            <div style={{ background: 'rgba(0,193,182,0.1)', color: 'var(--primary)', padding: '5px 12px', borderRadius: '8px', fontSize: '13px', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
                                {proveedores.length} Registrados
                            </div>
                        )}
                        <button className="btn-premium-grad" style={{ 
                            flex: isMobile ? 1 : 'unset',
                            width: isMobile ? '100%' : 'auto', 
                            padding: '8px 20px', 
                            fontSize: '13px', 
                            margin: 0, 
                            borderRadius: '10px' 
                        }} onClick={() => setShowForm(!showForm)}>
                            <i className={`bi ${showForm ? 'bi-x-lg' : 'bi-plus-lg'}`}></i> {isMobile ? (showForm ? 'Cerrar' : 'Nuevo') : (showForm ? 'Cerrar' : 'Nuevo Proveedor')}
                        </button>
                    </div>
                </div>

                <div style={{ position: 'relative', width: '100%' }}>
                    <i className="bi bi-search" style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '14px' }}></i>
                    <input
                        type="text"
                        className="prod-modern-input search-with-icon"
                        placeholder={isMobile ? "Buscar proveedor..." : "Buscar por nombre o categoría..."}
                        style={{ width: '100%', height: '45px', fontSize: '14px', margin: 0, paddingLeft: '45px' }}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* --- FLOATING MODAL FORM --- */}
            {showForm && createPortal(
                <div className="premium-modal-overlay" onClick={(e) => e.target.className === 'premium-modal-overlay' && setShowForm(false)}>
                    <div className="premium-modal-content" style={{ 
                        maxWidth: '550px', 
                        width: isMobile ? '92%' : '100%',
                        padding: isMobile ? '20px' : '35px'
                    }}>
                        <button
                            onClick={() => { resetForm(); setShowForm(false); }}
                            style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '20px', cursor: 'pointer' }}
                        >
                            <i className="bi bi-x-lg"></i>
                        </button>

                        <div style={{ textAlign: 'center', marginBottom: isMobile ? '20px' : '25px' }}>
                            <div className="glow-icon-box glow-blue" style={{ margin: '0 auto 12px', width: '50px', height: '50px', fontSize: '24px' }}>
                                <i className={`bi ${editingId ? 'bi-pencil-square' : 'bi-building-add'}`}></i>
                            </div>
                            <h3 style={{ margin: 0, fontSize: isMobile ? '20px' : '22px', fontWeight: '800' }}>{editingId ? 'Editar Proveedor' : 'Nuevo Proveedor'}</h3>
                        </div>

                        <form onSubmit={handleSave} style={{ 
                            display: 'grid', 
                            gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', 
                            gap: isMobile ? '15px' : '18px' 
                        }}>
                            <div className="prod-input-group" style={{ gridColumn: isMobile ? 'unset' : 'span 2' }}>
                                <label style={{ fontSize: '12px' }}><i className="bi bi-building"></i> Empresa / Nombre</label>
                                <input type="text" className="prod-modern-input" value={nombre} onChange={(e) => setNombre(e.target.value)} required placeholder="Ej: Plásticos Nacionales SRL" style={{ height: '42px', fontSize: '14px' }} />
                            </div>

                            <div className="prod-input-group">
                                <label style={{ fontSize: '12px' }}><i className="bi bi-telephone-fill"></i> Teléfono</label>
                                <input type="text" className="prod-modern-input" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="809-000-0000" style={{ height: '42px', fontSize: '14px' }} />
                            </div>

                            <div className="prod-input-group">
                                <label style={{ fontSize: '12px' }}><i className="bi bi-envelope-fill"></i> Email</label>
                                <input type="email" className="prod-modern-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contacto@empresa.com" style={{ height: '42px', fontSize: '14px' }} />
                            </div>

                            <div className="prod-input-group" style={{ gridColumn: isMobile ? 'unset' : 'span 2' }}>
                                <label style={{ fontSize: '12px' }}><i className="bi bi-tags-fill"></i> Categoría de Material</label>
                                <input type="text" className="prod-modern-input" value={categoriaMaterial} onChange={(e) => setCategoriaMaterial(e.target.value)} required placeholder="Ej: Botellones, Tapas..." style={{ height: '42px', fontSize: '14px' }} />
                            </div>

                            <div className="prod-input-group" style={{ gridColumn: isMobile ? 'unset' : 'span 2' }}>
                                <label style={{ fontSize: '12px' }}><i className="bi bi-geo-alt-fill"></i> Dirección</label>
                                <input type="text" className="prod-modern-input" value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Ej: Av. Luperón #123..." style={{ height: '42px', fontSize: '14px' }} />
                            </div>

                            <div style={{ 
                                gridColumn: isMobile ? 'unset' : 'span 2', 
                                display: 'flex', 
                                flexDirection: isMobile ? 'column' : 'row',
                                gap: '10px', 
                                marginTop: '10px' 
                            }}>
                                <button type="submit" className="btn-premium-grad" style={{ flex: 2, margin: 0, height: '45px', fontSize: '14px' }} disabled={loading}>
                                    {loading ? 'Guardando...' : editingId ? 'Guardar Cambios' : 'Registrar Proveedor'}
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

            {/* --- PROVEEDORES GRID --- */}
            <div style={{ 
                display: 'grid', 
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(320px, 1fr))', 
                gap: isMobile ? '15px' : '20px' 
            }}>
                {filteredProveedores.map(p => (
                    <div key={p.id} className="produccion-glass-card client-card" style={{ 
                        padding: isMobile ? '15px' : '18px', 
                        borderLeft: '4px solid #00c1b6',
                        transition: 'transform 0.2s'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div style={{ flex: 1 }}>
                                <h4 style={{ margin: '0 0 5px 0', fontSize: isMobile ? '16px' : '17px', fontWeight: '800', color: 'white' }}>{p.nombre}</h4>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                                    <span style={{ fontSize: '11px', color: '#00c1b6', background: 'rgba(0,193,182,0.1)', padding: '2px 8px', borderRadius: '5px', fontWeight: '700' }}>
                                        <i className="bi bi-tag-fill"></i> {p.categoriaMaterial}
                                    </span>
                                </div>
                                <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'flex-start', gap: '5px' }}>
                                    <i className="bi bi-geo-alt-fill" style={{ marginTop: '2px' }}></i> {p.direccion || 'Sin dirección'}
                                </p>
                                {p.email && (
                                    <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                        <i className="bi bi-envelope-fill"></i> {p.email}
                                    </p>
                                )}
                            </div>
                            <div className="client-actions" style={{ display: 'flex', gap: '8px' }}>
                                <button className="btn-action-glass" onClick={() => handleEdit(p)} title="Editar" style={{ color: '#2ecc71', width: '34px', height: '34px', fontSize: '14px' }}>
                                    <i className="bi bi-pencil-square"></i>
                                </button>
                                <button className="btn-action-glass" onClick={() => handleDelete(p.id)} title="Eliminar" style={{ color: '#e74c3c', width: '34px', height: '34px', fontSize: '14px' }}>
                                    <i className="bi bi-trash-fill"></i>
                                </button>
                            </div>
                        </div>

                        {p.telefono && (
                            <a
                                href={`https://wa.me/1${p.telefono.replace(/-/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-outline"
                                style={{ 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    justifyContent: 'center',
                                    gap: '8px',
                                    marginTop: '12px', 
                                    color: '#25D366', 
                                    fontSize: '12px', 
                                    padding: '8px',
                                    background: 'rgba(37, 211, 102, 0.05)',
                                    borderRadius: '8px',
                                    textDecoration: 'none',
                                    fontWeight: '600'
                                }}
                            >
                                <i className="bi bi-whatsapp" style={{ fontSize: '16px' }}></i> WhatsApp: {p.telefono}
                            </a>
                        )}
                    </div>
                ))}
            </div>

            {filteredProveedores.length === 0 && (
                <div style={{ textAlign: 'center', padding: isMobile ? '60px 20px' : '100px 20px', background: 'rgba(255,255,255,0.02)', borderRadius: '30px', marginTop: '20px' }}>
                    <i className="bi bi-building-x" style={{ fontSize: '40px', opacity: 0.2 }}></i>
                    <p style={{ color: 'var(--text-muted)', fontSize: '16px' }}>No se encontraron proveedores</p>
                </div>
            )}
        </div>
    );
};

export default Proveedores;
