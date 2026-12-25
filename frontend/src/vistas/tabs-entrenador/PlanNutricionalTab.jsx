import React, { useState, useEffect } from 'react';
import { Apple, Flame, Droplet, Wheat, Search, Target, Utensils, User, Clock } from 'lucide-react';
import '../../estilos/tabs.css';

// Antes esta pestaña mostraba 4 clientes inventados con datos fijos.
// Ahora carga los clientes reales y el plan de alimentación (generado con IA) de cada uno.

const ICONOS = [Flame, Apple, Utensils, Wheat, Droplet];
const authHeaders = () => ({
    'Authorization': `Bearer ${localStorage.getItem('gymtrack_token')}`,
    'Accept': 'application/json'
});

const PlanNutricionalTab = () => {
    const [clientes, setClientes] = useState([]);
    const [selectedClient, setSelectedClient] = useState('');
    const [plan, setPlan] = useState(null);
    const [infoCliente, setInfoCliente] = useState(null);
    const [agua, setAgua] = useState(null);
    // Mensaje cuando el plan de membresía del cliente no incluye seguimiento nutricional (solo Plan Anual)
    const [bloqueo, setBloqueo] = useState(null);
    const [diaIdx, setDiaIdx] = useState(() => (new Date().getDay() + 6) % 7);
    const [loadingClientes, setLoadingClientes] = useState(true);
    const [loadingPlan, setLoadingPlan] = useState(false);

    useEffect(() => {
        const cargar = async () => {
            try {
                const res = await fetch('/api/entrenador/clientes', { headers: authHeaders() });
                if (res.ok) {
                    const data = await res.json();
                    setClientes(data);
                    if (data.length > 0) setSelectedClient(data[0].id);
                }
            } catch (err) {
                console.error('Error cargando clientes', err);
            } finally {
                setLoadingClientes(false);
            }
        };
        cargar();
    }, []);

    useEffect(() => {
        if (!selectedClient) return;
        const cargarPlan = async () => {
            setLoadingPlan(true);
            setBloqueo(null);
            try {
                const res = await fetch(`/api/entrenador/clientes/${selectedClient}/alimentacion`, { headers: authHeaders() });
                if (res.ok) {
                    const data = await res.json();
                    setPlan(data.plan);
                    setInfoCliente(data.cliente);
                    setAgua(data.agua || null);
                } else {
                    const data = await res.json().catch(() => ({}));
                    if (res.status === 403) setBloqueo(data.message || 'El plan de este cliente no incluye seguimiento nutricional.');
                    setPlan(null);
                    setAgua(null);
                }
            } catch (err) {
                console.error('Error cargando plan', err);
                setPlan(null);
            } finally {
                setLoadingPlan(false);
            }
        };
        cargarPlan();
    }, [selectedClient]);

    const dias = plan?.dias || [];
    const dia = dias[Math.min(diaIdx, Math.max(0, dias.length - 1))];
    const comidas = dia?.comidas || [];
    const total = comidas.reduce((acc, m) => ({
        kcal: acc.kcal + Number(m.kcal || 0),
        p: acc.p + Number(m.p || 0),
        c: acc.c + Number(m.c || 0),
        g: acc.g + Number(m.g || 0),
    }), { kcal: 0, p: 0, c: 0, g: 0 });
    const kcalMacros = Math.max(1, total.p * 4 + total.c * 4 + total.g * 9);
    const macros = [
        { label: 'Proteína', val: total.p, pct: Math.round((total.p * 4 / kcalMacros) * 100), color: '#ff6b35' },
        { label: 'Carbohidratos', val: total.c, pct: Math.round((total.c * 4 / kcalMacros) * 100), color: '#3b82f6' },
        { label: 'Grasas', val: total.g, pct: Math.round((total.g * 9 / kcalMacros) * 100), color: '#eab308' },
    ];

    if (loadingClientes) {
        return <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', textAlign: 'center', color: '#aaa' }}>Cargando clientes...</div>;
    }

    if (clientes.length === 0) {
        return (
            <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', textAlign: 'center', color: '#aaa' }}>
                <User size={32} style={{ opacity: 0.5, marginBottom: '10px' }} />
                <p>Aún no hay clientes activos.</p>
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', animation: 'fadeIn 0.4s ease' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h2 style={{ fontSize: '24px', margin: '0 0 8px 0', color: '#fff' }}>Plan Nutricional de Clientes</h2>
                    <p style={{ color: '#888', margin: 0, fontSize: '14px' }}>
                        {infoCliente?.objetivo ? `Objetivo: ${infoCliente.objetivo}` : 'Consulta el plan de alimentación activo de cada cliente'}
                        {infoCliente?.peso_kg ? ` · Peso: ${infoCliente.peso_kg} kg` : ''}
                    </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(255,255,255,0.05)', padding: '8px 16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', minWidth: 0, maxWidth: '100%' }}>
                    <Search size={16} color="#aaa" />
                    <select
                        value={selectedClient}
                        onChange={(e) => setSelectedClient(e.target.value)}
                        style={{ background: 'transparent', color: '#fff', border: 'none', outline: 'none', fontSize: '15px', cursor: 'pointer', minWidth: 0, maxWidth: '100%' }}
                    >
                        {clientes.map(c => (
                            <option key={c.id} value={c.id} style={{ color: '#000' }}>{c.name}{c.plan ? ` · ${c.plan}` : ''}{c.beneficios && !c.beneficios.nutricion_entrenador ? ' (sin seguimiento nutricional)' : ''}</option>
                        ))}
                    </select>
                </div>
            </div>

            {loadingPlan ? (
                <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', textAlign: 'center', color: '#aaa' }}>Cargando plan...</div>
            ) : bloqueo ? (
                <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', textAlign: 'center', color: '#aaa' }}>
                    <Apple size={32} style={{ opacity: 0.5, marginBottom: '10px' }} />
                    <p style={{ margin: 0 }}>{bloqueo}</p>
                </div>
            ) : !plan || dias.length === 0 ? (
                <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', textAlign: 'center', color: '#aaa' }}>
                    <Apple size={32} style={{ opacity: 0.5, marginBottom: '10px' }} />
                    <p style={{ margin: 0 }}>Este cliente aún no tiene un plan de alimentación. Se genera automáticamente desde su pestaña “Alimentación”.</p>
                </div>
            ) : (
                <>
                    {/* Selector de día */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {dias.map((d, i) => (
                            <button
                                key={d.dia || i}
                                onClick={() => setDiaIdx(i)}
                                className={`chip ${i === diaIdx ? 'active' : ''}`}
                                style={{ cursor: 'pointer', padding: '8px 16px', borderRadius: '20px', border: i === diaIdx ? '1px solid #ff6b35' : '1px solid rgba(255,255,255,0.1)', background: i === diaIdx ? 'rgba(255,107,53,0.15)' : 'transparent', color: '#fff' }}
                            >
                                {d.dia || `Día ${i + 1}`}
                            </button>
                        ))}
                    </div>

                    <div className="r-split" style={{ '--cols': 'minmax(0, 1fr) 350px', gap: 'clamp(12px, 1.9vw, 24px)', alignItems: 'start' }}>
                        <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px' }}>
                            <h3 style={{ margin: '0 0 8px 0', color: '#fff', fontSize: '18px' }}>Comidas del {dia?.dia || 'día'}</h3>
                            <p style={{ color: '#888', fontSize: '13px', margin: '0 0 24px 0' }}>{comidas.length} comidas con horarios sugeridos</p>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                {comidas.map((meal, idx) => {
                                    const IconComponent = ICONOS[idx % ICONOS.length];
                                    return (
                                        <div key={meal.id || idx} style={{ display: 'flex', alignItems: 'center', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: 'clamp(12px, 1.3vw, 16px)', gap: 'clamp(10px, 1.3vw, 16px)' }}>
                                            <div style={{ flexShrink: 0, borderRight: '1px solid rgba(255,255,255,0.1)', paddingRight: 'clamp(10px, 1.3vw, 16px)', color: '#aaa', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <Clock size={12} /> <b>{meal.hora || '--:--'}</b>
                                            </div>
                                            <div className="r-solo-ancho" style={{ width: '40px', height: '40px', flexShrink: 0, borderRadius: '10px', background: 'rgba(255, 107, 53, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <IconComponent size={20} color="#ff6b35" />
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <h4 style={{ color: '#fff', fontSize: '15px', margin: '0 0 4px 0' }}>{meal.nombre}</h4>
                                                {meal.descripcion && <p style={{ color: '#999', fontSize: '13px', margin: '0 0 6px 0' }}>{meal.descripcion}</p>}
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', alignItems: 'center' }}>
                                                    <span style={{ color: '#ff6b35', fontSize: '13px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                        <Flame size={12} /> {meal.kcal} kcal
                                                    </span>
                                                    <div style={{ display: 'flex', gap: '10px', color: '#aaa', fontSize: '12px' }}>
                                                        <span><b style={{ color: '#ccc' }}>P:</b> {meal.p}g</span>
                                                        <span><b style={{ color: '#ccc' }}>C:</b> {meal.c}g</span>
                                                        <span><b style={{ color: '#ccc' }}>G:</b> {meal.g}g</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                            <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                                    <h3 style={{ margin: 0, color: '#fff', fontSize: '16px' }}>Total del día</h3>
                                    <Target size={18} color="#ff6b35" />
                                </div>
                                <h2 style={{ margin: 0, color: '#fff', fontSize: 'clamp(20px, 2.4vw, 32px)' }}>{total.kcal} <span style={{ fontSize: '16px', color: '#666' }}>kcal</span></h2>
                            </div>

                            {agua?.historial?.length > 0 && (
                                <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                                        <h3 style={{ margin: 0, color: '#fff', fontSize: '16px' }}>Agua (últimos 7 días)</h3>
                                        <Droplet size={18} color="#0ea5e9" />
                                    </div>
                                    <p style={{ color: '#888', fontSize: '12px', margin: '0 0 12px 0' }}>Meta diaria: {(agua.meta_ml / 1000).toFixed(1)} L</p>
                                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '90px' }}>
                                        {agua.historial.map((d) => {
                                            const meta = d.meta_ml || agua.meta_ml || 2500;
                                            const pct = Math.min(100, Math.round((d.ml / meta) * 100));
                                            const fecha = new Date(`${d.fecha}T00:00:00`);
                                            return (
                                                <div key={d.fecha} title={`${d.fecha}: ${(d.ml / 1000).toFixed(2)} L`} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%' }}>
                                                    <div style={{ flex: 1, width: '100%', display: 'flex', alignItems: 'flex-end', background: 'rgba(255,255,255,0.04)', borderRadius: '4px', overflow: 'hidden' }}>
                                                        <div style={{ width: '100%', height: `${pct}%`, background: pct >= 100 ? '#10b981' : '#0ea5e9' }}></div>
                                                    </div>
                                                    <span style={{ fontSize: '10px', color: '#888' }}>{['D', 'L', 'M', 'X', 'J', 'V', 'S'][fecha.getDay()]}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <p style={{ color: '#aaa', fontSize: '12px', margin: '12px 0 0 0' }}>
                                        Hoy: <b style={{ color: '#fff' }}>{((agua.historial[agua.historial.length - 1]?.ml || 0) / 1000).toFixed(2)} L</b>
                                    </p>
                                </div>
                            )}

                            <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px' }}>
                                <h3 style={{ margin: '0 0 20px 0', color: '#fff', fontSize: '16px' }}>Distribución de macros</h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                                    {macros.map(m => (
                                        <div key={m.label}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                                                <span style={{ color: '#aaa' }}>{m.label}</span>
                                                <span style={{ color: '#fff' }}><b>{m.val}g</b> · {m.pct}%</span>
                                            </div>
                                            <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                                                <div style={{ width: `${Math.min(100, m.pct)}%`, height: '100%', background: m.color, borderRadius: '3px' }}></div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default PlanNutricionalTab;
