import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const BottomNav = ({ onMoreClick }) => {
    const { hasPermission } = useAuth();
    const location = useLocation();
    
    return (
        <nav className="bottom-nav mobile-only">
            {hasPermission('dashboard') && (
                <NavLink to="/dashboard" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-grid-fill"></i>
                    <span>Dashboard</span>
                </NavLink>
            )}

            {!hasPermission('dashboard') && hasPermission('planta') && (
                <NavLink to="/planta" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-shop"></i>
                    <span>Planta</span>
                </NavLink>
            )}

            {!hasPermission('dashboard') && hasPermission('camion') && (
                <NavLink to="/camion" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-truck"></i>
                    <span>Camión</span>
                </NavLink>
            )}
            
            {hasPermission('gastos') && (
                <NavLink to="/gastos" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-wallet2"></i>
                    <span>Gastos</span>
                </NavLink>
            )}
            
            {hasPermission('reportes') && (
                <NavLink to="/reportes" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-graph-up-arrow"></i>
                    <span>Reportes</span>
                </NavLink>
            )}
            
            {hasPermission('historial') && (
                <NavLink to="/historial" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-clock-history"></i>
                    <span>Historial</span>
                </NavLink>
            )}
            
            {hasPermission('clientes') && (
                <NavLink to="/clientes" className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`} replace={location.pathname !== '/dashboard'}>
                    <i className="bi bi-people"></i>
                    <span>Clientes</span>
                </NavLink>
            )}
            
            <button className="nav-btn more-btn premium-more-btn" onClick={onMoreClick}>
                <div className="more-btn-icon-wrapper">
                    <i className="bi bi-grid-fill"></i>
                </div>
            </button>
        </nav>
    );
};

export default BottomNav;
