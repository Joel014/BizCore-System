import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const BottomNav = ({ onMoreClick }) => {
    const { hasPermission } = useAuth();
    const location = useLocation();
    
    return (
        <nav className="bottom-nav mobile-only">
            {/* Slot 1: Dashboard (Fallback to Planta/Camion) */}
            {hasPermission('dashboard') ? (
                <NavLink to="/dashboard" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-grid-1x2-fill"></i>
                    <span>Dashboard</span>
                </NavLink>
            ) : hasPermission('planta') ? (
                <NavLink to="/planta" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-shop"></i>
                    <span>Planta</span>
                </NavLink>
            ) : hasPermission('camion') && (
                <NavLink to="/camion" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-truck"></i>
                    <span>Camión</span>
                </NavLink>
            )}

            {/* Slot 2: Reportes (Fallback to Gastos) */}
            {hasPermission('reportes') ? (
                <NavLink to="/reportes" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-graph-up-arrow"></i>
                    <span>Reportes</span>
                </NavLink>
            ) : hasPermission('gastos') ? (
                <NavLink to="/gastos" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-wallet2"></i>
                    <span>Gastos</span>
                </NavLink>
            ) : (
                <div className="nav-btn" style={{ opacity: 0 }}></div>
            )}
            
            {/* Slot 3: CENTER MENU BUTTON */}
            <button className="nav-btn more-btn premium-more-btn" onClick={onMoreClick}>
                <div className="more-btn-icon-wrapper">
                    <i className="bi bi-grid-fill"></i>
                </div>
            </button>
            
            {/* Slot 4: Historial */}
            {hasPermission('historial') ? (
                <NavLink to="/historial" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-clock-history"></i>
                    <span>Historial</span>
                </NavLink>
            ) : (
                <div className="nav-btn" style={{ opacity: 0 }}></div>
            )}
            
            {/* Slot 5: Clientes */}
            {hasPermission('clientes') ? (
                <NavLink to="/clientes" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-people"></i>
                    <span>Clientes</span>
                </NavLink>
            ) : (
                <div className="nav-btn" style={{ opacity: 0 }}></div>
            )}
        </nav>
    );
};

export default BottomNav;
