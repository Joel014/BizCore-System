import React from 'react';

const TermsOfService = () => {
  return (
    <div className="view active animate__animated animate__fadeIn" style={{ maxWidth: '900px', margin: '40px auto', padding: '30px', color: 'white', background: 'var(--bg-card)', borderRadius: '25px', border: '1px solid var(--border)' }}>
      <div style={{ textAlign: 'center', marginBottom: '40px' }}>
        <div className="glow-icon-box glow-blue" style={{ margin: '0 auto 15px', width: '60px', height: '60px' }}>
            <i className="bi bi-file-earmark-text-fill" style={{ fontSize: '28px' }}></i>
        </div>
        <h1 className="premium-title" style={{ fontSize: '28px' }}>Términos y Condiciones de Uso</h1>
        <p style={{ color: 'var(--text-muted)' }}>Versión Profesional | Última actualización: 12 de abril de 2026</p>
      </div>
      
      <div className="legal-content" style={{ lineHeight: '1.6', fontSize: '15px' }}>
        <section style={{ marginBottom: '30px' }}>
          <h2 style={{ color: 'var(--primary)', fontSize: '20px', marginBottom: '12px' }}>1. Relación Contractual</h2>
          <p>Al acceder o usar los servicios de BizCore, usted acepta quedar vinculado por estos Términos, que establecen una relación contractual legal entre usted y el proveedor del software. Si no acepta estos Términos, no podrá acceder ni usar los Servicios.</p>
        </section>

        <section style={{ marginBottom: '30px' }}>
          <h2 style={{ color: 'var(--primary)', fontSize: '20px', marginBottom: '12px' }}>2. Descripción del Servicio</h2>
          <p>BizCore es una plataforma SaaS diseñada para optimizar la logística, finanzas y administración de purificadoras de agua. Los servicios se prestan a través de una suscripción que varía según el plan elegido (Básico, Estándar, Pro).</p>
        </section>

        <section style={{ marginBottom: '30px' }}>
          <h2 style={{ color: 'var(--primary)', fontSize: '20px', marginBottom: '12px' }}>3. Propiedad Intelectual</h2>
          <p>Todo el código, diseño, logotipos y algoritmos son propiedad exclusiva de BizCore. Se le otorga una licencia limitada, revocable y no exclusiva para utilizar el software de acuerdo con el plan contratado.</p>
        </section>

        <section style={{ marginBottom: '30px' }}>
          <h2 style={{ color: 'var(--primary)', fontSize: '20px', marginBottom: '12px' }}>4. Suscripciones y Pagos</h2>
          <p>Los pagos se realizan mensualmente según el ciclo de facturación de su cuenta. La falta de pago resultará en la suspensión automática del acceso tras 3 días de gracia. El periodo de prueba gratuito de 14 días no requiere tarjeta de crédito, pero el acceso se bloqueará al expirar si no se activa un plan.</p>
        </section>

        <section style={{ marginBottom: '30px' }}>
          <h2 style={{ color: 'var(--primary)', fontSize: '20px', marginBottom: '12px' }}>5. Responsabilidad</h2>
          <p>BizCore no se hace responsable por decisiones financieras erróneas basadas en los reportes del sistema, ni por la pérdida de conectividad del usuario que impida el uso de la plataforma en tiempo real. La seguridad física del negocio y la calidad del agua son responsabilidad exclusiva del Propietario del negocio.</p>
        </section>
      </div>

      <div style={{ marginTop: '50px', borderTop: '1px solid var(--border)', paddingTop: '30px', textAlign: 'center' }}>
        <button onClick={() => window.history.back()} className="btn-premium-grad" style={{ padding: '12px 40px', borderRadius: '12px', border: 'none', fontWeight: 'bold' }}>
           He leído y acepto regresar
        </button>
      </div>
    </div>
  );
};

export default TermsOfService;
