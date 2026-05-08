import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';

const TopBar = ({ toggleDrawer, toggleNotifications }) => {
    const { profile, notifications = [], rutaDia = [], globalNotifications = [] } = useData();
    const [currentDate, setCurrentDate] = useState('');
    
    // Action-based notifications + 1 unified route notification if active + Global Tips
    const systemNotifs = notifications.filter(n => n.type !== 'ruta').length;
    const totalNotifs = systemNotifs + (rutaDia.length > 0 ? 1 : 0) + globalNotifications.length;
    const hasNotifications = totalNotifs > 0;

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
        '/config': { title: 'Configuración', icon: 'bi-gear' },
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
                <div title="Notificaciones" onClick={toggleNotifications} style={{
                    cursor: 'pointer',
                    width: '36px',
                    height: '36px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(0, 194, 255, 0.1)',
                    border: 'none',
                    borderRadius: '50%',
                    color: 'var(--primary)',
                    transition: 'var(--transition-fast)',
                    position: 'relative',
                    fontSize: '14px'
                }}>
                    <i className="bi bi-bell-fill"></i>
                    {hasNotifications && (
                        <span style={{
                            position: 'absolute',
                            top: '-2px',
                            right: '-2px',
                            minWidth: '16px',
                            height: '16px',
                            padding: '0 4px',
                            backgroundColor: 'rgb(255, 71, 87)',
                            color: 'rgb(255, 255, 255)',
                            borderRadius: '8px',
                            fontSize: '10px',
                            fontWeight: 'bold',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: 'rgba(255, 71, 87, 0.8) 0px 0px 6px'
                        }}>{totalNotifs}</span>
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
                        background: 'rgba(255, 255, 255, 0.05)',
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
