import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../services/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import Swal from 'sweetalert2';

const Onboarding = () => {
    const [bizName, setBizName] = useState('');
    const [phone, setPhone] = useState('');
    const [loading, setLoading] = useState(false);
    
    const { currentUser, userMetadata, businessId } = useAuth();
    const navigate = useNavigate();

    // If already has a business, redirect to dash
    useEffect(() => {
        if (businessId && businessId !== 'default') {
            navigate('/');
        }
    }, [businessId, navigate]);

    // Fix for global scroll lock in main.css
    useEffect(() => {
        document.documentElement.classList.add('landing-active');
        document.body.classList.add('landing-active');
        return () => {
            document.documentElement.classList.remove('landing-active');
            document.body.classList.remove('landing-active');
        };
    }, []);

    const handleSetup = async (e) => {
        e.preventDefault();
        if (!currentUser) return;
        
        setLoading(true);
        const emailClean = currentUser.email.toLowerCase().trim();
        const newBusinessId = `biz_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

        try {
            // 1. Create User Profile
            await setDoc(doc(db, "usuarios", emailClean), {
                email: emailClean,
                name: currentUser.displayName || bizName.trim(),
                role: 'owner',
                businessId: newBusinessId,
                permissions: ['all'],
                createdAt: serverTimestamp()
            });

            // 2. Create Business Document
            await setDoc(doc(db, "negocios", newBusinessId), {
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
                trialEndsAt: Date.now() + (14 * 24 * 60 * 60 * 1000),
                ownerEmail: emailClean,
                ownerUid: currentUser.uid
            });

            await Swal.fire({
                icon: 'success',
                title: '¡Configuración Lista!',
                text: 'Tu negocio ha sido creado correctamente. ¡Bienvenido!',
                confirmButtonColor: 'var(--primary)'
            });

            navigate('/');
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo completar la configuración.', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div id="view-onboarding" style={{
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
                borderRadius: '30px'
            }}>
                <div style={{ marginBottom: '25px' }}>
                    <img src="/img/new logo/logofinal2.png" alt="BizCore" style={{ width: '150px', marginBottom: '15px' }} />
                    <h1 style={{ color: 'white', fontSize: '22px', fontWeight: '900' }}>Configura tu Planta</h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                        ¡Hola {currentUser?.displayName || 'propietario'}! Necesitamos unos detalles para activar tu cuenta.
                    </p>
                </div>

                <form onSubmit={handleSetup} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <div style={{ textAlign: 'left' }}>
                        <label style={{ color: 'var(--text-muted)', fontSize: '12px', display: 'block', marginBottom: '5px' }}>Nombre de la Purificadora</label>
                        <input 
                            type="text" 
                            required 
                            placeholder="Ej: Agua Manantial Viva"
                            value={bizName}
                            onChange={(e) => setBizName(e.target.value)}
                            style={{ width: '100%' }}
                        />
                    </div>
                    <div style={{ textAlign: 'left' }}>
                        <label style={{ color: 'var(--text-muted)', fontSize: '12px', display: 'block', marginBottom: '5px' }}>Teléfono de WhatsApp</label>
                        <input 
                            type="tel" 
                            required 
                            placeholder="809-555-5555"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            style={{ width: '100%' }}
                        />
                    </div>

                    <button className="btn-premium-grad" disabled={loading} style={{ height: '50px', marginTop: '10px' }}>
                        {loading ? 'Activando...' : 'Comenzar ahora'}
                    </button>
                    
                    <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.2)', marginTop: '10px' }}>
                        Al continuar, aceptas nuestros términos y condiciones de uso para los 14 días de prueba.
                    </p>
                </form>
            </div>
        </div>
    );
};

export default Onboarding;
