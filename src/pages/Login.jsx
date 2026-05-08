import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { useAuth } from '../context/AuthContext';
import Swal from 'sweetalert2';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [rememberMe, setRememberMe] = useState(false);
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const { login, loginWithGoogle, auth } = useAuth();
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

    // Load remembered email on mount
    React.useEffect(() => {
        const savedEmail = localStorage.getItem('remembered_email');
        if (savedEmail) {
            setEmail(savedEmail);
            setRememberMe(true);
        }
    }, []);

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        setLoading(true);

        const emailClean = email.trim().toLowerCase();

        try {
            const userCredential = await login(emailClean, password);
            const user = userCredential.user;

            /* 
            const isWhiteListed = user.email === 'admin@awa.com' || user.email === 'joelrsanchez.14@gmail.com';
            if (user && !user.emailVerified && !isWhiteListed) {
                navigate('/verify-email');
                return;
            }
            */

            if (rememberMe) {
                localStorage.setItem('remembered_email', emailClean);
            } else {
                localStorage.removeItem('remembered_email');
            }

            navigate('/');
        } catch (error) {
            console.error(error);
            Swal.fire({
                icon: 'error',
                title: 'Error de Acceso',
                text: `Firebase dice: ${error.message}`,
                confirmButtonColor: '#e71d36'
            });
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleLogin = async () => {
        setLoading(true);
        try {
            await loginWithGoogle();
            navigate("/");
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo iniciar sesión con Google: ' + error.message, 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleForgotPassword = async () => {
        const { value: emailToReset } = await Swal.fire({
            title: 'Recuperar Contraseña',
            input: 'email',
            inputLabel: 'Tu correo electrónico',
            inputPlaceholder: 'email@ejemplo.com',
            showCancelButton: true,
            confirmButtonText: 'Enviar Enlace',
            cancelButtonText: 'Cancelar',
            background: 'var(--bg-dark)',
            color: 'white',
            confirmButtonColor: 'var(--primary)',
            inputAttributes: {
                required: 'true'
            },
            validationMessage: 'Correo inválido'
        });

        if (emailToReset) {
            try {
                await sendPasswordResetEmail(auth, emailToReset);
                Swal.fire('¡Correo Enviado!', 'Revisa tu bandeja de entrada para restablecer tu clave.', 'success');
            } catch (error) {
                console.error(error);
                Swal.fire('Error', 'No se pudo enviar el correo de recuperación. Verifica el correo e intenta de nuevo.', 'error');
            }
        }
    };

    return (
        <div id="view-login" style={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: '100vh',
            alignItems: 'center',
            justifyContent: 'flex-start',
            background: 'var(--bg-dark)',
            position: 'relative',
            padding: '60px 20px 80px'
        }}>
            <div className="section-card" style={{
                width: '100%',
                maxWidth: '400px',
                textAlign: 'center'
            }}>
                <div style={{ marginBottom: '30px' }}>
                    <img
                        src="/img/new logo/logofinal2.png"
                        alt="BizCore System"
                        style={{ width: '170px', height: 'auto', marginBottom: '10px' }}
                    />
                    <p style={{ color: 'var(--text-muted)' }}>Inicia sesión para continuar</p>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <input
                        type="email"
                        placeholder="Correo electrónico"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                    />

                    <div style={{ position: 'relative' }}>
                        <input
                            type={showPassword ? "text" : "password"}
                            placeholder="Contraseña"
                            required
                            style={{ width: '100%', paddingRight: '40px' }}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="current-password"
                        />
                        <span
                            onClick={() => setShowPassword(!showPassword)}
                            style={{
                                position: 'absolute',
                                right: '12px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                cursor: 'pointer',
                                color: 'var(--text-muted)'
                            }}
                        >
                            <i className={`bi bi-eye${showPassword ? '-slash' : ''}`}></i>
                        </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '8px', margin: '-8px 0 8px' }}>
                        <input
                            type="checkbox"
                            id="rememberMe"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            style={{ width: 'auto', cursor: 'pointer' }}
                        />
                        <label htmlFor="rememberMe" style={{ color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', margin: 0 }}>
                            Recordarme
                        </label>
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary full-width"
                        disabled={loading}
                    >
                        {loading ? 'Entrando...' : 'Entrar'}
                    </button>

                    <div style={{ position: 'relative', margin: '15px 0', textAlign: 'center' }}>
                        <span style={{ background: 'var(--bg-dark)', padding: '0 10px', color: 'var(--text-dim)', fontSize: '12px', position: 'relative', zIndex: 2 }}>o también</span>
                        <hr style={{ border: 'none', borderTop: '1px solid rgba(255, 255, 255, 0.05)', position: 'absolute', top: '50%', width: '100%', margin: 0 }} />
                    </div>

                    <button
                        type="button"
                        onClick={handleGoogleLogin}
                        className="btn-google-minimal"
                        disabled={loading}
                        style={{
                            background: 'none',
                            border: 'none',
                            color: 'white',
                            fontWeight: '500',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            marginTop: '10px',
                            gap: '12px',
                            fontSize: '15px',
                            width: '100%'
                        }}
                    >
                        <img 
                            src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" 
                            alt="Google" 
                            style={{ width: '28px', height: '28px' }} 
                        />
                        Continuar con Google
                    </button>

                    <div style={{ marginTop: '30px', paddingTop: '20px', borderTop: '1px solid rgba(255, 255, 255, 0.05)' }}>
                        <p style={{ color: 'var(--text-muted)', fontSize: '13px', margin: 0 }}>¿No tienes cuenta para tu planta?</p>
                        <button
                            type="button"
                            onClick={() => navigate('/register')}
                            style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--primary)',
                                fontSize: '14px',
                                fontWeight: '700',
                                cursor: 'pointer',
                                marginTop: '5px',
                                textDecoration: 'none'
                            }}
                        >
                            Comienza tu prueba gratis de 14 días
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={handleForgotPassword}
                        style={{
                            background: 'none',
                            border: 'none',
                            color: 'rgba(255, 255, 255, 0.3)',
                            fontSize: '11px',
                            cursor: 'pointer',
                            marginTop: '20px',
                            textDecoration: 'underline'
                        }}
                    >
                        ¿Olvidaste tu contraseña?
                    </button>
                </form>
            </div>
        </div>
    );
};

export default Login;
