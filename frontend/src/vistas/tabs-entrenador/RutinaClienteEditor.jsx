import { useState, useEffect, useCallback } from 'react';
import { Dumbbell, Plus, Trash2, Save, Loader2, ShieldCheck, Sparkles, RotateCcw } from 'lucide-react';

/**
 * El entrenador revisa y ajusta la rutina generada por la IA para un cliente:
 * puede cambiar ejercicios, series, repeticiones y descansos, y dejar una nota.
 * Guarda en PUT /api/entrenador/clientes/{id}/rutina; el cliente recibe un aviso en tiempo real.
 */
const authHeaders = (json = false) => ({
    'Authorization': `Bearer ${localStorage.getItem('gymtrack_token')}`,
    'Accept': 'application/json',
    ...(json ? { 'Content-Type': 'application/json' } : {})
});

const EJERCICIO_VACIO = { nombre: '', series: 3, repeticiones: '10-12', descanso: '60s' };

const inputStyle = { background: '#111', border: '1px solid #333', borderRadius: '8px', padding: '8px 10px', color: '#fff', fontSize: '13px', width: '100%', boxSizing: 'border-box' };

export default function RutinaClienteEditor({ clienteId }) {
    const [loading, setLoading] = useState(true);
    const [rutina, setRutina] = useState(null);       // datos guardados
    const [dias, setDias] = useState([]);              // borrador editable
    const [nota, setNota] = useState('');
    const [catalogo, setCatalogo] = useState([]);
    const [guardando, setGuardando] = useState(false);
    const [mensaje, setMensaje] = useState(null);
    const [diaAbierto, setDiaAbierto] = useState(0);
    // Solo los planes Trimestral y Anual incluyen la revisión de la rutina por un entrenador
    const [infoPlan, setInfoPlan] = useState({ plan: null, puede_revisar: true });

    const cargar = useCallback(async () => {
        setLoading(true);
        setMensaje(null);
        try {
            const res = await fetch(`/api/entrenador/clientes/${clienteId}/rutina`, { headers: authHeaders() });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                setRutina(data.rutina);
                setInfoPlan({ plan: data.cliente?.plan || null, puede_revisar: data.cliente?.puede_revisar !== false });
                setDias(JSON.parse(JSON.stringify(data.rutina?.dias || [])));
                setNota(data.rutina?.revision_entrenador?.nota || '');
                setDiaAbierto(0);
            } else {
                setMensaje({ type: 'error', text: data.message || 'No se pudo cargar la rutina del cliente.' });
            }
        } catch {
            setMensaje({ type: 'error', text: 'Error de conexión con el servidor.' });
        } finally {
            setLoading(false);
        }
    }, [clienteId]);

    useEffect(() => {
        cargar();
    }, [cargar]);

    // Catálogo de ejercicios para sugerir nombres al escribir
    useEffect(() => {
        fetch('/api/ejercicios', { headers: authHeaders() })
            .then(r => (r.ok ? r.json() : { ejercicios: [] }))
            .then(d => setCatalogo([...new Set((d.ejercicios || []).map(e => e.nombre).filter(Boolean))]))
            .catch(() => setCatalogo([]));
    }, []);

    const cambiarDia = (i, campo, valor) => setDias(prev => prev.map((d, idx) => idx === i ? { ...d, [campo]: valor } : d));
    const cambiarEjercicio = (i, j, campo, valor) => setDias(prev => prev.map((d, idx) => idx !== i ? d : {
        ...d,
        ejercicios: d.ejercicios.map((e, k) => k === j ? { ...e, [campo]: valor } : e)
    }));
    const agregarEjercicio = (i) => setDias(prev => prev.map((d, idx) => idx === i ? { ...d, ejercicios: [...(d.ejercicios || []), { ...EJERCICIO_VACIO }] } : d));
    const quitarEjercicio = (i, j) => setDias(prev => prev.map((d, idx) => idx === i ? { ...d, ejercicios: d.ejercicios.filter((_, k) => k !== j) } : d));

    const guardar = async () => {
        setGuardando(true);
        setMensaje(null);
        try {
            const res = await fetch(`/api/entrenador/clientes/${clienteId}/rutina`, {
                method: 'PUT',
                headers: authHeaders(true),
                body: JSON.stringify({
                    nota: nota.trim() || null,
                    dias: dias.map(d => ({ ...d, ejercicios: (d.ejercicios || []).map(e => ({ ...e, series: Number(e.series) || 1 })) }))
                })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                setRutina(prev => ({ ...prev, dias: data.rutina.dias, revision_entrenador: data.rutina.revision_entrenador }));
                setDias(JSON.parse(JSON.stringify(data.rutina.dias)));
                setMensaje({ type: 'success', text: data.message || 'Rutina actualizada.' });
            } else {
                const primero = data.errors ? Object.values(data.errors)[0]?.[0] : null;
                setMensaje({ type: 'error', text: primero || data.message || 'No se pudo guardar la rutina.' });
            }
        } catch {
            setMensaje({ type: 'error', text: 'Error de conexión con el servidor.' });
        } finally {
            setGuardando(false);
        }
    };

    if (loading) {
        return <div style={{ display: 'flex', justifyContent: 'center', padding: 'clamp(18px, 3vw, 40px)', color: '#ff6b35' }}><Loader2 className="animate-spin" size={32} /></div>;
    }

    if (!rutina) {
        return (
            <div className="glass-panel p-24" style={{ textAlign: 'center', color: '#888' }}>
                <Dumbbell size={36} style={{ opacity: 0.4, marginBottom: '10px' }} />
                <p style={{ margin: 0 }}>{mensaje?.text || 'Este cliente aún no tiene una rutina activa. Cuando la genere con la IA desde su panel podrás revisarla aquí.'}</p>
            </div>
        );
    }

    const hayCambios = JSON.stringify(dias) !== JSON.stringify(rutina.dias) || (nota || '') !== (rutina.revision_entrenador?.nota || '');
    const revision = rutina.revision_entrenador;

    return (
        <div style={{ animation: 'fadeIn 0.4s ease', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="glass-panel p-24" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div>
                    <h3 className="section-title flex-align-center gap-12" style={{ margin: 0 }}><Sparkles size={20} color="#ff6b35" /> Rutina generada por IA</h3>
                    <p style={{ margin: '6px 0 0', color: '#888', fontSize: '13px' }}>
                        Creada el {rutina.creada || '--'} · {dias.length} días
                        {revision
                            ? <span style={{ color: '#22c55e' }}> · <ShieldCheck size={13} style={{ verticalAlign: 'middle' }} /> Revisada por {revision.entrenador_nombre} el {new Date(revision.fecha).toLocaleDateString('es-CO')}</span>
                            : <span style={{ color: '#ff8c42' }}> · Sin revisar</span>}
                    </p>
                    {rutina.descripcion && <p style={{ margin: '8px 0 0', color: '#aaa', fontSize: '13px', maxWidth: '640px' }}>{rutina.descripcion}</p>}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    <button className="secondary-btn" onClick={() => { setDias(JSON.parse(JSON.stringify(rutina.dias))); setNota(revision?.nota || ''); }} disabled={!hayCambios || guardando} style={{ display: 'flex', alignItems: 'center', gap: '6px', opacity: hayCambios ? 1 : 0.5 }}>
                        <RotateCcw size={15} /> Descartar
                    </button>
                    <button className="primary-btn" onClick={guardar} disabled={!infoPlan.puede_revisar || guardando || (!hayCambios && revision)} title={!infoPlan.puede_revisar ? 'El plan del cliente no incluye revisión por entrenador' : undefined} style={{ display: 'flex', alignItems: 'center', gap: '6px', opacity: (!infoPlan.puede_revisar || guardando || (!hayCambios && revision)) ? 0.6 : 1 }}>
                        {guardando ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                        {revision ? 'Guardar cambios' : 'Aprobar y guardar'}
                    </button>
                </div>
            </div>

            {!infoPlan.puede_revisar && (
                <div style={{ padding: '10px 14px', borderRadius: '10px', fontSize: '14px', fontWeight: 600, background: 'rgba(255,140,66,0.12)', color: '#ff8c42' }}>
                    El {infoPlan.plan || 'plan'} de este cliente no incluye la revisión de rutina por entrenador (disponible desde el Plan Trimestral). Puedes consultar su rutina, pero no modificarla.
                </div>
            )}

            {mensaje && (
                <div style={{ padding: '10px 14px', borderRadius: '10px', fontSize: '14px', fontWeight: 600, background: mensaje.type === 'error' ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)', color: mensaje.type === 'error' ? '#ef4444' : '#22c55e' }}>
                    {mensaje.text}
                </div>
            )}

            <datalist id={`catalogo-ejercicios-${clienteId}`}>
                {catalogo.map(n => <option key={n} value={n} />)}
            </datalist>

            {dias.map((dia, i) => (
                <div key={i} className="glass-panel" style={{ borderRadius: '14px', overflow: 'hidden' }}>
                    <div onClick={() => setDiaAbierto(diaAbierto === i ? -1 : i)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '14px 18px', cursor: 'pointer', background: diaAbierto === i ? 'rgba(255,107,53,0.08)' : 'transparent' }}>
                        <span style={{ fontWeight: 700, color: '#fff' }}>{dia.dia || `Día ${i + 1}`} · <span style={{ color: '#ff8c42' }}>{dia.grupo_muscular}</span></span>
                        <span style={{ color: '#888', fontSize: '13px' }}>{(dia.ejercicios || []).length} ejercicios {diaAbierto === i ? '▲' : '▼'}</span>
                    </div>
                    {diaAbierto === i && (
                        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div className="r-fila" style={{ '--cols': '2fr 1fr 1fr', gap: '10px' }}>
                                <label style={{ fontSize: '12px', color: '#aaa' }}>Grupo muscular
                                    <input style={inputStyle} value={dia.grupo_muscular || ''} onChange={e => cambiarDia(i, 'grupo_muscular', e.target.value)} />
                                </label>
                                <label style={{ fontSize: '12px', color: '#aaa' }}>Duración
                                    <input style={inputStyle} value={dia.duracion_estimada || ''} onChange={e => cambiarDia(i, 'duracion_estimada', e.target.value)} placeholder="60 min" />
                                </label>
                                <label style={{ fontSize: '12px', color: '#aaa' }}>Intensidad
                                    <select style={inputStyle} value={dia.intensidad || ''} onChange={e => cambiarDia(i, 'intensidad', e.target.value)}>
                                        {['', 'Baja', 'Media', 'Media-Alta', 'Alta'].map(v => <option key={v} value={v}>{v || '—'}</option>)}
                                    </select>
                                </label>
                            </div>

                            <div className="r-fila r-ejercicio r-cabecera" style={{ '--cols': '3fr 70px 90px 80px 36px', gap: '8px', fontSize: '11px', color: '#666', textTransform: 'uppercase', fontWeight: 700 }}>
                                <span>Ejercicio</span><span>Series</span><span>Reps</span><span>Descanso</span><span></span>
                            </div>
                            {(dia.ejercicios || []).map((ej, j) => (
                                <div key={j} className="r-fila r-ejercicio" style={{ '--cols': '3fr 70px 90px 80px 36px', gap: '8px', alignItems: 'center' }}>
                                    <input style={inputStyle} list={`catalogo-ejercicios-${clienteId}`} value={ej.nombre || ''} onChange={e => cambiarEjercicio(i, j, 'nombre', e.target.value)} placeholder="Nombre del ejercicio" />
                                    <input style={inputStyle} type="number" min={1} max={10} value={ej.series ?? ''} onChange={e => cambiarEjercicio(i, j, 'series', e.target.value)} />
                                    <input style={inputStyle} value={ej.repeticiones ?? ''} onChange={e => cambiarEjercicio(i, j, 'repeticiones', e.target.value)} placeholder="8-10" />
                                    <input style={inputStyle} value={ej.descanso ?? ''} onChange={e => cambiarEjercicio(i, j, 'descanso', e.target.value)} placeholder="60s" />
                                    <button onClick={() => quitarEjercicio(i, j)} disabled={(dia.ejercicios || []).length <= 1} title="Quitar ejercicio" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', borderRadius: '8px', height: '34px', cursor: 'pointer', opacity: (dia.ejercicios || []).length <= 1 ? 0.4 : 1 }}>
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            ))}
                            <button onClick={() => agregarEjercicio(i)} disabled={(dia.ejercicios || []).length >= 15} style={{ alignSelf: 'flex-start', background: 'transparent', border: '1px dashed rgba(255,140,66,0.5)', color: '#ff8c42', borderRadius: '8px', padding: '8px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                                <Plus size={14} /> Añadir ejercicio
                            </button>
                        </div>
                    )}
                </div>
            ))}

            <div className="glass-panel p-24">
                <label style={{ display: 'block', fontSize: '13px', color: '#aaa', marginBottom: '8px' }}>Nota para el cliente (la verá en su pestaña Rutina)</label>
                <textarea rows={3} maxLength={1000} value={nota} onChange={e => setNota(e.target.value)} placeholder="Ej: Bajé el peso en sentadilla por tu molestia de rodilla. Prioriza la técnica esta semana." style={{ ...inputStyle, resize: 'vertical' }} />
            </div>
        </div>
    );
}
