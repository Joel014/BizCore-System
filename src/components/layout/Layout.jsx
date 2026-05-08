import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import BottomNav from './BottomNav';
import MobileMenu from './MobileMenu';
import NotificationDrawer from './NotificationDrawer';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';

const Layout = ({ children }) => {
    const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isFabOpen, setIsFabOpen] = useState(false);
    const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
    const { hasPermission, isSuperAdmin, simulatedPlan, setSimulatedPlan, userMetadata } = useAuth();
    const { businessStatus } = useData();
    const location = useLocation();
    const navigate = useNavigate();
    const mainRef = useRef(null);

    // Pull to Refresh state
    const [pullDistance, setPullDistance] = useState(0);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [startY, setStartY] = useState(0);
    const [isPulling, setIsPulling] = useState(false);

    // Reset scroll position and close menus on route change
    useEffect(() => {
        setIsFabOpen(false);
        if (mainRef.current) {
            mainRef.current.scrollTop = 0;
        }
    }, [location.pathname]);

    const handleFabNavigation = (path) => {
        navigate(path, { replace: location.pathname !== '/dashboard' });
        setIsFabOpen(false);
    };

    const toggleMobileDrawer = () => {
        setIsMobileDrawerOpen(!isMobileDrawerOpen);
    };

    const toggleMobileMenu = () => {
        setIsMenuOpen(!isMenuOpen);
    };

    const toggleNotifications = () => {
        setIsNotificationsOpen(!isNotificationsOpen);
    };

    // Pull to Refresh Handlers
    const handleTouchStart = (e) => {
        const touchY = e.touches[0].clientY;
        // Solo permitir Pull to Refresh si el scroll está arriba Y el toque empezó en la parte superior (top 150px)
        if (mainRef.current && mainRef.current.scrollTop === 0 && !isRefreshing && touchY < 150) {
            setStartY(touchY);
            setIsPulling(true);
        }
    };

    const handleTouchMove = (e) => {
        if (!isPulling || isRefreshing) return;
        
        const y = e.touches[0].clientY;
        const distance = y - startY;
        
        if (distance > 0 && mainRef.current.scrollTop === 0) {
            // Apply damping (logarithmic feel)
            const dampedDistance = Math.min(Math.pow(distance, 0.85) * 2, 140);
            setPullDistance(dampedDistance);
            
            // Limit the main content movement or just the indicator
            if (dampedDistance > 10) {
                // We're actively pulling, prevent browser default bounce if possible
                if (e.cancelable) e.preventDefault();
            }
        } else if (distance < 0) {
            setIsPulling(false);
        }
    };

    const handleTouchEnd = () => {
        if (!isPulling) return;
        
        if (pullDistance > 80) {
            setIsRefreshing(true);
            // Vibrate if supported
            if (window.navigator.vibrate) window.navigator.vibrate(15);
            
            setTimeout(() => {
                window.location.reload();
            }, 1000);
        } else {
            setPullDistance(0);
            setStartY(0);
            setIsPulling(false);
        }
    };

    // Lock Screen for Expired/Suspended Subscriptions
    if (userMetadata?.businessStatus === 'suspended' && !isSuperAdmin) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', justifyContent: 'center', alignItems: 'center', background: '#0f172a', color: 'white', padding: '20px', textAlign: 'center' }}>
                <div className="animate__animated animate__pulse animate__infinite" style={{ marginBottom: '20px' }}>
                    <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255, 71, 87, 0.1)', display: 'flex', justifyContent: 'center', alignItems: 'center', border: '1px solid rgba(255, 71, 87, 0.3)' }}>
                        <i className="bi bi-lock-fill" style={{ fontSize: '30px', color: '#ff4757' }}></i>
                    </div>
                </div>
                <h1 style={{ fontWeight: '900', margin: 0, fontSize: '24px', letterSpacing: '-0.5px' }}>ACCESO RESTRINGIDO</h1>
                <p style={{ color: 'var(--text-muted)', marginTop: '15px', maxWidth: '300px', lineHeight: '1.5' }}>Tu membresía de BizCore ha finalizado o tu periodo de prueba ha expirado.</p>
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '20px', borderRadius: '20px', marginTop: '30px', border: '1px solid rgba(255,255,255,0.1)', width: '100%', maxWidth: '300px' }}>
                    <p style={{ margin: 0, fontSize: '13px', fontWeight: 'bold' }}>Por favor comunícate con tu proveedor para reactivar tu cuenta.</p>
                </div>
                <button 
                    onClick={() => navigate('/login')}
                    style={{ marginTop: '40px', background: 'transparent', color: 'var(--text-muted)', border: 'none', textDecoration: 'underline' }}
                >
                    Volver al Inicio de Sesión
                </button>
            </div>
        );
    }

    return (
        <div className="app-container">
            <Sidebar
                isOpen={isMobileDrawerOpen}
                toggleDrawer={toggleMobileDrawer}
            />

            <NotificationDrawer
                isOpen={isNotificationsOpen}
                onClose={() => setIsNotificationsOpen(false)}
            />

            <main 
                className="main-content no-scrollbar" 
                ref={mainRef}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
            >
                {/* Pull to Refresh Indicator UI */}
                <div className="ptr-container" style={{ height: `${pullDistance}px`, opacity: pullDistance > 20 ? 1 : 0 }}>
                    <div className={`ptr-indicator ${pullDistance > 20 ? 'visible' : ''} ${pullDistance > 80 ? 'ready' : ''} ${isRefreshing ? 'refreshing' : ''}`} 
                         style={{ transform: `translateY(${Math.min(pullDistance - 70, 0)}px)` }}>
                        <img src="/img/icon.png" alt="Refreshing" />
                    </div>
                </div>

                <TopBar toggleDrawer={toggleMobileDrawer} toggleNotifications={toggleNotifications} />
                
                {/* Simulation Alert Banner */}
                {isSuperAdmin && simulatedPlan && (
                    <div className="animate__animated animate__fadeInDown" style={{ 
                        background: 'linear-gradient(90deg, #ff4757, #ff6b81)', 
                        color: 'white', 
                        padding: '10px 20px', 
                        fontSize: '12px', 
                        fontWeight: 'bold', 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        zIndex: 100,
                        boxShadow: '0 4px 15px rgba(255, 71, 87, 0.3)',
                        borderRadius: '0 0 15px 15px',
                        margin: '0 15px 15px'
                    }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <i className="bi bi-eye-fill"></i>
                            MODO PREVISUALIZACIÓN: Viendo sistema como PLAN {simulatedPlan.toUpperCase()}
                        </span>
                        <button 
                            onClick={() => setSimulatedPlan(null)} 
                            className="btn-saas-action"
                            style={{ background: 'white', color: '#ff4757', border: 'none', padding: '5px 15px', borderRadius: '10px', fontSize: '11px', height: 'auto' }}
                        >
                            SALIR DE VISTA PREVIA
                        </button>
                    </div>
                )}

                {/* Trial Alert Banner (Phase 2 - Option 3) */}
                {userMetadata?.businessStatus === 'trial' && !userMetadata?.isTrialExpired && (
                    <div className="animate__animated animate__fadeInDown" style={{ 
                        background: (userMetadata.trialDaysLeft <= 3) ? 'linear-gradient(90deg, #ff4757, #ff6b81)' : 'linear-gradient(90deg, #00c1b6, #00d2ff)', 
                        color: 'white', 
                        padding: '10px 20px', 
                        fontSize: '12px', 
                        fontWeight: 'bold', 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        zIndex: 90,
                        boxShadow: '0 4px 15px rgba(0, 0, 0, 0.2)',
                        borderRadius: '0 0 15px 15px',
                        margin: '0 15px 15px'
                    }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <i className={`bi ${userMetadata.trialDaysLeft <= 3 ? 'bi-exclamation-triangle-fill' : 'bi-award-fill'}`}></i>
                            {userMetadata.trialDaysLeft <= 3 
                                ? `¡URGENTE! Tu prueba gratis vence en ${userMetadata.trialDaysLeft} días.` 
                                : `Disfrutando de 14 días gratis. Te quedan ${userMetadata.trialDaysLeft} días.`}
                        </span>
                        <button 
                            onClick={() => navigate('/subscription')} 
                            style={{ 
                                background: 'white', 
                                color: (userMetadata.trialDaysLeft <= 3 ? '#ff4757' : '#00c1b6'), 
                                border: 'none', 
                                padding: '5px 15px', 
                                borderRadius: '10px', 
                                fontSize: '11px', 
                                fontWeight: '900',
                                cursor: 'pointer' 
                            }}
                        >
                            ACTIVAR PLAN 🚀
                        </button>
                    </div>
                )}
                
                {/* Blocking Logic (Suspended or Expired Trial) */}
                {((businessStatus === 'suspended' || userMetadata?.isTrialExpired) && !(isSuperAdmin && !simulatedPlan)) ? (
                    <div className="p-4 text-center animate__animated animate__fadeIn" style={{ height: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <div className={`glow-icon-box ${userMetadata?.isTrialExpired ? 'glow-orange' : 'glow-red'}`} style={{ width: '80px', height: '80px', fontSize: '40px', margin: '0 auto 20px' }}>
                            <i className={`bi ${userMetadata?.isTrialExpired ? 'bi-clock-fill' : 'bi-exclamation-triangle-fill'}`}></i>
                        </div>
                        <h2 className="premium-title">{userMetadata?.isTrialExpired ? 'Prueba Terminada' : 'Cuenta Suspendida'}</h2>
                        <p style={{ color: 'var(--text-muted)', maxWidth: '400px', margin: '10px auto' }}>
                            {userMetadata?.isTrialExpired 
                                ? 'Tu periodo de prueba de 14 días ha finalizado. Para seguir disfrutando de BizCore, por favor contacta a soporte para activar tu plan profesional.' 
                                : 'El acceso a este negocio ha sido suspendido temporalmente por el administrador del sistema. Por favor, contacta con soporte para más información.'}
                        </p>
                        {userMetadata?.isTrialExpired && (
                            <button className="btn-premium-grad" style={{ marginTop: '20px', width: 'auto', padding: '10px 40px' }} onClick={() => window.location.href='https://wa.me/8090000000'}>
                                <i className="bi bi-whatsapp"></i> Hablar con Soporte
                            </button>
                        )}
                    </div>
                ) : (
                    children
                )}

                {/* Mobile Floating Action Button */}
                {(hasPermission('planta') || hasPermission('camion') || hasPermission('gastos')) && (
                    <div className="fab-container">
                        <div className={`fab-menu ${isFabOpen ? 'active' : ''}`}>
                            {hasPermission('planta') && (
                                <button className="fab-item planta" onClick={() => handleFabNavigation('/planta')}>
                                    <span>Venta Planta</span>
                                    <i className="bi bi-shop"></i>
                                </button>
                            )}
                            {hasPermission('camion') && (
                                <button className="fab-item camion" onClick={() => handleFabNavigation('/camion')}>
                                    <span>Venta Camión</span>
                                    <i className="bi bi-truck"></i>
                                </button>
                            )}
                            {hasPermission('gastos') && (
                                <button className="fab-item gastos" onClick={() => handleFabNavigation('/gastos')}>
                                    <span>Gasto</span>
                                    <i className="bi bi-wallet2"></i>
                                </button>
                            )}
                        </div>
                        <button
                            className={`fab-main ${isFabOpen ? 'active' : ''}`}
                            onClick={() => setIsFabOpen(!isFabOpen)}
                            aria-label="Acciones rápidas"
                        >
                            <i className={`bi ${isFabOpen ? 'bi-x-lg' : 'bi-plus-lg'}`}></i>
                        </button>
                    </div>
                )}
            </main>

            {/* Bottom Navigation for Mobile */}
            <BottomNav onMoreClick={toggleMobileMenu} />

            {/* Mobile Full Screen Menu */}
            <MobileMenu isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />
        </div>
    );
};

export default Layout;
