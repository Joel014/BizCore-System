import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { sendEmailVerification } from 'firebase/auth';
import Swal from 'sweetalert2';

const VerifyEmail = () => {
    const { currentUser, logout, emailVerified } = useAuth();
    const [sending, setSending] = useState(false);
    const [countdown, setCountdown] = useState(0);
    const navigate = useNavigate();

    useEffect(() => {
        if (!currentUser) {
            navigate('/login');
        } else if (emailVerified) {
            navigate('/');
        }
    }, [currentUser, emailVerified, navigate]);

    // Fix for global scroll lock in main.css
    useEffect(() => {
        document.documentElement.classList.add('landing-active');
        document.body.classList.add('landing-active');
        return () => {
            document.documentElement.classList.remove('landing-active');
            document.body.classList.remove('landing-active');
        };
    }, []);

    const handleLogout = async () => {
        try {
            await logout();
            navigate('/login');
        } catch (error) {
            console.error("Error logging out:", error);
        }
    };

    const handleResend = async () => {
        if (countdown > 0) return;
        
        setSending(true);
        try {
            await sendEmailVerification(currentUser);
            Swal.fire({
                icon: 'success',
                title: 'Enlace Enviado',
                text: 'Revisa tu correo para confirmar tu cuenta.',
                background: 'var(--bg-dark)',
                color: 'white',
                confirmButtonColor: 'var(--primary)'
            });
            setCountdown(60);
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo enviar el correo. Intenta de nuevo más tarde.', 'error');
        } finally {
            setSending(false);
        }
    };

    useEffect(() => {
        let timer;
        if (countdown > 0) {
            timer = setInterval(() => {
                setCountdown(c => c - 1);
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [countdown]);

    const handleRefresh = () => {
        window.location.reload();
    };

    return (
        <div id="view-verify-email" style={{
            display: 'flex',
            height: '100dvh',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-dark)',
            padding: '20px'
        }}>
            <div className="produccion-glass-card no-hover" style={{
                width: '100%',
                maxWidth: '450px',
                textAlign: 'center',
                padding: '40px',
                borderRadius: '30px',
                border: '1px dashed var(--primary)'
            }}>
                <div className="glow-icon-box glow-blue" style={{ width: '70px', height: '70px', margin: '0 auto 25px' }}>
                    <i className="bi bi-envelope-check-fill" style={{ fontSize: '30px' }}></i>
                </div>

                <h1 style={{ color: 'white', fontSize: '24px', fontWeight: '900', marginBottom: '15px' }}>
                    Verifica tu correo
                </h1>
                
                <p style={{ color: 'var(--text-muted)', fontSize: '15px', lineHeight: '1.6', marginBottom: '30px' }}>
                    Hemos enviado un enlace de confirmación a <strong style={{ color: 'white' }}>{currentUser?.email}</strong>. 
                    Por favor haz clic en él para activar tu planta de agua.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <button 
                        className="btn-premium-grad" 
                        onClick={handleRefresh}
                        style={{ height: '50px', fontSize: '16px' }}
                    >
                        <i className="bi bi-arrow-clockwise"></i> Ya lo verifiqué
                    </button>

                    <button 
                        className="btn-saas-action" 
                        onClick={handleResend}
                        disabled={sending || countdown > 0}
                        style={{ height: '45px', background: 'rgba(255,255,255,0.05)', color: 'white', border: '1px solid rgba(255,255,255,0.1)' }}
                    >
                        {countdown > 0 ? `Reenviar en ${countdown}s` : 'Reenviar Enlace'}
                    </button>

                    <button 
                        onClick={handleLogout}
                        style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '14px', margin: '15px auto 0', cursor: 'pointer', fontWeight: '700', padding: '10px 20px', borderRadius: '10px' }}
                    >
                        Salir / Usar otra cuenta
                    </button>
                </div>

                <div style={{ marginTop: '30px', paddingTop: '20px', borderTop: '1px solid rgba(255,255,255,0.05)', fontSize: '12px', color: 'rgba(255,255,255,0.3)' }}>
                    <i className="bi bi-shield-lock"></i> Seguridad BizCore | Tus datos están protegidos.
                </div>
            </div>
        </div>
    );
};

export default VerifyEmail;
