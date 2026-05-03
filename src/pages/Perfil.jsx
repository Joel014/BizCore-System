import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { db } from '../services/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import Swal from 'sweetalert2';

const Perfil = () => {
    const { currentUser, logout, isAdmin, businessId, role } = useAuth();
    const { clientes, ventas, profile } = useData();
    const [businessName, setBusinessName] = useState('');
    const [loading, setLoading] = useState(false);

    // Sync local state for input editing with global profile
    useEffect(() => {
        if (profile?.businessName) {
            setBusinessName(profile.businessName);
        }
    }, [profile]);

    // photoBase64 comes directly from profile
    const photoBase64 = profile?.photoBase64;

    // isAdmin comes from AuthContext

    // Business Stats
    const totalClients = clientes.length;
    const totalSalesValue = ventas.reduce((acc, v) => acc + (v.total || 0), 0);
    const formattedSales = new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(totalSalesValue);

    const handleSaveName = async () => {
        if (!businessName.trim() || !isAdmin) return;
        setLoading(true);
        try {
            if (!businessId) return Swal.fire('Error', 'No se encontró el ID del negocio', 'error');
            
            await setDoc(doc(db, "negocios", businessId), {
                config: { businessName: businessName.trim() }
            }, { merge: true });
            Swal.fire({
                title: 'Nombre Actualizado',
                text: 'Los cambios se han guardado correctamente.',
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                background: '#0f172a',
                color: '#fff'
            });
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo guardar el nombre', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handlePhotoChange = (e) => {
        if (!isAdmin) return;
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 1024 * 1024) {
            Swal.fire('Error', 'La imagen es muy pesada (máximo 1MB)', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onload = async (event) => {
            const base64 = event.target.result;
            try {
                if (!businessId) return;
                await setDoc(doc(db, "negocios", businessId), {
                    profile: { photoBase64: base64 }
                }, { merge: true });
                Swal.fire({
                    title: 'Logo Actualizado',
                    text: 'La imagen corporativa ha sido actualizada.',
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                    background: '#0f172a',
                    color: '#fff'
                });
            } catch (error) {
                console.error(error);
                Swal.fire('Error', 'No se pudo guardar la foto', 'error');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleLogout = async () => {
        const result = await Swal.fire({
            title: '¿Cerrar Sesión?',
            text: "Tendrás que ingresar tus credenciales nuevamente.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#00c2ff',
            cancelButtonColor: '#ff4757',
            confirmButtonText: 'Sí, salir',
            cancelButtonText: 'Cancelar',
            background: '#0f172a',
            color: '#fff'
        });

        if (result.isConfirmed) {
            try {
                await logout();
            } catch (error) {
                Swal.fire('Error', 'No se pudo cerrar sesión', 'error');
            }
        }
    };

    return (
        <div className="view active animate__animated animate__fadeIn" style={{ padding: '0', maxWidth: '1400px', margin: '0 auto', paddingBottom: '100px' }}>

            {/* 1. Hero Banner Section */}
            <div className="profile-hero-container">
                <div className="profile-hero-banner"></div>
                <div className="profile-avatar-floating" 
                     onClick={() => isAdmin && document.getElementById('avatar-input').click()} 
                     style={{ cursor: isAdmin ? 'pointer' : 'default' }}>
                    {photoBase64 ? (
                        <img src={photoBase64} alt="Business Logo" />
                    ) : (
                        <i className="bi bi-building"></i>
                    )}
                    {isAdmin && (
                        <input type="file" id="avatar-input" hidden accept="image/*" onChange={handlePhotoChange} />
                    )}
                </div>
            </div>

            {/* 2. Main Content Grid */}
            <div className="profile-main-grid p-4">

                {/* Column Left: Side Info / Stats */}
                <aside className="profile-sidebar-card">
                    <div className="profile-section-card profile-name-card" style={{ textAlign: 'center', marginBottom: '30px' }}>
                        <h2 style={{ fontSize: '26px', fontWeight: '800', margin: '0 0 5px 0', color: 'white' }}>{businessName}</h2>
                        <span className="badge" style={{ background: 'rgba(0, 194, 255, 0.1)', color: 'var(--primary)', padding: '6px 15px', borderRadius: '20px', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase' }}>
                            <i className="bi bi-shield-check me-2"></i>{role || 'Administrador'}
                        </span>
                        <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginTop: '15px' }}>{currentUser?.email}</p>
                    </div>

                    {/* Stats Boxes */}
                    <div className="profile-stats-grid">
                        <div className="profile-stat-box">
                            <div className="stat-icon" style={{ background: 'rgba(0, 194, 255, 0.1)', color: 'var(--primary)' }}>
                                <i className="bi bi-people-fill"></i>
                            </div>
                            <div className="stat-value">{totalClients}</div>
                            <div className="stat-label">Clientes Activos</div>
                        </div>

                        <div className="profile-stat-box">
                            <div className="stat-icon" style={{ background: 'rgba(46, 204, 113, 0.1)', color: '#2ecc71' }}>
                                <i className="bi bi-cash-stack"></i>
                            </div>
                            <div className="stat-value">{formattedSales}</div>
                            <div className="stat-label">Ventas Históricas</div>
                        </div>
                    </div>
                    
                    <button className="logout-desktop" onClick={handleLogout}>
                        <i className="bi bi-power"></i> Cerrar Sesión
                    </button>
                </aside>

                {/* Column Right: Settings Forms */}
                <main>
                    {/* Identity Section */}
                    <div className="profile-section-card">
                        <h3 className="profile-section-title">
                            <i className="bi bi-card-text text-primary"></i> Identidad Corporativa
                        </h3>

                        <div className="profile-form-group">
                            <label>Nombre del Negocio</label>
                            <div className="input-with-icon" style={{ position: 'relative' }}>
                                <i className="bi bi-shop" style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)' }}></i>
                                <input
                                    type="text"
                                    className="premium-input-v2"
                                    value={businessName}
                                    onChange={(e) => setBusinessName(e.target.value)}
                                    placeholder="Nombre de tu purificadora"
                                    readOnly={!isAdmin}
                                    style={{ paddingLeft: '45px' }}
                                />
                            </div>
                        </div>

                        <div className="profile-form-group">
                            <label>Sector de Operación</label>
                            <div className="input-with-icon" style={{ position: 'relative' }}>
                                <i className="bi bi-droplet-fill" style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}></i>
                                <input
                                    type="text"
                                    className="premium-input-v2"
                                    value="Agua Purificada & Servicios"
                                    readOnly
                                    style={{ paddingLeft: '45px', opacity: 0.7 }}
                                />
                            </div>
                        </div>

                        {isAdmin && (
                            <button className="btn-profile-save mt-3" onClick={handleSaveName} disabled={loading}>
                                {loading ? <i className="bi bi-hourglass-split"></i> : <i className="bi bi-save2-fill"></i>}
                                <span>Guardar Cambios de Identidad</span>
                            </button>
                        )}
                    </div>

                    {/* Account Section */}
                    <div className="profile-section-card">
                        <h3 className="profile-section-title">
                            <i className="bi bi-shield-lock text-warning"></i> Seguridad y Acceso
                        </h3>

                        <div className="profile-form-group">
                            <label>Email de Usuario</label>
                            <div className="input-with-icon" style={{ position: 'relative' }}>
                                <i className="bi bi-envelope-at" style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}></i>
                                <input
                                    type="text"
                                    className="premium-input-v2"
                                    value={currentUser?.email || ''}
                                    readOnly
                                    style={{ paddingLeft: '45px', opacity: 0.7 }}
                                />
                            </div>
                        </div>

                        <div style={{ background: 'rgba(241, 196, 15, 0.05)', border: '1px dashed rgba(241, 196, 15, 0.2)', borderRadius: '16px', padding: '15px', display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <i className="bi bi-info-circle text-warning" style={{ fontSize: '24px' }}></i>
                            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                                El cambio de contraseña debe realizarse contactando al administrador del sistema o mediante el flujo de recuperación de cuenta.
                            </p>
                        </div>
                    </div>
                    
                    <button className="logout-mobile" onClick={handleLogout}>
                        <i className="bi bi-power" style={{ fontSize: '18px' }}></i> Cerrar Sesión Segura
                    </button>
                </main>

            </div>
        </div>
    );
};

export default Perfil;
