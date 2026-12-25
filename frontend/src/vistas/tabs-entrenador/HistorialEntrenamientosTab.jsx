import React, { useState, useEffect } from 'react';
import { Activity, Clock, Target, CalendarDays, TrendingUp, CheckCircle2, User, Search } from 'lucide-react';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

// Calcula el resumen semanal de un cliente a partir de sus sesiones reales
const resumenSemanal = (cliente) => {
    const sesiones = cliente?.sesiones || [];
    const hoy = new Date();
    const lunes = new Date(hoy);
    lunes.setHours(0, 0, 0, 0);
    lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));

    const minutosPorDia = [0, 0, 0, 0, 0, 0, 0];
    sesiones.forEach(s => {
        const f = new Date(s.created_at);
        if (f >= lunes) {
            const idx = (f.getDay() + 6) % 7;
            minutosPorDia[idx] += Number(s.duracion_minutos || 0);
        }
    });

    const max = Math.max(...minutosPorDia, 1);
    const diasActivos = minutosPorDia.filter(m => m > 0).length;
    const diasPlanificados = cliente?.dias_planificados || 3;

    return {
        asistencia: Math.min(100, Math.round((diasActivos / diasPlanificados) * 100)),
        diasActivos,
        diasPlanificados,
        minutosTotales: minutosPorDia.reduce((a, b) => a + b, 0),
        dias: minutosPorDia.map((min, i) => ({ day: DIAS[i], min, height: `${Math.round((min / max) * 90)}%` })),
    };
};

const HistorialEntrenamientosTab = () => {
    const [clientes, setClientes] = useState([]);
    const [selectedClient, setSelectedClient] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const cargar = async () => {
            try {
                const res = await fetch('/api/entrenador/clientes', {
                    headers: { 'Authorization': `Bearer ${localStorage.getItem('gymtrack_token')}`, 'Accept': 'application/json' }
                });
                if (res.ok) {
                    const data = await res.json();
                    setClientes(data);
                    if (data.length > 0) setSelectedClient(data[0].id);
                }
            } catch (err) {
                console.error('Error cargando historial de clientes', err);
            } finally {
                setLoading(false);
            }
        };
        cargar();
    }, []);

    const cliente = clientes.find(c => c.id === selectedClient);
    const currentData = resumenSemanal(cliente);
    const ultimasSesiones = (cliente?.sesiones || []).slice(0, 8);

    if (loading) {
        return <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', textAlign: 'center', color: '#aaa' }}>Cargando historial...</div>;
    }

    if (clientes.length === 0) {
        return (
            <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', textAlign: 'center', color: '#aaa' }}>
                <User size={32} style={{ opacity: 0.5, marginBottom: '10px' }} />
                <p>Aún no hay clientes activos con entrenamientos registrados.</p>
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', animation: 'fadeIn 0.4s ease' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h2 style={{ fontSize: '24px', margin: '0 0 8px 0', color: '#fff' }}>Historial de Entrenamientos</h2>
                    <p style={{ color: '#888', margin: 0, fontSize: '14px' }}>Visualiza la actividad y rendimiento de tus clientes</p>
                </div>
                
                {/* Selector de Clientes */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(255,255,255,0.05)', padding: '8px 16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', minWidth: 0, maxWidth: '100%' }}>
                    <Search size={16} color="#aaa" />
                    <select 
                        value={selectedClient} 
                        onChange={(e) => setSelectedClient(e.target.value)}
                        style={{ background: 'transparent', color: '#fff', border: 'none', outline: 'none', fontSize: '15px', cursor: 'pointer', minWidth: 0 }}
                    >
                        {clientes.map(c => (
                            <option key={c.id} value={c.id} style={{ color: '#000' }}>{c.name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Metricas Resumen */}
            <div className="r-grid-3" style={{ gap: 'clamp(12px, 1.6vw, 20px)' }}>
                <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px', borderLeft: '4px solid #ff6b35' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '15px' }}>
                        <div style={{ padding: '10px', background: 'rgba(255, 107, 53, 0.1)', borderRadius: '10px' }}>
                            <TrendingUp color="#ff6b35" size={24} />
                        </div>
                        <div>
                            <p style={{ color: '#aaa', fontSize: '13px', margin: 0 }}>Porcentaje de Asistencia</p>
                            <h3 style={{ color: '#fff', fontSize: '28px', margin: 0 }}>{currentData.asistencia}%</h3>
                        </div>
                    </div>
                    <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ width: `${currentData.asistencia}%`, height: '100%', background: 'linear-gradient(90deg, #ff6b35, #ff8c42)', borderRadius: '3px' }}></div>
                    </div>
                </div>

                <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px', borderLeft: '4px solid #22c55e' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '15px' }}>
                        <div style={{ padding: '10px', background: 'rgba(34, 197, 94, 0.1)', borderRadius: '10px' }}>
                            <CheckCircle2 color="#22c55e" size={24} />
                        </div>
                        <div>
                            <p style={{ color: '#aaa', fontSize: '13px', margin: 0 }}>Días Activos / Planificados</p>
                            <h3 style={{ color: '#fff', fontSize: '28px', margin: 0 }}>{currentData.diasActivos} <span style={{ fontSize: '18px', color: '#666' }}>/ {currentData.diasPlanificados}</span></h3>
                        </div>
                    </div>
                    <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ width: `${(currentData.diasActivos / currentData.diasPlanificados) * 100}%`, height: '100%', background: 'linear-gradient(90deg, #22c55e, #4ade80)', borderRadius: '3px' }}></div>
                    </div>
                </div>

                <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px', borderLeft: '4px solid #3b82f6' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ padding: '10px', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '10px' }}>
                            <Clock color="#3b82f6" size={24} />
                        </div>
                        <div>
                            <p style={{ color: '#aaa', fontSize: '13px', margin: 0 }}>Minutos Totales Entrenados</p>
                            <h3 style={{ color: '#fff', fontSize: '28px', margin: 0 }}>{currentData.minutosTotales} <span style={{ fontSize: '16px', color: '#666' }}>min</span></h3>
                        </div>
                    </div>
                </div>
            </div>

            {/* Grafico de Barras - Actividad ultimos 7 dias */}
            <div className="glass-panel" style={{ padding: 'clamp(16px, 2.6vw, 30px)', borderRadius: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '30px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ padding: '8px', background: 'rgba(255, 107, 53, 0.1)', borderRadius: '8px' }}>
                            <CalendarDays color="#ff6b35" size={20} />
                        </div>
                        <h3 style={{ color: '#fff', fontSize: '18px', margin: 0 }}>Actividad de esta semana</h3>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#ff6b35' }}></span>
                        <span style={{ color: '#aaa', fontSize: '12px' }}>Minutos de entrenamiento</span>
                    </div>
                </div>

                <div style={{ 
                    position: 'relative', 
                    height: '250px', 
                    display: 'flex', 
                    alignItems: 'flex-end', 
                    justifyContent: 'space-between',
                    padding: '0 clamp(0px, 1.5vw, 20px)',
                    gap: '6px',
                    borderBottom: '1px solid rgba(255,255,255,0.1)',
                    marginTop: '20px'
                }}>
                    {/* Lineas horizontales de fondo */}
                    <div style={{ position: 'absolute', width: '100%', height: '1px', background: 'rgba(255,255,255,0.05)', bottom: '50%' }}></div>
                    <div style={{ position: 'absolute', width: '100%', height: '1px', background: 'rgba(255,255,255,0.05)', bottom: '100%' }}></div>
                    
                    {currentData.dias.map((d, i) => (
                        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '40px', minWidth: 0, zIndex: 2 }}>
                            {/* Tooltip on hover simulation */}
                            {d.min > 0 && (
                                <div style={{ 
                                    marginBottom: '8px', 
                                    background: 'rgba(0,0,0,0.6)', 
                                    color: '#fff', 
                                    fontSize: '12px', 
                                    padding: '4px 8px', 
                                    borderRadius: '4px',
                                    fontWeight: 'bold',
                                    opacity: 0.9
                                }}>
                                    {d.min}m
                                </div>
                            )}
                            
                            {/* Barra */}
                            <div style={{ 
                                width: '100%', 
                                height: d.height, 
                                background: d.min > 0 ? 'linear-gradient(to top, #ff6b35, #ff8c42)' : 'rgba(255,255,255,0.05)', 
                                borderRadius: '6px 6px 0 0',
                                transition: 'height 0.4s ease',
                                boxShadow: d.min > 0 ? '0 0 10px rgba(255, 107, 53, 0.3)' : 'none'
                             }}></div>
                             
                             {/* Etiqueta de dia */}
                            <span style={{ 
                                marginTop: '15px', 
                                fontSize: '13px', 
                                color: d.min > 0 ? '#fff' : '#666',
                                fontWeight: d.min > 0 ? '600' : 'normal'
                            }}>
                                {d.day}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Últimas sesiones registradas */}
            <div className="glass-panel" style={{ padding: 'clamp(16px, 2.6vw, 30px)', borderRadius: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
                    <div style={{ padding: '8px', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '8px' }}>
                        <Activity color="#3b82f6" size={20} />
                    </div>
                    <h3 style={{ color: '#fff', fontSize: '18px', margin: 0 }}>Últimas sesiones</h3>
                    <span style={{ marginLeft: 'auto', color: '#888', fontSize: '13px' }}>{(cliente?.sesiones || []).length} en total</span>
                </div>
                {ultimasSesiones.length === 0 ? (
                    <p style={{ color: '#666', margin: 0 }}>Este cliente todavía no ha registrado entrenamientos.</p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {ultimasSesiones.map(s => (
                            <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px 16px', padding: '12px 16px', background: 'rgba(255,255,255,0.03)', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <Target size={16} color="#ff6b35" />
                                    <span style={{ color: '#fff', fontWeight: 600 }}>{s.dia_rutina}</span>
                                </div>
                                <div style={{ display: 'flex', gap: '16px', color: '#aaa', fontSize: '13px' }}>
                                    <span><Clock size={13} style={{ verticalAlign: 'middle' }} /> {s.duracion_minutos} min</span>
                                    <span>{new Date(s.created_at).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

        </div>
    );
};

export default HistorialEntrenamientosTab;
