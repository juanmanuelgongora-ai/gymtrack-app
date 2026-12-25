import { useState, useEffect, useCallback } from 'react';
import { Star, Loader2, MessageSquare, Send } from 'lucide-react';
import { useUser } from '../logica/UserContext';

/**
 * El cliente valora (1 a 5 estrellas + comentario) a los entrenadores activos del gimnasio.
 * Los entrenadores de las clases que reservó aparecen primero, marcados como "Tus clases".
 * Las valoraciones se guardan en la tabla valoraciones_entrenador y alimentan
 * la tarjeta "Satisfacción de Clientes" del entrenador y la columna de valoración del admin.
 */
const Estrellas = ({ valor, onChange, size = 26 }) => {
    const [hover, setHover] = useState(0);
    const activo = hover || valor;
    return (
        <div style={{ display: 'flex', gap: '4px' }} onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map(n => (
                <button
                    key={n}
                    type="button"
                    aria-label={`${n} estrella${n > 1 ? 's' : ''}`}
                    onClick={() => onChange?.(n)}
                    onMouseEnter={() => onChange && setHover(n)}
                    style={{ background: 'transparent', border: 'none', padding: 0, cursor: onChange ? 'pointer' : 'default' }}
                >
                    <Star size={size} fill={n <= activo ? '#ffb703' : 'none'} stroke={n <= activo ? '#ffb703' : '#555'} />
                </button>
            ))}
        </div>
    );
};

const ETIQUETAS = ['', 'Malo', 'Regular', 'Bueno', 'Muy bueno', 'Excelente'];

const ValorarEntrenadores = ({ recargar = 0 }) => {
    const { token } = useUser();
    const [entrenadores, setEntrenadores] = useState([]);
    const [loading, setLoading] = useState(true);
    const [borradores, setBorradores] = useState({}); // { [id]: { puntuacion, comentario } }
    const [guardando, setGuardando] = useState(null);
    const [aviso, setAviso] = useState(null);

    const cargar = useCallback(async () => {
        try {
            const res = await fetch('/api/valoraciones/entrenadores', {
                headers: { 'Authorization': `Bearer ${token || localStorage.getItem('gymtrack_token')}`, 'Accept': 'application/json' }
            });
            const data = await res.json().catch(() => []);
            if (res.ok && Array.isArray(data)) {
                setEntrenadores(data);
                setBorradores(Object.fromEntries(data.map(e => [e.id, {
                    puntuacion: e.mi_valoracion?.puntuacion || 0,
                    comentario: e.mi_valoracion?.comentario || ''
                }])));
            }
        } catch (err) {
            console.error('Error cargando entrenadores para valorar', err);
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        cargar();
    }, [cargar, recargar]);

    const mostrarAviso = (type, text) => {
        setAviso({ type, text });
        setTimeout(() => setAviso(null), 3500);
    };

    const guardar = async (entrenador) => {
        const borrador = borradores[entrenador.id] || {};
        if (!borrador.puntuacion) {
            mostrarAviso('error', 'Elige de 1 a 5 estrellas.');
            return;
        }
        setGuardando(entrenador.id);
        try {
            const res = await fetch(`/api/valoraciones/entrenadores/${entrenador.id}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token || localStorage.getItem('gymtrack_token')}`,
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ puntuacion: borrador.puntuacion, comentario: borrador.comentario?.trim() || null })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                mostrarAviso('success', data.message || '¡Gracias por tu valoración!');
                setEntrenadores(prev => prev.map(e => e.id === entrenador.id ? {
                    ...e,
                    mi_valoracion: { puntuacion: borrador.puntuacion, comentario: borrador.comentario },
                    promedio: data.resumen?.promedio ?? e.promedio,
                    total_valoraciones: data.resumen?.total_valoraciones ?? e.total_valoraciones,
                } : e));
            } else {
                const primero = data.errors ? Object.values(data.errors)[0]?.[0] : null;
                mostrarAviso('error', primero || data.message || 'No se pudo guardar la valoración.');
            }
        } catch {
            mostrarAviso('error', 'Error de conexión con el servidor.');
        } finally {
            setGuardando(null);
        }
    };

    return (
        <section className="glass-panel" style={{ marginTop: '36px', padding: '26px', borderRadius: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '6px' }}>
                <div style={{ padding: '8px', background: 'rgba(255,183,3,0.1)', borderRadius: '10px' }}><Star size={20} color="#ffb703" /></div>
                <h2 style={{ margin: 0, fontSize: '20px', color: '#fff' }}>Valora a tus entrenadores</h2>
            </div>
            <p style={{ color: '#888', margin: '0 0 20px', fontSize: '14px' }}>
                Estos son los entrenadores activos del gimnasio; los de tus clases aparecen primero. Puedes cambiar tu valoración cuando quieras.
            </p>

            {aviso && (
                <div style={{ marginBottom: '16px', padding: '10px 14px', borderRadius: '10px', fontSize: '14px', fontWeight: 600, background: aviso.type === 'error' ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)', color: aviso.type === 'error' ? '#ef4444' : '#22c55e' }}>
                    {aviso.text}
                </div>
            )}

            {loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '20px', color: '#ff6b35' }}><Loader2 className="animate-spin" /></div>
            ) : entrenadores.length === 0 ? (
                <p style={{ color: '#666', margin: 0 }}>Todavía no hay entrenadores activos en el gimnasio.</p>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: '16px' }}>
                    {entrenadores.map(e => {
                        const b = borradores[e.id] || { puntuacion: 0, comentario: '' };
                        const sinCambios = e.mi_valoracion && e.mi_valoracion.puntuacion === b.puntuacion && (e.mi_valoracion.comentario || '') === (b.comentario || '');
                        return (
                            <div key={e.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                                    <div>
                                        <h3 style={{ margin: 0, fontSize: '16px', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                            {e.nombre}
                                            {e.es_mi_entrenador && <span style={{ fontSize: '10px', fontWeight: 700, color: '#22c55e', background: 'rgba(34,197,94,0.12)', padding: '2px 8px', borderRadius: '100px' }}>Tus clases</span>}
                                        </h3>
                                        <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#888' }}>
                                            {e.especialidad}
                                            {e.experiencia_anios ? ` · ${e.experiencia_anios} años de experiencia` : ''}
                                            {e.clases?.length > 0 ? ` · ${e.clases.join(', ')}` : ''}
                                        </p>
                                    </div>
                                    <div style={{ textAlign: 'right', fontSize: '12px', color: '#aaa', whiteSpace: 'nowrap' }}>
                                        <b style={{ color: '#ffb703', fontSize: '16px' }}>{e.total_valoraciones > 0 ? e.promedio : '--'}</b> ★
                                        <div>{e.total_valoraciones} {e.total_valoraciones === 1 ? 'valoración' : 'valoraciones'}</div>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <Estrellas valor={b.puntuacion} onChange={n => setBorradores(prev => ({ ...prev, [e.id]: { ...b, puntuacion: n } }))} />
                                    <span style={{ color: '#ffb703', fontSize: '13px', fontWeight: 600 }}>{ETIQUETAS[b.puntuacion]}</span>
                                </div>
                                <div style={{ position: 'relative' }}>
                                    <MessageSquare size={14} color="#666" style={{ position: 'absolute', top: '11px', left: '10px' }} />
                                    <textarea
                                        rows={2}
                                        maxLength={500}
                                        placeholder="Comentario (opcional)"
                                        value={b.comentario}
                                        onChange={ev => setBorradores(prev => ({ ...prev, [e.id]: { ...b, comentario: ev.target.value } }))}
                                        style={{ width: '100%', boxSizing: 'border-box', background: '#111', border: '1px solid #333', borderRadius: '10px', padding: '8px 10px 8px 30px', color: '#fff', fontSize: '13px', resize: 'vertical' }}
                                    />
                                </div>
                                <button
                                    className="primary-btn"
                                    disabled={guardando === e.id || sinCambios}
                                    onClick={() => guardar(e)}
                                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', opacity: sinCambios ? 0.5 : 1 }}
                                >
                                    {guardando === e.id ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                                    {sinCambios ? 'Valoración enviada' : e.mi_valoracion ? 'Actualizar valoración' : 'Enviar valoración'}
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
};

export default ValorarEntrenadores;
