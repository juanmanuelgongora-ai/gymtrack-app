import { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, Users, MapPin, CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { useUser } from '../../logica/UserContext';
import ValorarEntrenadores from '../../componentes/ValorarEntrenadores';
import { fechaClaseTexto, ordenarClases } from '../../logica/fechasClase';
import { usePlanBeneficios } from '../../logica/planes';

/**
 * Clases grupales para el cliente: lista las clases del gimnasio y permite
 * reservar o cancelar un cupo (POST/DELETE /api/clases/{id}/reservar).
 * Antes el cliente no tenía forma de ver ni apartar clases.
 */
const hora = (h) => (h ? String(h).substring(0, 5) : '--:--');

const ESTADO_INFO = {
    'programada': { label: 'Programada', color: '#22c55e' },
    'en progreso': { label: 'En curso', color: '#ff8c42' },
    'completa': { label: 'Finalizada', color: '#888' },
};

const ClasesTab = () => {
    const { token } = useUser();
    // Límite de clases reservadas a la vez según el plan (null = ilimitadas)
    const { plan } = usePlanBeneficios();
    const limiteClases = plan?.beneficios?.clases_simultaneas;
    const [clases, setClases] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [procesando, setProcesando] = useState(null);
    const [aviso, setAviso] = useState(null);
    const [soloMias, setSoloMias] = useState(false);

    const headers = useCallback(() => ({
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json'
    }), [token]);

    const cargarClases = useCallback(async () => {
        if (!token) return;
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/clases', { headers: headers() });
            const data = await res.json().catch(() => []);
            if (res.ok) {
                setClases(Array.isArray(data) ? data : []);
            } else {
                setError(data?.message || 'No se pudieron cargar las clases.');
            }
        } catch {
            setError('Error de conexión con el servidor.');
        } finally {
            setLoading(false);
        }
    }, [token, headers]);

    useEffect(() => {
        cargarClases();
    }, [cargarClases]);

    const mostrarAviso = (type, text) => {
        setAviso({ type, text });
        setTimeout(() => setAviso(null), 4000);
    };

    const toggleReserva = async (clase) => {
        setProcesando(clase.id);
        try {
            const res = await fetch(`/api/clases/${clase.id}/reservar`, {
                method: clase.reservado ? 'DELETE' : 'POST',
                headers: headers()
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                mostrarAviso('success', data.message || (clase.reservado ? 'Reserva cancelada.' : '¡Cupo reservado!'));
                setClases(prev => prev.map(c => {
                    if (c.id !== clase.id) return c;
                    const inscritos = (Number(c.inscritos) || 0) + (c.reservado ? -1 : 1);
                    return {
                        ...c,
                        reservado: !c.reservado,
                        inscritos,
                        cupos_disponibles: Math.max(0, Number(c.capacidad_max) - inscritos)
                    };
                }));
            } else {
                mostrarAviso('error', data.message || 'No se pudo completar la acción.');
                // Refresca por si cambió el cupo mientras tanto
                cargarClases();
            }
        } catch {
            mostrarAviso('error', 'Error de conexión con el servidor.');
        } finally {
            setProcesando(null);
        }
    };

    const visibles = clases
        .filter(c => !soloMias || c.reservado)
        .sort(ordenarClases);
    const misReservas = clases.filter(c => c.reservado).length;

    return (
        <div className="tab-container" style={{ animation: 'fadeIn 0.5s ease', padding: '20px 0' }}>
            {aviso && (
                <div style={{ position: 'fixed', top: '90px', right: '24px', maxWidth: 'calc(100vw - 48px)', zIndex: 1200, padding: '14px 20px', borderRadius: '12px', background: aviso.type === 'error' ? 'rgba(239,68,68,0.15)' : 'rgba(34,197,94,0.15)', border: `1px solid ${aviso.type === 'error' ? '#ef4444' : '#22c55e'}`, color: aviso.type === 'error' ? '#ef4444' : '#22c55e', fontWeight: 600, fontSize: '14px', backdropFilter: 'blur(10px)' }}>
                    {aviso.text}
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: '28px' }}>
                <div>
                    <h1 className="glow-text" style={{ margin: 0, fontSize: 'clamp(1.7rem, 5vw, 2.4rem)' }}>Clases grupales</h1>
                    <p style={{ color: '#aaa', margin: '8px 0 0' }}>
                        Reserva tu cupo en las clases del gimnasio. Tienes <b style={{ color: '#ff6b35' }}>{misReservas}</b> {misReservas === 1 ? 'reserva activa' : 'reservas activas'}
                        {plan?.nombre && (limiteClases == null
                            ? <> · tu {plan.nombre} incluye clases ilimitadas.</>
                            : <> de <b style={{ color: '#ff6b35' }}>{limiteClases}</b> que permite tu {plan.nombre}.</>)}
                    </p>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    <button className={soloMias ? 'primary-btn' : 'secondary-btn'} onClick={() => setSoloMias(v => !v)} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CheckCircle2 size={16} /> {soloMias ? 'Mostrando mis reservas' : 'Ver solo mis reservas'}
                    </button>
                    <button className="secondary-btn" onClick={cargarClases} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Actualizar
                    </button>
                </div>
            </div>

            {loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0', color: '#ff6b35' }}>
                    <Loader2 size={40} className="animate-spin" />
                </div>
            ) : error ? (
                <div className="glass-panel" style={{ padding: 'clamp(16px, 2.6vw, 30px)', borderRadius: '16px', color: '#ef4444', textAlign: 'center' }}>{error}</div>
            ) : visibles.length === 0 ? (
                <div className="glass-panel" style={{ padding: '50px 30px', borderRadius: '16px', textAlign: 'center', color: '#aaa' }}>
                    <Calendar size={40} color="#ff6b35" style={{ marginBottom: '12px' }} />
                    <p style={{ margin: 0 }}>{soloMias ? 'Aún no has reservado ninguna clase.' : 'No hay clases programadas por ahora. Vuelve pronto.'}</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: '20px' }}>
                    {visibles.map(clase => {
                        const inscritos = Number(clase.inscritos) || 0;
                        const capacidad = Number(clase.capacidad_max) || 0;
                        const disponibles = clase.cupos_disponibles ?? Math.max(0, capacidad - inscritos);
                        const finalizada = clase.estado === 'completa';
                        const llena = disponibles <= 0 && !clase.reservado;
                        const estado = ESTADO_INFO[clase.estado] || ESTADO_INFO.programada;
                        const pct = capacidad > 0 ? Math.min(100, Math.round((inscritos / capacidad) * 100)) : 0;
                        const color = clase.color || '#ff6b35';
                        return (
                            <div key={clase.id} className="glass-panel" style={{ padding: '22px', borderRadius: '16px', borderTop: `4px solid ${color}`, display: 'flex', flexDirection: 'column', gap: '14px', opacity: finalizada ? 0.6 : 1 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                                    <h3 style={{ margin: 0, fontSize: '18px', color: '#fff' }}>{clase.nombre}</h3>
                                    <span style={{ fontSize: '11px', fontWeight: 700, color: estado.color, background: `${estado.color}1a`, padding: '4px 10px', borderRadius: '100px', whiteSpace: 'nowrap' }}>{estado.label}</span>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', color: '#aaa', fontSize: '14px' }}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Calendar size={14} color={color} /> {fechaClaseTexto(clase)}</span>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Clock size={14} color={color} /> {hora(clase.horario_inicio)} - {hora(clase.horario_fin)}</span>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><MapPin size={14} color={color} /> {clase.sala}</span>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Users size={14} color={color} /> {clase.instructor ? `${clase.instructor.nombre} ${clase.instructor.apellido || ''}` : 'Instructor por asignar'}</span>
                                </div>
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#888', marginBottom: '6px' }}>
                                        <span>{inscritos}/{capacidad} inscritos</span>
                                        <span style={{ color: disponibles > 0 ? '#22c55e' : '#ef4444' }}>{disponibles > 0 ? `${disponibles} cupos libres` : 'Sin cupos'}</span>
                                    </div>
                                    <div style={{ height: '6px', background: 'rgba(255,255,255,0.06)', borderRadius: '6px', overflow: 'hidden' }}>
                                        <div style={{ width: `${pct}%`, height: '100%', background: pct >= 90 ? '#ef4444' : color }}></div>
                                    </div>
                                </div>
                                <button
                                    className={clase.reservado ? 'secondary-btn' : 'primary-btn'}
                                    disabled={procesando === clase.id || finalizada || llena}
                                    onClick={() => toggleReserva(clase)}
                                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', width: '100%', cursor: (finalizada || llena) ? 'not-allowed' : 'pointer', ...(clase.reservado ? { color: '#ef4444', borderColor: 'rgba(239,68,68,0.4)' } : {}) }}
                                >
                                    {procesando === clase.id ? <Loader2 size={16} className="animate-spin" />
                                        : clase.reservado ? <XCircle size={16} /> : <CheckCircle2 size={16} />}
                                    {finalizada ? 'Clase finalizada'
                                        : clase.reservado ? 'Cancelar reserva'
                                            : llena ? 'Clase llena' : 'Reservar cupo'}
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Valoración de entrenadores: se recarga cuando cambian las reservas */}
            <ValorarEntrenadores recargar={misReservas} />
        </div>
    );
};

export default ClasesTab;
