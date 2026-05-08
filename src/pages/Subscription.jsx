import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { PLAN_TIES } from '../constants/plans';
import { useGlobalConfig } from '../hooks/useGlobalConfig';

const Subscription = () => {
    const { userMetadata, businessPlan, isSuperAdmin } = useAuth();
    const { config: globalConfig } = useGlobalConfig();
    const [copyFeedback, setCopyFeedback] = useState(null);
    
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

    const copyToClipboard = (text, id) => {
        navigator.clipboard.writeText(text);
        setCopyFeedback(id);
        setTimeout(() => setCopyFeedback(null), 2000);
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

            {/* Payment Methods Section (Digital Wallet Style) */}
            <div className="section-card" style={{ marginTop: '30px', padding: '35px', border: '1px solid rgba(0, 193, 182, 0.1)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '30px' }}>
                    <div className="glow-icon-box glow-blue" style={{ width: '45px', height: '45px' }}><i className="bi bi-credit-card-2-front-fill"></i></div>
                    <div>
                        <h3 style={{ margin: 0, fontSize: '20px', color: 'white', fontWeight: '900' }}>Métodos de Pago</h3>
                        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>Selecciona una cuenta para ver los detalles y copiar</p>
                    </div>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '25px' }}>
                    {globalConfig.paymentMethods.map((method, idx) => {
                        const name = method.bankName?.toLowerCase() || '';
                        let accentColor = '#00c1b6';
                        if (name.includes('bhd')) accentColor = '#2ecc71';
                        if (name.includes('reservas')) accentColor = '#3498db';
                        if (name.includes('popular')) accentColor = '#2980b9';
                        if (name.includes('scotia')) accentColor = '#e74c3c';

                        const accountId = `acc-${method.id}`;
                        const ownerId = `owner-${method.id}`;

                        return (
                            <div key={method.id} style={{ 
                                background: 'linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.01) 100%)',
                                borderRadius: '28px', padding: '30px', border: '1px solid rgba(255,255,255,0.08)',
                                position: 'relative', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
                                transition: 'transform 0.3s ease'
                            }}>
                                <div style={{ position: 'absolute', top: 0, left: 0, width: '8px', height: '100%', background: accentColor, boxShadow: `0 0 20px ${accentColor}44` }}></div>
                                
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                                        <div style={{ width: '50px', height: '50px', borderRadius: '14px', background: 'rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(255,255,255,0.1)' }}>
                                            {method.logo 
                                                ? <img src={method.logo} alt="" style={{ width: '30px', height: '30px', objectFit: 'contain' }} />
                                                : <i className="bi bi-bank" style={{ color: accentColor, fontSize: '20px' }}></i>}
                                        </div>
                                        <div>
                                            <div style={{ color: 'white', fontWeight: '900', fontSize: '17px' }}>{method.bankName}</div>
                                            <div style={{ color: accentColor, fontWeight: '700', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px' }}>{method.type}</div>
                                        </div>
                                    </div>
                                </div>

                                <div style={{ marginBottom: '25px', background: 'rgba(0,0,0,0.2)', padding: '20px', borderRadius: '18px', border: '1px solid rgba(255,255,255,0.05)', position: 'relative' }}>
                                    <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '10px', textTransform: 'uppercase', fontWeight: '900', letterSpacing: '1px', marginBottom: '8px' }}>Número de Cuenta</div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ color: 'white', fontWeight: '700', fontSize: '22px', fontFamily: 'monospace', letterSpacing: '2px' }}>{method.account}</span>
                                        <div style={{ position: 'relative' }}>
                                            {copyFeedback === accountId && (
                                                <span className="animate__animated animate__fadeInUp" style={{ position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)', background: 'var(--primary)', color: 'white', fontSize: '10px', padding: '4px 8px', borderRadius: '6px', marginBottom: '5px', whiteSpace: 'nowrap', fontWeight: 'bold' }}>
                                                    ¡Copiado!
                                                </span>
                                            )}
                                            <button 
                                                onClick={() => copyToClipboard(method.account, accountId)}
                                                style={{ background: copyFeedback === accountId ? 'var(--primary)' : 'rgba(255,255,255,0.08)', border: 'none', color: copyFeedback === accountId ? 'white' : 'var(--primary)', borderRadius: '10px', width: '38px', height: '38px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.3s ease' }}
                                            >
                                                <i className={copyFeedback === accountId ? "bi bi-check2" : "bi bi-copy"}></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', padding: '0 5px' }}>
                                    <div>
                                        <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '10px', textTransform: 'uppercase', fontWeight: '900', letterSpacing: '1px', marginBottom: '5px' }}>Titular de la cuenta</div>
                                        <div style={{ color: 'white', fontWeight: '700', fontSize: '15px' }}>{method.owner}</div>
                                    </div>
                                    <div style={{ position: 'relative' }}>
                                        {copyFeedback === ownerId && (
                                            <span className="animate__animated animate__fadeInUp" style={{ position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)', background: 'var(--primary)', color: 'white', fontSize: '10px', padding: '4px 8px', borderRadius: '6px', marginBottom: '5px', whiteSpace: 'nowrap', fontWeight: 'bold' }}>
                                                ¡Copiado!
                                            </span>
                                        )}
                                        <button 
                                            onClick={() => copyToClipboard(method.owner, ownerId)}
                                            style={{ background: 'transparent', border: 'none', color: copyFeedback === ownerId ? 'var(--primary)' : 'rgba(255,255,255,0.4)', fontSize: '18px', cursor: 'pointer', padding: '8px', transition: 'all 0.3s ease' }}
                                        >
                                            <i className={copyFeedback === ownerId ? "bi bi-check2-circle" : "bi bi-copy"}></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div style={{ 
                    marginTop: '30px', padding: '25px', borderRadius: '20px', background: 'rgba(0, 193, 182, 0.05)', 
                    border: '1px dashed rgba(0, 193, 182, 0.25)', textAlign: 'center', position: 'relative', overflow: 'hidden'
                }}>
                    <div style={{ position: 'relative', zIndex: 2 }}>
                        <p style={{ fontSize: '14px', color: 'white', margin: '0 0 20px 0', fontWeight: '500' }}>
                            Una vez realizado el pago, envía tu comprobante para activar tu cuenta al instante.
                        </p>
                        <a 
                            href={`https://wa.me/${globalConfig.supportWhatsApp}?text=Hola,%20acabo%20de%20realizar%20mi%20pago%20de%20BizCore.%20Adjunto%20comprobante.`}
                            className="btn-premium-grad"
                            style={{ padding: '12px 30px', borderRadius: '12px', fontSize: '14px', display: 'inline-flex', alignItems: 'center', gap: '10px' }}
                        >
                            <i className="bi bi-whatsapp" style={{ fontSize: '18px' }}></i> Notificar Pago vía WhatsApp
                        </a>
                    </div>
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
