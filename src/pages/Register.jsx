import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { db, auth } from '../services/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import Swal from 'sweetalert2';

const Register = () => {
    const [bizName, setBizName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [accepted, setAccepted] = useState(false);
    const [loading, setLoading] = useState(false);
    
    const navigate = useNavigate();

    // Fix for global scroll lock in main.css
    React.useEffect(() => {
        document.documentElement.classList.add('landing-active');
        document.body.classList.add('landing-active');
        return () => {
            document.documentElement.classList.remove('landing-active');
            document.body.classList.remove('landing-active');
        };
    }, []);

    const handleRegister = async (e) => {
        e.preventDefault();
        setLoading(true);

        const emailClean = email.trim().toLowerCase();
        
        // Use a more unique businessId to prevent collisions
        const businessId = `biz_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

        try {
            // 1. Create User in Auth - IMPORTANT: Always use the cleaned email
            const userCredential = await createUserWithEmailAndPassword(auth, emailClean, password);
            const user = userCredential.user;

            // 2. Create User Profile FIRST (so rules can see the businessId for step 3)
            await setDoc(doc(db, "usuarios", emailClean), {
                email: emailClean,
                name: bizName.trim(),
                role: 'owner',
                businessId: businessId,
                permissions: ['all'],
                createdAt: serverTimestamp()
            });

            // 3. Create Business Document (Trial Period)
            await setDoc(doc(db, "negocios", businessId), {
                config: {
                    businessName: bizName.trim(),
                    telefonoEmpresa: phone.trim(),
                    plan: 'basico',
                    precioLocal: 25,
                    precioCamion: 30,
                    precioDelivery: 35,
                    frecuenciaReinicio: 'diario'
                },
                status: 'trial',
                createdAt: serverTimestamp(),
                trialEndsAt: Date.now() + (14 * 24 * 60 * 60 * 1000), // 14 Days
                ownerEmail: emailClean,
                ownerUid: user.uid
            });

            // 4. Send Verification Email
            await sendEmailVerification(user);

            await Swal.fire({
                icon: 'success',
                title: '¡Casi listo, verifica tu correo!',
                text: 'Hemos enviado un enlace de confirmación a tu correo. Por favor revísalo (incluyendo Spam) para activar tu cuenta de BizCore.',
                confirmButtonColor: '#2ecc71'
            });

            navigate('/verify-email');
            
        } catch (error) {
            console.error(error);
            let msg = 'No se pudo completar el registro.';
            if (error.code === 'auth/email-already-in-use') msg = 'Este correo ya está registrado en BizCore.';
            if (error.code === 'auth/weak-password') msg = 'La contraseña debe tener al menos 6 caracteres.';
            
            Swal.fire({
                icon: 'error',
                title: 'Error de Registro',
                text: msg,
                confirmButtonColor: '#e71d36'
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div id="view-register" style={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: '100vh',
            alignItems: 'center',
            justifyContent: 'flex-start',
            background: 'var(--bg-dark)',
            padding: '60px 20px 80px'
        }}>
            <div className="section-card" style={{
                width: '100%',
                maxWidth: '450px',
                textAlign: 'center',
                padding: '40px'
            }}>
                <div style={{ marginBottom: '30px' }}>
                    <img
                        src="/img/new logo/logofinal2.png"
                        alt="BizCore"
                        style={{ width: '150px', height: 'auto', marginBottom: '10px' }}
                    />
                    <h2 style={{ fontSize: '24px', fontWeight: '900', color: 'white' }}>Registra tu Planta</h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Prueba BizCore gratis por 14 días, sin tarjetas.</p>
                </div>

                <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left' }}>
                    
                    <div className="form-group">
                        <label style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '5px', display: 'block' }}>Nombre de tu Purificadora / Negocio</label>
                        <input
                            type="text"
                            placeholder="Ej: Agua Manantial Viva"
                            required
                            value={bizName}
                            onChange={(e) => setBizName(e.target.value)}
                        />
                    </div>

                    <div className="form-group">
                        <label style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '5px', display: 'block' }}>WhatsApp de contacto</label>
                        <input
                            type="tel"
                            placeholder="809-555-5555"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                        />
                    </div>

                    <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.05)', margin: '10px 0' }} />

                    <div className="form-group">
                        <label style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '5px', display: 'block' }}>Correo electrónico (Login)</label>
                        <input
                            type="email"
                            placeholder="dueño@ejemplo.com"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </div>

                    <div className="form-group">
                        <label style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '5px', display: 'block' }}>Contraseña de acceso</label>
                        <input
                            type="password"
                            placeholder="Mínimo 6 caracteres"
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', marginTop: '10px' }}>
                        <input 
                            type="checkbox" 
                            id="acceptTerms"
                            checked={accepted}
                            onChange={(e) => setAccepted(e.target.checked)}
                            required
                            style={{ marginTop: '4px', width: '18px', height: '18px', cursor: 'pointer' }}
                        />
                        <label htmlFor="acceptTerms" style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: '1.4', cursor: 'pointer' }}>
                            Acepto los <Link to="/terms" target="_blank" style={{ color: 'var(--primary)', textDecoration: 'underline' }}>Términos de Servicio</Link> y la <Link to="/privacy" target="_blank" style={{ color: 'var(--primary)', textDecoration: 'underline' }}>Política de Privacidad</Link> de BizCore.
                        </label>
                    </div>

                    <button
                        type="submit"
                        className="btn-premium-grad"
                        disabled={loading || !accepted}
                        style={{ marginTop: '10px', height: '50px', fontSize: '16px', opacity: accepted ? 1 : 0.5 }}
                    >
                        {loading ? 'Creando cuenta...' : 'Crear mi Cuenta Gratis'}
                    </button>

                    <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '13px', color: 'var(--text-muted)' }}>
                        ¿Ya tienes una cuenta? <Link to="/login" style={{ color: 'var(--primary)', fontWeight: '700', textDecoration: 'none' }}>Inicia Sesión</Link>
                    </p>
                </form>
            </div>
        </div>
    );
};

export default Register;
