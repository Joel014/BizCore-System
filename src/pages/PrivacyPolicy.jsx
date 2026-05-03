import React from 'react';

const PrivacyPolicy = () => {
  return (
    <div className="view active animate__animated animate__fadeIn" style={{ maxWidth: '900px', margin: '40px auto', padding: '30px', color: 'white', background: 'var(--bg-card)', borderRadius: '25px', border: '1px solid var(--border)' }}>
      <div style={{ textAlign: 'center', marginBottom: '40px' }}>
        <div className="glow-icon-box glow-blue" style={{ margin: '0 auto 15px', width: '60px', height: '60px' }}>
            <i className="bi bi-shield-lock-fill" style={{ fontSize: '28px' }}></i>
        </div>
        <h1 className="premium-title" style={{ fontSize: '28px' }}>Política de Privacidad</h1>
        <p style={{ color: 'var(--text-muted)' }}>Compromiso de Seguridad | Última actualización: 12 de abril de 2026</p>
      </div>
      
      <div className="legal-content" style={{ lineHeight: '1.6', fontSize: '15px' }}>
        <section style={{ marginBottom: '30px' }}>
          <h2 style={{ color: 'var(--primary)', fontSize: '20px', marginBottom: '12px' }}>1. Información Recopilada</h2>
          <p>BizCore recopila información necesaria para la operación de su negocio: datos de contacto, registros de ventas, inventario, nombres de empleados y ubicación de clientes. Toda esta información es suministrada voluntariamente por el usuario.</p>
        </section>

        <section style={{ marginBottom: '30px' }}>
          <h2 style={{ color: 'var(--primary)', fontSize: '20px', marginBottom: '12px' }}>2. Almacenamiento y Seguridad</h2>
          <p>Toda la información se aloja en los servidores de <strong>Google Cloud Firebase</strong>, utilizando protocolos de encriptación de última generación (SSL/TLS). BizCore implementa Reglas de Seguridad de base de datos que garantizan que solo usted y sus operadores autorizados puedan ver los datos de su negocio por ID único (Multi-tenancy).</p>
        </section>

        <section style={{ marginBottom: '30px' }}>
          <h2 style={{ color: 'var(--primary)', fontSize: '20px', marginBottom: '12px' }}>3. Uso de la Información</h2>
          <p>Sus datos se utilizan exclusivamente para: (a) Proporcionar las analíticas del dashboard, (b) Gestionar la nómina y rutas, (c) Sincronizar el inventario. <strong>Nunca</strong> venderemos ni compartiremos su base de datos de clientes con terceros ni con otros competidores.</p>
        </section>

        <section style={{ marginBottom: '30px' }}>
          <h2 style={{ color: 'var(--primary)', fontSize: '20px', marginBottom: '12px' }}>4. Derechos sobre sus Datos</h2>
          <p>Usted conserva la propiedad total de sus datos. En caso de cancelar su cuenta, puede solicitar la exportación de sus registros o su eliminación permanente de nuestros servidores.</p>
        </section>

        <section style={{ marginBottom: '30px' }}>
          <h2 style={{ color: 'var(--primary)', fontSize: '20px', marginBottom: '12px' }}>5. Cookies y Sesiones</h2>
          <p>Utilizamos almacenamiento local y cookies técnicas para mantener su sesión activa y asegurar que el sistema funcione correctamente en modo PWA (Fuera de línea).</p>
        </section>
      </div>

      <div style={{ marginTop: '50px', borderTop: '1px solid var(--border)', paddingTop: '30px', textAlign: 'center' }}>
        <button onClick={() => window.history.back()} className="btn-premium-grad" style={{ padding: '12px 40px', borderRadius: '12px', border: 'none', fontWeight: 'bold' }}>
           Entiendo y deseo continuar
        </button>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
