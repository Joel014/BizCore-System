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
                            src="/img/bizcore-mockup-premium.png" 
                            id="heroImage" 
                            alt="BizCore Premium Mockup Monitor and Mobile" 
                            style={{ maxWidth: '100%', borderRadius: '20px', height: 'auto' }} 
                        />
                    </div>
                </div>
            </header>

            <section className="trusted-by" style={{ padding: '40px 8%', background: 'rgba(255, 255, 255, 0.02)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '15px', textTransform: 'uppercase', letterSpacing: '2px' }}>
                    Operando con éxito todos los días en:
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                    <div 
                        title="Awa Purificadora" 
                        className="awa-trusted-logo"
                    ></div>
                </div>
            </section>

            <section className="section live-activity" data-aos="fade-up">
                <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
                    <h2 className="live-activity-title" style={{ textAlign: 'center', marginBottom: '40px' }}>Control Total en Tiempo Real</h2>
                    <div className="activity-container" style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '24px', padding: '30px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '10px' }}>
                            <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>Actividad Reciente</span>
                            <span style={{ color: 'rgb(74, 222, 128)' }}><i className="bi bi-circle-fill" style={{ fontSize: '10px' }}></i> En Vivo</span>
                        </div>
                        <div className="activity-item" style={{ display: 'flex', gap: '15px', marginBottom: '15px', alignItems: 'center' }}>
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(0, 193, 182, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
                                <i className="bi bi-check2-circle"></i>
                            </div>
                            <div>
                                <div style={{ fontWeight: '500' }}>Venta Realizada - Camión 02</div>
                                <div style={{ fontSize: '0.85rem', color: 'rgb(148, 163, 184)' }}>20 Botellones entregados a Colmado La Esperanza</div>
                            </div>
                            <div style={{ marginLeft: 'auto', fontSize: '0.85rem', color: 'rgb(100, 116, 139)' }}>Hace 2 min</div>
                        </div>
                        <div className="activity-item" style={{ display: 'flex', gap: '15px', marginBottom: '15px', alignItems: 'center' }}>
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(74, 222, 128, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgb(74, 222, 128)' }}>
                                <i className="bi bi-cash-stack"></i>
                            </div>
                            <div>
                                <div style={{ fontWeight: '500' }}>Cobro Registrado - Juan Pérez</div>
                                <div style={{ fontSize: '0.85rem', color: 'rgb(148, 163, 184)' }}>Abono de RD$ 1,500 de deuda pendiente</div>
                            </div>
                            <div style={{ marginLeft: 'auto', fontSize: '0.85rem', color: 'rgb(100, 116, 139)' }}>Hace 15 min</div>
                        </div>
                        <div className="activity-item" style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(251, 191, 36, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgb(251, 191, 36)' }}>
                                <i className="bi bi-geo-alt"></i>
                            </div>
                            <div>
                                <div style={{ fontWeight: '500' }}>Nueva Ruta Iniciada - Chofer Roberto</div>
                                <div style={{ fontSize: '0.85rem', color: 'rgb(148, 163, 184)' }}>Ruta 'Zona Norte' iniciada con 150 botellones</div>
                            </div>
                            <div style={{ marginLeft: 'auto', fontSize: '0.85rem', color: 'rgb(100, 116, 139)' }}>Hace 45 min</div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="section empathy" data-aos="fade-up" style={{ 
                backgroundImage: 'linear-gradient(rgba(7, 15, 26, 0.7), rgba(7, 15, 26, 0.9)), url("/img/overwhelmed.png")',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                padding: '100px 20px',
                borderTop: '1px solid rgba(255,255,255,0.05)',
                borderBottom: '1px solid rgba(255,255,255,0.05)'
            }}>
                <div style={{ maxWidth: '1200px', margin: '0 auto', textAlign: 'center', position: 'relative', zIndex: 2 }}>
                    <h2 className="empathy-title">
                        ¿Sientes que el negocio te está manejando a ti?
                    </h2>
                    <p className="empathy-text">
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

            <section id="planes" className="section pricing" style={{ background: 'rgba(255, 255, 255, 0.02)' }}>
                <h2 data-aos="fade-up">Planes que crecen contigo</h2>
                <p className="section-subtitle" data-aos="fade-up">Escoge la opción que mejor se adapte al tamaño de tu purificadora.</p>
                <div className="pricing-grid">
                    <div className="pricing-card" data-aos="fade-up" data-aos-delay="100">
                        <h3>Plan Básico</h3>
                        <div className="price"><span className="currency">RD$</span>2,000<span className="period">/mes</span></div>
                        <ul className="features-list">
                            <li><i className="bi bi-check-circle-fill"></i> Dashboard General</li>
                            <li><i className="bi bi-check-circle-fill"></i> Control de Planta</li>
                            <li><i className="bi bi-check-circle-fill"></i> Camión (Ventas)</li>
                            <li><i className="bi bi-check-circle-fill"></i> <strong>Gestión de Gastos</strong></li>
                            <li><i className="bi bi-check-circle-fill"></i> Historial de Ventas</li>
                        </ul>
                        <button className="btn-cta" style={{ width: '100%', justifyContent: 'center', background: 'transparent', border: '1px solid rgb(0, 136, 255)', boxShadow: 'none' }} onClick={() => navigate('/register')}>Probar Gratis</button>
                    </div>
                    <div className="pricing-card popular" data-aos="fade-up" data-aos-delay="200">
                        <h3>Plan Estándar</h3>
                        <div className="price"><span className="currency">RD$</span>3,500<span className="period">/mes</span></div>
                        <ul className="features-list">
                            <li><i className="bi bi-check-circle-fill"></i> Todo lo del Básico</li>
                            <li><i className="bi bi-check-circle-fill"></i> <strong>Ruta de Hoy</strong></li>
                            <li><i className="bi bi-check-circle-fill"></i> Reportes de Rendimiento</li>
                            <li><i className="bi bi-check-circle-fill"></i> Producción Avanzada</li>
                            <li><i className="bi bi-check-circle-fill"></i> Gestión de Clientes</li>
                            <li><i className="bi bi-check-circle-fill"></i> <strong>Gestión de Equipo (2 Usuarios)</strong></li>
                        </ul>
                        <button className="btn-cta" style={{ width: '100%', justifyContent: 'center' }} onClick={() => navigate('/register')}>Probar Gratis</button>
                    </div>
                    <div className="pricing-card" data-aos="fade-up" data-aos-delay="300">
                        <h3>Plan Pro</h3>
                        <div className="price"><span className="currency">RD$</span>6,000<span className="period">/mes</span></div>
                        <ul className="features-list">
                            <li><i className="bi bi-check-circle-fill"></i> Todo lo del Estándar</li>
                            <li><i className="bi bi-check-circle-fill"></i> Gestión de Empleados</li>
                            <li><i className="bi bi-check-circle-fill"></i> Control de Proveedores</li>
                            <li><i className="bi bi-check-circle-fill"></i> Inventario Total</li>
                            <li><i className="bi bi-check-circle-fill"></i> <strong>Gestión de Equipo (5 Usuarios)</strong></li>
                            <li><i className="bi bi-check-circle-fill"></i> <strong>Multi-Sucursal</strong></li>
                        </ul>
                        <button className="btn-cta" style={{ width: '100%', justifyContent: 'center', background: 'transparent', border: '1px solid rgb(0, 136, 255)', boxShadow: 'none' }} onClick={() => window.location.href = 'https://wa.me/18299257137'}>Hablar con Ventas</button>
                    </div>
                </div>
            </section>

            <section className="section testimonials" data-aos="fade-up">
                <h2 style={{ marginBottom: '50px' }}>Lo que dicen los dueños</h2>
                <div className="features-grid testimonials-grid">
                    <div className="feature-card">
                        <div style={{ display: 'flex', gap: '5px', color: 'rgb(251, 191, 36)', marginBottom: '15px' }}>
                            <i className="bi bi-star-fill" style={{ fontSize: '1rem', margin: '0px' }}></i>
                            <i className="bi bi-star-fill" style={{ fontSize: '1rem', margin: '0px' }}></i>
                            <i className="bi bi-star-fill" style={{ fontSize: '1rem', margin: '0px' }}></i>
                            <i className="bi bi-star-fill" style={{ fontSize: '1rem', margin: '0px' }}></i>
                            <i className="bi bi-star-fill" style={{ fontSize: '1rem', margin: '0px' }}></i>
                        </div>
                        <p style={{ fontStyle: 'italic', marginBottom: '20px', color: 'var(--text-muted)' }}>
                            "Desde que uso BizCore, ya no tengo que estar llamando a los choferes para saber dónde están. Los reportes de cierre de día son automáticos. ¡Me cambió la vida!"
                        </p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{ width: '45px', height: '45px', borderRadius: '50%', background: 'linear-gradient(135deg, rgb(0, 136, 255), rgb(0, 193, 182))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 'bold' }}>MD</div>
                            <div>
                                <div style={{ fontWeight: 'bold', color: 'white' }}>Misael Del Rosario</div>
                                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Dueño purificadora Awa</div>
                            </div>
                        </div>
                    </div>
                    <div className="feature-card">
                        <div style={{ display: 'flex', gap: '5px', color: 'rgb(251, 191, 36)', marginBottom: '15px' }}>
                            <i className="bi bi-star-fill" style={{ fontSize: '1rem', margin: '0px' }}></i>
                            <i className="bi bi-star-fill" style={{ fontSize: '1rem', margin: '0px' }}></i>
                            <i className="bi bi-star-fill" style={{ fontSize: '1rem', margin: '0px' }}></i>
                            <i className="bi bi-star-fill" style={{ fontSize: '1rem', margin: '0px' }}></i>
                            <i className="bi bi-star-fill" style={{ fontSize: '1rem', margin: '0px' }}></i>
                        </div>
                        <p style={{ fontStyle: 'italic', marginBottom: '20px', color: 'var(--text-muted)' }}>
                            "El control de deudas es lo mejor. Antes perdía mucho dinero porque se me olvidaba quién debía. Ahora todo está en el sistema y los cobros han subido un 30%."
                        </p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{ width: '45px', height: '45px', borderRadius: '50%', background: 'linear-gradient(135deg, rgb(74, 222, 128), rgb(0, 193, 182))' }}></div>
                            <div>
                                <div style={{ fontWeight: 'bold', color: 'white' }}>María Vargas</div>
                                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Gerente de Inversiones H2O</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="section final-cta final-cta-section" data-aos="zoom-in" style={{ background: 'linear-gradient(135deg, rgba(0, 193, 182, 0.1), rgba(0, 136, 255, 0.1))', borderRadius: '40px', margin: '60px 8%', padding: '80px 40px' }}>
                <h2 style={{ fontSize: '2.5rem', marginBottom: '20px' }}>¿Listo para tomar el control de tu negocio?</h2>
                <p style={{ fontSize: '1.2rem', color: 'rgb(148, 163, 184)', margin: '0px auto 40px', maxWidth: '700px' }}>
                    Únete a las purificadoras que ya están creciendo con orden y tecnología. No necesitas tarjeta de crédito para empezar.
                </p>
                <button className="btn-cta" style={{ padding: '20px 50px', fontSize: '1.2rem' }} onClick={() => navigate('/register')}>
                    ¡Comenzar mi Prueba de 14 Días Gratis!
                </button>
            </section>

            <footer className="footer" style={{ padding: '80px 8% 40px', background: 'rgba(255, 255, 255, 0.01)', borderTop: '1px solid rgba(255, 255, 255, 0.06)', textAlign: 'left' }}>
                <div className="footer-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '50px', marginBottom: '60px' }}>
                    <div className="footer-brand" style={{ display: 'flex', flexDirection: 'column' }}>
                        <img src="/img/new logo/logofinal2.png" alt="BizCore Logo" className="footer-logo" style={{ height: '90px', filter: 'brightness(0) invert(1)', objectFit: 'contain' }} />
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: '1.6', maxWidth: '300px' }}>
                            La plataforma definitiva para la gestión de purificadoras de agua en la República Dominicana. Control total, desde la planta hasta la calle.
                        </p>
                    </div>
                    <div className="footer-links-col">
                        <h4 style={{ color: 'white', marginBottom: '25px', fontSize: '1.1rem', fontWeight: '800', letterSpacing: '0.5px' }}>Producto</h4>
                        <ul style={{ listStyle: 'none', padding: '0px' }}>
                            <li style={{ marginBottom: '12px' }}><a href="#beneficios" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Beneficios</a></li>
                            <li style={{ marginBottom: '12px' }}><a href="#planes" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Planes y Precios</a></li>
                            <li style={{ marginBottom: '12px' }}><a href="/login" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Iniciar Sesión</a></li>
                        </ul>
                    </div>
                    <div className="footer-links-col">
                        <h4 style={{ color: 'white', marginBottom: '25px', fontSize: '1.1rem', fontWeight: '800', letterSpacing: '0.5px' }}>Legal</h4>
                        <ul style={{ listStyle: 'none', padding: '0px' }}>
                            <li style={{ marginBottom: '12px' }}><a href="/privacy" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Privacidad</a></li>
                            <li style={{ marginBottom: '12px' }}><a href="/terms" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Términos de Uso</a></li>
                        </ul>
                    </div>
                    <div className="footer-contact-col">
                        <h4 style={{ color: 'white', marginBottom: '25px', fontSize: '1.1rem', fontWeight: '800', letterSpacing: '0.5px' }}>Contacto</h4>
                        <div className="social-links" style={{ display: 'flex', gap: '20px', marginBottom: '25px' }}>
                            <a href="https://facebook.com/bizcore" target="_blank" rel="noreferrer" style={{ color: 'white', fontSize: '1.5rem' }}><i className="bi bi-facebook"></i></a>
                            <a href="https://instagram.com/bizcore" target="_blank" rel="noreferrer" style={{ color: 'white', fontSize: '1.5rem' }}><i className="bi bi-instagram"></i></a>
                            <a href="https://wa.me/18299257137" target="_blank" rel="noreferrer" style={{ color: 'white', fontSize: '1.5rem' }}><i className="bi bi-whatsapp"></i></a>
                        </div>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: '1.8' }}>
                            Santo Domingo, Rep. Dom.<br />
                            <span style={{ color: 'white', fontWeight: '500' }}>Soporte:</span> (829) 925-7137
                        </p>
                    </div>
                </div>
                <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '30px', textAlign: 'center', color: 'rgb(100, 116, 139)', fontSize: '0.9rem' }}>
                    <p>© 2025 BizCore Purificadoras. Todos los derechos reservados.</p>
                </div>
            </footer>

            <a href="https://wa.me/18299257137?text=Hola,%20quiero%20iniciar%20mi%20prueba%20gratuita%20de%2014%20días." 
                className="wa-float" target="_blank" rel="noreferrer">
                <i className="bi bi-whatsapp"></i>
            </a>
        </div>
    );
};

export default Landing;
