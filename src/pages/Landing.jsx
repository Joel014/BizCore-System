import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../Landing.css';

const Landing = () => {
    const navigate = useNavigate();
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    useEffect(() => {
        document.documentElement.classList.add('landing-active');
        document.body.classList.add('landing-active');
        
        return () => {
            document.documentElement.classList.remove('landing-active');
            document.body.classList.remove('landing-active');
        };
    }, []);

    useEffect(() => {
        // Sticky Navbar Effect
        const handleScroll = () => {
            if (window.scrollY > 50) {
                setIsScrolled(true);
            } else {
                setIsScrolled(false);
            }
        };

        // Simple AOS-like Intersection Observer
        const observerOptions = {
            threshold: 0.1
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('aos-animate');
                }
            });
        }, observerOptions);

        // Track AOS elements
        const aosElements = document.querySelectorAll('[data-aos]');
        aosElements.forEach(el => {
            observer.observe(el);
            
            // Handle data-aos-delay dynamically
            const delay = el.getAttribute('data-aos-delay');
            if (delay) {
                el.style.transitionDelay = `${delay}ms`;
            }
        });

        window.addEventListener('scroll', handleScroll);
        
        return () => {
            window.removeEventListener('scroll', handleScroll);
            observer.disconnect();
        };
    }, []);

    return (
        <div className="landing-body">
            <div className="bg-glow"></div>
            <div className="bg-glow-bottom"></div>

            <nav id="mainNav" className={isScrolled ? 'scrolled' : ''}>
                <div className="logo">
                    <img src="/img/new logo/logofinal2.png" alt="BizCore Logo" />
                </div>
                
                <button className="mobile-menu-toggle" onClick={() => setIsMenuOpen(!isMenuOpen)}>
                    <i className={isMenuOpen ? 'bi bi-x-lg' : 'bi bi-list'}></i>
                </button>

                <div className={`nav-links ${isMenuOpen ? 'active' : ''}`}>
                    <a href="#beneficios" onClick={() => setIsMenuOpen(false)}>Beneficios</a>
                    <a href="#planes" onClick={() => setIsMenuOpen(false)}>Planes</a>
                    <button 
                        onClick={() => { navigate('/login'); setIsMenuOpen(false); }} 
                        className="nav-btn-login"
                    >
                        Iniciar Sesión
                    </button>
                    <button 
                        onClick={() => { navigate('/register'); setIsMenuOpen(false); }} 
                        className="btn-cta-nav" 
                    >
                        Prueba Gratis
                    </button>
                </div>
            </nav>

            <header className="hero">
                <div className="hero-content" data-aos="fade-right">
                    <h1>Todo el control de tu purificadora, sin el desorden de siempre.</h1>
                    <p>Gestiona tus rutas, controla tus cobros y supervisa a tus choferes desde tu celular. Diseñado para que tu negocio crezca en orden.</p>
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                        <button 
                            onClick={() => navigate('/register')} 
                            className="btn-cta"
                        >
                            <i className="bi bi-rocket-takeoff"></i> Iniciar Prueba 14 Días
                        </button>
                        <a href="#beneficios" 
                            style={{ color: 'white', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '10px', fontWeight: '500' }}>
                            Ver cómo funciona <i className="bi bi-arrow-right"></i>
                        </a>
                    </div>
                </div>
                <div className="hero-image" data-aos="fade-left">
                    <div className="img-container">
                        <img 
                            src="img/bizcore-mockup.png" 
                            id="heroImage" 
                            alt="BizCore Premium Mockup Monitor and Mobile" 
                            style={{ maxWidth: '100%', borderRadius: '20px', height: 'auto', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }} 
                        />
                    </div>
                </div>
            </header>

            <section className="section live-activity" data-aos="fade-up">
                <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
                    <h2 style={{ textAlign: 'center', marginBottom: '40px' }}>Control Total en Tiempo Real</h2>
                    <div className="activity-container" style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '24px', padding: '30px', border: '1px solid rgba(255,255,255,0.06)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '10px' }}>
                            <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>Actividad Reciente</span>
                            <span style={{ color: '#4ade80' }}><i className="bi bi-circle-fill" style={{ fontSize: '10px' }}></i> En Vivo</span>
                        </div>
                        <div className="activity-item" style={{ display: 'flex', gap: '15px', marginBottom: '15px', alignItems: 'center' }}>
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(0,193,182,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
                                <i className="bi bi-check2-circle"></i>
                            </div>
                            <div>
                                <div style={{ fontWeight: '500' }}>Venta Realizada - Camión 02</div>
                                <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>20 Botellones entregados a Colmado La Esperanza</div>
                            </div>
                            <div style={{ marginLeft: 'auto', fontSize: '0.85rem', color: '#64748b' }}>Hace 2 min</div>
                        </div>
                        <div className="activity-item" style={{ display: 'flex', gap: '15px', marginBottom: '15px', alignItems: 'center' }}>
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(74,222,128,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4ade80' }}>
                                <i className="bi bi-cash-stack"></i>
                            </div>
                            <div>
                                <div style={{ fontWeight: '500' }}>Cobro Registrado - Juan Pérez</div>
                                <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Abono de RD$ 1,500 de deuda pendiente</div>
                            </div>
                            <div style={{ marginLeft: 'auto', fontSize: '0.85rem', color: '#64748b' }}>Hace 15 min</div>
                        </div>
                        <div className="activity-item" style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(251,191,36,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fbbf24' }}>
                                <i className="bi bi-geo-alt"></i>
                            </div>
                            <div>
                                <div style={{ fontWeight: '500' }}>Nueva Ruta Iniciada - Chofer Roberto</div>
                                <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Ruta 'Zona Norte' iniciada con 150 botellones</div>
                            </div>
                            <div style={{ marginLeft: 'auto', fontSize: '0.85rem', color: '#64748b' }}>Hace 45 min</div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="section empathy" data-aos="fade-up">
                <div style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center' }}>
                    <h2 style={{ fontSize: '2.2rem', marginBottom: '20px' }}>¿Sientes que el negocio te está manejando a ti?</h2>
                    <p style={{ fontSize: '1.2rem', color: '#94a3b8', lineHeight: '1.8' }}>
                        Sabemos lo frustrante que es no saber exactamente quién te debe, que un chofer se salte un pedido o que las cuentas no cuadren al final del día. El papel y el Excel ya no son suficientes para una purificadora que quiere crecer con orden.
                    </p>
                </div>
            </section>

            <section id="beneficios" className="section features">
                <h2 data-aos="fade-up">Diseñado para dueños que buscan orden</h2>
                <p className="section-subtitle" data-aos="fade-up">Herramientas diseñadas específicamente para el día a día de una purificadora de agua.</p>
                <div className="features-grid">
                    <div className="feature-card" data-aos="fade-up" data-aos-delay="100">
                        <i className="bi bi-truck"></i>
                        <h3>Rutas Inteligentes</h3>
                        <p>Se acabó el "se me olvidó entregar ahí". Tus choferes saben exactamente a dónde ir y qué entregar.</p>
                    </div>
                    <div className="feature-card" data-aos="fade-up" data-aos-delay="200">
                        <i className="bi bi-wallet2"></i>
                        <h3>Cero Deudas Olvidadas</h3>
                        <p>Registro inmediato de abonos y deudas en la calle. Cobrar a tiempo es la clave de tu flujo de caja.</p>
                    </div>
                    <div className="feature-card" data-aos="fade-up" data-aos-delay="300">
                        <i className="bi bi-graph-up-arrow"></i>
                        <h3>Reportes de Verdad</h3>
                        <p>Nada de cálculos manuales. Entérate de cuánto ganaste hoy antes de cerrar la planta, desde tu celular.</p>
                    </div>
                    <div className="feature-card" data-aos="fade-up" data-aos-delay="400">
                        <i className="bi bi-box-seam"></i>
                        <h3>Control de Inventario</h3>
                        <p>Tus botellones y materia prima siempre bajo control. Evita fugas y pérdidas de material de forma sencilla.</p>
                    </div>
                    <div className="feature-card" data-aos="fade-up" data-aos-delay="500">
                        <i className="bi bi-receipt"></i>
                        <h3>Gestión de Gastos</h3>
                        <p>Registra cada centavo que sale de tu planta: combustible, mantenimiento y nómina, todo en un solo lugar.</p>
                    </div>
                    <div className="feature-card" data-aos="fade-up" data-aos-delay="600">
                        <i className="bi bi-layers"></i>
                        <h3>Multi-Planta (PRO)</h3>
                        <p>Si tienes más de una purificadora, contrólalas todas desde una sola cuenta con reportes unificados.</p>
                    </div>
                </div>
            </section>

            <section id="planes" className="section pricing" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <h2 data-aos="fade-up">Planes que crecen contigo</h2>
                <p className="section-subtitle" data-aos="fade-up">Escoge la opción que mejor se adapte al tamaño de tu purificadora.</p>
                <div className="pricing-grid">
                    {/* Básico */}
                    <div className="pricing-card" data-aos="fade-up" data-aos-delay="100">
                        <h3>Plan Básico</h3>
                        <div className="price">
                            <span className="currency">RD$</span>
                            2,000
                            <span className="period">/mes</span>
                        </div>
                        <ul className="features-list">
                            <li><i className="bi bi-check-circle-fill"></i> Dashboard General</li>
                            <li><i className="bi bi-check-circle-fill"></i> Control de Planta</li>
                            <li><i className="bi bi-check-circle-fill"></i> Camión (Ventas)</li>
                            <li><i className="bi bi-check-circle-fill"></i> <strong>Gestión de Gastos</strong></li>
                            <li><i className="bi bi-check-circle-fill"></i> Historial de Ventas</li>
                        </ul>
                        <button 
                            onClick={() => navigate('/register')} 
                            className="btn-cta" 
                            style={{ width: '100%', justifyContent: 'center', background: 'transparent', border: '1px solid #0088ff', boxShadow: 'none' }}
                        >
                            Probar Gratis
                        </button>
                    </div>

                    {/* Estándar */}
                    <div className="pricing-card popular" data-aos="fade-up" data-aos-delay="200">
                        <h3>Plan Estándar</h3>
                        <div className="price">
                            <span className="currency">RD$</span>
                            3,500
                            <span className="period">/mes</span>
                        </div>
                        <ul className="features-list">
                            <li><i className="bi bi-check-circle-fill"></i> Todo lo del Básico</li>
                            <li><i className="bi bi-check-circle-fill"></i> <strong>Ruta de Hoy</strong></li>
                            <li><i className="bi bi-check-circle-fill"></i> Reportes de Rendimiento</li>
                            <li><i className="bi bi-check-circle-fill"></i> Producción Avanzada</li>
                            <li><i className="bi bi-check-circle-fill"></i> Gestión de Clientes</li>
                            <li><i className="bi bi-check-circle-fill"></i> <strong>Gestión de Equipo (2 Usuarios)</strong></li>
                        </ul>
                        <button 
                            onClick={() => navigate('/register')} 
                            className="btn-cta" 
                            style={{ width: '100%', justifyContent: 'center' }}
                        >
                            Probar Gratis
                        </button>
                    </div>

                    {/* Pro */}
                    <div className="pricing-card" data-aos="fade-up" data-aos-delay="300">
                        <h3>Plan Pro</h3>
                        <div className="price">
                            <span className="currency">RD$</span>
                            6,000
                            <span className="period">/mes</span>
                        </div>
                        <ul className="features-list">
                            <li><i className="bi bi-check-circle-fill"></i> Todo lo del Estándar</li>
                            <li><i className="bi bi-check-circle-fill"></i> Gestión de Empleados</li>
                            <li><i className="bi bi-check-circle-fill"></i> Control de Proveedores</li>
                            <li><i className="bi bi-check-circle-fill"></i> Inventario Total</li>
                            <li><i className="bi bi-check-circle-fill"></i> <strong>Gestión de Equipo (5 Usuarios)</strong></li>
                            <li><i className="bi bi-check-circle-fill"></i> <strong>Multi-Sucursal</strong></li>
                        </ul>
                        <button 
                            onClick={() => window.location.href = 'https://wa.me/18093453949?text=Hola,%20me%20interesa%20el%20Plan%20Pro%20y%20mi%20prueba%20de%2014%20días'} 
                            className="btn-cta" 
                            style={{ width: '100%', justifyContent: 'center', background: 'transparent', border: '1px solid #0088ff', boxShadow: 'none' }}
                        >
                            Hablar con Ventas
                        </button>
                    </div>
                </div>
            </section>

            <footer style={{ padding: '50px 8%', textAlign: 'center', color: '#94a3b8', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <p>© 2025 BizCore Purificadoras. Santo Domingo, República Dominicana.</p>
            </footer>

            <a href="https://wa.me/18093453949?text=Hola,%20quiero%20iniciar%20mi%20prueba%20gratuita%20de%2014%20días." 
                className="wa-float" target="_blank" rel="noreferrer">
                <i className="bi bi-whatsapp"></i>
            </a>
        </div>
    );
};

export default Landing;
