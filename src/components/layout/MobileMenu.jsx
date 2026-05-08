import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import Swal from 'sweetalert2';

const MobileMenu = ({ isOpen, onClose }) => {
    const { logout, hasPermission, isSuperAdmin } = useAuth();
    const { rutaDia = [] } = useData();
    const navigate = useNavigate();
    const location = useLocation();

    // Swipe to close logic
    const [touchStartY, setTouchStartY] = useState(null);
    const [translateY, setTranslateY] = useState(0);

    useEffect(() => {
        if (isOpen) {
            setTranslateY(0);
            // Push hash to history so "Back" button closes the menu
            if (window.location.hash !== '#menu') {
                navigate(location.pathname + '#menu');
            }
        } else {
            // If closed manually and hash exists, remove it
            if (window.location.hash === '#menu') {
                navigate(-1);
            }
        }
    }, [isOpen, location.pathname, navigate]);

    // Handle the "popstate" (Back button) to close the menu
    useEffect(() => {
        const handleHashChange = () => {
            if (isOpen && window.location.hash !== '#menu') {
                onClose();
            }
        };

        window.addEventListener('hashchange', handleHashChange);
        return () => window.removeEventListener('hashchange', handleHashChange);
    }, [isOpen, onClose]);

    const handleTouchStart = (e) => {
        setTouchStartY(e.touches[0].clientY);
    };

    const handleTouchMove = (e) => {
        if (!touchStartY) return;
        const currentY = e.touches[0].clientY;
        const diff = currentY - touchStartY;
        
        // Allow dragging downwards only
        if (diff > 0) {
            setTranslateY(diff);
        }
    };

    const handleTouchEnd = () => {
        if (translateY > 100) {
            // Close if swiped down more than 100px
            onClose();
        } 
        setTranslateY(0);
        setTouchStartY(null);
    };

    const handleLogout = async () => {
        onClose();
        const result = await Swal.fire({
            title: '¿Cerrar Sesión?',
            text: 'Tendrás que ingresar tus credenciales nuevamente.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, salir',
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                await logout();
                navigate('/login');
            } catch (error) {
                console.error(error);
            }
        }
    };

    const { isFeatureLocked } = useAuth();

    const handleLockedFeatureClick = (featureName) => {
        onClose();
        Swal.fire({
            title: `<div style="color:var(--primary); font-size: 20px; font-weight: 800;">💎 Función Premium</div>`,
            html: `<div style="color: white; font-size: 14px;">La sección <b>${featureName}</b> requiere Plan Estándar o PRO.</div>`,
            icon: 'info',
            showCancelButton: true,
            confirmButtonText: 'Ver Planes'
        }).then((result) => {
            if (result.isConfirmed) navigate('/subscription', { replace: location.pathname !== '/dashboard' });
        });
    };

    const DrawerItem = ({ to, iconClass, label, feature, colorClass = "" }) => {
        const locked = isFeatureLocked(feature);
        const allowed = hasPermission(feature);

        if (!allowed && !locked) return null;

        if (locked) {
            return (
                <button className="drawer-btn locked" onClick={() => handleLockedFeatureClick(label)} style={{ background: 'none', border: 'none', textAlign: 'center', opacity: 0.6, position: 'relative' }}>
                    <div className={`icon-box-mini ${colorClass}`} style={{ filter: 'grayscale(1)' }}>
                        <i className={iconClass}></i>
                    </div>
                    <span>{label}</span>
                    <i className="bi bi-lock-fill" style={{ position: 'absolute', top: '5px', right: '15px', fontSize: '10px', color: '#f1c40f' }}></i>
                </button>
            );
        }

        return (
            <NavLink to={to} className="drawer-btn" onClick={onClose} replace={location.pathname !== '/dashboard'}>
                <div className={`icon-box-mini ${colorClass}`}>
                    <i className={iconClass}></i>
                </div>
                <span>{label}</span>
            </NavLink>
        );
    };

    return (
        <div className={`mobile-menu-overlay ${isOpen ? 'open' : ''}`}>
            <div 
                className={`mobile-menu-content ${!touchStartY ? 'snap-transition' : ''}`}
                style={{ transform: !isOpen ? 'translateY(100%)' : `translateY(${translateY}px)` }}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
            >
                {/* Drag Handle */}
                <div style={{ width: '45px', height: '6px', background: 'rgba(255,255,255,0.2)', borderRadius: '3px', margin: '0 auto 20px' }}></div>

                <div className="menu-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                    <h3 style={{ margin: 0, fontSize: '24px', fontWeight: '800' }}>Menú General</h3>
                    <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.08)', border: 'none', color: 'var(--text-muted)', width: '38px', height: '38px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <div className="drawer-grid">
                    <DrawerItem to="/planta" iconClass="bi bi-shop" label="Planta" feature="planta" colorClass="planta" />
                    <DrawerItem to="/camion" iconClass="bi bi-truck" label="Camión" feature="camion" colorClass="camion" />
                    <DrawerItem to="/ruta" iconClass="bi bi-map" label="Ruta" feature="ruta" colorClass="ruta" />
                    <DrawerItem to="/gastos" iconClass="bi bi-wallet2" label="Gastos" feature="gastos" colorClass="gastos" />
                    <DrawerItem to="/produccion" iconClass="bi bi-bar-chart-steps" label="Producción" feature="produccion" colorClass="produccion" />
                    <DrawerItem to="/empleados" iconClass="bi bi-person-badge" label="RH" feature="empleados" colorClass="hr" />
                    
                    <DrawerItem to="/proveedores" iconClass="bi bi-truck-flatbed" label="Proveedores" feature="proveedores" />
                    <DrawerItem to="/inventario" iconClass="bi bi-box-seam" label="Inventario" feature="inventario" />
                    
                    <DrawerItem to="/subscription" iconClass="bi bi-gem" label="Suscripción" feature="dashboard" />
                    <DrawerItem to="/config" iconClass="bi bi-gear" label="Configuración" feature="dashboard" colorClass="config" />

                    {isSuperAdmin && (
                        <NavLink to="/superadmin" className="drawer-btn" onClick={onClose} replace={location.pathname !== '/dashboard'}>
                            <div className="icon-box-mini" style={{ background: 'rgba(255, 159, 67, 0.1)', color: '#ff9f43', border: '1px solid rgba(255, 159, 67, 0.2)' }}>
                                <i className="bi bi-shield-shaded"></i>
                            </div>
                            <span>Control Maestro</span>
                        </NavLink>
                    )}

                    <a 
                        href="https://wa.me/18093453949" 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="drawer-btn" 
                        onClick={onClose}
                    >
                        <div className="icon-box-mini" style={{ background: 'rgba(46, 204, 113, 0.1)', color: '#2ecc71', border: '1px solid rgba(46, 204, 113, 0.2)' }}>
                            <i className="bi bi-whatsapp"></i>
                        </div>
                        <span>Soporte</span>
                    </a>

                    <button className="drawer-btn logout" onClick={handleLogout}>
                        <div className="icon-box-mini salir">
                            <i className="bi bi-power"></i>
                        </div>
                        <span>Salir</span>
                    </button>
                </div>
            </div>
            <div className="menu-backdrop" onClick={onClose}></div>
        </div>
    );
};

export default MobileMenu;
