import React, { useState, useEffect } from 'react';
import { useData } from '../context/DataContext';
import { db } from '../services/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import Swal from 'sweetalert2';
import EquipoManagement from '../components/config/EquipoManagement';

const Config = () => {
    const { config, businessId } = useData();
    const { currentUser, isSuperAdmin, businessPlan, simulatedPlan } = useAuth();

    // Determine effective plan (simulated or real)
    const activePlan = (isSuperAdmin && simulatedPlan) ? simulatedPlan : (config.plan || businessPlan);
    const isBasico = activePlan === 'basico';

    const showUpgradeAlert = (feature) => {
        Swal.fire({
            title: 'Función Pro 💎',
            text: `La gestión de ${feature} solo está disponible en los planes Estándar y Pro. ✨`,
            icon: 'info',
            showCancelButton: true,
            confirmButtonText: 'Ver Planes',
            cancelButtonText: 'Entendido'
        }).then((result) => {
            if (result.isConfirmed) {
                // Redirect to superadmin for owner or show info
                Swal.fire({
                    title: 'Próximamente',
                    text: 'El portal de autoservicio de planes estará disponible pronto. Contacta a soporte para actualizarte.',
                    icon: 'success'
                });
            }
        });
    };

    const [localPrice, setLocalPrice] = useState(config.precioLocal !== undefined ? config.precioLocal : 25);
    const [camionPrice, setCamionPrice] = useState(config.precioCamion !== undefined ? config.precioCamion : 30);
    const [deliveryPrice, setDeliveryPrice] = useState(config.precioDelivery !== undefined ? config.precioDelivery : 35);
    const [hieloPrice, setHieloPrice] = useState(config.precioHielo !== undefined ? config.precioHielo : 0);
    const [botellitasPrice, setBotellitasPrice] = useState(config.precioBotellitas !== undefined ? config.precioBotellitas : 0);
    const [botellitasFardoPrice, setBotellitasFardoPrice] = useState(config.precioBotellitasFardo !== undefined ? config.precioBotellitasFardo : 0);
    const [botellonNuevoPrice, setBotellonNuevoPrice] = useState(config.precioBotellonNuevo !== undefined ? config.precioBotellonNuevo : 0);
    const [phone, setPhone] = useState(config.telefonoEmpresa || "");
    const [resetFrequencyPlanta, setResetFrequencyPlanta] = useState(config.resetFrequencyPlanta || "daily");
    const [resetFrequencyCamion, setResetFrequencyCamion] = useState(config.resetFrequencyCamion || "daily");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        setLocalPrice(config.precioLocal !== undefined ? config.precioLocal : 25);
        setCamionPrice(config.precioCamion !== undefined ? config.precioCamion : 30);
        setDeliveryPrice(config.precioDelivery !== undefined ? config.precioDelivery : 35);
        setHieloPrice(config.precioHielo !== undefined ? config.precioHielo : 0);
        setBotellitasPrice(config.precioBotellitas !== undefined ? config.precioBotellitas : 0);
        setBotellitasFardoPrice(config.precioBotellitasFardo !== undefined ? config.precioBotellitasFardo : 0);
        setBotellonNuevoPrice(config.precioBotellonNuevo !== undefined ? config.precioBotellonNuevo : 0);
        setPhone(config.telefonoEmpresa || "");
        setResetFrequencyPlanta(config.resetFrequencyPlanta || "daily");
        setResetFrequencyCamion(config.resetFrequencyCamion || "daily");
    }, [config]);

    const handleSave = async (e) => {
        e.preventDefault();
        
        if (isSuperAdmin && simulatedPlan) {
            Swal.fire({
                title: 'Modo Solo Lectura',
                text: 'No puedes guardar cambios en el modo de previsualización. Vuelve a tu "Vista Real" para editar ajustes.',
                icon: 'warning'
            });
            return;
        }

        setLoading(true);

        const newConfig = {
            precioLocal: Number(localPrice),
            precioCamion: Number(camionPrice),
            precioDelivery: Number(deliveryPrice),
            precioHielo: Number(hieloPrice),
            precioBotellitas: Number(botellitasPrice),
            precioBotellitasFardo: Number(botellitasFardoPrice),
            precioBotellonNuevo: Number(botellonNuevoPrice),
            telefonoEmpresa: phone,
            resetFrequencyPlanta: resetFrequencyPlanta,
            resetFrequencyCamion: resetFrequencyCamion,
            plan: config.plan || 'pro', // Preserve plan
            updatedAt: serverTimestamp(),
            updatedBy: currentUser?.email || 'admin@awa.com'
        };

        try {
            await setDoc(doc(db, "negocios", businessId), { config: newConfig }, { merge: true });
            Swal.fire({
                title: 'Ajustes Guardados',
                icon: 'success',
                timer: 1500,
                showConfirmButton: false
            });
        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo guardar la configuración', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div id="view-config" className="view active animate__animated animate__fadeIn" style={{ maxWidth: '1400px', margin: '0 auto' }}>
            {/* --- HEADER --- */}
            <div className="produccion-glass-card dashboard-welcome-card header-card-compact">
                <div className="card-header-premium">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className="glow-icon-box glow-blue" style={{ width: '45px', height: '45px', fontSize: '22px' }}>
                            <i className="bi bi-gear-fill"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0, fontSize: '22px' }}>Configuración</h3>
                    </div>
                    <div className="header-controls">
                        {/* Redundant save button removed */}
                    </div>
                </div>
            </div>

            <div className="config-grid-compact">

                {/* Precios de Venta */}
                <div className="produccion-glass-card config-section-card">
                    <h4 className="group-title-compact">
                        <i className="bi bi-tag-fill"></i> Precios de Venta (RD$)
                    </h4>

                    <div className="inputs-auto-grid">
                        <div className="prod-input-group">
                            <label><i className="bi bi-shop"></i> Local</label>
                            <input 
                                type="number" 
                                className="prod-modern-input" 
                                value={localPrice} 
                                onChange={(e) => setLocalPrice(e.target.value)} 
                                onFocus={(e) => (localPrice === 0 || localPrice === '0') && setLocalPrice('')}
                            />
                        </div>

                        <div className="prod-input-group">
                            <label><i className="bi bi-truck"></i> Camión</label>
                            <input 
                                type="number" 
                                className="prod-modern-input" 
                                value={camionPrice} 
                                onChange={(e) => setCamionPrice(e.target.value)} 
                                onFocus={(e) => (camionPrice === 0 || camionPrice === '0') && setCamionPrice('')}
                            />
                        </div>

                        <div className="prod-input-group">
                            <label><i className="bi bi-bicycle"></i> Delivery</label>
                            <input 
                                type="number" 
                                className="prod-modern-input" 
                                value={deliveryPrice} 
                                onChange={(e) => setDeliveryPrice(e.target.value)} 
                                onFocus={(e) => (deliveryPrice === 0 || deliveryPrice === '0') && setDeliveryPrice('')}
                            />
                        </div>
                    </div>
                </div>

                {/* Otros Productos */}
                <div className="produccion-glass-card config-section-card">
                    <h4 className="group-title-compact">
                        <i className="bi bi-box-seam-fill"></i> Otros Productos
                    </h4>

                    <div className="inputs-auto-grid">
                        <div className="prod-input-group" style={{ position: 'relative' }} onClick={isBasico ? () => showUpgradeAlert('Hielo') : undefined}>
                            <label><i className="bi bi-snow"></i> Hielo</label>
                            <input 
                                type="number" 
                                className="prod-modern-input" 
                                value={hieloPrice} 
                                onChange={(e) => setHieloPrice(e.target.value)} 
                                onFocus={(e) => (hieloPrice === 0 || hieloPrice === '0') && setHieloPrice('')}
                                style={{ pointerEvents: isBasico ? 'none' : 'auto' }} 
                            />
                        </div>

                        <div className="prod-input-group" style={{ position: 'relative' }} onClick={isBasico ? () => showUpgradeAlert('Botellitas') : undefined}>
                            <label><i className="bi bi-droplet"></i> Botellita</label>
                            <input 
                                type="number" 
                                className="prod-modern-input" 
                                value={botellitasPrice} 
                                onChange={(e) => setBotellitasPrice(e.target.value)} 
                                onFocus={(e) => (botellitasPrice === 0 || botellitasPrice === '0') && setBotellitasPrice('')}
                                style={{ pointerEvents: isBasico ? 'none' : 'auto' }} 
                            />
                        </div>

                        <div className="prod-input-group" style={{ position: 'relative' }} onClick={isBasico ? () => showUpgradeAlert('Fardo') : undefined}>
                            <label><i className="bi bi-box-fill"></i> Fardo</label>
                            <input 
                                type="number" 
                                className="prod-modern-input" 
                                value={botellitasFardoPrice} 
                                onChange={(e) => setBotellitasFardoPrice(e.target.value)} 
                                onFocus={(e) => (botellitasFardoPrice === 0 || botellitasFardoPrice === '0') && setBotellitasFardoPrice('')}
                                style={{ pointerEvents: isBasico ? 'none' : 'auto' }} 
                            />
                        </div>

                        <div className="prod-input-group">
                            <label><i className="bi bi-plus-circle"></i> Botellón Nuevo</label>
                            <input 
                                type="number" 
                                className="prod-modern-input" 
                                value={botellonNuevoPrice} 
                                onChange={(e) => setBotellonNuevoPrice(e.target.value)} 
                                onFocus={(e) => (botellonNuevoPrice === 0 || botellonNuevoPrice === '0') && setBotellonNuevoPrice('')}
                            />
                        </div>
                    </div>
                </div>

                {/* Reset Frequency Config */}
                <div className="produccion-glass-card config-section-card">
                    <h4 className="group-title-compact">
                        <i className="bi bi-clock-history"></i> Reinicio de Contadores
                    </h4>
                    <div className="inputs-auto-grid">
                        <div className="prod-input-group">
                            <label><i className="bi bi-water"></i> Reinicio Planta</label>
                            <select 
                                className="prod-modern-input" 
                                value={resetFrequencyPlanta} 
                                onChange={(e) => setResetFrequencyPlanta(e.target.value)}
                            >
                                <option value="daily">Diario (Cada 24h)</option>
                                <option value="fortnightly">Quincenal (1 y 16)</option>
                                <option value="monthly">Mensual (Día 1)</option>
                            </select>
                        </div>
                        <div className="prod-input-group">
                            <label><i className="bi bi-truck"></i> Reinicio Camión</label>
                            <select 
                                className="prod-modern-input" 
                                value={resetFrequencyCamion} 
                                onChange={(e) => setResetFrequencyCamion(e.target.value)}
                            >
                                <option value="daily">Diario (Cada 24h)</option>
                                <option value="fortnightly">Quincenal (1 y 16)</option>
                                <option value="monthly">Mensual (Día 1)</option>
                            </select>
                        </div>
                    </div>
                    <p className="helper-text" style={{ marginTop: '10px' }}>Controla cuándo se ponen en cero los contadores de cada área independientemente.</p>
                </div>

                {/* Contact Config */}
                <div className="produccion-glass-card config-section-card">
                    <h4 className="group-title-compact">
                        <i className="bi bi-whatsapp"></i> Contacto & Recibos
                    </h4>

                    <div className="prod-input-group">
                        <label><i className="bi bi-telephone-fill"></i> Teléfono Empresa</label>
                        <input type="tel" className="prod-modern-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="809-XXX-XXXX" />
                        <p className="helper-text">Aparecerá en los recibos generados.</p>
                    </div>
                </div>

                {/* Gestión de Equipo (Phase 105) */}
                <div style={{ position: 'relative' }} onClick={isBasico ? () => showUpgradeAlert('Equipos y Operadores') : undefined}>
                    {isBasico && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, cursor: 'pointer' }}></div>}
                    <EquipoManagement />
                </div>

                {/* System Info */}
                <div className="produccion-glass-card config-section-card">
                    <h4 className="group-title-compact">
                        <i className="bi bi-info-circle-fill"></i> Sistema
                    </h4>

                    <div className="info-rows-compact">
                        <div className="info-row">
                            <span>Versión</span>
                            <strong>v2.0 Premium</strong>
                        </div>
                        <div className="info-row">
                            <span>Licencia</span>
                            <span className="badge-premium-mini">Activa</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="config-actions-compact">
                <button className="btn-premium-grad main-save-btn" onClick={handleSave} disabled={loading}>
                    {loading ? 'Guardando...' : <><i className="bi bi-cloud-check-fill"></i> Guardar Ajustes</>}
                </button>
            </div>
        </div>
    );
};

export default Config;
