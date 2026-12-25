import React, { useState, useEffect } from 'react';
import {
    Calendar,
    Clock,
    Users,
    Play,
    CheckCircle,
    Loader2,
    RefreshCw,
    MapPin
} from 'lucide-react';
import { fechaClaseTexto, ordenarClases } from '../../logica/fechasClase';

const ClasesEntrenadorTab = () => {
    const [clases, setClases] = useState([]);
    const [loading, setLoading] = useState(true);
    const [aviso, setAviso] = useState('');
    const [inscritosAbiertos, setInscritosAbiertos] = useState({}); // { [claseId]: [{nombre, email}] | 'cargando' }
    const token = localStorage.getItem('gymtrack_token');

    const fetchMyClasses = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/clases', {
                headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' }
            });
            if (res.ok) {
                const data = await res.json();
                setClases(Array.isArray(data) ? [...data].sort(ordenarClases) : []);
            }
        } catch (error) {
            console.error("Error fetching my classes:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMyClasses();
    }, []);

    const handleUpdateStatus = async (id, newStatus) => {
        try {
            const res = await fetch(`/api/clases/${id}/status`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ estado: newStatus })
            });
            if (res.ok) {
                fetchMyClasses();
            } else {
                // Antes un error (p. ej. sesión vencida) no mostraba nada
                const data = await res.json().catch(() => ({}));
                mostrarAviso(data.message || 'No se pudo actualizar el estado de la clase.');
            }
        } catch (error) {
            console.error("Error updating status:", error);
            mostrarAviso('Error de conexión con el servidor.');
        }
    };

    const mostrarAviso = (texto) => {
        setAviso(texto);
        setTimeout(() => setAviso(''), 4000);
    };

    // Lista de clientes que reservaron cupo (GET /api/clases/{id} ya devolvía las reservas)
    const toggleInscritos = async (id) => {
        if (inscritosAbiertos[id]) {
            setInscritosAbiertos(prev => { const n = { ...prev }; delete n[id]; return n; });
            return;
        }
        setInscritosAbiertos(prev => ({ ...prev, [id]: 'cargando' }));
        try {
            const res = await fetch(`/api/clases/${id}`, {
                headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' }
            });
            const data = await res.json().catch(() => ({}));
            const lista = res.ok ? (data.reservas || []).map(r => ({
                nombre: `${r.user?.nombre || ''} ${r.user?.apellido || ''}`.trim() || 'Cliente',
                email: r.user?.email || ''
            })) : [];
            setInscritosAbiertos(prev => ({ ...prev, [id]: lista }));
        } catch {
            setInscritosAbiertos(prev => ({ ...prev, [id]: [] }));
            mostrarAviso('No se pudo cargar la lista de inscritos.');
        }
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: '#ff6b35' }}>
                <Loader2 size={48} className="animate-spin" />
            </div>
        );
    }

    return (
        <div style={{ animation: 'fadeIn 0.5s ease' }}>
            <header style={{ marginBottom: 'clamp(20px, 3vw, 40px)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h1 className="glow-text">Mis Clases</h1>
                    <p style={{ color: '#888' }}>Gestiona tus sesiones grupales y supervisa el aforo.</p>
                </div>
                <button
                    onClick={fetchMyClasses}
                    style={{ padding: '10px 20px', borderRadius: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
                >
                    <RefreshCw size={18} /> Actualizar
                </button>
            </header>

            {aviso && (
                <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', padding: '12px 16px', borderRadius: '12px', marginBottom: '20px' }}>
                    {aviso}
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 350px), 1fr))', gap: '24px' }}>
                {clases.length > 0 ? clases.map((clase) => (
                    <div key={clase.id} className="glass-panel" style={{
                        padding: 'clamp(16px, 2.6vw, 30px)',
                        borderRadius: '24px',
                        borderLeft: `6px solid ${clase.color || '#ff6b35'}`,
                        position: 'relative',
                        overflow: 'hidden'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
                            <span style={{
                                padding: '4px 12px',
                                borderRadius: '100px',
                                background: 'rgba(255,255,255,0.05)',
                                fontSize: '12px',
                                color: '#aaa',
                                border: '1px solid rgba(255,255,255,0.1)'
                            }}>
                                ID: {clase.id}
                            </span>
                            <span style={{
                                fontSize: '12px',
                                padding: '4px 12px',
                                borderRadius: '100px',
                                background: clase.estado === 'en progreso' ? 'rgba(255,107,53,0.1)' : (clase.estado === 'completa' ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.05)'),
                                color: clase.estado === 'en progreso' ? '#ff6b35' : (clase.estado === 'completa' ? '#22c55e' : '#888'),
                                fontWeight: '700',
                                textTransform: 'capitalize'
                            }}>
                                {clase.estado}
                            </span>
                        </div>

                        <h3 style={{ fontSize: '22px', marginBottom: '15px', color: 'white' }}>{clase.nombre}</h3>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '30px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#aaa' }}>
                                <Clock size={16} /> <span><b style={{ color: '#fff' }}>{fechaClaseTexto(clase)}</b> · {clase.horario_inicio.substring(0, 5)} - {clase.horario_fin.substring(0, 5)}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#aaa' }}>
                                <MapPin size={16} /> <span>{clase.sala}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#aaa' }}>
                                <Users size={16} /> <span>Inscritos: <b style={{ color: '#fff' }}>{clase.inscritos ?? 0}</b> / {clase.capacidad_max} cupos</span>
                            </div>
                            {/* Barra de aforo */}
                            <div style={{ height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
                                <div style={{
                                    width: `${Math.min(100, Math.round(((clase.inscritos ?? 0) / Math.max(1, clase.capacidad_max)) * 100))}%`,
                                    height: '100%',
                                    background: (clase.inscritos ?? 0) >= clase.capacidad_max ? '#ef4444' : (clase.color || '#ff6b35')
                                }} />
                            </div>
                            <button
                                onClick={() => toggleInscritos(clase.id)}
                                style={{ alignSelf: 'flex-start', background: 'transparent', border: 'none', color: '#ff8c42', cursor: 'pointer', padding: 0, fontSize: '13px', fontWeight: 600 }}
                            >
                                {inscritosAbiertos[clase.id] ? 'Ocultar inscritos' : 'Ver inscritos'}
                            </button>
                            {inscritosAbiertos[clase.id] === 'cargando' && <span style={{ color: '#888', fontSize: '13px' }}>Cargando...</span>}
                            {Array.isArray(inscritosAbiertos[clase.id]) && (
                                inscritosAbiertos[clase.id].length === 0
                                    ? <span style={{ color: '#666', fontSize: '13px' }}>Aún no hay clientes inscritos.</span>
                                    : <ul style={{ margin: 0, paddingLeft: '18px', color: '#ccc', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        {inscritosAbiertos[clase.id].map((p, i) => (
                                            <li key={i} style={{ overflowWrap: 'anywhere' }}>{p.nombre}{p.email && <span style={{ color: '#666' }}> · {p.email}</span>}</li>
                                        ))}
                                    </ul>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: '12px' }}>
                            {clase.estado === 'programada' && (
                                <button
                                    onClick={() => handleUpdateStatus(clase.id, 'en progreso')}
                                    style={{
                                        flex: 1,
                                        padding: '12px',
                                        borderRadius: '12px',
                                        background: 'var(--primary-gradient)',
                                        color: 'white',
                                        border: 'none',
                                        fontWeight: '700',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '8px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <Play size={18} fill="white" /> Iniciar Clase
                                </button>
                            )}
                            {clase.estado === 'en progreso' && (
                                <button
                                    onClick={() => handleUpdateStatus(clase.id, 'completa')}
                                    style={{
                                        flex: 1,
                                        padding: '12px',
                                        borderRadius: '12px',
                                        background: 'rgba(34,197,94,0.1)',
                                        color: '#22c55e',
                                        border: '1px solid rgba(34,197,94,0.3)',
                                        fontWeight: '700',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '8px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <CheckCircle size={18} /> Finalizar Clase
                                </button>
                            )}
                            {clase.estado === 'completa' && (
                                <div style={{
                                    flex: 1,
                                    padding: '12px',
                                    borderRadius: '12px',
                                    background: 'rgba(255,255,255,0.02)',
                                    color: '#555',
                                    textAlign: 'center',
                                    fontWeight: '600'
                                }}>
                                    Sesión Finalizada
                                </div>
                            )}
                        </div>
                    </div>
                )) : (
                    <div className="glass-panel" style={{ padding: 'clamp(24px, 4.5vw, 60px)', textAlign: 'center', gridColumn: '1 / -1', color: '#666' }}>
                        <Calendar size={48} style={{ marginBottom: '20px', opacity: 0.3 }} />
                        <p>No tienes clases asignadas. El administrador las asigna desde su panel.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ClasesEntrenadorTab;
