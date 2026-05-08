import React, { useState, useEffect } from 'react';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import { db, firebaseConfig } from '../../services/firebase';
import { collection, query, where, onSnapshot, doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import Swal from 'sweetalert2';

const EquipoManagement = () => {
    const { businessId, config } = useData();
    const { userMetadata, auth } = useAuth(); // Using auth from context if available, or app directly
    const [operators, setOperators] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    
    // Form state
    const [newEmail, setNewEmail] = useState('');
    const [newName, setNewName] = useState('');
    const [newPass, setNewPass] = useState('');
    const [newRole, setNewRole] = useState('planta');
    const [newPermissions, setNewPermissions] = useState(['dashboard', 'planta']);
    const [isSaving, setIsSaving] = useState(false);

    // Edit state
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingOp, setEditingOp] = useState(null);
    const [editName, setEditName] = useState('');
    const [editPass, setEditPass] = useState('');
    const [editRole, setEditRole] = useState('planta');
    const [editPermissions, setEditPermissions] = useState([]);

    const currentPlan = config?.plan || 'basico';
    const userLimit = currentPlan === 'pro' ? 5 : (currentPlan === 'estandar' ? 2 : 0);
    const hasAccess = userLimit > 0;

    useEffect(() => {
        if (!businessId) return;

        const q = query(
            collection(db, "usuarios"), 
            where("businessId", "==", businessId),
            where("role", "==", "operator")
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setOperators(list);
            setLoading(false);
        });

        return unsubscribe;
    }, [businessId]);

    const handleAddOperator = async (e) => {
        e.preventDefault();
        if (operators.length >= userLimit) {
            return Swal.fire('Límite alcanzado', `Tu plan actual permite un máximo de ${userLimit} operador(es).`, 'warning');
        }

        // Construir email completo con el dominio automático
        const prefix = newEmail.trim().toLowerCase().replace(/@.*$/, ''); 
        // Usamos bizcore.app como estándar pero permitimos que sea dinámico si fuera necesario
        const emailClean = `${prefix}@admin.bizcore.app`; 
        const pwd = newPass.trim();

        if (!prefix || !newName.trim() || pwd.length < 6) {
            return Swal.fire('Aviso', 'Completa todos los campos (mínimo 6 caracteres de clave)', 'warning');
        }

        setIsSaving(true);
        let secondaryApp;

        try {
            // 1. Create Auth Account via secondary instance
            secondaryApp = initializeApp(firebaseConfig, "secondary_op_creator");
            const secondaryAuth = getAuth(secondaryApp);
            
            const userCredential = await createUserWithEmailAndPassword(secondaryAuth, emailClean, pwd);
            const user = userCredential.user;

            // 2. Create Firestore Record
            await setDoc(doc(db, "usuarios", emailClean), {
                email: emailClean,
                name: newName.trim(),
                password: pwd, 
                role: 'operator',
                type: newRole,
                businessId: businessId || 'admin',
                permissions: newPermissions,
                createdAt: serverTimestamp(),
                createdBy: userMetadata?.email || 'admin'
            });
            
            // 3. Cleanup
            await signOut(secondaryAuth);
            await deleteApp(secondaryApp);

            Swal.fire({
                title: '¡Éxito!',
                html: `
                    <div style="text-align: left; background: rgba(0,0,0,0.2); padding: 15px; border-radius: 10px; border: 1px solid rgba(0,193,182,0.2);">
                        <p style="color: white; margin-bottom: 5px;">Usuario "${newName}" creado correctamente.</p>
                        <p style="font-size: 13px; color: var(--text-muted);">Email: <b>${emailClean}</b></p>
                        <p style="font-size: 13px; color: var(--text-muted);">Clave: <b>${pwd}</b></p>
                        <p style="font-size: 11px; color: #ffc107; margin-top: 10px; font-style: italic;">Copia estos datos ahora, la clave no será visible después por seguridad.</p>
                    </div>
                `,
                icon: 'success'
            });
            setShowAddModal(false);
            setNewEmail(''); setNewName(''); setNewPass('');
            setNewPermissions(['dashboard', 'planta']);
        } catch (error) {
            console.error(error);
            if (secondaryApp) await deleteApp(secondaryApp);
            Swal.fire('Error', error.message || 'No se pudo crear el usuario', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const toggleNewPermission = (perm) => {
        setNewPermissions(prev => 
            prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]
        );
    };

    const togglePermission = async (op, perm) => {
        const perms = op.permissions || [];
        const newPerms = perms.includes(perm)
            ? perms.filter(p => p !== perm)
            : [...perms, perm];

        try {
            await setDoc(doc(db, "usuarios", op.id), { permissions: newPerms }, { merge: true });
        } catch (error) {
            Swal.fire('Error', 'No se pudo actualizar permisos', 'error');
        }
    };

    const handleDeleteOperator = async (id) => {
        const result = await Swal.fire({
            title: '¿Eliminar acceso?',
            text: "El usuario perderá acceso inmediato al sistema.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            await deleteDoc(doc(db, "usuarios", id));
            Swal.fire('Eliminado', 'Acceso revocado', 'success');
        }
    };

    const handleEditOperator = (op) => {
        setEditingOp(op);
        setEditName(op.name || '');
        setEditRole(op.type || 'planta');
        setEditPermissions(op.permissions || []);
        setEditPass(''); // Don't show old password
        setShowEditModal(true);
    };

    const handleUpdateOperator = async (e) => {
        e.preventDefault();
        const nameClean = editName.trim();
        if (!nameClean) return Swal.fire('Aviso', 'El nombre no puede estar vacío', 'warning');

        setIsSaving(true);
        let secondaryApp;

        try {
            // 1. Update Firestore metadata
            const updateObj = {
                name: nameClean,
                type: editRole,
                permissions: editPermissions,
                updatedAt: serverTimestamp()
            };

            await setDoc(doc(db, "usuarios", editingOp.id), updateObj, { merge: true });

            Swal.fire('¡Actualizado!', `Usuario "${nameClean}" actualizado.`, 'success');
            setShowEditModal(false);
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo actualizar el usuario', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleResetPassword = async (email) => {
        const result = await Swal.fire({
            title: '¿Restablecer Contraseña?',
            text: `Se enviará un correo a "${email}" con un enlace para cambiar la contraseña de forma segura.`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sí, enviar correo',
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                await sendPasswordResetEmail(auth, email);
                Swal.fire('¡Correo Enviado!', `El operador ya puede cambiar su clave desde su bandeja de entrada.`, 'success');
            } catch (error) {
                console.error(error);
                Swal.fire('Error', 'No se pudo enviar el correo de recuperación. Verifica que sea un correo válido.', 'error');
            }
        }
    };

    const toggleEditPermission = (perm) => {
        setEditPermissions(prev => 
            prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]
        );
    };

    if (!hasAccess) {
        return (
            <div className="produccion-glass-card" style={{ padding: '30px', textAlign: 'center', opacity: 0.8 }}>
                <div className="glow-icon-box glow-orange" style={{ margin: '0 auto 20px', width: '60px', height: '60px' }}>
                    <i className="bi bi-star-fill"></i>
                </div>
                <h4 style={{ color: 'white', marginBottom: '10px' }}>Gestión de Equipo (Estándar/PRO)</h4>
                <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                    Esta función está disponible para clientes con **Plan Estándar** (2 usuarios) y **Plan Pro** (5 usuarios). 
                    Mejora tu plan para agregar operadores y gestionar sus permisos.
                </p>
                <button className="btn-premium-grad orange" style={{ marginTop: '15px', width: 'auto', padding: '10px 30px' }}>
                    Saber más sobre Planes
                </button>
            </div>
        );
    }

    return (
        <>
            <div className="produccion-glass-card" style={{ padding: '30px' }}>
                <div className="card-header-premium" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '25px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className="glow-icon-box glow-blue" style={{ width: '45px', height: '45px', fontSize: '20px' }}>
                            <i className="bi bi-people-fill"></i>
                        </div>
                        <div>
                            <h4 className="premium-title" style={{ margin: 0, fontSize: '18px' }}>Gestión de Equipo</h4>
                            <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>{operators.length} / {userLimit} Usuarios utilizados</p>
                        </div>
                    </div>
                    {operators.length < userLimit && (
                        <button className="btn-premium-compact" style={{ margin: 0 }} onClick={() => setShowAddModal(true)}>
                            <i className="bi bi-person-plus-fill"></i> Agregar
                        </button>
                    )}
                </div>

                <div className="operators-list" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    {operators.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px', background: 'rgba(255,255,255,0.02)', borderRadius: '15px', border: '1px dashed rgba(255,255,255,0.1)' }}>
                            <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>No tienes operadores registrados.</p>
                        </div>
                    ) : (
                        operators.map(op => (
                            <div key={op.id} className="operator-card" style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '15px', padding: '15px', border: '1px solid rgba(255,255,255,0.05)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'linear-gradient(135deg, #00c1b6, #00d284)', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '16px', fontWeight: 'bold', color: 'black' }}>
                                            {op.name.charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: '700', color: 'white', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                {op.name}
                                                <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '10px', background: op.type === 'camion' ? 'rgba(255,165,0,0.1)' : 'rgba(0,193,182,0.1)', color: op.type === 'camion' ? '#ffa500' : '#00c1b6', border: '1px solid rgba(255,255,255,0.05)', fontWeight: '500' }}>
                                                    <i className={`bi ${op.type === 'camion' ? 'bi-truck' : 'bi-shop'}`} style={{ marginRight: '4px' }}></i>
                                                    {op.type === 'camion' ? 'Camión' : 'Planta'}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{op.email}</div>
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        <button className="btn-action-glass" style={{ color: 'var(--primary)', width: '32px', height: '32px' }} onClick={() => handleEditOperator(op)}>
                                            <i className="bi bi-pencil-square"></i>
                                        </button>
                                        <button className="btn-action-glass" style={{ color: '#ff4757', width: '32px', height: '32px' }} onClick={() => handleDeleteOperator(op.id)}>
                                            <i className="bi bi-trash"></i>
                                        </button>
                                    </div>
                                </div>

                                <div className="permissions-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: '8px' }}>
                                    {['dashboard', 'produccion', 'planta', 'camion', 'ruta', 'historial', 'gastos', 'clientes', 'inventario', 'proveedores', 'empleados'].map(perm => (
                                        <button
                                            key={perm}
                                            onClick={() => togglePermission(op, perm)}
                                            style={{
                                                padding: '5px 8px',
                                                borderRadius: '8px',
                                                fontSize: '10px',
                                                fontWeight: '600',
                                                border: 'none',
                                                cursor: 'pointer',
                                                textTransform: 'capitalize',
                                                background: op.permissions?.includes(perm) ? 'rgba(0,193,182,0.2)' : 'rgba(255,255,255,0.05)',
                                                color: op.permissions?.includes(perm) ? '#00c1b6' : 'rgba(255,255,255,0.4)',
                                                transition: 'all 0.2s',
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis'
                                            }}
                                        >
                                            <i className={`bi ${op.permissions?.includes(perm) ? 'bi-check-circle-fill' : 'bi-circle'}`} style={{ marginRight: '5px' }}></i>
                                            {perm}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {showAddModal && (
                <div 
                    className="premium-modal-overlay" 
                    onClick={() => setShowAddModal(false)}
                    style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', justifyContent: 'center', alignItems: 'center', backdropFilter: 'blur(10px)' }}
                >
                    <div 
                        className="produccion-glass-card animate__animated animate__zoomIn" 
                        onClick={(e) => e.stopPropagation()}
                        style={{ width: '95%', maxWidth: '500px', padding: '30px', position: 'relative', border: '1px solid rgba(0, 193, 182, 0.3)' }}
                    >
                        <button onClick={() => setShowAddModal(false)} style={{ position: 'absolute', top: '20px', right: '20px', background: 'none', border: 'none', color: 'rgba(255,255,255,0.3)', fontSize: '24px', cursor: 'pointer' }}>
                            <i className="bi bi-x-lg"></i>
                        </button>

                        <div style={{ textAlign: 'center', marginBottom: '25px' }}>
                            <div className="glow-icon-box glow-blue" style={{ margin: '0 auto 15px', width: '50px', height: '50px' }}>
                                <i className="bi bi-person-plus-fill"></i>
                            </div>
                            <h3 style={{ color: 'white', margin: 0, fontSize: '22px', fontWeight: '800' }}>Nuevo Operador</h3>
                            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginTop: '5px' }}>Plan {currentPlan?.toUpperCase()} • {operators.length}/{userLimit} Usados</p>
                        </div>

                        <form onSubmit={handleAddOperator} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                                <div className="prod-input-group">
                                    <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', marginBottom: '5px', display: 'block' }}>Nombre Completo</label>
                                    <input type="text" className="prod-modern-input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ej: Juan Perez" required style={{ width: '100%' }} />
                                </div>
                                <div className="prod-input-group">
                                    <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', marginBottom: '5px', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Usuario (Automático)</label>
                                    <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.1)', overflow: 'hidden' }}>
                                        <input 
                                            type="text" 
                                            value={newEmail} 
                                            onChange={(e) => setNewEmail(e.target.value.toLowerCase().replace(/\s+/g, ''))} 
                                            placeholder="ej: manuel" 
                                            required 
                                            style={{ flex: 1, padding: '10px', background: 'transparent', border: 'none', color: 'white', fontSize: '14px', outline: 'none' }} 
                                        />
                                        <span style={{ padding: '0 10px', color: 'var(--text-muted)', fontSize: '11px', background: 'rgba(0, 0, 0, 0.2)', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', height: '100%' }}>@admin.bizcore.app</span>
                                    </div>
                                </div>
                            </div>

                            <div className="prod-input-group">
                                <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', marginBottom: '5px', display: 'block' }}>Contraseña Provisional</label>
                                <input type="password" className="prod-modern-input" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Mínimo 6 caracteres" required style={{ width: '100%' }} />
                            </div>

                            <div className="role-selector">
                                <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', marginBottom: '10px', display: 'block' }}>Espacio de Trabajo Principal</label>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button 
                                        type="button" 
                                        onClick={() => { setNewRole('planta'); toggleNewPermission('planta'); }}
                                        style={{ flex: 1, padding: '12px', borderRadius: '12px', border: '1px solid', borderColor: newRole === 'planta' ? 'var(--primary)' : 'rgba(255,255,255,0.05)', background: newRole === 'planta' ? 'rgba(0,193,182,0.1)' : 'rgba(255,255,255,0.02)', color: newRole === 'planta' ? 'white' : 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                                    >
                                        <i className="bi bi-shop"></i> Planta
                                    </button>
                                    <button 
                                        type="button" 
                                        onClick={() => { setNewRole('camion'); toggleNewPermission('camion'); }}
                                        style={{ flex: 1, padding: '12px', borderRadius: '12px', border: '1px solid', borderColor: newRole === 'camion' ? 'var(--primary)' : 'rgba(255,255,255,0.05)', background: newRole === 'camion' ? 'rgba(0,193,182,0.1)' : 'rgba(255,255,255,0.02)', color: newRole === 'camion' ? 'white' : 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                                    >
                                        <i className="bi bi-truck"></i> Camión
                                    </button>
                                </div>
                            </div>

                            <div className="permissions-selector">
                                <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', marginBottom: '10px', display: 'block' }}>Secciones Permitidas (Toca para elegir)</label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                                    {[
                                        { id: 'dashboard', icon: 'bi-grid-fill' },
                                        { id: 'produccion', icon: 'bi-droplet-half' },
                                        { id: 'planta', icon: 'bi-shop' },
                                        { id: 'camion', icon: 'bi-truck' },
                                        { id: 'ruta', icon: 'bi-list-check' },
                                        { id: 'historial', icon: 'bi-clock-history' },
                                        { id: 'gastos', icon: 'bi-wallet2' },
                                        { id: 'clientes', icon: 'bi-people' },
                                        { id: 'inventario', icon: 'bi-box-seam' },
                                        { id: 'proveedores', icon: 'bi-truck-flatbed' },
                                        { id: 'empleados', icon: 'bi-person-badge' }
                                    ].map(item => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => toggleNewPermission(item.id)}
                                            style={{ padding: '8px 2px', borderRadius: '10px', border: '1px solid', borderColor: newPermissions.includes(item.id) ? 'var(--primary)' : 'rgba(255,255,255,0.05)', background: newPermissions.includes(item.id) ? 'rgba(0,193,182,0.1)' : 'rgba(255,255,255,0.02)', color: newPermissions.includes(item.id) ? 'white' : 'rgba(255,255,255,0.3)', fontSize: '9px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', cursor: 'pointer', overflow: 'hidden' }}
                                        >
                                            <i className={`bi ${item.icon}`} style={{ fontSize: '14px' }}></i>
                                            <span style={{ fontSize: '7px', textTransform: 'capitalize', whiteSpace: 'nowrap' }}>{item.id}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <button type="submit" className="btn-premium-grad" style={{ height: '50px', marginTop: '10px', fontSize: '15px' }} disabled={isSaving}>
                                {isSaving ? 'Creando Usuario...' : 'Crear Acceso Profesional'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal de Editar Usuario */}
            {showEditModal && editingOp && (
                <div 
                    className="premium-modal-overlay" 
                    onClick={() => setShowEditModal(false)}
                    style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.85)', zIndex: 9999, display: 'flex', justifyContent: 'center', alignItems: 'center', backdropFilter: 'blur(10px)' }}
                >
                    <div 
                        className="produccion-glass-card animate__animated animate__fadeInUp" 
                        onClick={(e) => e.stopPropagation()}
                        style={{ width: '95%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto', padding: '30px', position: 'relative', border: '1px solid rgba(0, 193, 182, 0.3)' }}
                    >
                        <button onClick={() => setShowEditModal(false)} style={{ position: 'absolute', top: '20px', right: '20px', background: 'none', border: 'none', color: 'rgba(255,255,255,0.3)', fontSize: '24px', cursor: 'pointer', zIndex: 10 }}>
                            <i className="bi bi-x-lg"></i>
                        </button>

                        <div style={{ textAlign: 'center', marginBottom: '25px' }}>
                            <div className="glow-icon-box glow-blue" style={{ margin: '0 auto 15px', width: '50px', height: '50px' }}>
                                <i className="bi bi-pencil-square"></i>
                            </div>
                            <h3 style={{ color: 'white', margin: 0, fontSize: '22px', fontWeight: '800' }}>Editar Operador</h3>
                            <p style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '5px' }}>Modificando acceso de: {editingOp.email}</p>
                        </div>

                        <form onSubmit={handleUpdateOperator} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                            <div className="prod-input-group">
                                <label style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', marginBottom: '5px', display: 'block' }}>Nombre Completo</label>
                                <input type="text" className="prod-modern-input" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Ej: Juan Perez" required style={{ width: '100%' }} />
                            </div>

                            <div className="prod-input-group" style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '15px', borderRadius: '15px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                <label style={{ fontSize: '12px', color: 'white', marginBottom: '15px', display: 'block', fontWeight: '700', letterSpacing: '0.5px' }}>CREDENCIALES DE ACCESO</label>
                                
                                <div style={{ marginBottom: '15px' }}>
                                    <label style={{ fontSize: '10px', color: 'rgba(255, 255, 255, 0.5)', marginBottom: '5px', display: 'block', textTransform: 'uppercase' }}>Usuario</label>
                                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                        <input type="text" className="prod-modern-input" readOnly value={editingOp.email} style={{ flex: 1, height: '42px', opacity: 0.8, background: 'rgba(255, 255, 255, 0.03)', fontSize: '13px' }} />
                                        <button 
                                            type="button" 
                                            className="btn-action-glass" 
                                            title="Copiar Usuario"
                                            onClick={() => { navigator.clipboard.writeText(editingOp.email); }}
                                            style={{ width: '42px', height: '42px', color: 'var(--primary)', borderRadius: '10px', border: '1px solid rgba(0, 193, 182, 0.2)', background: 'rgba(0, 193, 182, 0.05)' }}
                                        >
                                            <i className="bi bi-files" style={{ fontSize: '16px' }}></i>
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label style={{ fontSize: '10px', color: 'rgba(255, 255, 255, 0.5)', marginBottom: '5px', display: 'block', textTransform: 'uppercase' }}>Contraseña</label>
                                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                        <input 
                                            type="text" 
                                            className="prod-modern-input" 
                                            readOnly 
                                            placeholder={editingOp.password ? "" : "No disponible (Usuario antiguo)"} 
                                            value={editingOp.password || ""} 
                                            style={{ flex: 1, height: '42px', opacity: 0.8, background: 'rgba(255, 255, 255, 0.03)', fontSize: '13px' }} 
                                        />
                                        <button 
                                            type="button" 
                                            className="btn-action-glass" 
                                            title="Copiar Contraseña"
                                            disabled={!editingOp.password}
                                            onClick={() => { navigator.clipboard.writeText(editingOp.password); Swal.fire({ title: 'Clave Copiada', icon: 'success', timer: 1000, showConfirmButton: false }); }}
                                            style={{ width: '42px', height: '42px', color: '#ffc107', borderRadius: '10px', border: '1px solid rgba(255, 193, 7, 0.2)', background: 'rgba(255, 193, 7, 0.05)', opacity: editingOp.password ? 1 : 0.5 }}
                                        >
                                            <i className="bi bi-files" style={{ fontSize: '16px' }}></i>
                                        </button>
                                    </div>
                                </div>
                                <p style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '12px', lineHeight: '1.4', fontStyle: 'italic' }}>
                                    <i className="bi bi-info-circle"></i> Estas credenciales son para uso exclusivo del operador.
                                </p>
                                <button 
                                    type="button" 
                                    className="btn-action-glass" 
                                    style={{ width: '100%', height: '35px', gap: '10px', fontSize: '11px', border: '1px solid rgba(0,193,182,0.1)', marginTop: '10px' }}
                                    onClick={() => handleResetPassword(editingOp.email)}
                                >
                                    <i className="bi bi-envelope-check"></i> Enviar link para cambiar clave
                                </button>
                            </div>

                            <div className="role-selector">
                                <label style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.6)', marginBottom: '10px', display: 'block' }}>Espacio de Trabajo Principal</label>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button 
                                        type="button" 
                                        onClick={() => setEditRole('planta')}
                                        style={{ flex: 1, padding: '12px', borderRadius: '12px', border: '1px solid', borderColor: editRole === 'planta' ? 'var(--primary)' : 'rgba(255,255,255,0.05)', background: editRole === 'planta' ? 'rgba(0,193,182,0.1)' : 'rgba(255,255,255,0.02)', color: editRole === 'planta' ? 'white' : 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                                    >
                                        <i className="bi bi-shop"></i> Planta
                                    </button>
                                    <button 
                                        type="button" 
                                        onClick={() => setEditRole('camion')}
                                        style={{ flex: 1, padding: '12px', borderRadius: '12px', border: '1px solid', borderColor: editRole === 'camion' ? 'var(--primary)' : 'rgba(255,255,255,0.05)', background: editRole === 'camion' ? 'rgba(0,193,182,0.1)' : 'rgba(255,255,255,0.02)', color: editRole === 'camion' ? 'white' : 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                                    >
                                        <i className="bi bi-truck"></i> Camión
                                    </button>
                                </div>
                            </div>

                            <div className="permissions-selector">
                                <label style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.6)', marginBottom: '10px', display: 'block' }}>Secciones Permitidas</label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                                    {[
                                        { id: 'dashboard', icon: 'bi-grid-fill' },
                                        { id: 'produccion', icon: 'bi-droplet-half' },
                                        { id: 'planta', icon: 'bi-shop' },
                                        { id: 'camion', icon: 'bi-truck' },
                                        { id: 'ruta', icon: 'bi-list-check' },
                                        { id: 'historial', icon: 'bi-clock-history' },
                                        { id: 'gastos', icon: 'bi-wallet2' },
                                        { id: 'clientes', icon: 'bi-people' },
                                        { id: 'inventario', icon: 'bi-box-seam' },
                                        { id: 'proveedores', icon: 'bi-truck-flatbed' },
                                        { id: 'empleados', icon: 'bi-person-badge' }
                                    ].map(item => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => toggleEditPermission(item.id)}
                                            style={{ padding: '8px 2px', borderRadius: '10px', border: '1px solid', borderColor: editPermissions.includes(item.id) ? 'var(--primary)' : 'rgba(255,255,255,0.05)', background: editPermissions.includes(item.id) ? 'rgba(0,193,182,0.1)' : 'rgba(255,255,255,0.02)', color: editPermissions.includes(item.id) ? 'white' : 'rgba(255,255,255,0.3)', fontSize: '9px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', cursor: 'pointer', overflow: 'hidden' }}
                                        >
                                            <i className={`bi ${item.icon}`} style={{ fontSize: '14px' }}></i>
                                            <span style={{ fontSize: '7px', textTransform: 'capitalize', whiteSpace: 'nowrap' }}>{item.id}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <button type="submit" className="btn-premium-grad" style={{ height: '50px', marginTop: '10px', fontSize: '15px' }} disabled={isSaving}>
                                {isSaving ? 'Actualizando...' : 'Guardar Cambios'}
                            </button>
                            <p style={{ fontSize: '10px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '10px' }}>
                                <i className="bi bi-info-circle"></i> Para cambios de correo, elimina el usuario y créalo nuevamente.
                            </p>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
};

export default EquipoManagement;
