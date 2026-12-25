import React, { useState } from 'react';
import { User, Activity, Edit3, Settings, Shield, Award, Users, Bot, MapPin, Building2, X, Save } from 'lucide-react';
import '../../estilos/tabs.css';
import EstadisticasTab from './EstadisticasTab';
import CertificacionesTab from './CertificacionesTab';

const API_URL = '/api';

const PerfilEntrenadorTab = ({ userData, token }) => {
    const [subTab, setSubTab] = useState('informacion');
    const [perfil, setPerfil] = useState(null);
    const [loading, setLoading] = useState(true);
    const [sesionesMes, setSesionesMes] = useState(null);
    const [valoracion, setValoracion] = useState(null);
    const [editOpen, setEditOpen] = useState(false);
    const [form, setForm] = useState({});
    const [saving, setSaving] = useState(false);
    const [saveMsg, setSaveMsg] = useState(null);

    React.useEffect(() => {
        if (token) {
            fetchData();
        } else {
            setLoading(false);
        }
    }, [token]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const headers = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' };
            const res = await fetch(`${API_URL}/me/perfil`, { headers });
            if (res.ok) {
                setPerfil(await res.json());
            }
            // "Sesiones este Mes" estaba fijo en 0: ahora sale de las estadísticas reales del entrenador
            const resStats = await fetch(`${API_URL}/entrenador/estadisticas`, { headers });
            if (resStats.ok) {
                const st = await resStats.json();
                setSesionesMes(st.sesiones_mes ?? 0);
                setValoracion(st.satisfaccion || null);
            }
        } catch (err) {
            console.error('Error cargando perfil:', err);
        }
        setLoading(false);
    };

    const user = perfil?.user || userData || {};
    const entrenador = perfil?.entrenador || user?.entrenador || {};

    const nombreCompleto = `${user.nombre || ''} ${user.apellido || ''}`.trim() || 'Entrenador';
    const initials = nombreCompleto.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'E';

    const calcularEdad = (fecha) => {
        if (!fecha) return null;
        const nac = new Date(fecha);
        if (isNaN(nac)) return null;
        const hoy = new Date();
        let edad = hoy.getFullYear() - nac.getFullYear();
        const m = hoy.getMonth() - nac.getMonth();
        if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
        return edad;
    };
    const edad = entrenador.edad || calcularEdad(entrenador.fecha_nacimiento);

    // horarios se guarda como JSON (array u objeto); antes se intentaba pintar el objeto directamente
    const formatearHorarios = (h) => {
        if (!h) return '--';
        let val = h;
        if (typeof val === 'string') {
            try { val = JSON.parse(val); } catch { return val; }
        }
        if (Array.isArray(val)) {
            return val.map(x => (typeof x === 'object' && x !== null) ? Object.values(x).join(' ') : String(x)).join(', ') || '--';
        }
        if (typeof val === 'object' && val !== null) {
            return Object.entries(val).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join('-') : v}`).join(', ') || '--';
        }
        return String(val);
    };

    const abrirEdicion = () => {
        setForm({
            nombre: user.nombre || '',
            apellido: user.apellido || '',
            especialidad: entrenador.especialidad || '',
            experiencia_anios: entrenador.experiencia_anios ?? '',
            capacidad_maxima: entrenador.capacidad_maxima ?? '',
            contacto: entrenador.contacto || '',
            direccion: entrenador.direccion || '',
            emergencia: entrenador.emergencia || '',
            fecha_nacimiento: entrenador.fecha_nacimiento ? String(entrenador.fecha_nacimiento).substring(0, 10) : '',
            objetivos_profesionales: entrenador.objetivos_profesionales || '',
        });
        setSaveMsg(null);
        setEditOpen(true);
    };

    const guardarPerfil = async (e) => {
        e.preventDefault();
        if (!form.nombre?.trim()) {
            setSaveMsg({ type: 'error', text: 'El nombre es obligatorio.' });
            return;
        }
        setSaving(true);
        setSaveMsg(null);
        const payload = { ...form };
        ['experiencia_anios', 'capacidad_maxima'].forEach(k => {
            payload[k] = payload[k] === '' ? null : Number(payload[k]);
        });
        if (!payload.fecha_nacimiento) payload.fecha_nacimiento = null;
        try {
            const res = await fetch(`${API_URL}/me/perfil`, {
                method: 'PUT',
                headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                const firstError = data.errors ? Object.values(data.errors)[0]?.[0] : null;
                setSaveMsg({ type: 'error', text: firstError || data.message || 'No se pudo guardar el perfil.' });
            } else {
                setEditOpen(false);
                await fetchData();
            }
        } catch {
            setSaveMsg({ type: 'error', text: 'Error de conexión con el servidor.' });
        }
        setSaving(false);
    };

    const inputStyle = { width: '100%', background: '#111', border: '1px solid #333', borderRadius: '10px', padding: '10px 12px', color: '#fff', fontSize: '14px', boxSizing: 'border-box' };
    const labelStyle = { display: 'block', color: '#aaa', fontSize: '12px', marginBottom: '6px' };
    const campo = (key, label, type = 'text', extra = {}) => (
        <div>
            <label style={labelStyle}>{label}</label>
            <input type={type} value={form[key] ?? ''} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} style={inputStyle} {...extra} />
        </div>
    );

    const renderTiposEntrenamiento = (tipos) => {
        if (!tipos) return <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px' }}>--</span>;
        let arr = [];
        try {
            arr = JSON.parse(tipos);
        } catch {
            arr = tipos.toString().split(',').map(t => t.trim());
        }

        if (!Array.isArray(arr) || arr.length === 0) return <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px' }}>--</span>;

        return (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end', maxWidth: '280px' }}>
                {arr.map((tipo, idx) => (
                    <span key={idx} style={{ background: 'rgba(255, 107, 53, 0.1)', color: '#ff6b35', padding: '4px 10px', borderRadius: '12px', fontSize: '12px', border: '1px solid rgba(255, 107, 53, 0.2)' }}>
                        {tipo}
                    </span>
                ))}
            </div>
        );
    };

    if (loading) {
        return (
            <div className="tab-container" style={{ animation: 'fadeIn 0.5s ease', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '50vh' }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ width: 40, height: 40, border: '3px solid rgba(255,107,53,0.3)', borderTop: '3px solid #ff6b35', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }}></div>
                    <p className="text-secondary">Cargando perfil...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="tab-content-wrapper" style={{ animation: 'fadeIn 0.5s ease', padding: '20px 0' }}>

            {/* Trainer Header Card */}
            <div className="glass-panel" style={{ padding: 'clamp(16px, 2.6vw, 30px)', borderRadius: '16px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(14px, 2vw, 24px)', minWidth: 0 }}>
                        <div style={{ width: 'clamp(64px, 8vw, 100px)', aspectRatio: '1', flexShrink: 0, borderRadius: '16px', background: 'linear-gradient(135deg, #ff8c42, #ff6b35)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'clamp(20px, 2.4vw, 32px)', fontWeight: 'bold', color: '#fff', boxShadow: '0 8px 16px rgba(255, 107, 53, 0.3)' }}>
                            {initials}
                        </div>
                        <div>
                            <h1 className="glow-text" style={{ fontSize: 'clamp(20px, 2.4vw, 32px)', margin: '0 0 8px 0' }}>{nombreCompleto}</h1>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', color: '#aaa', fontSize: '14px', alignItems: 'center' }}>
                                <span style={{ color: '#fff', background: '#d6541f', padding: '4px 12px', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' }}>Entrenador Personal</span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MapPin size={14} /> GYMTRACK</span>
                                {entrenador.especialidad && <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Building2 size={14} /> {entrenador.especialidad}</span>}
                            </div>
                        </div>
                    </div>
                    <button className="secondary-btn" onClick={abrirEdicion} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Edit3 size={16} /> Editar Perfil
                    </button>
                </div>

                <div className="r-grid-4" style={{ gap: 'clamp(12px, 1.6vw, 20px)', marginTop: '30px' }}>
                    <div style={{ background: '#1c1c1e', padding: 'clamp(14px, 1.6vw, 20px)', borderRadius: '12px', border: '1px solid #333' }}>
                        <p style={{ color: '#aaa', fontSize: '12px', margin: '0 0 8px 0' }}>Capacidad Máxima</p>
                        <h2 style={{ fontSize: '28px', color: '#fff', margin: 0 }}>{entrenador.capacidad_maxima ?? '--'}</h2>
                    </div>
                    <div style={{ background: '#1c1c1e', padding: 'clamp(14px, 1.6vw, 20px)', borderRadius: '12px', border: '1px solid #333' }}>
                        <p style={{ color: '#aaa', fontSize: '12px', margin: '0 0 8px 0' }}>Años de Experiencia</p>
                        <h2 style={{ fontSize: '28px', color: '#fff', margin: 0 }}>{entrenador.experiencia_anios !== undefined && entrenador.experiencia_anios !== null ? entrenador.experiencia_anios : '--'} años</h2>
                    </div>
                    <div style={{ background: '#1c1c1e', padding: 'clamp(14px, 1.6vw, 20px)', borderRadius: '12px', border: '1px solid #333' }}>
                        <p style={{ color: '#aaa', fontSize: '12px', margin: '0 0 8px 0' }}>Sesiones este Mes</p>
                        <h2 style={{ fontSize: '28px', color: '#fff', margin: 0 }}>{sesionesMes ?? '--'}</h2>
                    </div>
                    <div style={{ background: '#1c1c1e', padding: 'clamp(14px, 1.6vw, 20px)', borderRadius: '12px', border: '1px solid #333' }}>
                        <p style={{ color: '#aaa', fontSize: '12px', margin: '0 0 8px 0' }}>Valoración de clientes</p>
                        <h2 style={{ fontSize: '28px', color: '#ffb703', margin: 0 }}>
                            {valoracion?.total_valoraciones > 0 ? `★ ${valoracion.promedio}` : '--'}
                            {valoracion?.total_valoraciones > 0 && <span style={{ fontSize: '13px', color: '#888', fontWeight: 400 }}> ({valoracion.total_valoraciones})</span>}
                        </h2>
                    </div>
                </div>
            </div>

            {/* Sub-Navigation */}
            <div className="r-pestanas" style={{ gap: '10px', marginBottom: '24px', paddingBottom: '10px' }}>
                <button onClick={() => setSubTab('informacion')} style={{ background: subTab === 'informacion' ? '#cf5c2a' : 'transparent', border: subTab === 'informacion' ? '1px solid #ff6b35' : '1px solid #333', color: '#fff', padding: '10px 20px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.3s' }}>
                    <User size={16} /> Información Personal
                </button>
                <button onClick={() => setSubTab('estadisticas')} style={{ background: subTab === 'estadisticas' ? '#cf5c2a' : 'transparent', border: subTab === 'estadisticas' ? '1px solid #ff6b35' : '1px solid #333', color: '#fff', padding: '10px 20px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.3s' }}>
                    <Activity size={16} /> Estadísticas
                </button>
                <button onClick={() => setSubTab('clientes')} style={{ background: subTab === 'clientes' ? '#cf5c2a' : 'transparent', border: subTab === 'clientes' ? '1px solid #ff6b35' : '1px solid #333', color: '#fff', padding: '10px 20px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.3s' }}>
                    <Users size={16} /> Mis Clientes
                </button>
                <button onClick={() => setSubTab('certificaciones')} style={{ background: subTab === 'certificaciones' ? '#cf5c2a' : 'transparent', border: subTab === 'certificaciones' ? '1px solid #ff6b35' : '1px solid #333', color: '#fff', padding: '10px 20px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.3s' }}>
                    <Award size={16} /> Certificaciones
                </button>
                <button onClick={() => setSubTab('fitbot')} style={{ background: subTab === 'fitbot' ? '#cf5c2a' : 'transparent', border: subTab === 'fitbot' ? '1px solid #ff6b35' : '1px solid #333', color: '#fff', padding: '10px 20px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.3s' }}>
                    <Bot size={16} /> Fit Bot
                </button>
            </div>

            {/* Sub-Tabs Content */}
            {subTab === 'informacion' && (
                <div className="r-split" style={{ gap: 'clamp(12px, 1.9vw, 24px)', animation: 'fadeIn 0.3s ease' }}>
                    <div className="glass-panel" style={{ padding: 'clamp(16px, 2.6vw, 30px)', borderRadius: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
                            <div style={{ background: 'rgba(255,107,53,0.1)', padding: '10px', borderRadius: '50%' }}>
                                <User color="#ff6b35" size={20} />
                            </div>
                            <h2 style={{ fontSize: '20px', margin: 0, color: '#fff' }}>Datos Personales</h2>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #333', paddingBottom: '16px' }}>
                                <span style={{ color: '#888', fontSize: '14px' }}>Nombre Completo</span>
                                <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px' }}>{nombreCompleto}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #333', paddingBottom: '16px' }}>
                                <span style={{ color: '#888', fontSize: '14px' }}>Email</span>
                                <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px' }}>{user.email || '--'}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #333', paddingBottom: '16px' }}>
                                <span style={{ color: '#888', fontSize: '14px' }}>Teléfono</span>
                                <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px' }}>{entrenador.contacto || '--'}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #333', paddingBottom: '16px' }}>
                                <span style={{ color: '#888', fontSize: '14px' }}>Edad</span>
                                <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px' }}>{edad ?? '--'}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #333', paddingBottom: '16px' }}>
                                <span style={{ color: '#888', fontSize: '14px' }}>Dirección</span>
                                <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px' }}>{entrenador.direccion || '--'}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #333', paddingBottom: '16px' }}>
                                <span style={{ color: '#888', fontSize: '14px' }}>Rol</span>
                                <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px', textTransform: 'capitalize' }}>{user.rol || 'Entrenador'}</span>
                            </div>
                        </div>
                    </div>

                    <div className="glass-panel" style={{ padding: 'clamp(16px, 2.6vw, 30px)', borderRadius: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
                            <div style={{ background: 'rgba(255,107,53,0.1)', padding: '10px', borderRadius: '50%' }}>
                                <Award color="#ff6b35" size={20} />
                            </div>
                            <h2 style={{ fontSize: '20px', margin: 0, color: '#fff' }}>Datos Profesionales</h2>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #333', paddingBottom: '16px' }}>
                                <span style={{ color: '#888', fontSize: '14px' }}>Especialización Principal</span>
                                <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px' }}>{entrenador.especialidad || '--'}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #333', paddingBottom: '16px' }}>
                                <span style={{ color: '#888', fontSize: '14px' }}>Certificación Principal</span>
                                <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px' }}>{entrenador.certificacion || '--'}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #333', paddingBottom: '16px' }}>
                                <span style={{ color: '#888', fontSize: '14px' }}>Horario de Trabajo</span>
                                <span style={{ color: '#fff', fontWeight: '500', fontSize: '14px' }}>{formatearHorarios(entrenador.horarios)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #333', paddingBottom: '16px' }}>
                                <span style={{ color: '#888', fontSize: '14px' }}>Tipos de Entrenamiento</span>
                                {renderTiposEntrenamiento(entrenador.tipos_entrenamiento)}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {subTab === 'estadisticas' && <EstadisticasTab />}

            {subTab === 'certificaciones' && <CertificacionesTab />}

            {subTab === 'clientes' && (
                <div className="glass-panel" style={{ padding: 'clamp(16px, 2.6vw, 30px)', borderRadius: '16px', color: '#aaa' }}>
                    Gestiona a tus clientes desde la pestaña <b style={{ color: '#fff' }}>Clientes</b> del menú lateral: allí puedes ver su progreso, actualizar su información de salud e invitar nuevos clientes.
                </div>
            )}

            {subTab === 'fitbot' && (
                <div className="glass-panel" style={{ padding: 'clamp(16px, 2.6vw, 30px)', borderRadius: '16px', color: '#aaa' }}>
                    Fit Bot (asistente con Gemini) genera las rutinas y planes de alimentación de tus clientes. Puedes revisar los planes generados en la pestaña <b style={{ color: '#fff' }}>Plan Nutricional</b>.
                </div>
            )}

            {editOpen && (
                <div onClick={() => !saving && setEditOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }}>
                    <form onClick={e => e.stopPropagation()} onSubmit={guardarPerfil} className="glass-panel" style={{ background: '#1c1c1e', width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto', padding: '28px', borderRadius: '16px', border: '1px solid #333' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <h2 style={{ margin: 0, color: '#fff', fontSize: '20px' }}>Editar perfil</h2>
                            <button type="button" onClick={() => setEditOpen(false)} style={{ background: 'transparent', border: 'none', color: '#aaa', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        <div className="r-grid-2" style={{ gap: '16px' }}>
                            {campo('nombre', 'Nombre *')}
                            {campo('apellido', 'Apellido')}
                            {campo('especialidad', 'Especialidad')}
                            {campo('contacto', 'Teléfono')}
                            {campo('experiencia_anios', 'Años de experiencia', 'number', { min: 0, max: 80 })}
                            {campo('capacidad_maxima', 'Capacidad máxima de clientes', 'number', { min: 0, max: 500 })}
                            {campo('fecha_nacimiento', 'Fecha de nacimiento', 'date')}
                            {campo('emergencia', 'Contacto de emergencia')}
                            <div style={{ gridColumn: '1 / -1' }}>{campo('direccion', 'Dirección')}</div>
                            <div style={{ gridColumn: '1 / -1' }}>
                                <label style={labelStyle}>Objetivos profesionales</label>
                                <textarea rows={3} value={form.objetivos_profesionales ?? ''} onChange={e => setForm(f => ({ ...f, objetivos_profesionales: e.target.value }))} style={{ ...inputStyle, resize: 'vertical' }} />
                            </div>
                        </div>
                        {saveMsg && <p style={{ color: saveMsg.type === 'error' ? '#ef4444' : '#22c55e', fontSize: '13px', marginTop: '16px' }}>{saveMsg.text}</p>}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                            <button type="button" className="secondary-btn" onClick={() => setEditOpen(false)} disabled={saving}>Cancelar</button>
                            <button type="submit" className="primary-btn" disabled={saving} style={{ display: 'flex', alignItems: 'center', gap: '8px', opacity: saving ? 0.7 : 1 }}>
                                <Save size={16} /> {saving ? 'Guardando...' : 'Guardar cambios'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default PerfilEntrenadorTab;
