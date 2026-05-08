import React, { useState, useEffect } from 'react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import { collection, addDoc, deleteDoc, doc, updateDoc, onSnapshot, query, orderBy, serverTimestamp, increment, getDoc } from 'firebase/firestore';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Swal from 'sweetalert2';
import { formatCurrency } from '../utils/formatters';

// Fix for default marker icons in Leaflet + React
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: markerIcon,
    shadowUrl: markerShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

// Helper to center map
function ChangeView({ center, zoom }) {
    const map = useMap();
    map.setView(center, zoom);
    return null;
}

const Ruta = () => {
    const { clientes, empleados, rutaDia = [], loadingData, businessId, config } = useData();
    const { currentUser } = useAuth();
    const [showClientesModal, setShowClientesModal] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedChofer, setSelectedChofer] = useState('');
    const [selectedItem, setSelectedItem] = useState(null);
    const [mapActive, setMapActive] = useState(false);

    // Responsive Detection
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Auto-select first driver
    useEffect(() => {
        if (!selectedChofer && empleados && empleados.length > 0) {
            const firstDriver = empleados.find(e => e.cargo === 'Chofer' && e.active !== false);
            if (firstDriver) {
                setSelectedChofer(firstDriver.id);
            }
        }
    }, [empleados, selectedChofer]);

    // Map control state
    const [mapCenter, setMapCenter] = useState([18.4861, -69.9312]);
    const [mapZoom, setMapZoom] = useState(11);

    // Auto-focus mapping
    useEffect(() => {
        if (rutaDia && rutaDia.length > 0 && mapCenter[0] === 18.4861) {
            const firstWithCoords = rutaDia.find(i => i.lat && i.lng);
            if (firstWithCoords) {
                setMapCenter([firstWithCoords.lat, firstWithCoords.lng]);
                setMapZoom(15);
                setSelectedItem(firstWithCoords);
            }
        }
    }, [rutaDia]);

    const handleCardClick = (item) => {
        if (item.lat && item.lng) {
            setMapCenter([item.lat, item.lng]);
            setMapZoom(17);
            setSelectedItem(item);
        } else {
            setSelectedItem(item);
            Swal.fire({
                title: 'Sin ubicación',
                text: 'Este cliente no tiene coordenadas registradas.',
                icon: 'info',
                timer: 1500,
                showConfirmButton: false,
                background: 'var(--bg-card)',
                color: 'white'
            });
        }
    };

    const openInGoogleMaps = (item) => {
        const target = item || selectedItem || rutaDia.find(i => i.lat && i.lng);
        if (target && target.lat && target.lng) {
            window.open(`https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`, '_blank');
        } else {
            Swal.fire('Atención', 'Selecciona un cliente con ubicación en el mapa primero', 'warning');
        }
    };

    const handleAddToRuta = async (cliente) => {
        if (!businessId) {
            return Swal.fire('Error', 'ID de negocio no encontrado. Reintenta en unos segundos.', 'error');
        }
        try {
            await addDoc(collection(db, "ruta_dia"), {
                businessId,
                clienteId: cliente.id,
                nombre: cliente.nombre,
                direccion: cliente.direccion || '',
                precio: cliente.precioEspecial || config.precioCamion || 30,
                lat: cliente.lat || null,
                lng: cliente.lng || null,
                cantidad: 0,
                pagado: false,
                timestamp: Date.now(), // Fallback for immediate sorting
                createdAt: serverTimestamp()
            });
            setSearchTerm('');
            setShowClientesModal(false);
            Swal.fire({
                icon: 'success',
                title: 'Agregado a ruta',
                toast: true,
                position: 'top-end',
                showConfirmButton: false,
                timer: 2000
            });
        } catch (error) {
            console.error(error);
        }
    };

    const handleRemoveFromRuta = async (e, id) => {
        e.stopPropagation();
        const result = await Swal.fire({
            title: '¿Eliminar de la ruta?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, borrar'
        });
        if (result.isConfirmed) {
            await deleteDoc(doc(db, "ruta_dia", id));
        }
    };

    const handleUpdateQty = async (id, qty) => {
        if (qty === "") {
            await updateDoc(doc(db, "ruta_dia", id), { cantidad: 0 });
            return;
        }
        const val = parseInt(qty);
        if (isNaN(val)) return;
        await updateDoc(doc(db, "ruta_dia", id), { cantidad: val });
    };

    const handleEntregar = async (e, item) => {
        e.stopPropagation();
        const { isConfirmed: isSolo } = await Swal.fire({
            title: `Entrega: ${item.nombre}`,
            text: "¿Modalidad de entrega?",
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: '👤 Solo (Yo)',
            cancelButtonText: '👥 Con Acompañado',
        });

        const modalidad = isSolo ? 'Solo' : 'Acompañado';

        const { isConfirmed: isPaid } = await Swal.fire({
            title: 'Estado del Pago',
            text: `¿El pedido ya fue pagado?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#2ecc71',
            cancelButtonColor: '#f39c12',
            confirmButtonText: '💰 Sí, Pagado',
            cancelButtonText: '⏳ No, Pendiente',
            reverseButtons: true
        });

        try {
            const total = item.precio * (item.cantidad || 1);
            const ventaData = {
                businessId,
                timestamp: Date.now(),
                createdAt: serverTimestamp(),
                subtipo: 'camion',
                modalidad: modalidad,
                detalles: `Ruta: ${item.nombre} (${modalidad}) - ${item.direccion}`,
                cantidad: item.cantidad || 1,
                precioUnitario: item.precio,
                total: total,
                clienteId: item.clienteId,
                clienteNombre: item.nombre,
                estadoPago: isPaid ? 'pagado' : 'pendiente',
                choferId: selectedChofer || 'Sin Chofer',
                vendedor: currentUser?.email || 'Sistema',
                vendedorEmail: currentUser?.email || 'Sistema',
                usuario: currentUser?.email || 'Sistema'
            };

            await addDoc(collection(db, "ventas"), ventaData);

            if (selectedChofer) {
                const empRef = doc(db, "empleados", selectedChofer);
                const empSnap = await getDoc(empRef);
                if (empSnap.exists()) {
                    const empData = empSnap.data();
                    const comision = (empData.comisionBotellon || 0) * (item.cantidad || 1);
                    const todayStr = new Date().toDateString();
                    const incrementDay = (todayStr !== empData.lastWorkDate) ? 1 : 0;
    
                    await updateDoc(empRef, {
                        comisionesAcum: increment(comision),
                        diasTrabajadosAcum: increment(incrementDay),
                        lastWorkDate: todayStr
                    });
                }
            }

            await deleteDoc(doc(db, "ruta_dia", item.id));

            Swal.fire({
                icon: 'success',
                title: 'Entregado',
                text: 'Venta registrada con éxito',
                timer: 1500,
                showConfirmButton: false
            });

        } catch (error) {
            console.error(error);
            Swal.fire('Error', 'No se pudo registrar la entrega', 'error');
        }
    };

    const filtrados = clientes.filter(c =>
        c.nombre.toLowerCase().includes(searchTerm.toLowerCase())
    ).slice(0, 10);

    if (loadingData) return <div className="p-4" style={{ color: 'white' }}>Cargando ruta...</div>;

    return (
        <div id="view-ruta" className="view active animate__animated animate__fadeIn" style={{ 
            maxWidth: '1400px', 
            margin: '0 auto',
            padding: isMobile ? '10px' : 'clamp(15px, 3vw, 30px)'
        }}>
            {/* Header Card Refined for Mobile */}
            <div className="produccion-glass-card ph-header-card ruta-header-premium animate__animated animate__fadeInDown" style={{ 
                marginBottom: isMobile ? '15px' : '25px', 
                padding: isMobile ? '15px' : '20px'
            }}>
                <div style={{ 
                    display: 'flex', 
                    flexDirection: isMobile ? 'column' : 'row',
                    justifyContent: 'space-between', 
                    alignItems: isMobile ? 'stretch' : 'center', 
                    gap: '15px' 
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div className="glow-icon-box glow-blue" style={{ width: '36px', height: '36px', fontSize: '18px', flexShrink: 0 }}>
                            <i className="bi bi-map-fill"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0, fontSize: isMobile ? '18px' : '20px' }}>Ruta de Hoy</h3>
                    </div>

                    <div style={{ 
                        display: 'flex', 
                        flexDirection: isMobile ? 'column' : 'row',
                        gap: '10px', 
                        alignItems: isMobile ? 'stretch' : 'center' 
                    }}>
                        <select
                            className="prod-modern-input"
                            style={{ 
                                height: '42px', 
                                padding: '0 15px', 
                                minWidth: isMobile ? '100%' : '200px', 
                                margin: 0, 
                                background: 'rgba(255,255,255,0.02)',
                                fontSize: '14px'
                            }}
                            value={selectedChofer}
                            onChange={(e) => setSelectedChofer(e.target.value)}
                        >
                            <option value="">Seleccionar Chofer...</option>
                            {empleados.filter(e => e.cargo === 'Chofer' && e.active !== false).map(e => (
                                <option key={e.id} value={e.id}>{e.nombre}</option>
                            ))}
                        </select>
                        <button
                            className="btn-premium-grad"
                            onClick={() => setShowClientesModal(true)}
                            style={{
                                padding: '0 20px',
                                fontSize: '14px',
                                fontWeight: '600',
                                borderRadius: '10px',
                                height: '42px',
                                margin: 0,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                width: isMobile ? '100%' : 'auto',
                                whiteSpace: 'nowrap'
                            }}
                        >
                            <span>Añadir Cliente</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Ruta Content (Responsive Layout) */}
            <div className="ruta-container animate__animated animate__fadeInUp" style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
                gap: isMobile ? '15px' : '25px',
                alignItems: 'start'
            }}>
                <div className="ruta-list" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    {rutaDia.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '60px', background: 'rgba(255,255,255,0.02)', borderRadius: '16px', border: '1px dashed rgba(255,255,255,0.1)' }}>
                            <i className="bi bi-geo-alt" style={{ fontSize: '40px', color: 'var(--primary)', opacity: 0.5 }}></i>
                            <p style={{ color: 'var(--text-muted)', marginTop: '15px', fontSize: '16px' }}>La ruta está vacía</p>
                        </div>
                    ) : (
                        rutaDia.map(item => (
                            <div key={item.id} className="produccion-glass-card client-card" style={{ padding: '20px', cursor: 'pointer', borderLeft: item.id === selectedItem?.id ? '4px solid var(--primary)' : '4px solid transparent' }} onClick={() => handleCardClick(item)}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div className="client-info-container">
                                        <div className="client-name" style={{ fontWeight: '700', fontSize: isMobile ? '16px' : '17px', color: 'white' }}>{item.nombre}</div>
                                        <div className="client-address" style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                                            <i className="bi bi-geo-alt-fill" style={{ color: 'var(--primary)' }}></i> {item.direccion || 'Sin dirección'}
                                        </div>
                                        <div style={{ fontSize: '13px', background: 'rgba(0,193,182,0.1)', color: 'var(--primary)', fontWeight: 'bold', padding: '3px 8px', borderRadius: '6px', display: 'inline-block', marginTop: '8px' }}>
                                            {formatCurrency(item.precio)}
                                        </div>
                                    </div>
                                    <div className="card-actions-container" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div onClick={(e) => e.stopPropagation()}>
                                            <input
                                                type="number"
                                                className="prod-modern-input"
                                                style={{ width: '60px', padding: '6px 0', textAlign: 'center', height: '36px' }}
                                                value={item.cantidad === 0 ? '' : (item.cantidad || '')}
                                                onChange={(e) => handleUpdateQty(item.id, e.target.value)}
                                                onFocus={(e) => (item.cantidad === 0 || item.cantidad === '0') && handleUpdateQty(item.id, '')}
                                                placeholder="0"
                                            />
                                        </div>
                                        <button className="btn-action-glass" style={{ width: '32px', height: '32px', padding: 0, justifyContent: 'center', color: '#ff4757', background: 'rgba(255, 71, 87, 0.1)' }} onClick={(e) => handleRemoveFromRuta(e, item.id)}>
                                            <i className="bi bi-trash-fill"></i>
                                        </button>
                                    </div>
                                </div>
                                <div style={{ marginTop: '15px', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '15px' }}>
                                    <button className="btn-premium-grad full-width" style={{ margin: 0 }} onClick={(e) => handleEntregar(e, item)}>
                                        <i className="bi bi-check-lg desktop-hide" style={{ marginRight: '8px' }}></i>
                                        <span className="desktop-hide">Entregar Ahora</span>
                                        <span className="mobile-hide">Vender</span>
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
<div className="ruta-map shadow-lg" style={{ 
                    borderRadius: '16px', 
                    border: '1px solid var(--border)', 
                    display: 'flex', 
                    flexDirection: 'column',
                    height: isMobile ? '300px' : '600px',
                    position: isMobile ? 'static' : 'sticky',
                    top: '20px'
                }}>
                    <div className="map-interaction-wrapper" style={{ flex: 1, position: 'relative' }}>
                        {!mapActive && (
                            <div className="map-interaction-overlay" onClick={() => setMapActive(true)}>
                                <i className="bi bi-hand-index-thumb"></i>
                                <span>Tocar para interactuar con el mapa</span>
                            </div>
                        )}
                        <MapContainer
                            center={mapCenter}
                            zoom={mapZoom}
                            style={{ height: '100%', width: '100%' }}
                            dragging={mapActive}
                            scrollWheelZoom={mapActive}
                            touchZoom={mapActive}
                        >
                            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                            {rutaDia.filter(item => item.lat && item.lng).map(item => (
                                <Marker key={item.id} position={[item.lat, item.lng]}>
                                    <Popup>
                                        <div style={{ padding: '5px' }}>
                                            <strong style={{ fontSize: '14px' }}>{item.nombre}</strong><br />
                                            <span style={{ fontSize: '12px', color: '#555' }}>{item.direccion}</span><br />
                                            <button
                                                className="btn-sm btn-primary mt-2"
                                                style={{ padding: '4px 8px', fontSize: '11px' }}
                                                onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}`, '_blank')}
                                            >
                                                Google Maps
                                            </button>
                                        </div>
                                    </Popup>
                                </Marker>
                            ))}
                            <ChangeView center={mapCenter} zoom={mapZoom} />
                        </MapContainer>
                    </div>
                    <div style={{ padding: '15px', background: 'var(--bg-card)', borderTop: '1px solid var(--border)' }}>
                        <button
                            className="btn btn-primary full-width"
                            style={{ background: '#4285F4', border: 'none', height: '48px', fontWeight: 'bold' }}
                            onClick={() => openInGoogleMaps()}
                            disabled={!selectedItem?.lat}
                        >
                            <i className="bi bi-google"></i> Google Maps {selectedItem?.nombre ? `para ${selectedItem.nombre}` : ''}
                        </button>
                    </div>
                </div>
            </div>

            {/* Clientes Modal */}
            {showClientesModal && (
                <div className="premium-modal-overlay" onClick={(e) => e.target.className === 'premium-modal-overlay' && setShowClientesModal(false)}>
                    <div className="premium-modal-content" style={{ 
                        maxWidth: '500px', 
                        padding: isMobile ? '20px' : '30px',
                        width: isMobile ? '95%' : '80%'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '15px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div className="glow-icon-box glow-blue" style={{ width: '36px', height: '36px', fontSize: '18px' }}>
                                    <i className="bi bi-person-plus"></i>
                                </div>
                                <h3 className="premium-title" style={{ margin: 0, fontSize: '18px' }}>Añadir a la Ruta</h3>
                            </div>
                            <button onClick={() => setShowClientesModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '20px', cursor: 'pointer' }}><i className="bi bi-x-lg"></i></button>
                        </div>

                        <div className="input-with-icon" style={{ marginBottom: '15px' }}>
                            <i className="bi bi-search"></i>
                            <input
                                type="text"
                                className="prod-modern-input"
                                placeholder="Buscar cliente..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                autoFocus
                                style={{ paddingLeft: '40px', height: '42px' }}
                            />
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '400px', overflowY: 'auto', paddingRight: '5px' }}>
                            {filtrados.length > 0 ? filtrados.map(c => {
                                const yaEnRuta = rutaDia.some(r => r.clienteId === c.id);
                                return (
                                    <div key={c.id} style={{ 
                                        display: 'flex', 
                                        justifyContent: 'space-between', 
                                        alignItems: 'center', 
                                        padding: '12px', 
                                        background: 'rgba(255,255,255,0.02)', 
                                        borderRadius: '10px', 
                                        border: '1px solid rgba(255,255,255,0.05)',
                                        opacity: yaEnRuta ? 0.6 : 1
                                    }}>
                                        <div style={{ overflow: 'hidden' }}>
                                            <div style={{ fontWeight: '600', fontSize: '14px', color: 'white', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.nombre}</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.direccion || 'Sin dirección'}</div>
                                        </div>
                                        <button 
                                            className="btn-action-glass" 
                                            style={{ width: '32px', height: '32px', padding: 0, justifyContent: 'center', color: yaEnRuta ? 'var(--text-muted)' : 'var(--primary)' }} 
                                            onClick={() => !yaEnRuta && handleAddToRuta(c)}
                                            disabled={yaEnRuta}
                                        >
                                            <i className={yaEnRuta ? "bi bi-check-lg" : "bi bi-plus-lg"}></i>
                                        </button>
                                    </div>
                                );
                            }) : (
                                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>No se encontraron clientes</div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Ruta;
