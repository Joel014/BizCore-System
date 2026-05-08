import React, { useState, useMemo } from 'react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { formatCurrency } from '../utils/formatters';
import Swal from 'sweetalert2';

const Gastos = () => {
    const { ventasDelDia, ventas, businessId } = useData();
    const { currentUser, isAdmin } = useAuth();
    const [categoria, setCategoria] = useState('General');
    const [subtipo, setSubtipo] = useState('');
    const [monto, setMonto] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [loading, setLoading] = useState(false);

    // Filter today's expenses based on user role
    const gastosHoy = useMemo(() => {
        const allGastos = ventasDelDia.filter(v => v.tipo?.toLowerCase() === 'gasto');
        if (isAdmin) return allGastos;
        
        // Si no es admin, solo ve lo que él mismo registró
        const userEmail = currentUser?.email?.toLowerCase();
        return allGastos.filter(g => 
            (g.vendedor || g.usuario || '').toLowerCase() === userEmail
        );
    }, [ventasDelDia, isAdmin, currentUser]);

    const totalGastosHoy = useMemo(() => gastosHoy.reduce((acc, curr) => acc + Math.abs(curr.total || 0), 0), [gastosHoy]);

    // Calculate monthly expenses
    const totalGastosMes = useMemo(() => {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        return ventas
            .filter(v => v.tipo?.toLowerCase() === 'gasto' && v.timestamp >= startOfMonth)
            .reduce((acc, curr) => acc + Math.abs(curr.total || 0), 0);
    }, [ventas]);

    const getCategoryIcon = (cat) => {
        switch (cat) {
            case 'Combustible': return 'bi-fuel-pump';
            case 'Mantenimiento': return 'bi-tools';
            case 'Insumos': return 'bi-box-seam';
            case 'Comida': return 'bi-egg-fried';
            case 'Nómina': return 'bi-people';
            case 'Retiro': return 'bi-cash-stack';
            case 'Luz': return 'bi-lightning-charge';
            case 'Internet': return 'bi-wifi';
            default: return 'bi-wallet2';
        }
    };

    const handleGuardarGasto = async (e) => {
        e.preventDefault();
        const value = parseFloat(monto) || 0;
        if (value <= 0) {
            Swal.fire('Error', 'Ingresa un monto válido', 'warning');
            return;
        }

        setLoading(true);
        try {
            await addDoc(collection(db, "ventas"), {
                businessId,
                timestamp: Date.now(),
                createdAt: serverTimestamp(),
                tipo: 'gasto',
                categoria: categoria,
                subtipo: subtipo || 'General',
                concepto: 'Gasto',
                descripcion: descripcion.trim() || `Gasto ${categoria}`,
                total: -Math.abs(value),
                usuario: currentUser?.email || 'admin',
                vendedor: currentUser?.email || 'admin'
            });

            // Create system notification
            await addDoc(collection(db, "notificaciones"), {
                businessId,
                type: 'sistema',
                title: 'Gasto Registrado',
                message: `Se registró un gasto de ${categoria} por ${formatCurrency(value)}.`,
                target: '/gastos',
                timestamp: Date.now(),
                icon: 'bi-wallet2'
            });

            Swal.fire({
                title: 'Gasto',
                icon: 'success',
                timer: 1500,
                showConfirmButton: false
            });
            setMonto('');
            setDescripcion('');
            setSubtipo('');
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo registrar el gasto', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div id="view-gastos" className="view active animate__animated animate__fadeIn" style={{ maxWidth: '1400px', margin: '0 auto' }}>
            <div className="produccion-glass-card dashboard-welcome-card header-card-compact mobile-hide">
                <div className="card-header-premium">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className="glow-icon-box glow-red" style={{ width: '45px', height: '45px', fontSize: '22px' }}>
                            <i className="bi bi-cash-stack"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0, fontSize: '22px' }}>Administración de Gastos</h3>
                    </div>
                </div>
            </div>

            {/* Gastos Summary Card - SOLO PARA ADMINS */}
            {isAdmin && (
                <div className="produccion-glass-card gastos-summary-grid">
                    <div className="summary-stat-box">
                        <div className="summary-label">Egresos del Día</div>
                        <div className="summary-value red-text">{formatCurrency(totalGastosHoy)}</div>
                    </div>
                    <div className="summary-stat-box no-border">
                        <div className="summary-label">Acumulado del Mes</div>
                        <div className="summary-value orange-text">{formatCurrency(totalGastosMes)}</div>
                    </div>
                </div>
            )}

            <div className="gastos-main-grid">
                {/* Left: Registration Form */}
                <div className="produccion-glass-card" style={{ marginBottom: '20px' }}>
                    <div className="card-header-premium" style={{ marginBottom: '25px', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box" style={{ width: 'clamp(35px, 10vw, 45px)', height: 'clamp(35px, 10vw, 45px)', fontSize: 'clamp(16px, 5vw, 22px)', background: 'rgba(255,71,87,0.1)', color: '#ff4757', boxShadow: '0 0 15px rgba(255,71,87,0.2)' }}>
                                <i className="bi bi-plus-circle-fill"></i>
                            </div>
                            <h3 className="premium-title" style={{ margin: 0, fontSize: 'clamp(16px, 5vw, 18px)' }}>Registrar Gasto</h3>
                        </div>
                    </div>

                    <form onSubmit={handleGuardarGasto} className="camion-form-grid" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div className="prod-input-group" style={{ margin: 0 }}>
                            <label>Categoría</label>
                            <select className="prod-modern-input" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                                <option value="General">General</option>
                                <option value="Mantenimiento">Mantenimiento</option>
                                <option value="Combustible">Combustible</option>
                                <option value="Insumos">Insumos (Tapas/Botellones)</option>
                                <option value="Comida">Comida / Dieta</option>
                                <option value="Nómina">Nómina / Pagos</option>
                                <option value="Luz">Luz / Electricidad</option>
                                <option value="Internet">Internet / Teléfono</option>
                                <option value="Retiro">Retiro de Efectivo</option>
                            </select>
                        </div>

                        <div className="prod-input-group" style={{ margin: 0 }}>
                            <label>Monto (RD$)</label>
                            <input 
                                type="number" 
                                className="prod-modern-input" 
                                placeholder="0.00" 
                                value={monto} 
                                onChange={(e) => setMonto(e.target.value)} 
                                onFocus={(e) => (monto === '0' || monto === 0) && setMonto('')}
                                required 
                            />
                        </div>

                        <div className="prod-input-group" style={{ margin: 0 }}>
                            <label>Concepto / Sub-tipo</label>
                            <input type="text" className="prod-modern-input" placeholder="Ej: Gasoil Camión 1" value={subtipo} onChange={(e) => setSubtipo(e.target.value)} />
                        </div>

                        <div className="prod-input-group" style={{ margin: 0 }}>
                            <label>Notas</label>
                            <textarea className="prod-modern-input" rows="2" placeholder="Detalles opcionales..." value={descripcion} onChange={(e) => setDescripcion(e.target.value)} style={{ resize: 'vertical' }}></textarea>
                        </div>

                        <button
                            type="submit"
                            className="btn-premium-grad orange full-width"
                            disabled={loading}
                            style={{
                                height: '54px',
                                marginTop: '10px',
                                background: 'linear-gradient(135deg, #ff4757, #ff6b81)',
                                boxShadow: '0 4px 15px rgba(255,71,87,0.3)'
                            }}
                        >
                            {loading ? 'Guardando...' : <><i className="bi bi-cash-stack" style={{ marginRight: '8px' }}></i> Registrar Gasto</>}
                        </button>
                    </form>
                </div>

                {/* Right: History View */}
                <div className="produccion-glass-card">
                    <div className="card-header-premium" style={{ marginBottom: '25px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '15px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box glow-blue" style={{ width: 'clamp(35px, 10vw, 45px)', height: 'clamp(35px, 10vw, 45px)', fontSize: 'clamp(16px, 5vw, 22px)' }}>
                                <i className="bi bi-clock-history"></i>
                            </div>
                            <h3 className="premium-title" style={{ margin: 0, fontSize: 'clamp(16px, 5vw, 22px)' }}>{isAdmin ? 'Actividad de Hoy' : 'Mis Gastos de Hoy'}</h3>
                        </div>
                        <span className="badge-total-hoy" style={{ background: 'rgba(255,255,255,0.05)', color: 'white', padding: '5px 15px', borderRadius: '12px', fontSize: '14px' }}>
                            {gastosHoy.length} registros
                        </span>
                    </div>

                    <div className="recent-list" style={{ maxHeight: '550px', overflowY: 'auto', paddingRight: '10px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        {gastosHoy.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '60px', opacity: 0.5, background: 'rgba(255,255,255,0.02)', borderRadius: '16px', border: '1px dashed rgba(255,255,255,0.1)' }}>
                                <i className="bi bi-receipt-cutoff" style={{ fontSize: '48px', color: 'var(--text-muted)' }}></i>
                                <p style={{ marginTop: '15px', color: 'var(--text-muted)', fontSize: '16px' }}>No hay gastos registrados hoy.</p>
                            </div>
                        ) : (
                            gastosHoy.map(g => (
                                <div key={g.id} className="activity-item animate__animated animate__fadeInUp" style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '20px',
                                    background: 'rgba(255,255,255,0.02)',
                                    borderRadius: '16px',
                                    border: '1px solid rgba(255,255,255,0.05)',
                                    transition: 'all 0.3s ease'
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
                                        <div className="activity-icon-box">
                                            <i className={`bi ${getCategoryIcon(g.categoria)}`}></i>
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <div style={{ 
                                                fontWeight: '700', 
                                                fontSize: 'clamp(14px, 4vw, 17px)', 
                                                color: 'white',
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis'
                                            }}>
                                                {g.subtipo || 'Gasto General'}
                                            </div>
                                            <div style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '4px' }}>
                                                {g.categoria} • {new Date(g.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                {isAdmin && <span style={{ marginLeft: '10px', color: 'rgba(255,255,255,0.3)' }}>• Por: {g.usuario?.split('@')[0]}</span>}
                                            </div>
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '10px' }}>
                                        <div style={{ 
                                            fontWeight: '800', 
                                            color: '#ff4757', 
                                            fontSize: 'clamp(14px, 4.5vw, 18px)',
                                            whiteSpace: 'nowrap'
                                        }}>
                                            -{formatCurrency(Math.abs(g.total))}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Gastos;
