import React from 'react';
import { useData } from '../../context/DataContext';
import { db } from '../../services/firebase';
import { deleteDoc, doc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

const NotificationDrawer = ({ isOpen, onClose }) => {
    const { notifications = [], rutaDia = [], globalNotifications = [] } = useData();
    const navigate = useNavigate();

    const handleNotificationClick = async (notif, isGlobal = false) => {
        // 1. Navigate to target
        if (notif.target) {
            navigate(notif.target);
            onClose();
        }

        if (isGlobal) return; // Don't delete global notifications from client side

        // 2. Clear notification from Firestore
        try {
            await deleteDoc(doc(db, "notificaciones", notif.id));
        } catch (error) {
            console.error("Error clearing notification:", error);
        }
    };

    const formatDate = (timestamp) => {
        if (!timestamp) return '';
        const d = new Date(timestamp);
        const day = d.getDate();
        const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
        const month = months[d.getMonth()];
        const year = d.getFullYear();
        return `${day} ${month} ${year}`;
    };

    return (
        <>
            {/* Backdrop */}
            {isOpen && (
                <div 
                    onClick={onClose}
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

            {/* Drawer */}
            <div 
                className={`premium-drawer ${isOpen ? 'open' : ''}`}
                style={{
                    position: 'fixed',
                    top: 0,
                    right: 0,
                    transform: isOpen ? 'translateX(0)' : 'translateX(100%)',
                    width: '100vw',
                    maxWidth: '400px',
                    height: '100dvh',
                    background: 'rgba(10, 20, 30, 0.95)',
                    backdropFilter: 'blur(30px) saturate(180%)',
                    zIndex: 10000,
                    boxShadow: '-10px 0 30px rgba(0,0,0,0.5)',
                    transition: 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                    display: 'flex',
                    flexDirection: 'column',
                    borderLeft: '1px solid rgba(255,255,255,0.1)'
                }}
            >
                {/* Header matching image design */}
                <div className="drawer-header" style={{ padding: '25px 20px', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <i className="bi bi-bell-fill" style={{ color: 'var(--primary)', fontSize: '20px' }}></i>
                        <h3 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#fff', letterSpacing: '-0.5px' }}>Centro de Avisos</h3>
                    </div>
                    <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: 'var(--text-muted)', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s' }}>
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <div className="notif-drawer-content no-scrollbar" style={{ 
                    flex: 1, 
                    overflowY: 'auto', 
                    padding: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '20px'
                }}>
                    {/* BIZCORE TIPS (GLOBAL) */}
                    {globalNotifications.map(tip => (
                        <div 
                            key={tip.id} 
                            className="notif-card-premium animate__animated animate__fadeInUp" 
                            onClick={() => handleNotificationClick(tip, true)}
                            style={{ 
                                padding: '20px', 
                                background: 'linear-gradient(135deg, rgba(255, 71, 87, 0.1) 0%, rgba(255, 71, 87, 0.05) 100%)',
                                border: '1px solid rgba(255, 71, 87, 0.2)',
                                borderRadius: '20px',
                                cursor: 'pointer',
                                position: 'relative',
                                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                            }}
                        >
                            <div style={{ 
                                position: 'absolute', 
                                top: '20px', 
                                right: '20px', 
                                width: '8px', 
                                height: '8px', 
                                borderRadius: '50%', 
                                background: '#ff4757',
                                boxShadow: '0 0 10px rgba(255, 71, 87, 0.5)'
                            }}></div>

                            <div style={{ 
                                width: '40px', 
                                height: '40px', 
                                background: 'rgba(255, 71, 87, 0.1)', 
                                borderRadius: '12px', 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'center',
                                marginBottom: '15px',
                                color: '#ff4757',
                                fontSize: '18px'
                            }}>
                                <i className={`bi ${tip.icon || 'bi-broadcast-pin'}`}></i>
                            </div>

                            <div style={{ marginBottom: '15px' }}>
                                <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: 'white', marginBottom: '6px' }}>{tip.title}</h4>
                                <p style={{ margin: 0, fontSize: '13px', color: 'rgba(255,255,255,0.7)', lineHeight: '1.5' }}>{tip.message}</p>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ 
                                    fontSize: '10px', 
                                    fontWeight: '900', 
                                    textTransform: 'uppercase', 
                                    letterSpacing: '1px',
                                    background: 'rgba(255, 71, 87, 0.2)',
                                    color: '#ff4757',
                                    padding: '4px 10px',
                                    borderRadius: '6px'
                                }}>
                                    {tip.type || 'BIZCORE TIP'}
                                </span>
                                <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.2)', fontWeight: '600' }}>
                                    {formatDate(tip.timestamp)}
                                </span>
                            </div>
                        </div>
                    ))}
                    
                    {/* DYNAMIC ROUTE NOTIFICATION */}
                    {rutaDia.length > 0 && (
                        <div 
                            className="notif-card-premium animate__animated animate__fadeInUp" 
                            onClick={() => { navigate('/ruta'); onClose(); }}
                            style={{ 
                                padding: '20px', 
                                background: 'rgba(255,255,255,0.03)',
                                border: '1px solid rgba(255,255,255,0.05)',
                                borderRadius: '20px',
                                cursor: 'pointer',
                                position: 'relative',
                                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                            }}
                        >
                            <div style={{ 
                                position: 'absolute', 
                                top: '20px', 
                                right: '20px', 
                                width: '8px', 
                                height: '8px', 
                                borderRadius: '50%', 
                                background: '#f1c40f',
                                boxShadow: '0 0 10px rgba(241, 196, 15, 0.5)'
                            }}></div>

                            <div style={{ 
                                width: '40px', 
                                height: '40px', 
                                background: 'rgba(255,255,255,0.05)', 
                                borderRadius: '12px', 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'center',
                                marginBottom: '15px',
                                color: '#f1c40f',
                                fontSize: '18px'
                            }}>
                                <i className="bi bi-truck"></i>
                            </div>

                            <div style={{ marginBottom: '15px' }}>
                                <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: 'white', marginBottom: '6px' }}>Ruta Pendiente</h4>
                                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', lineHeight: '1.5' }}>Tienes {rutaDia.length} cliente{rutaDia.length > 1 ? 's' : ''} esperando en la ruta de hoy.</p>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ 
                                    fontSize: '10px', 
                                    fontWeight: '900', 
                                    textTransform: 'uppercase', 
                                    letterSpacing: '1px',
                                    background: 'rgba(241, 196, 15, 0.1)',
                                    color: '#f1c40f',
                                    padding: '4px 10px',
                                    borderRadius: '6px'
                                }}>
                                    RUTA
                                </span>
                                <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.2)', fontWeight: '600' }}>
                                    {formatDate(Date.now())}
                                </span>
                            </div>
                        </div>
                    )}

                    {/* SYSTEM NOTIFICATIONS FROM FIRESTORE */}
                    {notifications.filter(n => n.type !== 'ruta').length > 0 ? (
                        notifications.filter(n => n.type !== 'ruta').map(notif => (
                            <div 
                                key={notif.id} 
                                className="notif-card-premium animate__animated animate__fadeInUp" 
                                onClick={() => handleNotificationClick(notif)}
                                style={{ 
                                    padding: '20px', 
                                    background: 'rgba(255,255,255,0.03)',
                                    border: '1px solid rgba(255,255,255,0.05)',
                                    borderRadius: '20px',
                                    cursor: 'pointer',
                                    position: 'relative',
                                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                                }}
                            >
                                {/* Status Dot (Top Right) */}
                                <div style={{ 
                                    position: 'absolute', 
                                    top: '20px', 
                                    right: '20px', 
                                    width: '8px', 
                                    height: '8px', 
                                    borderRadius: '50%', 
                                    background: notif.type === 'ruta' ? '#f1c40f' : '#2ecc71',
                                    boxShadow: `0 0 10px ${notif.type === 'ruta' ? 'rgba(241, 196, 15, 0.5)' : 'rgba(46, 204, 113, 0.5)'}`
                                }}></div>

                                {/* Icon Box */}
                                <div style={{ 
                                    width: '40px', 
                                    height: '40px', 
                                    background: 'rgba(255,255,255,0.05)', 
                                    borderRadius: '12px', 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    justifyContent: 'center',
                                    marginBottom: '15px',
                                    color: notif.type === 'ruta' ? '#f1c40f' : '#2ecc71',
                                    fontSize: '18px'
                                }}>
                                    <i className={`bi ${notif.icon || 'bi-info-circle-fill'}`}></i>
                                </div>

                                {/* Text Content */}
                                <div style={{ marginBottom: '15px' }}>
                                    <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: 'white', marginBottom: '6px' }}>{notif.title}</h4>
                                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', lineHeight: '1.5' }}>{notif.message}</p>
                                </div>

                                {/* Footer (Tag + Date) */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ 
                                        fontSize: '10px', 
                                        fontWeight: '900', 
                                        textTransform: 'uppercase', 
                                        letterSpacing: '1px',
                                        background: notif.type === 'ruta' ? 'rgba(241, 196, 15, 0.1)' : 'rgba(46, 204, 113, 0.1)',
                                        color: notif.type === 'ruta' ? '#f1c40f' : '#2ecc71',
                                        padding: '4px 10px',
                                        borderRadius: '6px'
                                    }}>
                                        {notif.type || 'SISTEMA'}
                                    </span>
                                    <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.2)', fontWeight: '600' }}>
                                        {formatDate(notif.timestamp)}
                                    </span>
                                </div>
                            </div>
                        ))
                    ) : (
                        rutaDia.length === 0 && globalNotifications.length === 0 && (
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0.2 }}>
                                <i className="bi bi-bell-slash" style={{ fontSize: '60px', marginBottom: '15px' }}></i>
                                <p style={{ fontSize: '16px', fontWeight: '700' }}>No hay avisos nuevos</p>
                            </div>
                        )
                    )}
                </div>
            </div>

            <style>{`
                .notif-card-premium:hover {
                    background: rgba(255,255,255,0.06) !important;
                    transform: translateY(-5px);
                    border-color: rgba(255,255,255,0.1) !important;
                    box-shadow: 0 10px 30px rgba(0,0,0,0.3);
                }
            `}</style>
        </>
    );
};

export default NotificationDrawer;
