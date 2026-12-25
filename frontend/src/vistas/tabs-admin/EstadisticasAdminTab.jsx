import React, { useState, useEffect, useCallback } from 'react';
import { useUser } from '../../logica/UserContext';
import { Users, TrendingUp, DollarSign, Zap, Loader2, ArrowUpRight } from 'lucide-react';

// Fuerza, Cardio, Funcional, Otros
const COLORES_TIPO = ['#ff8c42', '#2ecc71', '#3b82f6', '#a855f7'];
// Píxeles por cada 1% de las barras. Con altura en % no se veían: su contenedor no tiene alto fijo.
const ALTO_BARRA = 1.7;

const EstadisticasAdminTab = () => {
    const { token } = useUser();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    const [error, setError] = useState('');

    // Antes, si la petición fallaba (o no había token) la pestaña se quedaba cargando para siempre.
    const fetchStats = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/admin/estadisticas', {
                headers: {
                    'Authorization': `Bearer ${token || localStorage.getItem('gymtrack_token')}`,
                    'Accept': 'application/json'
                }
            });
            if (res.ok) {
                setData(await res.json());
            } else {
                setError(res.status === 401 ? 'Tu sesión expiró. Vuelve a iniciar sesión.' : 'No se pudieron cargar las estadísticas.');
            }
        } catch (err) {
            console.error('Error fetching admin stats:', err);
            setError('Error de conexión con el servidor.');
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        fetchStats();
    }, [fetchStats]);

    if (!loading && error) {
        return (
            <div className="glass-panel" style={{ padding: 'clamp(22px, 3.6vw, 48px)', borderRadius: '24px', textAlign: 'center', color: '#aaa' }}>
                <p style={{ marginBottom: '16px' }}>{error}</p>
                <button className="secondary-btn" onClick={fetchStats}>Reintentar</button>
            </div>
        );
    }

    if (loading || !data) {
        return (
            <div className="tab-container flex-center" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ textAlign: 'center' }}>
                    <Loader2 className="animate-spin mb-16" size={48} color="#ff8c42" />
                    <p className="text-secondary glow-text">Cargando Inteligencia de Negocio...</p>
                </div>
            </div>
        );
    }

    const { kpis, charts } = data;
    // Evita dividir entre 0 (NaN en la gráfica) cuando aún no hay clientes registrados
    const maxGrowth = Math.max(1, ...charts.user_growth.map(x => x.count));

    return (
        <div className="tab-container" style={{ animation: 'fadeIn 0.5s ease', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: 'clamp(24px, 3.5vw, 48px)' }}>
                <div>
                    <h1 className="glow-text" style={{ fontSize: 'clamp(1.9rem, 6vw, 3.5rem)', margin: 0 }}>Estadísticas</h1>
                    <p className="text-secondary" style={{ fontSize: '1.1rem', marginTop: '8px' }}>Panel de control y rendimiento global</p>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '8px 20px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.9rem', color: '#888' }}>
                    Actualizado: Hoy, {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
            </div>

            {/* KPI Cards */}
            <div className="r-grid-4" style={{ gap: 'clamp(16px, 2.5vw, 32px)', marginBottom: '40px' }}>
                {[
                    { label: 'Usuarios Activos', value: kpis.active_users, trend: `${Number(kpis.user_trend) >= 0 ? '+' : ''}${kpis.user_trend}% registros vs mes anterior`, icon: <Users size={24} />, color: '#3b82f6' },
                    { label: 'Nuevos Registros', value: kpis.new_registrations, trend: 'Este mes', icon: <TrendingUp size={24} />, color: '#a855f7' },
                    { label: 'Ingresos', value: Number(kpis.income_month) >= 1000000 ? `$${(kpis.income_month / 1000000).toFixed(1)}M` : `$${Number(kpis.income_month || 0).toLocaleString('es-CO')}`, trend: 'Pagos completados este mes', icon: <DollarSign size={24} />, color: '#2ecc71' },
                    // attendance_avg son sesiones por cliente en el mes, no un porcentaje
                    { label: 'Asistencia', value: `${kpis.attendance_avg ?? 0}`, trend: `Sesiones/cliente este mes · ${kpis.total_sessions ?? 0} en total`, icon: <Zap size={24} />, color: '#ff8c42' }
                ].map((kpi, idx) => (
                    <div key={idx} className="glass-panel" style={{ padding: 'clamp(16px, 2.5vw, 32px)', borderRadius: '24px', position: 'relative', overflow: 'hidden' }}>
                        <div style={{ position: 'absolute', top: 0, right: 0, width: '100px', height: '100px', background: `radial-gradient(circle at top right, ${kpi.color}15, transparent 70%)` }}></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                            <div style={{ color: kpi.color, background: `${kpi.color}15`, padding: '12px', borderRadius: '12px' }}>{kpi.icon}</div>
                            <ArrowUpRight size={16} color="#444" />
                        </div>
                        <div>
                            <p style={{ color: '#888', fontSize: '15px', marginBottom: '4px' }}>{kpi.label}</p>
                            <h2 style={{ fontSize: 'clamp(20px, 2.6vw, 36px)', margin: 0, fontWeight: '800', letterSpacing: '-1px' }}>{kpi.value}</h2>
                            <p style={{ color: kpi.color, fontSize: '13px', marginTop: '8px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                {kpi.trend}
                            </p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Charts Grid */}
            <div className="r-split" style={{ '--cols': '1.2fr 0.8fr', gap: 'clamp(16px, 2.5vw, 32px)', marginBottom: '32px' }}>
                {/* Ingresos Mensuales */}
                <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', borderRadius: '24px' }}>
                    <h3 style={{ marginBottom: '8px', fontSize: '22px', fontWeight: '700' }}>Ingresos Mensuales</h3>
                    <p style={{ color: '#888', fontSize: '14px', marginBottom: '40px' }}>Evolución histórica de facturación</p>
                    <div style={{ width: '100%', height: '260px', borderRadius: '12px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', paddingBottom: '24px' }}>
                        {charts.monthly_income.map((d, i) => {
                            const max = Math.max(...charts.monthly_income.map(x => x.amount)) || 1;
                            const h = (d.amount / max) * 100;
                            return (
                                <div key={i} style={{ textAlign: 'center', flex: 1, maxWidth: '60px' }}>
                                    <div style={{ height: `${(h > 0 ? Math.max(6, h) : 2) * ALTO_BARRA}px`, background: 'var(--primary-gradient)', borderRadius: '8px 8px 4px 4px', margin: '0 auto', boxShadow: '0 4px 20px rgba(255,140,66,0.15)', position: 'relative' }}>
                                        <div style={{ position: 'absolute', top: -25, left: '50%', transform: 'translateX(-50%)', fontSize: '10px', color: '#ff8c42', fontWeight: 'bold' }}>
                                            ${(d.amount / 1000).toFixed(0)}k
                                        </div>
                                    </div>
                                    <p style={{ fontSize: '12px', color: '#666', marginTop: '16px', fontWeight: '700' }}>{d.month}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Usuarios Activos Growth */}
                <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', borderRadius: '24px' }}>
                    <h3 style={{ marginBottom: '8px', fontSize: '22px', fontWeight: '700' }}>Crecimiento Miembros</h3>
                    <p style={{ color: '#888', fontSize: '14px', marginBottom: '40px' }}>Base de usuarios acumulada</p>
                    <div style={{ width: '100%', height: '260px', position: 'relative' }}>
                        <svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="none">
                            <defs>
                                <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#2ecc71" stopOpacity="0.3" />
                                    <stop offset="100%" stopColor="#2ecc71" stopOpacity="0" />
                                </linearGradient>
                            </defs>
                            <path
                                d={`M ${charts.user_growth.map((d, i) => `${(i * 400) / 5},${200 - (d.count / maxGrowth) * 180}`).join(' L ')} L 400,200 L 0,200 Z`}
                                fill="url(#lineGrad)"
                            />
                            <path
                                d={`M ${charts.user_growth.map((d, i) => `${(i * 400) / 5},${200 - (d.count / maxGrowth) * 180}`).join(' L ')}`}
                                fill="none"
                                stroke="#2ecc71"
                                strokeWidth="4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </svg>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '16px' }}>
                            {charts.user_growth.map((d, i) => (
                                <span key={i} style={{ fontSize: '10px', color: '#666', fontWeight: '600' }}>{d.month}</span>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            <div className="r-grid-2" style={{ gap: 'clamp(16px, 2.5vw, 32px)' }}>
                {/* Actividad Semanal */}
                <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', borderRadius: '24px' }}>
                    <h3 style={{ marginBottom: '8px', fontSize: '22px', fontWeight: '700' }}>Monitor de Actividad</h3>
                    <p style={{ color: '#888', fontSize: '14px', marginBottom: '40px' }}>Sesiones de entrenamiento completadas</p>
                    <div style={{ width: '100%', height: '240px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around' }}>
                        {charts.weekly_activity.map((d, i) => {
                            const max = Math.max(...charts.weekly_activity.map(x => x.count)) || 1;
                            const h = (d.count / max) * 100;
                            return (
                                <div key={i} style={{ textAlign: 'center', flex: 1 }}>
                                    <div style={{ height: `${(h > 0 ? Math.max(6, h) : 2) * ALTO_BARRA}px`, background: h === 100 ? 'var(--primary-gradient)' : 'rgba(255,255,255,0.05)', borderRadius: '6px', margin: '0 clamp(3px, 0.6vw, 8px)', position: 'relative', transition: 'height 0.3s ease' }}>
                                        {h > 0 && <div style={{ position: 'absolute', top: -20, width: '100%', textAlign: 'center', fontSize: '10px', color: '#fff' }}>{d.count}</div>}
                                    </div>
                                    <p style={{ fontSize: '11px', color: '#666', marginTop: '16px', fontWeight: '600' }}>{d.day}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Distribución de Sesiones */}
                <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', borderRadius: '24px' }}>
                    <h3 style={{ marginBottom: '8px', fontSize: '22px', fontWeight: '700' }}>Distribución de Entrenamiento</h3>
                    <p style={{ color: '#888', fontSize: '14px', marginBottom: '40px' }}>Popularidad por categoría</p>
                    <div className="r-apilar r-centrar" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 'clamp(20px, 2.8vw, 40px)', minHeight: '240px' }}>
                        <div style={{ position: 'relative', width: '200px', height: '200px', flexShrink: 0 }}>
                            <svg width="200" height="200" viewBox="0 0 200 200">
                                <circle cx="100" cy="100" r="70" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="30" />
                                {/* Segmentos proporcionales a las sesiones reales (antes eran 45% y 25% fijos) */}
                                {(() => {
                                    const C = 2 * Math.PI * 70;
                                    const total = charts.types.reduce((a, b) => a + b.value, 0);
                                    if (total === 0) return null;
                                    let acumulado = 0;
                                    return charts.types.filter(t => t.value > 0).map((t) => {
                                        const largo = (t.value / total) * C;
                                        const color = COLORES_TIPO[charts.types.indexOf(t) % COLORES_TIPO.length];
                                        const seg = (
                                            <circle key={t.name} cx="100" cy="100" r="70" fill="none" stroke={color} strokeWidth="30"
                                                strokeDasharray={`${largo} ${C - largo}`} strokeDashoffset={-acumulado}
                                                transform="rotate(-90 100 100)" />
                                        );
                                        acumulado += largo;
                                        return seg;
                                    });
                                })()}
                            </svg>
                            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' }}>
                                <p style={{ fontSize: '28px', fontWeight: '800', margin: 0 }}>{charts.types.reduce((a, b) => a + b.value, 0)}</p>
                                <p style={{ fontSize: '10px', color: '#888', margin: 0 }}>SESIONES</p>
                            </div>
                        </div>
                        <div style={{ flex: '1 1 160px', width: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {charts.types.map((t, i) => (
                                <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: COLORES_TIPO[i % COLORES_TIPO.length] }}></div>
                                        <span style={{ fontSize: '14px', color: '#ccc' }}>{t.name}</span>
                                    </div>
                                    <span style={{ fontSize: '14px', fontWeight: '700' }}>
                                        {t.value}
                                        <span style={{ color: '#666', fontWeight: 400, fontSize: '12px' }}> ({charts.types.reduce((a, b) => a + b.value, 0) > 0 ? Math.round((t.value / charts.types.reduce((a, b) => a + b.value, 0)) * 100) : 0}%)</span>
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EstadisticasAdminTab;
