import React, { useState, useMemo } from 'react';
import { useData } from '../context/DataContext';
import { Doughnut, Line } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Filler
} from 'chart.js';
import { formatCurrency } from '../utils/formatters';
import Swal from 'sweetalert2';

// Register ChartJS modules
ChartJS.register(
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Filler
);

const Reportes = () => {
    const { ventas, clientes, asistencia, toggleAsistenciaManual, loadingData } = useData();
    const [filterType, setFilterType] = useState('hoy'); // hoy, ayer, semana, mes, custom
    const [dateRange, setDateRange] = useState({
        start: new Date().toISOString().split('T')[0],
        end: new Date().toISOString().split('T')[0]
    });
    const [calendarDate, setCalendarDate] = useState(new Date());

    // 1. Data Filtering Logic
    const filteredData = useMemo(() => {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const todayTs = today.getTime();
        
        // Yesterday
        const yesterdayStart = todayTs - (24 * 60 * 60 * 1000);
        
        // This Week (Starting Monday)
        const dayOfWeek = now.getDay(); 
        const diffToMonday = (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
        const startOfWeek = new Date(todayTs - (diffToMonday * 24 * 60 * 60 * 1000)).getTime();
        
        // This Month
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

        return ventas.filter(v => {
            const ts = v.timestamp || 0;
            switch (filterType) {
                case 'hoy': return ts >= todayTs;
                case 'ayer': return ts >= yesterdayStart && ts < todayTs;
                case 'semana': return ts >= startOfWeek;
                case 'mes': return ts >= startOfMonth;
                case 'custom':
                    if (!dateRange.start || !dateRange.end) return true;
                    // Force local time parsing
                    const s = new Date(dateRange.start + 'T00:00:00').getTime();
                    const e = new Date(dateRange.end + 'T23:59:59').getTime();
                    return ts >= s && ts <= e;
                default: return true;
            }
        });
    }, [ventas, filterType, dateRange]);

    // 2. Statistics Calculation
    const stats = useMemo(() => {
        const aggr = {
            ingresos: 0,
            gastos: 0,
            neto: 0,
            porCobrar: 0, // Nuevo: Dinero pendiente de clientes
            cobrado: 0,   // Nuevo: Dinero real que entró
            botellones: 0,
            porCanal: { 
                'Planta': { total: 0, qty: 0 }, 
                'Camión': { total: 0, qty: 0 }, 
                'Delivery': { total: 0, qty: 0 }, 
                'Otros': { total: 0, qty: 0 } 
            },
            porHora: {},
            porHoraGastos: {},
            porCategoriaGasto: {}
        };

        // Initialize hourly trend (6 AM to 10 PM)
        for (let i = 6; i <= 22; i++) {
            aggr.porHora[`${i}:00`] = 0;
            aggr.porHoraGastos[`${i}:00`] = 0;
        }

        filteredData.forEach(v => {
            if (v.tipo === 'Gasto' || v.tipo === 'gasto') {
                const amount = Math.abs(Number(v.total) || 0);
                aggr.gastos += amount;
                // Hourly trend
                const hour = new Date(v.timestamp).getHours();
                const key = `${hour}:00`;
                if (aggr.porHoraGastos[key] !== undefined) aggr.porHoraGastos[key] += amount;
            } else {
                const total = Number(v.total) || 0;
                const qty = Number(v.cantidad) || 0;
                const abono = Number(v.abono) || 0;
                const estado = (v.estadoPago || v.estado || 'pagado').toLowerCase().trim();

                // Lógica de Cobro Real vs Deuda
                if (estado === 'pagado') {
                    aggr.cobrado += total;
                } else {
                    aggr.cobrado += abono;
                    aggr.porCobrar += (total - abono);
                }

                aggr.ingresos += total; // Mantenemos ingresos como ventas totales
                aggr.botellones += qty;

                // Channel breakdown (robust mapping)
                const sType = (v.subtipo || "").toLowerCase();
                const concept = (v.concepto || "").toLowerCase();
                let canal = "Otros";

                if (sType === "camion" || concept.includes("camion") || concept.includes("camión")) {
                    canal = "Camión";
                } else if (sType === "local" || concept.includes("local") || sType === "planta" || concept.includes("planta")) {
                    canal = "Planta";
                } else if (sType === "delivery" || concept.includes("delivery")) {
                    canal = "Delivery";
                }

                aggr.porCanal[canal].total += total;
                aggr.porCanal[canal].qty += qty;

                // Hourly trend (usamos total vendido para tendencia)
                const hour = new Date(v.timestamp).getHours();
                const key = `${hour}:00`;
                if (aggr.porHora[key] !== undefined) aggr.porHora[key] += total;
            }
        });

        aggr.neto = aggr.cobrado - aggr.gastos; // Ganancia Neta Real
        aggr.ticketPromedio = aggr.botellones > 0 ? aggr.ingresos / aggr.botellones : 0;
        return aggr;
    }, [filteredData]);

    const attendanceData = useMemo(() => {
        const attendance = {};

        // 1. Automatic data from ALL sales (not just filtered)
        ventas.forEach(v => {
            if (v.tipo?.toLowerCase() === 'venta') {
                const dateKey = new Date(v.timestamp).toDateString();
                if (!attendance[dateKey]) attendance[dateKey] = { truck: false, delivery: false, planta: false };

                const sType = (v.subtipo || '').toLowerCase();
                const concept = (v.concept || v.concepto || '').toLowerCase();

                if (sType === 'camion' || concept.includes('camion') || concept.includes('camión')) {
                    attendance[dateKey].truck = true;
                }
                if (sType === 'delivery' || concept.includes('delivery')) {
                    attendance[dateKey].delivery = true;
                }
                // Automatic Planta (Blue dot) if local, planta or otros
                if (sType === 'local' || sType === 'otros' || concept.includes('local') || concept.includes('planta') || concept.includes('otros') || v.detalles?.toLowerCase().includes('ayudante') || v.detalle?.toLowerCase().includes('ayudante')) {
                    attendance[dateKey].planta = true;
                }
            }
        });

        // 2. Manual data from Firestore (Manual overrides/additions)
        asistencia.forEach(a => {
            const role = (a.role === 'assistant' || a.role === 'local') ? 'planta' : a.role;
            if (!attendance[a.dateKey]) attendance[a.dateKey] = { truck: false, delivery: false, planta: false };
            attendance[a.dateKey][role] = true;
        });

        return attendance;
    }, [ventas, asistencia]);

    // 3. Top Clients Calculation
    const topClients = useMemo(() => {
        const clientStats = {};
        filteredData.filter(v => v.tipo !== 'Gasto' && v.clienteId).forEach(v => {
            if (!clientStats[v.clienteId]) {
                const clientObj = clientes.find(c => c.id === v.clienteId);
                clientStats[v.clienteId] = {
                    nombre: clientObj ? clientObj.nombre : 'Cliente Desconocido',
                    total: 0,
                    cantidad: 0
                };
            }
            clientStats[v.clienteId].total += (Number(v.total) || 0);
            clientStats[v.clienteId].cantidad += (Number(v.cantidad) || 0);
        });

        return Object.values(clientStats)
            .sort((a, b) => b.total - a.total)
            .slice(0, 10);
    }, [filteredData, clientes]);

    // 4. Chart Data Configurations
    const trendData = {
        labels: Object.keys(stats.porHora),
        datasets: [{
            label: 'Ventas (RD$)',
            data: Object.values(stats.porHora),
            borderColor: '#00c1b6',
            backgroundColor: 'rgba(0, 193, 182, 0.1)',
            fill: true,
            tension: 0.4,
            pointRadius: 4,
            pointBackgroundColor: '#00c1b6'
        }]
    };

    const expenseTrendData = {
        labels: Object.keys(stats.porHoraGastos),
        datasets: [{
            label: 'Gastos (RD$)',
            data: Object.values(stats.porHoraGastos),
            borderColor: '#ff4757',
            backgroundColor: 'rgba(255, 71, 87, 0.1)',
            fill: true,
            tension: 0.4,
            pointRadius: 4,
            pointBackgroundColor: '#ff4757'
        }]
    };

    const channelData = {
        labels: Object.keys(stats.porCanal),
        datasets: [{
            data: Object.values(stats.porCanal).map(c => c.total),
            backgroundColor: ['#00c1b6', '#ff9f43', '#00d2d3', '#aab3c6'],
            borderWidth: 0,
            hoverOffset: 15
        }]
    };

    const expenseData = {
        labels: Object.keys(stats.porCategoriaGasto),
        datasets: [{
            data: Object.values(stats.porCategoriaGasto),
            backgroundColor: ['#ff4757', '#ffa502', '#2ed573', '#1e90ff', '#ced6e0'],
            borderWidth: 0
        }]
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'bottom',
                labels: { color: '#ecf0f1', padding: 15, font: { size: 10, weight: '600' } }
            },
            tooltip: {
                backgroundColor: '#0e2036',
                titleColor: '#00c1b6',
                bodyColor: '#fff',
                borderColor: 'rgba(255,255,255,0.1)',
                borderWidth: 1,
                padding: 12,
                displayColors: true
            }
        },
        scales: {
            y: { 
                grid: { color: 'rgba(255,255,255,0.06)' }, 
                ticks: { color: '#aab3c6', font: { size: 10 } } 
            },
            x: { 
                grid: { display: false }, 
                ticks: { color: '#aab3c6', font: { size: 10 } } 
            }
        }
    };

    const renderAttendanceCalendar = () => {
        const year = calendarDate.getFullYear();
        const month = calendarDate.getMonth();
        const today = new Date();

        // Days calculation
        const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 (Sun) to 6 (Sat)
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);
        const emptyDays = Array.from({ length: firstDayOfMonth }, (_, i) => i);

        const handlePrevMonth = () => {
            setCalendarDate(new Date(year, month - 1, 1));
        };

        const handleNextMonth = () => {
            setCalendarDate(new Date(year, month + 1, 1));
        };

        const handleDayClick = async (day) => {
            const date = new Date(year, month, day);
            const dateKey = date.toDateString();
            const data = attendanceData[dateKey] || {};

            await Swal.fire({
                title: `Asistencia - ${day} de ${calendarDate.toLocaleString('default', { month: 'long' })}`,
                html: `
                    <div class="swal-attendance-options">
                        <p class="text-muted">Marcar/Desmarcar asistencia manual para el día seleccionado.</p>
                        <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 20px;">
                            <button id="toggle-truck" class="btn ${data.truck ? 'btn-success' : 'btn-outline-secondary'}">
                                <i class="bi bi-truck"></i> Camión ${data.truck ? '(Marcado)' : ''}
                            </button>
                            <button id="toggle-delivery" class="btn ${data.delivery ? 'btn-warning' : 'btn-outline-secondary'}">
                                <i class="bi bi-bicycle"></i> Delivery ${data.delivery ? '(Marcado)' : ''}
                            </button>
                            <button id="toggle-planta" class="btn ${data.planta ? 'btn-primary' : 'btn-outline-secondary'}">
                                <i class="bi bi-building"></i> Planta ${data.planta ? '(Marcado)' : ''}
                            </button>
                        </div>
                    </div>
                `,
                showConfirmButton: false,
                showCloseButton: true,
                didOpen: () => {
                    const content = Swal.getHtmlContainer();
                    content.querySelector('#toggle-truck').onclick = () => { toggleAsistenciaManual(dateKey, 'truck'); Swal.close(); };
                    content.querySelector('#toggle-delivery').onclick = () => { toggleAsistenciaManual(dateKey, 'delivery'); Swal.close(); };
                    content.querySelector('#toggle-planta').onclick = () => { toggleAsistenciaManual(dateKey, 'planta'); Swal.close(); };
                }
            });
        };

        return (
            <div className="attendance-section" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                    <h4 style={{ fontSize: '15px', margin: 0 }}>
                        <i className="bi bi-calendar-check text-success me-2"></i> Asistencia
                    </h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <button onClick={handlePrevMonth} className="btn-action-glass" style={{ width: '30px', height: '30px', padding: 0, borderRadius: '8px' }}>
                            <i className="bi bi-chevron-left"></i>
                        </button>
                        <span style={{ fontSize: '13px', fontWeight: '600', color: 'white', minWidth: '100px', textAlign: 'center', textTransform: 'capitalize' }}>
                            {calendarDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                        </span>
                        <button onClick={handleNextMonth} className="btn-action-glass" style={{ width: '30px', height: '30px', padding: 0, borderRadius: '8px' }}>
                            <i className="bi bi-chevron-right"></i>
                        </button>
                    </div>
                </div>

                <div className="attendance-calendar">
                    {/* Header days */}
                    {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((d, idx) => (
                        <div key={`${d}-${idx}`} style={{ textAlign: 'center', fontSize: '13px', fontWeight: 'bold', color: 'var(--text-muted)', paddingBottom: '8px' }}>{d}</div>
                    ))}

                    {/* Empty days for alignment */}
                    {emptyDays.map(i => (
                        <div key={`empty-${i}`} className="calendar-day empty"></div>
                    ))}

                    {/* Active days */}
                    {monthDays.map(day => {
                        const date = new Date(year, month, day);
                        const dateKey = date.toDateString();
                        const data = attendanceData[dateKey] || {};
                        const isToday = today.getDate() === day && today.getMonth() === month && today.getFullYear() === year;
                        const isSunday = date.getDay() === 0;

                        return (
                            <div key={day}
                                className={`calendar-day ${isToday ? 'active' : ''} ${isSunday ? 'sunday' : ''}`}
                                onClick={() => handleDayClick(day)}
                            >
                                <span className="day-number">{day}</span>
                                <div className="dot-indicator">
                                    {data.truck && <div className="dot truck" title="Camión"></div>}
                                    {data.delivery && <div className="dot delivery" title="Delivery"></div>}
                                    {data.planta && <div className="dot planta" title="Planta"></div>}
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="attendance-legend" style={{ marginTop: 'auto', paddingTop: '15px' }}>
                    <div className="legend-item"><div className="dot truck"></div> Camión</div>
                    <div className="legend-item"><div className="dot delivery"></div> Del.</div>
                    <div className="legend-item"><div className="dot planta"></div> Planta</div>
                </div>
            </div>
        );
    };

    const handleExportPDF = () => {
        window.print();
    };

    const handleExportCSV = () => {
        if (filteredData.length === 0) {
            Swal.fire('Aviso', 'No hay datos para exportar', 'warning');
            return;
        }

        const headers = ['Fecha', 'Tipo', 'Subtipo', 'Concepto', 'Cantidad', 'Total', 'Detalle'];
        const formatCSVField = (field) => {
            if (field === null || field === undefined) return '""';
            const str = String(field);
            return `"${str.replace(/"/g, '""').replace(/\n/g, ' ')}"`;
        };

        const rows = filteredData.map(v => [
            new Date(v.timestamp).toLocaleString(),
            v.tipo || 'Venta',
            v.subtipo || '-',
            v.concepto || '-',
            v.cantidad || 0,
            v.total || 0,
            v.detalle || v.detalles || ''
        ].map(formatCSVField));

        let csvContent = "data:text/csv;charset=utf-8,"
            + headers.map(formatCSVField).join(",") + "\n"
            + rows.map(e => e.join(",")).join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `reporte_${filterType}_${new Date().toLocaleDateString()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    if (loadingData) return <div className="p-4">Cargando datos...</div>;

    return (
        <div id="view-reportes" className="view active animate__animated animate__fadeIn" style={{ maxWidth: '1400px', margin: '0 auto' }}>
            <div className="produccion-glass-card dashboard-welcome-card header-card-compact">
                <div className="card-header-premium reports-header-mobile">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div className="glow-icon-box glow-blue" style={{ width: '45px', height: '45px', fontSize: '22px' }}>
                            <i className="bi bi-file-earmark-bar-graph"></i>
                        </div>
                        <h3 className="premium-title" style={{ margin: 0 }}>Reportes Estándar</h3>
                    </div>
                    <div className="reports-header-controls" style={{ display: 'flex', gap: '15px' }}>
                        <button className="btn-premium-grad btn-export-mobile border-0" onClick={handleExportPDF} style={{ margin: 0, padding: '10px 20px', fontSize: '14px', width: 'auto', background: 'linear-gradient(135deg, #ff4757, #ff6b81)', boxShadow: '0 4px 15px rgba(255, 71, 87, 0.3)' }}>
                            <i className="bi bi-file-earmark-pdf"></i> <span className="mobile-hide" style={{ marginLeft: '6px' }}>PDF</span>
                        </button>
                        <button className="btn-premium-grad btn-export-mobile border-0" onClick={handleExportCSV} style={{ margin: 0, padding: '10px 20px', fontSize: '14px', width: 'auto', background: 'linear-gradient(135deg, #10ac84, #1dd1a1)', boxShadow: '0 4px 15px rgba(29, 209, 161, 0.3)' }}>
                            <i className="bi bi-file-earmark-spreadsheet"></i> <span className="mobile-hide" style={{ marginLeft: '6px' }}>Excel/CSV</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="produccion-glass-card" style={{ marginBottom: '15px', padding: '15px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
                    <div className="filter-pills-wrapper">
                        <div className="filter-pills" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                            {[
                                { id: 'hoy', label: 'Hoy' },
                                { id: 'ayer', label: 'Ayer' },
                                { id: 'semana', label: 'Esta Semana' },
                                { id: 'mes', label: 'Este Mes' },
                                { id: 'custom', label: 'Personalizado' }
                            ].map(item => (
                                <button
                                    key={item.id}
                                    className={`pill-btn ${filterType === item.id ? 'active' : ''}`}
                                    onClick={() => setFilterType(item.id)}
                                    style={{
                                        padding: '8px 16px',
                                        borderRadius: '12px',
                                        border: 'none',
                                        background: filterType === item.id ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
                                        color: filterType === item.id ? 'white' : 'var(--text-muted)',
                                        fontWeight: '600',
                                        cursor: 'pointer',
                                        transition: 'all 0.3s ease'
                                    }}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {filterType === 'custom' && (
                        <div className="reports-custom-date">
                            <input
                                type="date"
                                value={dateRange.start}
                                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                                className="prod-modern-input"
                            />
                            <span className="date-separator">a</span>
                            <input
                                type="date"
                                value={dateRange.end}
                                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                                className="prod-modern-input"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Main Stats Grid */}
            <div className="reports-stats-grid">
                <div className="produccion-glass-card stat-card stat-success">
                    <div className="glow-icon-box"><i className="bi bi-cash-stack"></i></div>
                    <div className="stat-details">
                        <span className="label">Ingresos Totales</span>
                        <div className="value">{formatCurrency(stats.ingresos)}</div>
                        <div style={{ fontSize: '11px', color: '#2ecc71', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <i className="bi bi-arrow-up-right"></i> Periodo Actual
                        </div>
                    </div>
                </div>

                <div className="produccion-glass-card stat-card stat-danger">
                    <div className="glow-icon-box"><i className="bi bi-wallet2"></i></div>
                    <div className="stat-details">
                        <span className="label">Gastos Totales</span>
                        <div className="value">{formatCurrency(stats.gastos)}</div>
                        <div style={{ fontSize: '11px', color: '#ff4757', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <i className="bi bi-arrow-down-right"></i> Controlado
                        </div>
                    </div>
                </div>

                <div className="produccion-glass-card stat-card stat-primary">
                    <div className="glow-icon-box"><i className="bi bi-graph-up-arrow"></i></div>
                    <div className="stat-details">
                        <span className="label">Ganancia Neta (Caja)</span>
                        <div className="value">{formatCurrency(stats.neto)}</div>
                        <div style={{ fontSize: '11px', color: '#ffa502', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <i className="bi bi-exclamation-circle-fill"></i> Pendiente: {formatCurrency(stats.porCobrar)}
                        </div>
                    </div>
                </div>

                <div className="produccion-glass-card stat-card stat-info">
                    <div className="glow-icon-box"><i className="bi bi-droplet-fill"></i></div>
                    <div className="stat-details">
                        <span className="label">Botellones</span>
                        <div className="value">{stats.botellones}</div>
                        {stats.ticketPromedio > 0 && (
                            <div style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: 'bold' }}>
                                <i className="bi bi-tag-fill"></i> Prom: {formatCurrency(stats.ticketPromedio)}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Charts Section - Row 1 */}
            <div className="reports-charts-grid">
                <div className="produccion-glass-card chart-container-premium">
                    <div className="card-header-premium" style={{ marginBottom: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box glow-blue" style={{ width: '40px', height: '40px', fontSize: '18px' }}>
                                <i className="bi bi-graph-up"></i>
                            </div>
                            <h4 className="premium-title" style={{ margin: 0, fontSize: '18px' }}>Tendencia de Ventas</h4>
                        </div>
                    </div>
                    <div style={{ flex: 1, position: 'relative' }}>
                        <Line data={trendData} options={chartOptions} />
                    </div>
                </div>
                <div className="produccion-glass-card chart-container-premium">
                    <div className="card-header-premium" style={{ marginBottom: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box glow-red" style={{ width: '40px', height: '40px', fontSize: '18px' }}>
                                <i className="bi bi-graph-down"></i>
                            </div>
                            <h4 className="premium-title" style={{ margin: 0, fontSize: '18px' }}>Tendencia de Gastos</h4>
                        </div>
                    </div>
                    <div style={{ flex: 1, position: 'relative' }}>
                        <Line data={expenseTrendData} options={chartOptions} />
                    </div>
                </div>
            </div>

            {/* Charts Section - Row 2 */}
            <div className="reports-charts-grid">
                <div className="produccion-glass-card chart-container-premium">
                    <div className="card-header-premium" style={{ marginBottom: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box" style={{ width: '40px', height: '40px', fontSize: '18px', background: 'rgba(255, 71, 87, 0.1)', color: '#ff4757', boxShadow: '0 0 15px rgba(255, 71, 87, 0.2)' }}>
                                <i className="bi bi-pie-chart-fill"></i>
                            </div>
                            <h4 className="premium-title" style={{ margin: 0, fontSize: '18px' }}>Desglose de Gastos</h4>
                        </div>
                    </div>
                    <div style={{ flex: 1, position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '320px' }}>
                        <div style={{ width: '100%', maxWidth: '300px', height: '300px' }}>
                            <Doughnut data={expenseData} options={chartOptions} />
                        </div>
                    </div>
                </div>
                <div className="produccion-glass-card chart-container-premium">
                    <div className="card-header-premium" style={{ marginBottom: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box" style={{ width: '40px', height: '40px', fontSize: '18px', background: 'rgba(0, 210, 211, 0.1)', color: '#00d2d3', boxShadow: '0 0 15px rgba(0, 210, 211, 0.2)' }}>
                                <i className="bi bi-pie-chart"></i>
                            </div>
                            <h4 className="premium-title" style={{ margin: 0, fontSize: '18px' }}>Ventas por Canal</h4>
                        </div>
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {Object.entries(stats.porCanal).sort((a,b) => b[1].total - a[1].total).map(([name, data], i) => (
                            <div key={name} style={{ 
                                display: 'flex', 
                                justifyContent: 'space-between', 
                                alignItems: 'center', 
                                padding: '15px', 
                                background: 'rgba(255,255,255,0.03)', 
                                borderRadius: '14px', 
                                border: '1px solid rgba(255,255,255,0.05)',
                                borderLeft: `4px solid ${['#00c1b6', '#ff9f43', '#00d2d3', '#aab3c6'][i] || '#ccc'}`
                            }}>
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <span style={{ fontWeight: '700', color: 'white', fontSize: '15px' }}>{name}</span>
                                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{data.qty} botellones</span>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontWeight: '800', color: '#00c1b6', fontSize: '17px' }}>{formatCurrency(data.total)}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Attendance Calendar Card */}
            <div className="produccion-glass-card chart-container-premium" style={{ marginBottom: '15px' }}>
                {renderAttendanceCalendar()}
            </div>

            {/* Bottom Grid */}
            <div className="reports-bottom-grid">
                {/* Top Clients */}
                <div className="produccion-glass-card" style={{ padding: '20px' }}>
                    <div className="card-header-premium" style={{ marginBottom: '15px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box" style={{ width: '40px', height: '40px', fontSize: '18px', background: 'rgba(255, 165, 2, 0.1)', color: '#ffa502', boxShadow: '0 0 15px rgba(255, 165, 2, 0.2)' }}>
                                <i className="bi bi-trophy"></i>
                            </div>
                            <h3 className="premium-title" style={{ margin: 0, fontSize: '18px' }}>Mejores Clientes</h3>
                        </div>
                    </div>
                    <div className="table-responsive">
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                    <th style={{ padding: '12px 0', color: 'var(--text-muted)', fontSize: '13px', fontWeight: '600' }}>Cliente</th>
                                    <th style={{ padding: '12px 0', textAlign: 'right', color: 'var(--text-muted)', fontSize: '13px', fontWeight: '600' }}>Can.</th>
                                    <th style={{ padding: '12px 0', textAlign: 'right', color: 'var(--text-muted)', fontSize: '13px', fontWeight: '600' }}>Total ($)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {topClients.length > 0 ? topClients.map((client, idx) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)', transition: 'background 0.2s', cursor: 'default' }}>
                                        <td style={{ padding: '15px 0', fontSize: '14px', color: 'white', fontWeight: '500' }}>{client.nombre}</td>
                                        <td style={{ padding: '15px 0', textAlign: 'right', color: 'var(--text-muted)' }}>{client.cantidad}</td>
                                        <td style={{ padding: '15px 0', textAlign: 'right', fontWeight: 'bold', color: 'var(--primary)' }}>
                                            {formatCurrency(client.total)}
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan="3" style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>Sin datos en este rango</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Recent History Table */}
                <div className="produccion-glass-card" style={{ padding: '20px' }}>
                    <div className="card-header-premium" style={{ marginBottom: '15px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div className="glow-icon-box glow-blue" style={{ width: '40px', height: '40px', fontSize: '18px' }}>
                                <i className="bi bi-clock-history"></i>
                            </div>
                            <h3 className="premium-title" style={{ margin: 0, fontSize: '18px' }}>Historial del Período</h3>
                        </div>
                    </div>
                    <div className="table-responsive" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.05)', position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1 }}>
                                    <th style={{ padding: '12px 0', color: 'var(--text-muted)', fontSize: '13px', fontWeight: '600' }}>Fecha/Hora</th>
                                    <th style={{ padding: '12px 0', color: 'var(--text-muted)', fontSize: '13px', fontWeight: '600' }}>Tipo</th>
                                    <th style={{ padding: '12px 0', color: 'var(--text-muted)', fontSize: '13px', fontWeight: '600' }}>Detalle</th>
                                    <th style={{ padding: '12px 0', textAlign: 'right', color: 'var(--text-muted)', fontSize: '13px', fontWeight: '600' }}>Monto</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredData.length > 0 ? filteredData.slice(0, 50).map((item, idx) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                                        <td style={{ padding: '12px 0', fontSize: '13px' }}>
                                            {new Date(item.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                                        </td>
                                        <td style={{ padding: '12px 0' }}>
                                            <span className={`badge ${item.tipo === 'Gasto' || item.tipo === 'gasto' ? 'bg-danger' : 'bg-success'}`} style={{ padding: '4px 8px', borderRadius: '4px', fontSize: '10px' }}>
                                                {item.tipo}
                                            </span>
                                        </td>
                                        <td style={{ padding: '12px 0', fontSize: '13px' }}>
                                            {(item.categoria || item.modalidad || 'General').replace(/registrado/gi, '').trim()}
                                        </td>
                                        <td style={{ padding: '12px 0', textAlign: 'right', fontWeight: '600', color: item.tipo === 'Gasto' || item.tipo === 'gasto' ? '#ff7675' : '#55efc4' }}>
                                            {item.tipo === 'Gasto' || item.tipo === 'gasto' ? '-' : ''}{formatCurrency(item.total)}
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan="4" style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>Sin actividad registrada</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div >
    );
};

export default Reportes;
