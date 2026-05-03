import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../context/DataContext';
import { db } from '../services/firebase';
import {
    collection, addDoc, deleteDoc, doc, updateDoc,
    serverTimestamp, query, where, getDocs, writeBatch
} from 'firebase/firestore';
import Swal from 'sweetalert2';
import { formatCurrency } from '../utils/formatters';

const Empleados = () => {
    const { empleados, loadingData, ventas, businessId } = useData();
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    // Form State
    const [showForm, setShowForm] = useState(false);
    const [nombre, setNombre] = useState('');
    const [cedula, setCedula] = useState('');
    const [telefono, setTelefono] = useState('');
    const [cargo, setCargo] = useState('Chofer');
    const [modalidad, setModalidad] = useState('Diario');
    const [sueldoMensual, setSueldoMensual] = useState('0');
    const [sueldoDiario, setSueldoDiario] = useState('0');
    const [comisionBotellon, setComisionBotellon] = useState('0');
    const [fechaIngreso, setFechaIngreso] = useState('');
    const [fotoUrl, setFotoUrl] = useState('');
    const [editingId, setEditingId] = useState(null);

    // Modal Adelanto
    const [showAdelanto, setShowAdelanto] = useState(false);
    const [selectedEmp, setSelectedEmp] = useState(null);
    const [montoAdelanto, setMontoAdelanto] = useState('');

    // filtered Employees
    const filteredEmpleados = useMemo(() => {
        return empleados.filter(e =>
            e.nombre?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            e.cargo?.toLowerCase().includes(searchTerm.toLowerCase())
        ).sort((a, b) => a.nombre.localeCompare(b.nombre));
    }, [empleados, searchTerm]);

    const resetForm = () => {
        setNombre('');
        setCedula('');
        setTelefono('');
        setCargo('Chofer');
        setModalidad('Diario');
        setSueldoMensual('0');
        setSueldoDiario('0');
        setComisionBotellon('0');
        setFechaIngreso('');
        setFotoUrl('');
        setEditingId(null);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!nombre) return Swal.fire('Error', 'El nombre es obligatorio', 'warning');

        setLoading(true);
        try {
            if (!businessId) {
                Swal.fire('Error de Sesión', 'No se detectó el ID del negocio. Intenta recargar la página.', 'error');
                return;
            }

            const data = {
                nombre,
                cedula,
                telefono,
                cargo,
                modalidad,
                sueldoMensual: Number(sueldoMensual),
                sueldoDiario: Number(sueldoDiario),
                comisionBotellon: Number(comisionBotellon),
                fechaIngreso,
                fotoUrl,
                businessId, // Ensure businessId is always present
                updatedAt: serverTimestamp(),
                active: true
            };

            if (editingId) {
                await updateDoc(doc(db, "empleados", editingId), data);
            } else {
                await addDoc(collection(db, "empleados"), {
                    ...data,
                    createdAt: serverTimestamp(),
                    comisionesAcum: 0,
                    diasTrabajadosAcum: 0,
                    comidaAcum: 0,
                    adelantosAcum: 0
                });
            }

            resetForm();
            setSearchTerm(''); // Clear search to ensure the new employee is visible
            setShowForm(false);
            Swal.fire({ title: '¡Éxito!', text: 'Empleado guardado correctamente', icon: 'success', timer: 1500, showConfirmButton: false });
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo guardar el empleado', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (emp) => {
        setNombre(emp.nombre || '');
        setCedula(emp.cedula || '');
        setTelefono(emp.telefono || '');
        setCargo(emp.cargo || 'Chofer');
        setModalidad(emp.modalidad || 'Diario');
        setSueldoMensual(emp.sueldoMensual || '0');
        setSueldoDiario(emp.sueldoDiario || '0');
        setComisionBotellon(emp.comisionBotellon || '0');
        setFechaIngreso(emp.fechaIngreso || '');
        setFotoUrl(emp.fotoUrl || '');
        setEditingId(emp.id);
        setShowForm(true);
    };

    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 250;
                const MAX_HEIGHT = 250;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                // Convert to compressed base64 jpeg
                const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                setFotoUrl(dataUrl);
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    };

    const handleAddComida = async (emp) => {
        try {
            await updateDoc(doc(db, "empleados", emp.id), {
                comidaAcum: (emp.comidaAcum || 0) + 150
            });
            Swal.fire({ title: 'Comida Agregada', text: '+$150 acumulados', icon: 'success', timer: 1000, showConfirmButton: false });
        } catch (error) {
            Swal.fire('Error', 'No se pudo agregar comida', 'error');
        }
    };

    const handleNewAdelanto = (emp) => {
        setSelectedEmp(emp);
        setMontoAdelanto('');
        setShowAdelanto(true);
    };

    const saveAdelanto = async () => {
        if (!montoAdelanto || Number(montoAdelanto) <= 0) return;
        setLoading(true);
        try {
            // Update employee total and create a record in 'gastos' for tracking
            const monto = Number(montoAdelanto);
            await updateDoc(doc(db, "empleados", selectedEmp.id), {
                adelantosAcum: (selectedEmp.adelantosAcum || 0) + monto
            });

            await addDoc(collection(db, "gastos"), {
                tipo: 'Adelanto',
                monto: monto,
                concepto: `Adelanto a ${selectedEmp.nombre}`,
                fecha: serverTimestamp(),
                empleadoId: selectedEmp.id
            });

            setShowAdelanto(false);
            Swal.fire('¡Éxito!', 'Adelanto registrado correctamente', 'success');
        } catch (error) {
            Swal.fire('Error', 'No se pudo registrar el adelanto', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handlePayPayroll = async (emp) => {
        const totalComisiones = emp.comisionesAcum || 0;
        const totalComida = emp.comidaAcum || 0;
        const totalAdelantos = emp.adelantosAcum || 0;
        const sueldo = emp.modalidad === 'Fijo' ? (emp.sueldoMensual || 0) : 0;

        const netoAPagar = sueldo + totalComisiones + totalComida - totalAdelantos;

        const result = await Swal.fire({
            title: `Pagar Nómina: ${emp.nombre}`,
            html: `
                <div style="text-align: left; font-size: 14px;">
                    <p>Sueldo Base (${emp.modalidad}): <b>${formatCurrency(sueldo)}</b></p>
                    <p>Comisiones: <b>${formatCurrency(totalComisiones)}</b></p>
                    <p>Comida: <b>${formatCurrency(totalComida)}</b></p>
                    <p style="color: #ff4757; font-weight: bold;">Adelantos: -${formatCurrency(totalAdelantos)}</p>
                    <hr>
                    <p style="font-size: 18px; color: var(--primary); font-weight: bold;">Neto a Pagar: ${formatCurrency(netoAPagar)}</p>
                </div>
            `,
            icon: 'info',
            showCancelButton: true,
            confirmButtonText: 'Procesar Pago',
            cancelButtonText: 'Cancelar',
            background: 'var(--bg-main)', // Using variable for consistency
            color: '#fff'
        });

        if (result.isConfirmed) {
            setLoading(true);
            try {
                // 1. Create payroll record
                await addDoc(collection(db, "nominas"), {
                    empleadoId: emp.id,
                    nombre: emp.nombre,
                    fecha: serverTimestamp(),
                    monto: netoAPagar,
                    detalle: {
                        sueldo, totalComisiones, totalComida, totalAdelantos
                    }
                });

                // 2. Reset employee counters
                await updateDoc(doc(db, "empleados", emp.id), {
                    comisionesAcum: 0,
                    diasTrabajadosAcum: 0,
                    comidaAcum: 0,
                    adelantosAcum: 0
                });

                Swal.fire({ title: '¡Éxito!', text: 'Pago de nómina registrado', icon: 'success', timer: 1500, showConfirmButton: false });
            } catch (error) {
                Swal.fire({ title: 'Error', text: 'No se pudo procesar el pago', icon: 'error' });
            } finally {
                setLoading(false);
            }
        }
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: '¿Dar de baja?',
            text: "El empleado dejará de aparecer en las listas activas.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: '#ff4757',
            confirmButtonText: 'Sí, eliminar',
            background: '#0e2036',
            color: '#fff'
        });

        if (result.isConfirmed) {
            try {
                await deleteDoc(doc(db, "empleados", id));
                Swal.fire({ title: 'Eliminado', text: 'Empleado borrado correctamente', icon: 'success', timer: 1500, showConfirmButton: false });
            } catch (error) {
                console.error(error);
                Swal.fire({ title: 'Error', text: 'No se pudo eliminar', icon: 'error' });
            }
        }
    };

    if (loadingData) return <div className="p-4">Cargando empleados...</div>;

    return (
        <div id="view-empleados" className="view active animate__animated animate__fadeIn" style={{ maxWidth: '1400px', margin: '0 auto' }}>
            {/* --- HEADER --- */}
            <div className="produccion-glass-card dashboard-welcome-card header-card-compact">
                <div className="card-header-premium">
                    <div className="header-title-group">
                        <div className="glow-icon-box glow-blue">
                            <i className="bi bi-people-fill"></i>
                        </div>
                        <h3 className="premium-title">Gestión de Personal</h3>
                    </div>

                    <div className="active-badge mobile-show">
                        {empleados.filter(e => e.active !== false).length} Activos
                    </div>

                    <div className="header-controls">
                        <div className="active-badge mobile-hide-text">
                            {empleados.filter(e => e.active !== false).length} Activos
                        </div>
                        <button className="btn-create-compact" onClick={() => { resetForm(); setShowForm(true); }}>
                            <i className="bi bi-person-plus-fill"></i> <span>Nuevo</span>
                        </button>
                    </div>
                </div>

                <button className="btn-create-mobile-full" onClick={() => { resetForm(); setShowForm(true); }}>
                    <i className="bi bi-person-plus-fill"></i> Nuevo Empleado
                </button>

                <div className="search-container-compact">
                    <i className="bi bi-search"></i>
                    <input
                        type="text"
                        className="search-input-compact"
                        placeholder="Buscar por nombre o cargo..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* --- EMPLOYEES GRID --- */}
            <div className="employees-grid">
                {filteredEmpleados.filter(e => e.active !== false).map(e => (
                    <div key={e.id} className="produccion-glass-card employee-card-compact">
                        <div className="employee-info-row">
                            <div className="employee-main">
                                {e.fotoUrl ? (
                                    <div className="employee-avatar">
                                        <img src={e.fotoUrl} alt={e.nombre} />
                                    </div>
                                ) : (
                                    <div className="employee-avatar-placeholder">
                                        <i className="bi bi-person-circle"></i>
                                    </div>
                                )}
                                <div className="employee-details">
                                    <h4>{e.nombre}</h4>
                                    <span className="employee-role">{e.cargo}</span>
                                </div>
                            </div>
                            <div className="employee-actions-top">
                                <button className="btn-action-glass mini" onClick={() => handleEdit(e)} title="Editar">
                                    <i className="bi bi-pencil-square"></i>
                                </button>
                                <button className="btn-action-glass mini danger" onClick={() => handleDelete(e.id)} title="Dar de Baja">
                                    <i className="bi bi-person-x-fill"></i>
                                </button>
                            </div>
                        </div>

                        <div className="employee-stats-grid">
                            <div className="stat-item green">
                                <label>Acumulado</label>
                                <div className="val">{formatCurrency(e.comisionesAcum || 0)}</div>
                            </div>
                            <div className="stat-item red">
                                <label>Adelantos</label>
                                <div className="val">{formatCurrency(e.adelantosAcum || 0)}</div>
                            </div>
                            <div className="stat-item orange">
                                <label>Comida</label>
                                <div className="val">{formatCurrency(e.comidaAcum || 0)}</div>
                            </div>
                            <div className="stat-item gray">
                                <label>Pago</label>
                                <div className="val">{e.modalidad || 'Diario'}</div>
                            </div>
                        </div>

                        <div className="employee-actions-bottom">
                            <button className="btn-action-glass orange" onClick={() => handleAddComida(e)} title="Agregar Comida">
                                <i className="bi bi-egg-fried"></i>
                            </button>
                            <button className="btn-action-glass red" onClick={() => handleNewAdelanto(e)} title="Nuevo Adelanto">
                                <i className="bi bi-cash-stack"></i>
                            </button>
                            <button className="btn-action-glass green" onClick={() => handlePayPayroll(e)} title="Pagar Nómina">
                                <i className="bi bi-wallet2"></i>
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {/* --- MODALS --- */}
            {showForm && createPortal(
                <div className="premium-modal-overlay" onClick={(e) => e.target.className === 'premium-modal-overlay' && setShowForm(false)}>
                    <div className="premium-modal-content" style={{ maxWidth: '700px', maxHeight: '90vh', overflowY: 'auto' }}>
                        <button onClick={() => setShowForm(false)} style={{ position: 'absolute', top: '20px', right: '20px', background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '24px', cursor: 'pointer', zIndex: 10 }}>
                            <i className="bi bi-x-lg"></i>
                        </button>

                        <div style={{ textAlign: 'center', marginBottom: '30px', marginTop: '15px' }}>
                            <div className="glow-icon-box glow-blue" style={{ margin: '0 auto 15px', width: '60px', height: '60px', fontSize: '28px' }}>
                                <i className={`bi ${editingId ? 'bi-pencil-square' : 'bi-person-plus-fill'}`}></i>
                            </div>
                            <h3 style={{ margin: 0 }}>{editingId ? 'Editar Empleado' : 'Nuevo Empleado'}</h3>
                        </div>

                        <form onSubmit={handleSave} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                            {/* Personal Info Section */}
                            <div style={{ gridColumn: 'span 2', fontSize: '11px', color: '#00c1b6', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '5px' }}>
                                Información Básica
                            </div>
                            <div className="prod-input-group" style={{ gridColumn: 'span 2' }}>
                                <label><i className="bi bi-person-fill"></i> Nombre Completo</label>
                                <input type="text" className="prod-modern-input" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
                            </div>
                            <div className="prod-input-group">
                                <label><i className="bi bi-card-text"></i> Cédula / ID</label>
                                <input type="text" className="prod-modern-input" value={cedula} onChange={(e) => setCedula(e.target.value)} />
                            </div>
                            <div className="prod-input-group">
                                <label><i className="bi bi-telephone-fill"></i> Teléfono</label>
                                <input type="tel" className="prod-modern-input" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
                            </div>
                            <div className="prod-input-group">
                                <label><i className="bi bi-image"></i> Foto de Perfil (Opcional)</label>
                                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                    {fotoUrl && (
                                        <div style={{ width: '45px', height: '45px', borderRadius: '10px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
                                            <img src={fotoUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        </div>
                                    )}
                                    <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} id="foto-upload" />
                                    <label htmlFor="foto-upload" className="btn-action-glass" style={{ margin: 0, padding: '0 15px', height: '45px', width: "auto", cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                                        <i className="bi bi-upload"></i> {fotoUrl ? 'Cambiar Foto' : 'Subir Foto'}
                                    </label>
                                    {fotoUrl && (
                                        <button type="button" className="btn-action-glass" style={{ color: '#e74c3c', height: '45px', width: '45px', padding: 0 }} onClick={() => setFotoUrl('')} title="Quitar Foto">
                                            <i className="bi bi-trash"></i>
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="prod-input-group">
                                <label><i className="bi bi-calendar-event"></i> Fecha Ingreso</label>
                                <input type="date" className="prod-modern-input" value={fechaIngreso} onChange={(e) => setFechaIngreso(e.target.value)} />
                            </div>

                            {/* Work & Payment Details */}
                            <div style={{ gridColumn: 'span 2', fontSize: '11px', color: '#00c1b6', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '5px', marginTop: '10px' }}>
                                Condiciones Laborales
                            </div>
                            <div className="prod-input-group">
                                <label><i className="bi bi-briefcase-fill"></i> Cargo</label>
                                <select className="prod-modern-input" value={cargo} onChange={(e) => setCargo(e.target.value)}>
                                    <option value="Chofer">Chofer</option>
                                    <option value="Ayudante">Ayudante</option>
                                    <option value="Delivery">Delivery</option>
                                    <option value="Planta">Planta</option>
                                    <option value="Oficina">Oficina</option>
                                </select>
                            </div>
                            <div className="prod-input-group">
                                <label><i className="bi bi-calendar-check"></i> Modalidad</label>
                                <select className="prod-modern-input" value={modalidad} onChange={(e) => setModalidad(e.target.value)}>
                                    <option value="Diario">Diario / Comisión</option>
                                    <option value="Fijo">Sueldo Fijo (Mensual)</option>
                                </select>
                            </div>
                            <div className="prod-input-group">
                                <label><i className="bi bi-cash"></i> Sueldo Mensual (RD$)</label>
                                <input 
                                    type="number" 
                                    className="prod-modern-input" 
                                    value={sueldoMensual} 
                                    onChange={(e) => setSueldoMensual(e.target.value)} 
                                    onFocus={(e) => sueldoMensual === '0' && setSueldoMensual('')}
                                />
                            </div>
                            <div className="prod-input-group">
                                <label><i className="bi bi-cash-stack"></i> Sueldo por Día (RD$)</label>
                                <input 
                                    type="number" 
                                    className="prod-modern-input" 
                                    value={sueldoDiario} 
                                    onChange={(e) => setSueldoDiario(e.target.value)} 
                                    onFocus={(e) => sueldoDiario === '0' && setSueldoDiario('')}
                                />
                            </div>
                            <div className="prod-input-group" style={{ gridColumn: 'span 2' }}>
                                <label><i className="bi bi-percent"></i> Comisión por Botellón (RD$)</label>
                                <input 
                                    type="number" 
                                    className="prod-modern-input" 
                                    value={comisionBotellon} 
                                    onChange={(e) => setComisionBotellon(e.target.value)} 
                                    onFocus={(e) => comisionBotellon === '0' && setComisionBotellon('')}
                                    step="0.5" 
                                />
                            </div>

                            <div style={{ gridColumn: 'span 2', display: 'flex', gap: '15px', marginTop: '15px' }}>
                                <button type="submit" className="btn-premium-grad" style={{ flex: 2, margin: 0 }} disabled={loading}>
                                    {loading ? 'Guardando...' : editingId ? 'Actualizar Cambios' : 'Registrar Empleado'}
                                </button>
                                <button type="button" className="btn-action-glass" style={{ flex: 1, background: 'rgba(255,255,255,0.05)' }} onClick={() => setShowForm(false)}>
                                    Cancelar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {showAdelanto && createPortal(
                <div className="premium-modal-overlay" onClick={(e) => e.target.className === 'premium-modal-overlay' && setShowAdelanto(false)}>
                    <div className="premium-modal-content" style={{ maxWidth: '400px' }}>
                        <div style={{ textAlign: 'center', marginBottom: '25px' }}>
                            <div className="glow-icon-box glow-red" style={{ margin: '0 auto 15px', width: '50px', height: '50px', fontSize: '24px' }}>
                                <i className="bi bi-cash-stack"></i>
                            </div>
                            <h3 style={{ margin: 0 }}>Nuevo Adelanto</h3>
                            <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>{selectedEmp?.nombre}</p>
                        </div>

                        <div className="prod-input-group">
                            <label>Monto del Adelanto (RD$)</label>
                            <input
                                type="number"
                                className="prod-modern-input"
                                value={montoAdelanto}
                                onChange={(e) => setMontoAdelanto(e.target.value)}
                                onFocus={(e) => montoAdelanto === '' && setMontoAdelanto('')} 
                                autoFocus
                            />
                        </div>

                        <div style={{ display: 'flex', gap: '15px', marginTop: '25px' }}>
                            <button className="btn-premium-grad" style={{ flex: 1, margin: 0, background: 'linear-gradient(135deg, #ff4757 0%, #ff6b81 100%)' }} onClick={saveAdelanto} disabled={loading}>
                                Confirmar
                            </button>
                            <button className="btn-action-glass" style={{ flex: 1, background: 'rgba(255,255,255,0.05)' }} onClick={() => setShowAdelanto(false)}>
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default Empleados;
