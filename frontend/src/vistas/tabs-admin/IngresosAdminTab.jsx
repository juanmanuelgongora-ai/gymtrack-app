import React from 'react';
import {
    Wallet,
    ArrowUpRight,
    ArrowDownRight,
    Clock,
    Download,
    Filter,
    DollarSign,
    TrendingUp,
    TrendingDown,
    Activity,
    ChevronDown,
    CheckCircle2,
    CreditCard,
    FileText,
    FileSpreadsheet,
    FileBox
} from 'lucide-react';
import { avisar, avisarError, confirmar } from '../../logica/dialogos';

const IngresosAdminTab = () => {
    const [transactions, setTransactions] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [refreshing, setRefreshing] = React.useState(false);
    const [filter, setFilter] = React.useState('Todos');
    const [isDropdownOpen, setIsDropdownOpen] = React.useState(false);
    const [isExportOpen, setIsExportOpen] = React.useState(false);

    // Siempre se traen todas las transacciones reales; el filtro de estado solo afecta a la tabla,
    // así las tarjetas de resumen no cambian al filtrar.
    const fetchTransactions = async (bgRefresh = false) => {
        if (!bgRefresh) setLoading(true);
        else setRefreshing(true);

        try {
            const response = await fetch('/api/admin/transacciones', {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('gymtrack_token')}`,
                    'Accept': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                setTransactions(Array.isArray(data) ? data : []);
            } else {
                const errorText = await response.text();
                console.error('API Error Response:', errorText);
            }
        } catch (error) {
            console.error('Error fetching transactions:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    // "Plan Anual de Juan, por $650.000": para confirmar viendo de qué pago se trata
    const describirPago = (tx) => `${tx.concepto || 'Pago'} de ${tx.name || 'un cliente'}, por $${Number(tx.monto || 0).toLocaleString('es-CO')}.`;

    const aprobarTransaccion = async (tx) => {
        const acepta = await confirmar({
            titulo: '¿Aprobar este pago?',
            texto: `${describirPago(tx)} Se activará la membresía del cliente.`,
            aceptar: 'Aprobar pago',
        });
        if (!acepta) return;

        try {
            const res = await fetch(`/api/transacciones/${tx.id}/aprobar`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('gymtrack_token')}`,
                    'Accept': 'application/json'
                }
            });
            if (res.ok) {
                avisar({ tipo: 'exito', titulo: '¡Pago aprobado!', texto: 'La membresía del cliente ya está activa.' });
                fetchTransactions(true);
            } else {
                const data = await res.json();
                avisarError('No se pudo aprobar el pago', data.message || 'Inténtalo de nuevo.');
            }
        } catch (error) {
            console.error('Error al aprobar transacción:', error);
            avisarError('No se pudo aprobar el pago');
        }
    };

    const rechazarTransaccion = async (tx) => {
        const acepta = await confirmar({
            titulo: '¿Rechazar este pago?',
            texto: `${describirPago(tx)} La membresía del cliente no se renovará.`,
            aceptar: 'Rechazar pago',
            peligro: true,
        });
        if (!acepta) return;

        try {
            const res = await fetch(`/api/transacciones/${tx.id}/rechazar`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('gymtrack_token')}`,
                    'Accept': 'application/json'
                }
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                fetchTransactions(true);
            } else {
                avisarError('No se pudo rechazar el pago', data.message || 'Inténtalo de nuevo.');
            }
        } catch (error) {
            console.error('Error al rechazar transacción:', error);
            avisarError('No se pudo rechazar el pago');
        }
    };

    React.useEffect(() => {
        fetchTransactions();

        // Tiempo real: se refresca en cuanto el microservicio avisa de un pago (Socket.IO).
        // El intervalo queda como respaldo por si ese servicio no está disponible.
        const alAviso = (e) => {
            if (String(e.detail?.tipo || '').startsWith('pago_')) fetchTransactions(true);
        };
        window.addEventListener('gymtrack:aviso', alAviso);
        const interval = setInterval(() => {
            fetchTransactions(true);
        }, 120000);

        return () => {
            clearInterval(interval);
            window.removeEventListener('gymtrack:aviso', alAviso);
        };
    }, []);

    const porEstado = (estado) => transactions.filter(t => (t.estado || '').toLowerCase() === estado);
    const sumar = (lista) => lista.reduce((sum, t) => sum + Number(t.monto || 0), 0);
    const visibles = filter === 'Todos' ? transactions : porEstado(filter.toLowerCase());

    const totalIngresos = transactions
        .filter(t => t.estado.toLowerCase() === 'completado')
        .reduce((sum, t) => sum + parseFloat(t.monto || 0), 0);

    // Comparación real: ingresos completados este mes vs. el mes anterior
    const ingresosDelMes = (offset) => {
        const ref = new Date();
        ref.setDate(1);
        ref.setMonth(ref.getMonth() - offset);
        return transactions
            .filter(t => t.estado.toLowerCase() === 'completado' && t.fecha_iso)
            .filter(t => {
                const d = new Date(t.fecha_iso);
                return d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear();
            })
            .reduce((sum, t) => sum + Number(t.monto || 0), 0);
    };
    const ingresosMesActual = ingresosDelMes(0);
    const ingresosMesAnterior = ingresosDelMes(1);
    const variacionMensual = ingresosMesAnterior > 0
        ? Math.round(((ingresosMesActual - ingresosMesAnterior) / ingresosMesAnterior) * 100)
        : (ingresosMesActual > 0 ? 100 : 0);
    const trendTexto = `${variacionMensual >= 0 ? '+' : ''}${variacionMensual}% vs mes anterior`;
    const completadas = porEstado('completado');
    const pendientes = porEstado('pendiente');
    const rechazadas = porEstado('rechazado');
    const montoPendiente = sumar(pendientes);
    const montoRechazado = sumar(rechazadas);
    const ticketPromedio = completadas.length > 0 ? Math.round(totalIngresos / completadas.length) : 0;
    const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

    // Todas las tarjetas salen de transacciones reales de clientes registrados (no hay egresos registrados en el sistema)
    const financialCards = [
        { label: 'Ingresos', value: `$${totalIngresos.toLocaleString('es-CO')}`, trend: trendTexto, icon: <ArrowUpRight size={20} />, color: '#2ecc71' },
        { label: 'Por validar', value: `$${montoPendiente.toLocaleString('es-CO')}`, trend: plural(pendientes.length, 'pago pendiente', 'pagos pendientes'), icon: <Clock size={20} />, color: '#ff8c42' },
        { label: 'Rechazados', value: `$${montoRechazado.toLocaleString('es-CO')}`, trend: plural(rechazadas.length, 'pago rechazado', 'pagos rechazados'), icon: <ArrowDownRight size={20} />, color: '#ff4d4d' },
        { label: 'Ticket promedio', value: `$${ticketPromedio.toLocaleString('es-CO')}`, trend: plural(completadas.length, 'pago completado', 'pagos completados'), icon: <Wallet size={20} />, color: '#aaa' },
    ];

    // --- Dynamic Distribution Logic ---
    const getDistribution = () => {
        // Categorías según los planes que realmente se venden en la tienda (Mensual, Trimestral, Anual).
        // Antes se buscaba "Premium/Básica/Clases" y casi todo el dinero caía en "Otros".
        const categories = {
            'Plan Mensual': { total: 0, color: '#ffcc33' },
            'Plan Trimestral': { total: 0, color: '#ff8c42' },
            'Plan Anual': { total: 0, color: '#ff4d4d' },
            'Otros': { total: 0, color: '#2ecc71' }
        };

        completadas.forEach(tx => {
            const concepto = (tx.concepto || '').toLowerCase();
            const monto = parseFloat(tx.monto || 0);

            if (concepto.includes('trimestral')) categories['Plan Trimestral'].total += monto;
            else if (concepto.includes('anual') || concepto.includes('premium')) categories['Plan Anual'].total += monto;
            else if (concepto.includes('mensual') || concepto.includes('básica') || concepto.includes('basica') || concepto.includes('basic')) categories['Plan Mensual'].total += monto;
            else categories['Otros'].total += monto;
        });

        return Object.keys(categories).map(key => {
            const catTotal = categories[key].total;
            const perc = totalIngresos > 0 ? (catTotal / totalIngresos) * 100 : 0;
            return {
                label: key,
                value: `$${catTotal.toLocaleString('es-CO')}`,
                perc: `${perc.toFixed(0)}%`,
                color: categories[key].color,
                rawPerc: perc
            };
        });
    };

    const distribution = getDistribution();

    // --- Projection Logic ---
    // Simple heuristic: based on current volume vs a target or simulated growth
    const projectedGrowth = variacionMensual;

    const getStatusStyle = (estado) => {
        switch (estado.toLowerCase()) {
            case 'completado': return { bg: 'rgba(46,204,113,0.1)', color: '#2ecc71' };
            case 'pendiente': return { bg: 'rgba(255,140,66,0.1)', color: '#ff8c42' };
            case 'rechazado': return { bg: 'rgba(255,77,77,0.1)', color: '#ff4d4d' };
            default: return { bg: 'rgba(255,255,255,0.05)', color: '#aaa' };
        }
    };

    const preparePayload = () => {
        // La API ya devuelve name, metodo y fecha formateada (dd/mm/aaaa)
        // Se exporta lo que se ve en la tabla (respeta el filtro de estado)
        const transactionData = visibles.map(tx => ({
            Miembro: tx.name || 'Cliente',
            Concepto: tx.concepto || 'S/C',
            Monto: Number(tx.monto || 0),
            Metodo: tx.metodo || 'N/A',
            Fecha: tx.fecha || 'S/F',
            Estado: tx.estado || 'Desconocido'
        }));

        return JSON.stringify({
            summary: {
                totalIngresos,
                pendiente: montoPendiente,
                pagosPendientes: pendientes.length,
                rechazado: montoRechazado,
                pagosRechazados: rechazadas.length,
                ticketPromedio,
                pagosCompletados: completadas.length,
                filtro: filter
            },
            transactions: transactionData
        });
    };

    const downloadBlob = async (url, filename) => {
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: preparePayload()
            });

            if (!response.ok) throw new Error('Error de servidor en microservicio');

            const blob = await response.blob();
            const downloadUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = downloadUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(downloadUrl);
        } catch (error) {
            console.error('Error exportando reporte:', error);
            avisarError('No se pudo exportar el reporte', 'El servicio de reportes no respondió. Verifica que esté encendido e inténtalo de nuevo.');
        }
    };

    const exportToPDF = () => {
        downloadBlob('/api/reportes/pdf', `GYMTRACK_Reporte_${new Date().toLocaleDateString('es-CO').replace(/\//g, '-')}.pdf`);
    };

    const exportToExcel = () => {
        downloadBlob('/api/reportes/excel', `GYMTRACK_Reporte_${new Date().toLocaleDateString('es-CO').replace(/\//g, '-')}.xlsx`);
    };

    const exportToCSV = () => {
        try {
            if (visibles.length === 0) {
                avisar({ titulo: 'No hay datos para exportar', texto: 'Cambia el filtro de estado para incluir otros pagos.' });
                return;
            }

            const dateStr = new Date().toLocaleDateString('es-CO');
            const headers = ["Miembro", "Concepto", "Monto", "Metodo", "Fecha", "Estado"];
            const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
            const rows = visibles.map(tx => [
                q(tx.name || 'Cliente'),
                q(tx.concepto || 'S/C'),
                Number(tx.monto || 0),
                q(tx.metodo || 'N/A'),
                q(tx.fecha || 'S/F'),
                q(tx.estado || 'Desconocido')
            ]);

            const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
            // BOM para que Excel muestre bien las tildes
            const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `GYMTRACK_Reporte_${dateStr.replace(/\//g, '-')}.csv`);
            link.click();
        } catch (error) {
            console.error('Error generando CSV:', error);
            avisarError('No se pudo crear el archivo CSV', 'Inténtalo de nuevo.');
        }
    };

    return (
        <div className="tab-container" style={{ animation: 'fadeIn 0.5s ease', width: '100%' }}>
            {/* Header Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: 'clamp(20px, 3vw, 40px)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div style={{
                        background: 'rgba(255, 140, 66, 0.1)',
                        padding: '16px',
                        borderRadius: '20px',
                        color: '#ff8c42',
                        border: '1px solid rgba(255, 140, 66, 0.2)'
                    }}>
                        <DollarSign size={28} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div>
                            <h1 style={{ margin: 0, fontSize: 'clamp(20px, 2.4vw, 32px)', fontWeight: '800' }}>Ingresos Financieros</h1>
                            <p style={{ margin: '4px 0 0 0', color: '#888', fontSize: '15px' }}>Resumen de transacciones y estados de cuenta</p>
                        </div>
                        {refreshing && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#2ecc71', fontSize: '12px', fontWeight: 'bold' }}>
                                <Activity size={14} className="spin-animation" style={{ animation: 'spin 1.5s linear infinite' }} />
                                <span>Actualizando...</span>
                            </div>
                        )}
                        <style>
                            {`
                            @keyframes spin {
                                0% { transform: rotate(0deg); }
                                100% { transform: rotate(360deg); }
                            }
                            `}
                        </style>
                    </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                    {/* Export Dropdown */}
                    <div style={{ position: 'relative' }}>
                        <button
                            onClick={() => setIsExportOpen(!isExportOpen)}
                            className="secondary-btn"
                            style={{
                                padding: '12px 24px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                background: 'rgba(255,255,255,0.05)',
                                border: '1px solid rgba(255,255,255,0.1)',
                                color: 'white',
                                borderRadius: '16px',
                                fontWeight: '700'
                            }}
                        >
                            <Download size={20} />
                            Exportar
                        </button>

                        {isExportOpen && (
                            <div className="glass-panel menu-exportar" style={{
                                position: 'absolute',
                                top: 'calc(100% + 8px)',
                                right: 0,
                                minWidth: '200px',
                                background: 'rgba(20, 20, 20, 0.95)',
                                backdropFilter: 'blur(20px)',
                                borderRadius: '16px',
                                border: '1px solid rgba(255,255,255,0.1)',
                                zIndex: 110,
                                overflow: 'hidden',
                                boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
                            }}>
                                {[
                                    { id: 'pdf', label: 'PDF Profesional', icon: <FileText size={18} />, action: exportToPDF, color: '#ff4d4d' },
                                    { id: 'excel', label: 'Excel Pro (XLSX)', icon: <FileSpreadsheet size={18} />, action: exportToExcel, color: '#2ecc71' },
                                    { id: 'csv', label: 'CSV Plano', icon: <FileBox size={18} />, action: exportToCSV, color: '#3b82f6' },
                                ].map(opt => (
                                    <div
                                        key={opt.id}
                                        onClick={() => { opt.action(); setIsExportOpen(false); }}
                                        style={{
                                            padding: '14px 20px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '12px',
                                            color: '#ccc',
                                            fontSize: '14px',
                                            fontWeight: '600',
                                            transition: 'all 0.2s'
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                                            e.currentTarget.style.color = opt.color;
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.background = 'transparent';
                                            e.currentTarget.style.color = '#ccc';
                                        }}
                                    >
                                        <div style={{ color: opt.color }}>{opt.icon}</div>
                                        {opt.label}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div style={{ position: 'relative', minWidth: '190px' }}>
                        <div
                            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                            className="glass-panel"
                            style={{
                                padding: '12px 24px',
                                borderRadius: '16px',
                                border: '1px solid rgba(255,140,66,0.3)',
                                color: '#ff8c42',
                                background: 'rgba(255,255,255,0.08)',
                                fontWeight: '700',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.3s ease',
                                userSelect: 'none'
                            }}
                        >
                            {filter === 'Todos' ? 'Todos los Estados' : filter}
                            <span style={{ marginLeft: '12px', opacity: 0.7, transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.3s' }}>▼</span>
                        </div>

                        {isDropdownOpen && (
                            <div className="glass-panel" style={{
                                position: 'absolute',
                                top: 'calc(100% + 8px)',
                                left: 0,
                                right: 0,
                                background: 'rgba(20, 20, 20, 0.95)',
                                backdropFilter: 'blur(20px)',
                                borderRadius: '16px',
                                border: '1px solid rgba(255,255,255,0.1)',
                                zIndex: 100,
                                overflow: 'hidden',
                                boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
                            }}>
                                {[
                                    { value: 'Todos', label: 'Todos los Estados', color: '#fff' },
                                    { value: 'Completado', label: 'Completado', color: '#2ecc71' },
                                    { value: 'Pendiente', label: 'Pendiente', color: '#ff8c42' },
                                    { value: 'Rechazado', label: 'Rechazado', color: '#ff4d4d' }
                                ].map((opt) => (
                                    <div
                                        key={opt.value}
                                        onClick={() => {
                                            setFilter(opt.value);
                                            setIsDropdownOpen(false);
                                        }}
                                        style={{
                                            padding: '14px 24px',
                                            cursor: 'pointer',
                                            color: opt.color,
                                            fontWeight: '600',
                                            transition: 'background 0.2s',
                                            textAlign: 'center',
                                            borderBottom: '1px solid rgba(255,255,255,0.05)'
                                        }}
                                        onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.05)'}
                                        onMouseLeave={(e) => e.target.style.background = 'transparent'}
                                    >
                                        {opt.label}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Financial Grid */}
            <div className="r-grid-4" style={{ gap: 'clamp(16px, 2.5vw, 32px)', marginBottom: 'clamp(24px, 3.5vw, 48px)' }}>
                {financialCards.map((card, idx) => (
                    <div key={idx} className="glass-panel" style={{ padding: 'clamp(16px, 2.5vw, 32px)', borderRadius: '24px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 20px', marginBottom: '20px' }}>
                            <div style={{ color: card.color, background: `${card.color}15`, padding: '14px', borderRadius: '16px' }}>
                                <DollarSign size={24} />
                            </div>
                            <span style={{ color: '#888', fontSize: '15px', fontWeight: '500' }}>{card.label}</span>
                        </div>
                        <h2 style={{ fontSize: 'clamp(20px, 2.6vw, 36px)', margin: '0 0 12px 0', fontWeight: '800' }}>{card.value}</h2>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: card.color, fontSize: '14px', fontWeight: '700' }}>
                            {card.icon} {card.trend}
                        </div>
                    </div>
                ))}
            </div>

            <div className="r-split" style={{ '--cols': '1.2fr 1fr', gap: 'clamp(16px, 2.5vw, 32px)', marginBottom: 'clamp(24px, 3.5vw, 48px)' }}>
                {/* Distribution Chart */}
                <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', borderRadius: '24px' }}>
                    <h3 style={{ margin: '0 0 32px 0', fontSize: '22px', fontWeight: '700' }}>Distribución de Ingresos</h3>
                    <div className="r-apilar" style={{ display: 'flex', alignItems: 'center', gap: 'clamp(24px, 4vw, 60px)' }}>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
                            {distribution.map((cat, i) => (
                                <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', border: `2.5px solid ${cat.color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '800', color: cat.color }}>
                                            {cat.perc}
                                        </div>
                                        <div>
                                            <p style={{ margin: 0, fontSize: '15px', fontWeight: '700' }}>{cat.label}</p>
                                            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#666' }}>{cat.value}</p>
                                        </div>
                                    </div>
                                    <span style={{ color: '#888', fontSize: '13px', fontWeight: '700' }}>{cat.perc}</span>
                                </div>
                            ))}
                        </div>
                        <div style={{ position: 'relative', width: 'clamp(180px, 17vw, 240px)', aspectRatio: '1', flexShrink: 0, margin: '0 auto' }}>
                            <svg viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)', width: '100%', height: '100%', filter: 'drop-shadow(0 0 10px rgba(0,0,0,0.5))' }}>
                                <circle cx="50" cy="50" r="40" fill="transparent" stroke="rgba(255,255,255,0.05)" strokeWidth="15" />
                                {/* Un segmento por categoría (antes solo se pintaba "Premium", que casi siempre era 0%) */}
                                {(() => {
                                    const C = 251.2;
                                    let acumulado = 0;
                                    return distribution.filter(d => d.rawPerc > 0).map((d, i) => {
                                        const largo = (C * d.rawPerc) / 100;
                                        const seg = (
                                            <circle
                                                key={i}
                                                cx="50" cy="50" r="40" fill="transparent" stroke={d.color} strokeWidth="15"
                                                strokeDasharray={`${largo} ${C - largo}`}
                                                strokeDashoffset={-acumulado}
                                            />
                                        );
                                        acumulado += largo;
                                        return seg;
                                    });
                                })()}
                            </svg>
                            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' }}>
                                <p style={{ fontSize: '12px', color: '#888', margin: 0, textTransform: 'uppercase', letterSpacing: '1px' }}>Total</p>
                                <p style={{ fontSize: '24px', fontWeight: '900', margin: '4px 0 0 0' }}>${totalIngresos.toLocaleString('es-CO')}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', borderRadius: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,140,66,0.1)', border: '1px solid rgba(255,140,66,0.2)', overflow: 'hidden', position: 'relative' }}>
                    <div style={{ position: 'relative', textAlign: 'center', zIndex: 1 }}>
                        <h2 style={{ fontSize: 'clamp(40px, 6vw, 64px)', margin: 0, fontWeight: '900', color: '#ff8c42' }}>{projectedGrowth >= 0 ? '+' : ''}{projectedGrowth}%</h2>
                        <p style={{ fontSize: '18px', fontWeight: '700', color: '#fff', marginTop: '8px' }}>Variación mensual</p>
                        <p style={{ fontSize: '14px', color: '#aaa', marginTop: '16px', lineHeight: '1.6', maxWidth: '300px' }}>Ingresos completados de este mes comparados con el mes anterior.</p>
                    </div>
                </div>
            </div>

            {/* Transactions Table */}
            <div className="glass-panel" style={{ borderRadius: '24px', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}>
                <div style={{ padding: 'clamp(16px, 2.5vw, 32px)', borderBottom: '1px solid rgba(255,255,255,0.05)', background: 'rgba(255,255,255,0.01)' }}>
                    <h3 style={{ margin: 0, fontSize: '22px', fontWeight: '700' }}>Transacciones Recientes</h3>
                    <p style={{ margin: '6px 0 0 0', fontSize: '14px', color: '#666' }}>{visibles.length} operaciones{filter !== 'Todos' ? ` (${filter.toLowerCase()})` : ''}</p>
                </div>
                <div className="r-tabla">
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                        <tr style={{ background: 'rgba(255,255,255,0.01)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                            <th style={{ padding: '24px', fontSize: '11px', color: '#666', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px' }}>Miembro</th>
                            <th style={{ padding: '24px', fontSize: '11px', color: '#666', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px' }}>Concepto</th>
                            <th style={{ padding: '24px', fontSize: '11px', color: '#666', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px' }}>Monto</th>
                            <th style={{ padding: '24px', fontSize: '11px', color: '#666', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px' }}>Método</th>
                            <th style={{ padding: '24px', fontSize: '11px', color: '#666', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px' }}>Fecha</th>
                            <th style={{ padding: '24px', fontSize: '11px', color: '#666', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px' }}>Estado</th>
                            <th style={{ padding: '24px', fontSize: '11px', color: '#666', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px', textAlign: 'center' }}>Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="7" style={{ padding: 'clamp(22px, 3.6vw, 48px)', textAlign: 'center', color: '#666' }}>Cargando transacciones...</td>
                            </tr>
                        ) : visibles.length === 0 ? (
                            <tr>
                                <td colSpan="7" style={{ padding: 'clamp(22px, 3.6vw, 48px)', textAlign: 'center', color: '#666' }}>No se encontraron transacciones.</td>
                            </tr>
                        ) : (
                            visibles.map((tx) => (
                                <tr key={tx.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'} onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                                    <td style={{ padding: '24px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                            <div style={{
                                                width: '40px',
                                                height: '40px',
                                                background: 'rgba(255,140,66,0.1)',
                                                borderRadius: '12px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '14px',
                                                fontWeight: '700',
                                                color: '#ff8c42'
                                            }}>
                                                {tx.initial}
                                            </div>
                                            <div>
                                                <span style={{ fontSize: '15px', fontWeight: '600' }}>{tx.name}</span>
                                                {tx.email && <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#666' }}>{tx.email}</p>}
                                            </div>
                                        </div>
                                    </td>
                                    <td data-label="Concepto" style={{ padding: '24px', color: '#aaa', fontSize: '14px' }}>{tx.concepto}</td>
                                    <td data-label="Monto" style={{ padding: '24px', fontWeight: '700', color: '#2ecc71', fontSize: '15px' }}>
                                        ${Number(tx.monto || 0).toLocaleString('es-CO')}
                                    </td>
                                    <td data-label="Método" style={{ padding: '24px', color: '#aaa', fontSize: '14px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                            <CreditCard size={16} /> {tx.metodo}
                                        </div>
                                    </td>
                                    <td data-label="Fecha" style={{ padding: '24px', color: '#666', fontSize: '13px' }}>{tx.fecha}</td>
                                    <td data-label="Estado" style={{ padding: '24px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <span style={{
                                                padding: '6px 12px',
                                                borderRadius: '100px',
                                                fontSize: '12px',
                                                fontWeight: '700',
                                                background: getStatusStyle(tx.estado).bg,
                                                color: getStatusStyle(tx.estado).color
                                            }}>
                                                {tx.estado}
                                            </span>
                                        </div>
                                    </td>
                                    <td data-label="Acciones" style={{ padding: '24px', textAlign: 'center' }}>
                                        {tx.estado.toLowerCase() === 'pendiente' && (
                                            <button
                                                onClick={() => aprobarTransaccion(tx)}
                                                style={{
                                                    background: 'rgba(46, 204, 113, 0.1)',
                                                    border: '1px solid #2ecc71',
                                                    color: '#2ecc71',
                                                    borderRadius: '8px',
                                                    padding: '6px 12px',
                                                    fontSize: '12px',
                                                    fontWeight: 'bold',
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    transition: 'all 0.2s'
                                                }}
                                                onMouseEnter={(e) => { e.currentTarget.style.background = '#2ecc71'; e.currentTarget.style.color = '#fff'; }}
                                                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(46, 204, 113, 0.1)'; e.currentTarget.style.color = '#2ecc71'; }}
                                            >
                                                <CheckCircle2 size={14} /> Aprobar
                                            </button>
                                        )}
                                        {tx.estado.toLowerCase() === 'pendiente' && (
                                            <button
                                                onClick={() => rechazarTransaccion(tx)}
                                                style={{ marginLeft: '8px', background: 'rgba(255,77,77,0.1)', color: '#ff4d4d', border: '1px solid rgba(255,77,77,0.3)', padding: '8px 14px', borderRadius: '10px', cursor: 'pointer', fontSize: '12px', fontWeight: '700' }}
                                            >
                                                Rechazar
                                            </button>
                                        )}
                                        {tx.estado.toLowerCase() !== 'pendiente' && (
                                            <span style={{ color: '#666', fontSize: '12px' }}>-</span>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
                </div>
            </div>
        </div>
    );
};

export default IngresosAdminTab;
