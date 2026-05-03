import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';

const TopBar = ({ toggleDrawer }) => {
    const { currentUser } = useAuth();
    const { profile, rutaDia } = useData();
    const [currentDate, setCurrentDate] = useState('');
    
    const hasPendingRoute = (rutaDia || []).some(cliente => cliente.estado === 'pendiente');
    const location = useLocation();
    const navigate = useNavigate();

    const routeConfigs = {
        '/dashboard': { title: 'Dashboard', icon: 'bi-grid-fill' },
        '/planta': { title: 'Planta', icon: 'bi-shop' },
        '/camion': { title: 'Camión', icon: 'bi-truck' },
        '/ruta': { title: 'Ruta Hoy', icon: 'bi-list-check' },
        '/gastos': { title: 'Gastos', icon: 'bi-wallet2' },
        '/reportes': { title: 'Reportes', icon: 'bi-graph-up-arrow' },
        '/historial': { title: 'Historial', icon: 'bi-clock-history' },
        '/produccion': { title: 'Producción', icon: 'bi-bar-chart-steps' },
        '/clientes': { title: 'Clientes', icon: 'bi-people' },
        '/empleados': { title: 'Empleados', icon: 'bi-person-badge' },
        '/config': { title: 'Ajustes', icon: 'bi-gear' },
        '/perfil': { title: 'Mi Perfil', icon: 'bi-person-circle' }
    };

    const currentConfig = routeConfigs[location.pathname] || { title: 'BizCore', icon: 'bi-droplet-fill' };

    useEffect(() => {
        const date = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        const dateStr = date.toLocaleDateString('es-ES', options);
        setCurrentDate(dateStr.charAt(0).toUpperCase() + dateStr.slice(1));
    }, []);

    return (
        <header className="top-bar-premium" style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            padding: '15px 20px 10px',
            backgroundColor: 'var(--bg-main)'
        }}>
            <div className="bar-left" style={{ display: 'flex', alignItems: 'center' }}>
                <div className="desktop-header-info mobile-header" style={{ display: 'flex', alignItems: 'center' }}>
                    <img className="desktop-hide" src="/img/new logo/logofinal2.png" alt="BizCore Logo" style={{ height: '120px', objectFit: 'contain', marginLeft: '-20px', marginTop: '6px' }} />
                    <div className="page-title mobile-hide" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <i className={`bi ${currentConfig.icon}`} style={{ color: 'var(--primary)', filter: 'drop-shadow(0 0 8px var(--primary-glow))' }}></i>
                        {currentConfig.title}
                    </div>
                    <div className="date-display" style={{ marginTop: '4px' }}>{currentDate}</div>
                </div>
            </div>

            <div className="bar-right" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <div title="Notificaciones" onClick={() => navigate('/ruta', { replace: location.pathname !== '/dashboard' })} style={{
                    cursor: 'pointer',
                    width: '36px',
                    height: '36px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(255,255,255,0.03)',
                    border: 'none',
                    borderRadius: '50%',
                    color: 'var(--text-muted)',
                    transition: 'var(--transition-fast)',
                    position: 'relative',
                    fontSize: '14px'
                }}>
                    <i className="bi bi-bell-fill"></i>
                    {hasPendingRoute && (
                        <span style={{
                            position: 'absolute',
                            top: '8px',
                            right: '8px',
                            width: '8px',
                            height: '8px',
                            backgroundColor: '#ff4757',
                            borderRadius: '50%',
                            boxShadow: '0 0 6px rgba(255, 71, 87, 0.8)'
                        }}></span>
                    )}
                </div>

                <div className="user-profile-group desktop-hide" onClick={() => navigate('/perfil', { replace: location.pathname !== '/dashboard' })} style={{ cursor: 'pointer' }}>
                    <div className="avatar-mini-circle" style={{ 
                        width: '42px', 
                        height: '42px', 
                        borderRadius: '50%', 
                        overflow: 'hidden', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        background: 'rgba(255,255,255,0.05)',
                        border: 'none'
                    }}>
                        {profile?.photoBase64 ? (
                            <img src={profile.photoBase64} alt="Perfil" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }} />
                        ) : (
                            <i className="bi bi-person-fill" style={{ fontSize: '20px', color: 'var(--primary)' }}></i>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
};

export default TopBar;
