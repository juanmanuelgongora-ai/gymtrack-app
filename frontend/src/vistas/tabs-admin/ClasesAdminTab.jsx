import React, { useState, useEffect } from 'react';
import {
    Plus,
    Calendar,
    Clock,
    Users,
    CheckCircle,
    RefreshCw,
    BookOpen,
    X,
    Loader2,
    Edit3,
    Trash2,
    AlertTriangle,
    MapPin
} from 'lucide-react';
import { hoyISO, fechaDeClase, fechaClaseTexto, ordenarClases } from '../../logica/fechasClase';

const SALAS = ['Sala A', 'Sala Zen', 'Sala Ciclo', 'Zona Pesas'];
const COLORES = ['#ff8c42', '#2ecc71', '#3b82f6', '#a855f7', '#e74c3c', '#f1c40f'];
const ESTADOS = [
    { value: 'programada', label: 'Programada', color: '#2ecc71', bg: 'rgba(46,204,113,0.1)' },
    { value: 'en progreso', label: 'En progreso', color: '#ff8c42', bg: 'rgba(255,140,66,0.1)' },
    { value: 'completa', label: 'Completa', color: '#e74c3c', bg: 'rgba(231,76,60,0.1)' },
];

const CLASE_VACIA = {
    nombre: '',
    instructor_id: '',
    sala: 'Sala A',
    fecha: '',
    horario_inicio: '08:00',
    horario_fin: '09:00',
    capacidad_max: 20,
    color: '#ff8c42'
};

const primerError = (data, fallback) => {
    if (data?.errors) {
        const first = Object.values(data.errors)[0];
        if (Array.isArray(first) && first[0]) return first[0];
    }
    return data?.message || fallback;
};

const hora = (h) => (h ? String(h).substring(0, 5) : '--:--');

const inputStyle = { width: '100%', padding: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: 'white', boxSizing: 'border-box' };
const labelStyle = { display: 'block', marginBottom: '8px', fontSize: '14px', color: '#888' };

const ClasesAdminTab = () => {
    const [clases, setClases] = useState([]);
    const [entrenadores, setEntrenadores] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(CLASE_VACIA);
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [filtroEstado, setFiltroEstado] = useState('todas');
    const [notice, setNotice] = useState(null);

    const token = localStorage.getItem('gymtrack_token');
    const headers = (json = false) => ({
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json',
        ...(json ? { 'Content-Type': 'application/json' } : {})
    });

    const mostrarAviso = (type, text) => {
        setNotice({ type, text });
        setTimeout(() => setNotice(null), 4000);
    };

    const fetchData = async (silencioso = false) => {
        if (silencioso) setRefreshing(true); else setLoading(true);
        try {
            const [clasesRes, usersRes] = await Promise.all([
                fetch('/api/clases', { headers: headers() }),
                fetch('/api/admin/users', { headers: headers() })
            ]);

            if (clasesRes.ok) {
                const clasesData = await clasesRes.json();
                setClases(Array.isArray(clasesData) ? clasesData : []);
            } else {
                mostrarAviso('error', 'No se pudieron cargar las clases.');
            }

            if (usersRes.ok) {
                const usersData = await usersRes.json();
                // Solo entrenadores activos y aprobados pueden dictar clases
                setEntrenadores((Array.isArray(usersData) ? usersData : []).filter(u =>
                    u.rol === 'entrenador' && u.activo && (!u.estado_entrenador || u.estado_entrenador === 'aprobado')
                ));
            }
        } catch (error) {
            console.error('Error fetching data:', error);
            mostrarAviso('error', 'Error de conexión con el servidor.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const abrirNueva = () => {
        setEditingId(null);
        setForm({ ...CLASE_VACIA, fecha: hoyISO() });
        setFormError('');
        setShowModal(true);
    };

    const abrirEdicion = (clase) => {
        setEditingId(clase.id);
        setForm({
            nombre: clase.nombre || '',
            instructor_id: clase.instructor_id || '',
            sala: clase.sala || 'Sala A',
            fecha: fechaDeClase(clase),
            horario_inicio: hora(clase.horario_inicio),
            horario_fin: hora(clase.horario_fin),
            capacidad_max: clase.capacidad_max || 20,
            color: clase.color || '#ff8c42'
        });
        setFormError('');
        setShowModal(true);
    };

    const handleGuardar = async (e) => {
        e.preventDefault();
        setFormError('');
        if (form.horario_fin <= form.horario_inicio) {
            setFormError('La hora de fin debe ser posterior a la hora de inicio.');
            return;
        }
        // Las clases se eliminan al terminar: no tiene sentido crear una que ya pasó
        const ahora = new Date();
        const horaActual = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
        if (form.fecha < hoyISO() || (form.fecha === hoyISO() && form.horario_fin <= horaActual)) {
            setFormError('Ese horario ya terminó. Elige una hora de fin posterior a la actual u otra fecha.');
            return;
        }
        setSaving(true);
        try {
            const res = await fetch(editingId ? `/api/clases/${editingId}` : '/api/clases', {
                method: editingId ? 'PUT' : 'POST',
                headers: headers(true),
                body: JSON.stringify({ ...form, capacidad_max: Number(form.capacidad_max) })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                setShowModal(false);
                mostrarAviso('success', editingId ? 'Clase actualizada.' : 'Clase creada.');
                fetchData(true);
            } else {
                // Antes los errores de validación se ignoraban y el modal no decía nada
                setFormError(primerError(data, 'No se pudo guardar la clase.'));
            }
        } catch (error) {
            console.error('Error saving class:', error);
            setFormError('Error de conexión con el servidor.');
        } finally {
            setSaving(false);
        }
    };

    const handleEliminar = async () => {
        const clase = confirmDelete;
        setConfirmDelete(null);
        try {
            const res = await fetch(`/api/clases/${clase.id}`, { method: 'DELETE', headers: headers() });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                mostrarAviso('success', `Clase "${clase.nombre}" eliminada.`);
                setClases(prev => prev.filter(c => c.id !== clase.id));
            } else {
                mostrarAviso('error', primerError(data, 'No se pudo eliminar la clase.'));
            }
        } catch {
            mostrarAviso('error', 'Error de conexión con el servidor.');
        }
    };

    const cambiarEstado = async (clase, estado) => {
        if (clase.estado === estado) return;
        try {
            const res = await fetch(`/api/clases/${clase.id}/status`, {
                method: 'PATCH',
                headers: headers(true),
                body: JSON.stringify({ estado })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                setClases(prev => prev.map(c => c.id === clase.id ? { ...c, estado } : c));
            } else {
                mostrarAviso('error', primerError(data, 'No se pudo cambiar el estado.'));
            }
        } catch {
            mostrarAviso('error', 'Error de conexión con el servidor.');
        }
    };

    // Estadísticas reales (antes: "Asistencias" = clases × 12 y "Ocupación" fija en 75%)
    const totalInscritos = clases.reduce((acc, c) => acc + (Number(c.inscritos) || 0), 0);
    const totalCupos = clases.reduce((acc, c) => acc + (Number(c.capacidad_max) || 0), 0);
    const ocupacion = totalCupos > 0 ? Math.round((totalInscritos / totalCupos) * 100) : 0;
    const enCurso = clases.filter(c => c.estado === 'en progreso').length;

    const stats = [
        { label: 'Clases', value: clases.length.toString(), detail: `${clases.filter(c => c.estado === 'programada').length} programadas`, icon: <BookOpen size={20} /> },
        { label: 'Inscritos', value: totalInscritos.toString(), detail: 'Reservas de clientes', icon: <Users size={20} /> },
        { label: 'En curso', value: enCurso.toString(), detail: `${new Set(clases.map(c => c.sala)).size} salas en uso`, icon: <CheckCircle size={20} /> },
        { label: 'Ocupación', value: `${ocupacion}%`, detail: `${totalInscritos}/${totalCupos} cupos`, icon: <Calendar size={20} /> },
    ];

    const salas = SALAS.map(name => {
        const deSala = clases.filter(c => c.sala === name);
        const inUse = deSala.some(c => c.estado === 'en progreso');
        const scheduled = deSala.some(c => c.estado === 'programada');
        const cupos = deSala.reduce((a, c) => a + (Number(c.capacidad_max) || 0), 0);
        const inscritos = deSala.reduce((a, c) => a + (Number(c.inscritos) || 0), 0);
        return {
            name,
            clases: deSala.length,
            status: inUse ? 'Ocupada' : (scheduled ? 'Reservada' : 'Disponible'),
            usage: cupos > 0 ? Math.round((inscritos / cupos) * 100) : 0
        };
    });

    const clasesFiltradas = clases
        .filter(c => filtroEstado === 'todas' || c.estado === filtroEstado)
        .sort(ordenarClases);

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: '#ff8c42' }}>
                <Loader2 size={48} className="animate-spin" />
            </div>
        );
    }

    return (
        <div className="tab-container" style={{ animation: 'fadeIn 0.5s ease', width: '100%', position: 'relative' }}>
            {notice && (
                <div style={{ position: 'fixed', top: '24px', right: '24px', maxWidth: 'calc(100vw - 48px)', zIndex: 1200, padding: '14px 20px', borderRadius: '12px', background: notice.type === 'error' ? 'rgba(255,77,77,0.15)' : 'rgba(46,204,113,0.15)', border: `1px solid ${notice.type === 'error' ? '#ff4d4d' : '#2ecc71'}`, color: notice.type === 'error' ? '#ff4d4d' : '#2ecc71', fontWeight: '600', fontSize: '14px', backdropFilter: 'blur(10px)' }}>
                    {notice.text}
                </div>
            )}

            {/* Modal Crear / Editar Clase */}
            {showModal && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', padding: '16px',
                    background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    zIndex: 1000, backdropFilter: 'blur(8px)'
                }}>
                    <div className="glass-panel r-modal" style={{ width: '100%', maxWidth: '520px', maxHeight: '92vh', overflowY: 'auto', padding: 'clamp(18px, 3vw, 40px)', borderRadius: '24px', border: '1px solid rgba(255,140,66,0.3)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                            <h2 className="glow-text">{editingId ? 'Editar Clase' : 'Nueva Clase'}</h2>
                            <X size={24} cursor="pointer" onClick={() => setShowModal(false)} />
                        </div>
                        <form onSubmit={handleGuardar} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            <div>
                                <label style={labelStyle}>Nombre de la Clase</label>
                                <input type="text" className="glass-input" value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} required maxLength={255} style={inputStyle} />
                            </div>
                            <div>
                                <label style={labelStyle}>Instructor</label>
                                <select className="glass-input" value={form.instructor_id} onChange={e => setForm({ ...form, instructor_id: e.target.value })} required style={inputStyle}>
                                    <option value="" style={{ background: '#111' }}>Seleccionar Entrenador</option>
                                    {entrenadores.map(en => (
                                        <option key={en.id} value={en.id} style={{ background: '#111' }}>{en.nombre} {en.apellido}</option>
                                    ))}
                                </select>
                                {entrenadores.length === 0 && (
                                    <p style={{ color: '#ff8c42', fontSize: '12px', margin: '6px 0 0' }}>No hay entrenadores activos y aprobados. Aprueba una solicitud o crea un entrenador en Miembros.</p>
                                )}
                            </div>
                            <div>
                                <label style={labelStyle}>Fecha de la clase</label>
                                <input type="date" className="glass-input" min={hoyISO()} value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} required style={inputStyle} />
                                <p style={{ color: '#888', fontSize: '12px', margin: '6px 0 0' }}>La clase se elimina automáticamente cuando termina su horario.</p>
                            </div>
                            <div className="r-grid-2" style={{ gap: '16px' }}>
                                <div>
                                    <label style={labelStyle}>Horario Inicio</label>
                                    <input type="time" className="glass-input" value={form.horario_inicio} onChange={e => setForm({ ...form, horario_inicio: e.target.value })} required style={inputStyle} />
                                </div>
                                <div>
                                    <label style={labelStyle}>Horario Fin</label>
                                    <input type="time" className="glass-input" value={form.horario_fin} onChange={e => setForm({ ...form, horario_fin: e.target.value })} required style={inputStyle} />
                                </div>
                            </div>
                            <div className="r-grid-2" style={{ gap: '16px' }}>
                                <div>
                                    <label style={labelStyle}>Sala</label>
                                    <select className="glass-input" value={form.sala} onChange={e => setForm({ ...form, sala: e.target.value })} style={inputStyle}>
                                        {SALAS.map(s => <option key={s} value={s} style={{ background: '#111' }}>{s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label style={labelStyle}>Capacidad Max</label>
                                    <input type="number" min={1} max={500} className="glass-input" value={form.capacidad_max} onChange={e => setForm({ ...form, capacidad_max: e.target.value })} required style={inputStyle} />
                                </div>
                            </div>
                            <div>
                                <label style={labelStyle}>Color</label>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    {COLORES.map(c => (
                                        <button type="button" key={c} onClick={() => setForm({ ...form, color: c })} aria-label={`Color ${c}`}
                                            style={{ width: '32px', height: '32px', borderRadius: '50%', background: c, cursor: 'pointer', border: form.color === c ? '3px solid #fff' : '2px solid transparent' }} />
                                    ))}
                                </div>
                            </div>
                            {formError && <p style={{ color: '#ff4d4d', fontSize: '13px', margin: 0 }}>{formError}</p>}
                            <button type="submit" disabled={saving} className="primary-btn pulse-glow" style={{ marginTop: '12px', opacity: saving ? 0.7 : 1 }}>
                                {saving ? 'Guardando...' : (editingId ? 'Guardar cambios' : 'Guardar Clase')}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirmar eliminación */}
            {confirmDelete && (
                <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', padding: '16px', background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                    <div className="glass-panel r-modal" style={{ width: '100%', maxWidth: '380px', padding: 'clamp(16px, 2.5vw, 32px)', borderRadius: '24px', textAlign: 'center' }}>
                        <div style={{ background: 'rgba(255,77,77,0.1)', color: '#ff4d4d', width: '64px', height: '64px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
                            <AlertTriangle size={32} />
                        </div>
                        <h2 style={{ margin: '0 0 12px 0', fontSize: '20px' }}>¿Eliminar clase?</h2>
                        <p style={{ color: '#888', fontSize: '14px', lineHeight: '1.5', marginBottom: '32px' }}>
                            Se eliminará <strong>{confirmDelete.nombre}</strong>{Number(confirmDelete.inscritos) > 0 ? ` y sus ${confirmDelete.inscritos} reservas` : ''}. Esta acción no se puede deshacer.
                        </p>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button onClick={() => setConfirmDelete(null)} style={{ flex: 1, padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.05)', border: 'none', color: '#fff', fontWeight: '600', cursor: 'pointer' }}>Cancelar</button>
                            <button onClick={handleEliminar} style={{ flex: 1, padding: '12px', borderRadius: '12px', background: '#ff4d4d', border: 'none', color: '#fff', fontWeight: '600', cursor: 'pointer' }}>Eliminar</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Header Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: 'clamp(24px, 3.5vw, 48px)' }}>
                <h1 className="glow-text" style={{ fontSize: 'clamp(1.9rem, 6vw, 3.5rem)', margin: 0 }}>Clases</h1>
                <div style={{ display: 'flex', gap: '16px' }}>
                    <button className="glass-panel" style={{ padding: '12px 24px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', border: '1px solid rgba(255,140,66,0.3)', color: '#ff8c42', background: 'rgba(255,140,66,0.05)', fontWeight: '600' }} onClick={() => fetchData(true)} disabled={refreshing}>
                        <RefreshCw size={20} className={refreshing ? 'animate-spin' : ''} /> Actualizar
                    </button>
                    <button onClick={abrirNueva} style={{
                        padding: '12px 28px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '10px',
                        cursor: 'pointer', border: 'none', background: 'var(--primary-gradient)', color: '#fff',
                        fontWeight: '700', fontSize: '15px', boxShadow: '0 10px 20px rgba(255,140,66,0.3)'
                    }}>
                        <Plus size={22} /> Nueva Clase
                    </button>
                </div>
            </div>

            {/* Stats Bar */}
            <div className="r-grid-4" style={{ gap: 'clamp(16px, 2.5vw, 32px)', marginBottom: 'clamp(24px, 3.5vw, 48px)' }}>
                {stats.map((stat, idx) => (
                    <div key={idx} className="glass-panel" style={{ padding: 'clamp(16px, 2.5vw, 32px)', borderRadius: '24px' }}>
                        <div className="r-indicador" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                            <div style={{ color: '#ff8c42', background: 'rgba(255,140,66,0.1)', padding: 'clamp(10px, 1.2vw, 16px)', borderRadius: '16px' }}>
                                {stat.icon}
                            </div>
                            <div>
                                <p style={{ color: '#888', fontSize: '14px', margin: '0', fontWeight: '500' }}>{stat.label}</p>
                                <h2 style={{ fontSize: 'clamp(20px, 2.4vw, 32px)', margin: '6px 0 0 0', fontWeight: '800' }}>{stat.value}</h2>
                                <p style={{ color: '#666', fontSize: '12px', margin: '4px 0 0' }}>{stat.detail}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="r-split" style={{ '--cols': '1.6fr 1fr', gap: 'clamp(16px, 2.5vw, 32px)' }}>
                {/* Class List */}
                <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', borderRadius: '24px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px', gap: '16px', flexWrap: 'wrap' }}>
                        <h3 style={{ margin: 0, fontSize: '24px', fontWeight: '700' }}>Horario de Clases</h3>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {[{ value: 'todas', label: 'Todas', color: '#fff' }, ...ESTADOS].map(est => (
                                <button key={est.value} onClick={() => setFiltroEstado(est.value)} style={{
                                    padding: '6px 14px', borderRadius: '100px', fontSize: '12px', fontWeight: '600', cursor: 'pointer',
                                    border: filtroEstado === est.value ? `1px solid ${est.color}` : '1px solid rgba(255,255,255,0.08)',
                                    background: filtroEstado === est.value ? 'rgba(255,255,255,0.06)' : 'transparent',
                                    color: filtroEstado === est.value ? est.color : '#888'
                                }}>{est.label}</button>
                            ))}
                        </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        {clasesFiltradas.length > 0 ? clasesFiltradas.map((clase) => {
                            const inscritos = Number(clase.inscritos) || 0;
                            const lleno = inscritos >= Number(clase.capacidad_max);
                            return (
                                <div key={clase.id} className="glass-panel" style={{
                                    padding: 'clamp(16px, 2vw, 24px)', borderRadius: '20px', background: 'rgba(255,255,255,0.01)',
                                    display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px',
                                    borderLeft: `5px solid ${clase.color || '#ff8c42'}`
                                }}>
                                    <div style={{ display: 'flex', gap: 'clamp(12px, 1.8vw, 24px)', alignItems: 'center', minWidth: 0, flex: '1 1 240px' }}>
                                        <div style={{ width: 'clamp(44px, 4.5vw, 60px)', aspectRatio: '1', flexShrink: 0, borderRadius: '16px', background: `${clase.color || '#ff8c42'}15`, color: clase.color || '#ff8c42', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <Clock size={28} />
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <h4 style={{ margin: '0 0 6px 0', fontSize: '18px', fontWeight: '700' }}>{clase.nombre}</h4>
                                            <div style={{ display: 'flex', gap: '16px', color: '#888', fontSize: '14px', flexWrap: 'wrap' }}>
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Users size={14} /> {clase.instructor ? `${clase.instructor.nombre} ${clase.instructor.apellido || ''}` : 'Sin instructor'}</span>
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Calendar size={14} /> {fechaClaseTexto(clase)}</span>
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Clock size={14} /> {hora(clase.horario_inicio)} - {hora(clase.horario_fin)}</span>
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><MapPin size={14} /> {clase.sala}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0, marginLeft: 'auto' }}>
                                        <div style={{ textAlign: 'right' }}>
                                            <p style={{ margin: '0 0 8px 0', fontSize: '18px', fontWeight: '800', color: lleno ? '#e74c3c' : '#fff' }}>{inscritos}/{clase.capacidad_max}</p>
                                            <select value={clase.estado} onChange={e => cambiarEstado(clase, e.target.value)} title="Cambiar estado"
                                                style={{
                                                    fontSize: '12px', padding: '6px 10px', borderRadius: '100px', fontWeight: '700', cursor: 'pointer',
                                                    border: 'none', outline: 'none',
                                                    background: (ESTADOS.find(e => e.value === clase.estado) || ESTADOS[0]).bg,
                                                    color: (ESTADOS.find(e => e.value === clase.estado) || ESTADOS[0]).color
                                                }}>
                                                {ESTADOS.map(e => <option key={e.value} value={e.value} style={{ background: '#111', color: '#fff' }}>{e.label}</option>)}
                                            </select>
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            <button onClick={() => abrirEdicion(clase)} title="Editar" style={{ background: 'rgba(255,140,66,0.1)', color: '#ff8c42', border: 'none', padding: '8px', borderRadius: '10px', cursor: 'pointer' }}><Edit3 size={16} /></button>
                                            <button onClick={() => setConfirmDelete(clase)} title="Eliminar" style={{ background: 'rgba(255,77,77,0.1)', color: '#ff4d4d', border: 'none', padding: '8px', borderRadius: '10px', cursor: 'pointer' }}><Trash2 size={16} /></button>
                                        </div>
                                    </div>
                                </div>
                            );
                        }) : (
                            <div style={{ textAlign: 'center', padding: 'clamp(18px, 3vw, 40px)', color: '#666' }}>
                                {clases.length === 0 ? 'Aún no hay clases. Crea la primera con "Nueva Clase".' : 'No hay clases con ese estado.'}
                            </div>
                        )}
                    </div>
                </div>

                {/* Side Panels */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                    <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', borderRadius: '24px' }}>
                        <h3 style={{ margin: '0 0 24px 0', fontSize: '20px', fontWeight: '700' }}>Disponibilidad de Salas</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                            {salas.map((sala) => (
                                <div key={sala.name} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                                        <span style={{ fontWeight: '700' }}>{sala.name} <span style={{ color: '#666', fontWeight: 400 }}>· {sala.clases} {sala.clases === 1 ? 'clase' : 'clases'}</span></span>
                                        <span style={{ color: sala.status === 'Ocupada' ? '#ff8c42' : '#2ecc71', fontWeight: '600' }}>{sala.status}</span>
                                    </div>
                                    <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px', overflow: 'hidden' }}>
                                        <div style={{
                                            width: `${sala.usage}%`, height: '100%',
                                            background: sala.usage > 90 ? '#ff4d4d' : (sala.usage > 60 ? '#ff8c42' : '#2ecc71'),
                                            borderRadius: '10px'
                                        }}></div>
                                    </div>
                                    <span style={{ color: '#666', fontSize: '12px' }}>{sala.usage}% de cupos reservados</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="glass-panel" style={{ padding: 'clamp(18px, 3vw, 40px)', borderRadius: '24px', background: 'rgba(255,140,66,0.1)', border: '1px solid rgba(255,140,66,0.2)' }}>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: '20px', color: '#ff8c42' }}>Capacidad General</h3>
                        <p style={{ margin: 0, fontSize: '48px', fontWeight: '900', color: '#fff' }}>{ocupacion}%</p>
                        <p style={{ margin: '12px 0 0 0', fontSize: '14px', color: '#aaa', lineHeight: '1.5' }}>Porcentaje de cupos reservados por los clientes sobre la capacidad total de todas las clases.</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ClasesAdminTab;
