import React from 'react';
import { useAuth } from '../context/AuthContext';
import { PLAN_TIES } from '../constants/plans';
import { useGlobalConfig } from '../hooks/useGlobalConfig';

const Subscription = () => {
    const { userMetadata, businessPlan, isSuperAdmin } = useAuth();
    const { config: globalConfig } = useGlobalConfig();
    
    const getStatusColor = (status) => {
        switch (status) {
            case 'active': return '#2ecc71';
            case 'trial': return '#f1c40f';
            case 'suspended': return '#e74c3c';
            default: return 'var(--text-muted)';
        }
    };

    const formatDate = (timestamp) => {
        if (!timestamp) return 'Ilimitado';
        const date = new Date(timestamp);
        return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
    };

    const getTimeLeft = (targetDate) => {
        if (!targetDate) return null;
        const diff = targetDate - Date.now();
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        if (days <= 0) return 'Vence hoy o ya venció';
        return `Quedan ${days} días`;
    };

    const status = userMetadata?.businessStatus || 'trial';
    const expiration = (status === 'trial' || !userMetadata?.nextBillingDate) 
        ? userMetadata?.trialEndsAt 
        : userMetadata?.nextBillingDate;

    return (
        <div id="view-subscription" className="view active animate__animated animate__fadeIn" style={{ maxWidth: '800px', margin: '0 auto', paddingBottom: '100px' }}>
            
            {/* Header / Hero */}
            <div className="section-card" style={{ 
                background: 'linear-gradient(135deg, rgba(0, 193, 182, 0.1), rgba(0, 193, 182, 0.05))',
                textAlign: 'center', padding: '40px 20px', borderRadius: '30px', border: '1px solid rgba(0, 193, 182, 0.2)'
            }}>
                <div className="icon-box" style={{ margin: '0 auto 20px', width: '70px', height: '70px', fontSize: '32px', background: 'rgba(0, 193, 182, 0.2)', color: 'var(--primary)' }}>
                    <i className="bi bi-gem"></i>
                </div>
                <h2 style={{ fontSize: '24px', fontWeight: '900', color: 'white', marginBottom: '8px' }}>Tu Suscripción</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Gestiona tu acceso y beneficios de BizCore</p>
                
                <div style={{ marginTop: '25px', display: 'inline-flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.05)', padding: '8px 20px', borderRadius: '100px', border: '1px solid rgba(255,255,255,0.1)' }}>
                    <span className="status-dot" style={{ width: '10px', height: '10px', borderRadius: '50%', background: getStatusColor(status) }}></span>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: 'white', textTransform: 'uppercase', letterSpacing: '1px' }}>
                        Estado: {status === 'trial' ? 'Periodo de Prueba Gratis' : (status === 'suspended' ? 'Suspendido' : 'Cuenta Activa')}
                    </span>
                </div>
            </div>

            {/* Current Plan Details */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px', marginTop: '25px' }}>
                
                <div className="section-card" style={{ padding: '25px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '10px' }}>Plan Actual</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div style={{ 
                            fontSize: '22px', fontWeight: '900', color: 'white',
                            textTransform: 'uppercase', letterSpacing: '1px'
                        }}>
                             {businessPlan.toUpperCase()}
                        </div>
                        <span className="badge-premium-mini" style={{ background: 'rgba(0, 193, 182, 0.2)', color: 'var(--primary)' }}>Suscrito</span>
                    </div>
                    {businessPlan === PLAN_TIES.BASICO && <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '8px' }}>Acceso a funciones esenciales de venta y clientes.</p>}
                    {businessPlan === PLAN_TIES.ESTANDAR && <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '8px' }}>Gestión completa de equipo, rutas y nómina.</p>}
                    {businessPlan === PLAN_TIES.PRO && <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '8px' }}>Control total: Producción, Inventario y Reportes PRO.</p>}
                </div>

                <div className="section-card" style={{ padding: '25px', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', display: 'block', marginBottom: '10px' }}>
                        {status === 'trial' ? 'Tu prueba termina el' : 'Próxima Facturación'}
                    </span>
                    <div style={{ fontSize: '18px', fontWeight: '700', color: 'white' }}>
                        {!expiration ? 'Ilimitado' : formatDate(expiration)}
                    </div>
                    <div style={{ fontSize: '12px', color: getStatusColor(status), marginTop: '8px', fontWeight: '600' }}>
                        {getTimeLeft(expiration)}
                    </div>
                </div>
            </div>

            {/* Comparison Table / Upsell */}
            <div className="section-card" style={{ marginTop: '25px', padding: '30px' }}>
                <h3 style={{ marginBottom: '25px', fontSize: '20px' }}><i className="bi bi-gift" style={{ color: 'var(--primary)' }}></i> Mejora tu experiencia</h3>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ 
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                        padding: '15px', borderRadius: '15px', background: businessPlan === 'basico' ? 'rgba(0, 193, 182, 0.1)' : 'rgba(255,255,255,0.02)',
                        border: businessPlan === 'basico' ? '1px solid var(--primary)' : '1px solid rgba(255,255,255,0.05)'
                    }}>
                        <div>
                            <div style={{ fontWeight: '700', color: 'white' }}>Plan Básico</div>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Ventas + Clientes + Historial</div>
                        </div>
                        <div style={{ fontWeight: '900', color: 'var(--primary)' }}>RD$ 2,000 <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>/mes</span></div>
                    </div>

                    <div style={{ 
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                        padding: '15px', borderRadius: '15px', background: businessPlan === 'estandar' ? 'rgba(0, 193, 182, 0.1)' : 'rgba(255,255,255,0.02)',
                        border: businessPlan === 'estandar' ? '1px solid var(--primary)' : '1px solid rgba(255,255,255,0.05)'
                    }}>
                        <div>
                            <div style={{ fontWeight: '700', color: 'white' }}>Plan Estándar ⚡</div>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Todo lo Básico + Rutas + HR + Gastos</div>
                        </div>
                        <div style={{ fontWeight: '900', color: 'var(--primary)' }}>RD$ 3,500 <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>/mes</span></div>
                    </div>

                    <div style={{ 
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                        padding: '15px', borderRadius: '15px', background: businessPlan === 'pro' ? 'rgba(0, 193, 182, 0.1)' : 'rgba(255,255,255,0.02)',
                        border: businessPlan === 'pro' ? '1px solid var(--primary)' : '1px solid rgba(255,255,255,0.05)'
                    }}>
                        <div>
                            <div style={{ fontWeight: '700', color: 'white' }}>Plan PRO 💎</div>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Full Acceso + Inventario + Producción + Reportes</div>
                        </div>
                        <div style={{ fontWeight: '900', color: 'var(--primary)' }}>RD$ 6,000 <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>/mes</span></div>
                    </div>
                </div>

                <div style={{ marginTop: '30px', textAlign: 'center' }}>
                    <a 
                        href={`https://wa.me/${globalConfig.supportWhatsApp}?text=Hola,%20quisiera%20renovar%20o%20cambiar%20mi%20plan%20de%20BizCore`}
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="btn-premium-grad"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', padding: '15px 40px', fontSize: '16px' }}
                    >
                        <i className="bi bi-whatsapp"></i> Renovar o Cambiar Plan (Soporte)
                    </a>
                </div>
            </div>

            {/* Payment Methods Section */}
            <div className="section-card" style={{ marginTop: '25px', padding: '30px', border: '1px solid rgba(0, 193, 182, 0.1)' }}>
                <h3 style={{ marginBottom: '20px', fontSize: '18px', color: 'white' }}>
                    <i className="bi bi-credit-card" style={{ color: 'var(--primary)', marginRight: '10px' }}></i> 
                    Métodos de Pago para Activación
                </h3>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '15px' }}>
                    {globalConfig.paymentMethods.map(method => (
                        <div key={method.id} style={{ background: 'rgba(255,255,255,0.03)', padding: '15px', borderRadius: '15px', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                                <img src={method.logo || 'https://cdn-icons-png.flaticon.com/512/2830/2830284.png'} alt={method.bankName} style={{ width: '16px', borderRadius: '4px' }} />
                                <strong style={{ color: 'white', fontSize: '13px' }}>{method.bankName}</strong>
                            </div>
                            <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)' }}>{method.type}</p>
                            <p style={{ margin: '5px 0', fontSize: '14px', color: 'white', fontFamily: 'monospace' }}>{method.account}</p>
                            <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)' }}>{method.owner}</p>
                        </div>
                    ))}
                </div>

                <div style={{ 
                    marginTop: '25px', padding: '15px', borderRadius: '15px', background: 'rgba(0, 193, 182, 0.05)', 
                    border: '1px dashed rgba(0, 193, 182, 0.3)', textAlign: 'center' 
                }}>
                    <p style={{ fontSize: '13px', color: 'white', margin: '0 0 15px 0' }}>
                        Una vez realizado el pago, envía tu comprobante para activar tu cuenta al instante.
                    </p>
                    <a 
                        href={`https://wa.me/${globalConfig.supportWhatsApp}?text=Hola,%20acabo%20de%20realizar%20mi%20pago%20de%20BizCore.%20Adjunto%20comprobante.`}
                        className="btn-saas-action"
                        style={{ background: 'var(--primary)', color: 'white', padding: '10px 25px', borderRadius: '10px', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                    >
                        <i className="bi bi-send-check"></i> Notificar Pago vía WhatsApp
                    </a>
                </div>
            </div>

            {isSuperAdmin && (
                <div style={{ marginTop: '30px', textAlign: 'center', opacity: 0.5 }}>
                    <p style={{ fontSize: '11px', color: '#ff9f43' }}>⚠️ Estás viendo esto como SuperAdmin. Los datos de vencimiento corresponden a tu cuenta maestra.</p>
                </div>
            )}
        </div>
    );
};

export default Subscription;
