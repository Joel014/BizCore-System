import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useGlobalConfig } from '../../hooks/useGlobalConfig';
import Swal from 'sweetalert2';

const Sidebar = ({ isOpen, toggleDrawer }) => {
    const { logout, hasPermission, isSuperAdmin, isMasterAdmin, userMetadata, businessPlan, simulatedPlan, setSimulatedPlan, isFeatureLocked } = useAuth();
    const { profile, rutaDia = [] } = useData();
    const { config: globalConfig } = useGlobalConfig();
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = async () => {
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

    const closeDrawer = () => {
        if (window.innerWidth <= 768) {
            toggleDrawer();
        }
    };

    const handleLockedFeatureClick = (featureName) => {
        closeDrawer();
        Swal.fire({
            title: `<div style="color:var(--primary); font-size: 24px; font-weight: 900;">💎 Función Premium</div>`,
            html: `
                <div style="color: white; font-size: 14px; line-height: 1.6;">
                    La sección de <b>${featureName}</b> es exclusiva del Plan Estándar o PRO. 
                    <br><br>
                    Mejora tu plan hoy para optimizar tu planta de agua.
                </div>
            `,
            icon: 'info',
            showCancelButton: true,
            confirmButtonText: 'Ver Planes 💎',
            cancelButtonText: 'Después'
        }).then((result) => {
            if (result.isConfirmed) {
                navigate('/subscription', { replace: location.pathname !== '/dashboard' });
            }
        });
    };


    const NavItem = ({ to, icon, label, feature }) => {
        const locked = isFeatureLocked(feature);
        const allowed = hasPermission(feature);

        if (!allowed && !locked) return null;

        if (locked) {
            return (
                <button 
                    className="nav-btn locked" 
                    onClick={() => handleLockedFeatureClick(label)}
                    style={{ background: 'none', border: 'none', width: '100%', textAlign: 'left', opacity: 0.5 }}
                >
                    <i className={icon}></i>
                    <span>{label}</span>
                    <i className="bi bi-lock-fill" style={{ fontSize: '10px', marginLeft: 'auto', color: '#f1c40f' }}></i>
                </button>
            );
        }

        return (
            <NavLink 
                to={to} 
                className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} 
                onClick={closeDrawer}
                replace={location.pathname !== '/dashboard' || to === '/dashboard'}
            >
                <i className={icon}></i>
                <span>{label}</span>
            </NavLink>
        );
    };

    return (
        <aside className={`sidebar desktop-only no-scrollbar ${isOpen ? 'active' : ''}`}>
            {/* Sidebar Brand Premium */}
            <div className="brand desktop-only" style={{ padding: '0 0 30px', textAlign: 'center' }}>
                <img src="/img/new logo/logofinal2.png" alt="BizCore Logo" style={{ maxWidth: '160px', height: 'auto', filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.3))' }} />
            </div>

            <nav className="nav-links sidebar-nav-premium" style={{ display: 'flex', flexDirection: 'column', gap: '20px', overflowY: 'auto', paddingRight: '5px' }}>

                {/* Categoría: SuperAdmin (Solo Dueño SaaS - Joel) */}
                {isMasterAdmin && (
                    <div className="nav-category">
                        <div className="category-title" style={{ color: '#ff9f43', display: 'flex', justifyContent: 'space-between' }}>
                            <span>👑 Control Maestro</span>
                            {simulatedPlan && <span className="animate__animated animate__flash animate__infinite" style={{ fontSize: '10px', color: '#ff4757' }}>👁️ SIMULACIÓN</span>}
                        </div>
                        <div className="category-links">
                            <NavLink 
                                to="/superadmin" 
                                className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} 
                                onClick={closeDrawer} 
                                style={{ borderLeft: '3px solid #ff9f43' }}
                                replace={location.pathname !== '/dashboard'}
                            >
                                <i className="bi bi-shield-lock-fill" style={{ color: '#ff9f43' }}></i><span>Panel SaaS</span>
                            </NavLink>
                            
                            {/* Selector de Simulación */}
                            <div className="simulation-selector" style={{ marginTop: '10px', padding: '10px', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 'bold' }}>PREVISUALIZAR PLAN:</div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                                    <button className={`sim-btn ${!simulatedPlan ? 'active' : ''}`} onClick={() => setSimulatedPlan(null)}>👑 Real</button>
                                    <button className={`sim-btn ${simulatedPlan === 'basico' ? 'active' : ''}`} onClick={() => setSimulatedPlan('basico')}>🥉 Bás.</button>
                                    <button className={`sim-btn ${simulatedPlan === 'estandar' ? 'active' : ''}`} onClick={() => setSimulatedPlan('estandar')}>⚡ Est.</button>
                                    <button className={`sim-btn ${simulatedPlan === 'pro' ? 'active' : ''}`} onClick={() => setSimulatedPlan('pro')}>💎 Pro</button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Categoría: Multi-Planta (Solo Usuarios PRO que no son Master) */}
                {(!isMasterAdmin && businessPlan === 'pro' && (userMetadata?.role === 'owner' || userMetadata?.role === 'admin')) && (
                    <div className="nav-category">
                        <div className="category-title" style={{ color: 'var(--primary)' }}>
                            <span>🏢 Gestión Multi-Planta</span>
                        </div>
                        <div className="category-links">
                            <NavLink 
                                to="/superadmin" 
                                className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} 
                                onClick={closeDrawer} 
                                style={{ borderLeft: '3px solid var(--primary)' }}
                                replace={location.pathname !== '/dashboard'}
                            >
                                <i className="bi bi-building-fill" style={{ color: 'var(--primary)' }}></i><span>Mis Plantas</span>
                            </NavLink>
                        </div>
                    </div>
                )}

                {/* Categoría: Principal */}
                <div className="nav-category">
                    <div className="category-title">Principal</div>
                    <div className="category-links">
                        <NavItem to="/dashboard" icon="bi bi-grid-fill" label="Dashboard" feature="dashboard" />
                    </div>
                </div>

                {/* Categoría: Operaciones */}
                <div className="nav-category">
                    <div className="category-title">Operaciones</div>
                    <div className="category-links">
                        <NavItem to="/planta" icon="bi bi-shop" label="Planta" feature="planta" />
                        <NavItem to="/camion" icon="bi bi-truck" label="Camión" feature="camion" />
                        <NavItem to="/ruta" icon="bi bi-list-check" label="Ruta Hoy" feature="ruta" />
                    </div>
                </div>

                {/* Categoría: Finanzas */}
                <div className="nav-category">
                    <div className="category-title">Finanzas y Analítica</div>
                    <div className="category-links">
                        <NavItem to="/gastos" icon="bi bi-wallet2" label="Gastos" feature="gastos" />
                        <NavItem to="/reportes" icon="bi bi-graph-up-arrow" label="Reportes" feature="reportes" />
                        <NavItem to="/historial" icon="bi bi-clock-history" label="Historial" feature="historial" />
                        <NavItem to="/produccion" icon="bi bi-bar-chart-steps" label="Producción" feature="produccion" />
                    </div>
                </div>

                {/* Categoría: Administración */}
                <div className="nav-category">
                    <div className="category-title">Administración</div>
                    <div className="category-links">
                        <NavItem to="/clientes" icon="bi bi-people" label="Clientes" feature="clientes" />
                        <NavItem to="/empleados" icon="bi bi-person-badge" label="RH" feature="empleados" />
                        <NavItem to="/proveedores" icon="bi bi-truck-flatbed" label="Proveedores" feature="proveedores" />
                        <NavItem to="/inventario" icon="bi bi-box-seam" label="Inventario" feature="inventario" />
                    </div>
                </div>
            </nav>

            {/* Footer Integrado (User + Ajustes + Logout) */}
            <div className="nav-footer" style={{ marginTop: 'auto', paddingTop: '20px', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {hasPermission('dashboard') && (
                    <NavLink 
                        to="/config" 
                        className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} 
                        onClick={closeDrawer}
                        replace={location.pathname !== '/dashboard' || location.pathname === '/config'}
                    >
                        <i className="bi bi-gear"></i><span>Configuración</span>
                    </NavLink>
                )}

                {/* User Card Link */}
                <NavLink 
                    to="/subscription" 
                    className={({ isActive }) => `user-card-link ${isActive ? 'active' : ''}`} 
                    onClick={closeDrawer} 
                    replace={location.pathname !== '/dashboard'}
                    style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: '14px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', color: 'white', textDecoration: 'none', transition: 'all 0.3s' }}>
                    <div className="avatar-mini" style={{ width: '38px', height: '38px', borderRadius: '10px', background: (businessPlan === 'pro' ? 'linear-gradient(135deg, #f1c40f, #f39c12)' : (businessPlan === 'estandar' ? 'linear-gradient(135deg, #3498db, #2980b9)' : 'linear-gradient(135deg, #95a5a6, #7f8c8d)')), display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000', fontSize: '18px', overflow: 'hidden' }}>
                        <i className={`bi ${businessPlan === 'pro' ? 'bi-gem' : (businessPlan === 'estandar' ? 'bi-lightning-fill' : 'bi-award')}`}></i>
                    </div>
                    <div style={{ flex: 1, overflow: 'hidden' }}>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 'bold', textTransform: 'uppercase' }}>Mi Suscripción</div>
                        <div style={{ fontSize: '14px', fontWeight: '800', color: (businessPlan === 'pro' ? '#f1c40f' : (businessPlan === 'estandar' ? '#3498db' : 'white')) }}>Plan {businessPlan.toUpperCase()}</div>
                    </div>
                    <i className="bi bi-chevron-right" style={{ fontSize: '12px', color: 'var(--text-muted)' }}></i>
                </NavLink>

                <NavLink 
                    to="/perfil" 
                    className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} 
                    onClick={closeDrawer}
                    replace={location.pathname !== '/dashboard'}
                >
                    <i className="bi bi-person-circle"></i><span>Perfil de Empresa</span>
                </NavLink>

                <a 
                    href={`https://wa.me/${globalConfig.supportWhatsApp}`} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="nav-btn support-btn-sidebar" 
                    onClick={closeDrawer}
                    style={{ 
                        background: 'rgba(46, 204, 113, 0.1)', 
                        borderColor: 'rgba(46, 204, 113, 0.2)',
                        color: '#2ecc71',
                        marginBottom: '4px'
                    }}
                >
                    <i className="bi bi-whatsapp" style={{ color: '#2ecc71' }}></i>
                    <span>Soporte Técnico</span>
                </a>

                <button className="btn-logout-sidebar" onClick={handleLogout}>
                    <i className="bi bi-power"></i>
                    <span>Cerrar Sesión</span>
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
