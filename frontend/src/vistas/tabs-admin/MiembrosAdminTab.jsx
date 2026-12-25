import React, { useState, useEffect } from 'react';
import {
    Users,
    UserCheck,
    UserPlus,
    UserMinus,
    Search,
    Filter,
    MoreVertical,
    Mail,
    Phone,
    MapPin,
    X,
    Check,
    AlertTriangle,
    Loader2,
    ChevronDown,
    Edit3,
    CalendarPlus
} from 'lucide-react';

const authHeaders = (json = false) => {
    const token = localStorage.getItem('gymtrack_token');
    return {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json',
        ...(json ? { 'Content-Type': 'application/json' } : {})
    };
};

const primerError = (data, fallback) => {
    if (data?.errors) {
        const first = Object.values(data.errors)[0];
        if (Array.isArray(first) && first[0]) return first[0];
    }
    return data?.message || fallback;
};

const formatearFecha = (f) => {
    if (!f) return null;
    const d = new Date(String(f).length <= 10 ? `${f}T00:00:00` : f);
    return isNaN(d) ? null : d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
};

const MiembrosAdminTab = () => {
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showAddModal, setShowAddModal] = useState(false);
    const [showConfirmModal, setShowConfirmModal] = useState(null); // stores user to deactivate/activate
    const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState(null);
    const [showFilters, setShowFilters] = useState(false);
    const [rolFilter, setRolFilter] = useState('todos');
    const [estadoFilter, setEstadoFilter] = useState('todos');
    const [editMember, setEditMember] = useState(null);
    const [editForm, setEditForm] = useState({});

    // Form state
    const [formData, setFormData] = useState({
        nombre: '',
        apellido: '',
        email: '',
        password: '',
        rol: 'cliente',
        meses_membresia: 1,
        plan_membresia: 'MENSUAL'
    });

    const mostrarAviso = (type, text) => {
        setNotice({ type, text });
        setTimeout(() => setNotice(null), 4000);
    };

    useEffect(() => {
        fetchMembers();
    }, []);

    const fetchMembers = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/admin/users', { headers: authHeaders() });
            const data = await response.json();
            if (!response.ok) {
                mostrarAviso('error', primerError(data, 'No se pudieron cargar los miembros.'));
                setMembers([]);
            } else {
                setMembers(Array.isArray(data) ? data : []);
            }
        } catch (error) {
            console.error('Error fetching members:', error);
            mostrarAviso('error', 'Error de conexión con el servidor.');
        } finally {
            setLoading(false);
        }
    };

    const handleAddUser = async (e) => {
        e.preventDefault();
        setFormError('');
        if (formData.password.length < 6) {
            setFormError('La contraseña debe tener al menos 6 caracteres.');
            return;
        }
        setSaving(true);
        try {
            const response = await fetch('/api/admin/users', {
                method: 'POST',
                headers: authHeaders(true),
                body: JSON.stringify({ ...formData, meses_membresia: Number(formData.meses_membresia) || 1 })
            });
            const data = await response.json().catch(() => ({}));
            if (response.ok) {
                setShowAddModal(false);
                setFormData({ nombre: '', apellido: '', email: '', password: '', rol: 'cliente', meses_membresia: 1, plan_membresia: 'MENSUAL' });
                mostrarAviso('success', 'Miembro creado correctamente.');
                fetchMembers();
            } else {
                // Antes el error (p. ej. correo repetido) se ignoraba y el modal se quedaba abierto sin explicación
                setFormError(primerError(data, 'No se pudo crear el miembro.'));
            }
        } catch (error) {
            console.error('Error adding user:', error);
            setFormError('Error de conexión con el servidor.');
        } finally {
            setSaving(false);
        }
    };

    const abrirEdicion = (member) => {
        setEditForm({ nombre: member.nombre || '', apellido: member.apellido || '', email: member.email || '', password: '', extender_meses: 0, plan_membresia: member.plan_membresia || 'MENSUAL' });
        setFormError('');
        setEditMember(member);
    };

    const handleEditUser = async (e) => {
        e.preventDefault();
        setFormError('');
        const payload = { nombre: editForm.nombre, apellido: editForm.apellido, email: editForm.email };
        if (editForm.password) {
            if (editForm.password.length < 6) {
                setFormError('La contraseña debe tener al menos 6 caracteres.');
                return;
            }
            payload.password = editForm.password;
        }
        if (editMember.rol === 'cliente' && Number(editForm.extender_meses) > 0) {
            payload.extender_meses = Number(editForm.extender_meses);
        }
        if (editMember.rol === 'cliente' && editForm.plan_membresia && editForm.plan_membresia !== editMember.plan_membresia) {
            payload.plan_membresia = editForm.plan_membresia;
        }
        setSaving(true);
        try {
            const response = await fetch(`/api/admin/users/${editMember.id}`, {
                method: 'PUT',
                headers: authHeaders(true),
                body: JSON.stringify(payload)
            });
            const data = await response.json().catch(() => ({}));
            if (response.ok) {
                setEditMember(null);
                mostrarAviso('success', data.message || 'Miembro actualizado.');
                fetchMembers();
            } else {
                setFormError(primerError(data, 'No se pudo actualizar el miembro.'));
            }
        } catch {
            setFormError('Error de conexión con el servidor.');
        } finally {
            setSaving(false);
        }
    };

    const toggleUserStatus = async (user) => {
        try {
            const response = await fetch(`/api/admin/users/${user.id}/toggle-status`, {
                method: 'PATCH',
                headers: authHeaders()
            });
            const data = await response.json().catch(() => ({}));
            setShowConfirmModal(null);
            if (response.ok) {
                mostrarAviso('success', data.message || 'Estado actualizado.');
                fetchMembers();
            } else {
                mostrarAviso('error', primerError(data, 'No se pudo cambiar el estado.'));
            }
        } catch (error) {
            console.error('Error toggling status:', error);
            setShowConfirmModal(null);
            mostrarAviso('error', 'Error de conexión con el servidor.');
        }
    };

    const term = searchTerm.toLowerCase();
    const filteredMembers = members.filter(m => {
        const coincideTexto = `${m.nombre || ''} ${m.apellido || ''}`.toLowerCase().includes(term) ||
            (m.email || '').toLowerCase().includes(term);
        const coincideRol = rolFilter === 'todos' || m.rol === rolFilter;
        const coincideEstado = estadoFilter === 'todos'
            || (estadoFilter === 'activo' && m.activo)
            || (estadoFilter === 'inactivo' && !m.activo)
            || (estadoFilter === 'vencida' && m.rol === 'cliente' && !m.membresia_activa)
            || (estadoFilter === 'pendiente' && m.rol === 'entrenador' && m.estado_entrenador === 'pendiente');
        return coincideTexto && coincideRol && coincideEstado;
    });
    const filtrosActivos = (rolFilter !== 'todos' ? 1 : 0) + (estadoFilter !== 'todos' ? 1 : 0);

    const inputModalStyle = {
        padding: '14px 18px',
        borderRadius: '12px',
        background: 'rgba(255,140,66,0.05)',
        border: '1px solid rgba(255,140,66,0.1)',
        color: '#fff',
        fontSize: '14px',
        outline: 'none'
    };
    const chip = (activo) => ({
        padding: '8px 14px', borderRadius: '10px', fontSize: '12px', fontWeight: '600', cursor: 'pointer',
        border: activo ? '1px solid #ff8c42' : '1px solid rgba(255,255,255,0.08)',
        background: activo ? 'rgba(255,140,66,0.12)' : 'transparent', color: activo ? '#ff8c42' : '#aaa'
    });

    const stats = [
        { label: 'Total', value: members.length, detail: 'Miembros', icon: <Users size={20} /> },
        { label: 'Activos', value: members.filter(m => m.activo).length, detail: `${Math.round((members.filter(m => m.activo).length / (members.length || 1)) * 100)}% del total`, icon: <UserCheck size={20} /> },
        { label: 'Clientes', value: members.filter(m => m.rol === 'cliente').length, detail: 'Usuarios base', icon: <Users size={20} /> },
        { label: 'Entrenadores', value: members.filter(m => m.rol === 'entrenador').length, detail: 'Staff técnico', icon: <UserPlus size={20} /> },
    ];

    const actionButtonStyle = (bgColor, textColor) => ({
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '10px 20px',
        borderRadius: '12px',
        backgroundColor: bgColor,
        color: textColor,
        border: 'none',
        fontSize: '13px',
        fontWeight: '600',
        cursor: 'pointer',
        transition: 'all 0.3s ease'
    });

    const badgeStyle = (type) => {
        const colors = {
            cliente: { bg: 'rgba(255,140,66,0.1)', color: '#ff8c42' },
            entrenador: { bg: 'rgba(46,204,113,0.1)', color: '#2ecc71' },
            admin: { bg: 'rgba(255,255,255,0.1)', color: '#fff' },
            Activo: { bg: 'rgba(46,204,113,0.2)', color: '#2ecc71' },
            Inactivo: { bg: 'rgba(255,77,77,0.2)', color: '#ff4d4d' }
        };
        const style = colors[type?.toLowerCase()] || colors.admin;
        return {
            backgroundColor: style.bg,
            color: style.color,
            padding: '4px 10px',
            borderRadius: '100px',
            fontSize: '11px',
            fontWeight: '600',
            textTransform: 'capitalize'
        };
    };

    return (
        <div className="tab-container" style={{ animation: 'fadeIn 0.5s ease', width: '100%' }}>
            {notice && (
                <div style={{ position: 'fixed', top: '24px', right: '24px', maxWidth: 'calc(100vw - 48px)', zIndex: 1200, padding: '14px 20px', borderRadius: '12px', background: notice.type === 'error' ? 'rgba(255,77,77,0.15)' : 'rgba(46,204,113,0.15)', border: `1px solid ${notice.type === 'error' ? '#ff4d4d' : '#2ecc71'}`, color: notice.type === 'error' ? '#ff4d4d' : '#2ecc71', fontWeight: '600', fontSize: '14px', backdropFilter: 'blur(10px)' }}>
                    {notice.text}
                </div>
            )}

            {/* Header Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: 'clamp(24px, 3.5vw, 48px)' }}>
                <h1 className="glow-text" style={{ fontSize: 'clamp(1.9rem, 6vw, 3.5rem)', margin: 0 }}>Miembros</h1>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                    <button
                        onClick={() => { setFormError(''); setShowAddModal(true); }}
                        style={actionButtonStyle('rgba(46,204,113,0.1)', '#2ecc71')}
                    >
                        <UserPlus size={20} /> Añadir Miembro
                    </button>
                    <button
                        onClick={fetchMembers}
                        style={actionButtonStyle('rgba(255,255,255,0.05)', '#fff')}
                    >
                        Actualizar
                    </button>
                </div>
            </div>

            {/* Stats Bar */}
            <div className="r-grid-4" style={{ gap: 'clamp(16px, 2.5vw, 32px)', marginBottom: 'clamp(24px, 3.5vw, 48px)' }}>
                {stats.map((stat, idx) => (
                    <div key={idx} className="glass-panel" style={{ padding: 'clamp(16px, 2.5vw, 32px)', borderRadius: '24px', transition: 'transform 0.3s ease' }}>
                        <div className="r-indicador" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                            <div style={{ color: '#ff8c42', background: 'rgba(255,140,66,0.1)', padding: 'clamp(10px, 1.2vw, 16px)', borderRadius: '16px' }}>
                                {stat.icon}
                            </div>
                            <div>
                                <p style={{ color: '#888', fontSize: '14px', margin: '0 0 6px 0', fontWeight: '500' }}>{stat.label}</p>
                                <h2 style={{ fontSize: 'clamp(20px, 2.4vw, 32px)', margin: '0 0 4px 0', fontWeight: '800' }}>{stat.value}</h2>
                                <p style={{ color: '#666', fontSize: '12px', margin: 0 }}>{stat.detail}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Search & Filter */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 20px', marginBottom: '40px' }}>
                <div style={{ position: 'relative', flex: '1 1 260px' }}>
                    <Search style={{ position: 'absolute', left: '20px', top: '50%', transform: 'translateY(-50%)', color: '#666' }} size={24} />
                    <input
                        placeholder="Buscar por nombre o email..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{
                            width: '100%',
                            padding: '18px 18px 18px 60px',
                            borderRadius: '16px',
                            background: 'rgba(255,255,255,0.02)',
                            border: '1px solid rgba(255,255,255,0.05)',
                            color: '#fff',
                            fontSize: '16px'
                        }}
                    />
                </div>
                <button onClick={() => setShowFilters(v => !v)} className="glass-panel" style={{ padding: '12px 28px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', border: showFilters || filtrosActivos ? '1px solid #ff8c42' : '1px solid rgba(255,255,255,0.05)', color: filtrosActivos ? '#ff8c42' : '#aaa', fontWeight: '600' }}>
                    <Filter size={20} /> Filtros{filtrosActivos > 0 ? ` (${filtrosActivos})` : ''}
                </button>
            </div>

            {showFilters && (
                <div className="glass-panel" style={{ padding: '20px 24px', borderRadius: '16px', marginTop: '-24px', marginBottom: '32px', display: 'flex', flexWrap: 'wrap', gap: '28px', alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ color: '#666', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', marginRight: '4px' }}>Rol</span>
                        {[['todos', 'Todos'], ['cliente', 'Clientes'], ['entrenador', 'Entrenadores'], ['admin', 'Admins']].map(([v, l]) => (
                            <button key={v} onClick={() => setRolFilter(v)} style={chip(rolFilter === v)}>{l}</button>
                        ))}
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ color: '#666', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', marginRight: '4px' }}>Estado</span>
                        {[['todos', 'Todos'], ['activo', 'Activos'], ['inactivo', 'Inactivos'], ['vencida', 'Membresía vencida'], ['pendiente', 'Entrenador pendiente']].map(([v, l]) => (
                            <button key={v} onClick={() => setEstadoFilter(v)} style={chip(estadoFilter === v)}>{l}</button>
                        ))}
                    </div>
                    {filtrosActivos > 0 && (
                        <button onClick={() => { setRolFilter('todos'); setEstadoFilter('todos'); }} style={{ background: 'transparent', border: 'none', color: '#ff4d4d', fontSize: '12px', cursor: 'pointer', fontWeight: '600' }}>Limpiar filtros</button>
                    )}
                </div>
            )}

            {/* Members Table */}
            <div className="glass-panel" style={{ borderRadius: '24px', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}>
                {loading ? (
                    <div style={{ padding: 'clamp(18px, 3vw, 40px)', textAlign: 'center', color: '#666' }}>
                        <Loader2 className="animate-spin" style={{ margin: '0 auto 16px' }} />
                        Cargando miembros...
                    </div>
                ) : (
                    <div className="r-tabla">
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                        <thead>
                            <tr style={{ background: 'rgba(255,255,255,0.01)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                <th style={{ padding: '20px', fontSize: '11px', color: '#666', fontWeight: '700', textTransform: 'uppercase' }}>Nombre</th>
                                <th style={{ padding: '20px', fontSize: '11px', color: '#666', fontWeight: '700', textTransform: 'uppercase' }}>Contacto</th>
                                <th style={{ padding: '20px', fontSize: '11px', color: '#666', fontWeight: '700', textTransform: 'uppercase' }}>Rol</th>
                                <th style={{ padding: '20px', fontSize: '11px', color: '#666', fontWeight: '700', textTransform: 'uppercase' }}>Membresía</th>
                                <th style={{ padding: '20px', fontSize: '11px', color: '#666', fontWeight: '700', textTransform: 'uppercase' }}>Estado</th>
                                <th style={{ padding: '20px' }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredMembers.length === 0 && (
                                <tr><td colSpan={6} style={{ padding: 'clamp(18px, 3vw, 40px)', textAlign: 'center', color: '#666' }}>No hay miembros que coincidan con la búsqueda o los filtros.</td></tr>
                            )}
                            {filteredMembers.map((member) => (
                                <tr key={member.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'} onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                                    <td style={{ padding: '20px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <div style={{ width: '40px', height: '40px', background: 'var(--primary-gradient)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '600', fontSize: '13px' }}>
                                                {(member.nombre || '?')[0]}{(member.apellido || '')[0] || ''}
                                            </div>
                                            <div>
                                                <p style={{ margin: 0, fontWeight: '600', fontSize: '14px' }}>{member.nombre} {member.apellido}</p>
                                                <p style={{ margin: 0, color: '#666', fontSize: '11px' }}>ID: {String(member.id).substring(0, 8)}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td data-label="Contacto" style={{ padding: '20px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#888', fontSize: '12px' }}>
                                            <Mail size={12} /> {member.email}
                                        </div>
                                    </td>
                                    <td data-label="Rol" style={{ padding: '20px' }}><span style={badgeStyle(member.rol)}>{member.rol}</span></td>
                                    <td data-label="Membresía" style={{ padding: '20px', fontSize: '12px' }}>
                                        <div>
                                        {member.rol === 'cliente' ? (
                                            member.membresia_vence ? (
                                                <span style={{ color: member.membresia_activa ? '#2ecc71' : '#ff4d4d', fontWeight: '600' }}>
                                                    {member.membresia_activa ? 'Vence ' : 'Venció '}{formatearFecha(member.membresia_vence)}
                                                </span>
                                            ) : <span style={{ color: '#ff4d4d', fontWeight: '600' }}>Sin membresía</span>
                                        ) : member.rol === 'entrenador' ? (
                                            <span style={{ color: member.estado_entrenador === 'aprobado' ? '#2ecc71' : member.estado_entrenador === 'rechazado' ? '#ff4d4d' : '#ff8c42', textTransform: 'capitalize' }}>
                                                {member.estado_entrenador ? `Solicitud ${member.estado_entrenador}` : '--'}
                                            </span>
                                        ) : <span style={{ color: '#666' }}>--</span>}
                                        {member.rol === 'cliente' && member.plan_nombre && (
                                            <div style={{ marginTop: '4px', color: '#ff8c42', fontWeight: '600' }}>{member.plan_nombre}</div>
                                        )}
                                        {member.rol === 'entrenador' && (
                                            <div style={{ marginTop: '4px', color: '#ffb703', fontWeight: '600' }} title="Valoración promedio de sus clientes">
                                                ★ {member.valoraciones_total > 0 ? `${member.valoracion_promedio} (${member.valoraciones_total})` : <span style={{ color: '#666', fontWeight: 400 }}>Sin valoraciones</span>}
                                            </div>
                                        )}
                                        </div>
                                    </td>
                                    <td data-label="Estado" style={{ padding: '20px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: member.activo ? '#2ecc71' : '#ff4d4d' }}></div>
                                            <span style={{ color: member.activo ? '#2ecc71' : '#ff4d4d', fontSize: '12px', fontWeight: '600' }}>
                                                {member.activo ? 'Activo' : 'Inactivo'}
                                            </span>
                                        </div>
                                    </td>
                                    <td data-label="Acciones" style={{ padding: '20px' }}>
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                        <button
                                            onClick={() => abrirEdicion(member)}
                                            title="Editar datos o extender membresía"
                                            style={{ background: 'rgba(255,140,66,0.1)', color: '#ff8c42', border: 'none', padding: '6px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                                        >
                                            <Edit3 size={12} /> Editar
                                        </button>
                                        {member.rol !== 'admin' && (
                                        <button
                                            onClick={() => setShowConfirmModal(member)}
                                            style={{
                                                background: member.activo ? 'rgba(255,77,77,0.1)' : 'rgba(46,204,113,0.1)',
                                                color: member.activo ? '#ff4d4d' : '#2ecc71',
                                                border: 'none',
                                                padding: '6px 12px',
                                                borderRadius: '8px',
                                                fontSize: '11px',
                                                fontWeight: '600',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            {member.activo ? 'Desactivar' : 'Activar'}
                                        </button>
                                        )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    </div>
                )}
            </div>

            {/* Add Member Modal */}
            {showAddModal && (
                <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', padding: '16px', background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                    <div className="glass-panel r-modal" style={{ width: '100%', maxWidth: '400px', padding: 'clamp(16px, 2.5vw, 32px)', borderRadius: '24px', border: '1px solid rgba(255,140,66,0.2)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: '24px', fontWeight: '800', background: 'var(--primary-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Añadir Miembro</h2>
                                <p style={{ margin: '4px 0 0 0', color: '#666', fontSize: '13px' }}>Crea un nuevo perfil en el sistema</p>
                            </div>
                            <div onClick={() => setShowAddModal(false)} style={{ background: 'rgba(255,255,255,0.05)', padding: '8px', borderRadius: '12px', cursor: 'pointer', color: '#666' }}>
                                <X size={20} />
                            </div>
                        </div>
                        <form onSubmit={handleAddUser} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <input
                                placeholder="Nombre completo del miembro"
                                required
                                value={formData.nombre}
                                onChange={e => setFormData({ ...formData, nombre: e.target.value })}
                                style={{
                                    padding: '14px 18px',
                                    borderRadius: '12px',
                                    background: 'rgba(255,140,66,0.05)',
                                    border: '1px solid rgba(255,140,66,0.1)',
                                    color: '#fff',
                                    fontSize: '14px',
                                    outline: 'none'
                                }}
                            />
                            <input
                                placeholder="Apellidos"
                                required
                                value={formData.apellido}
                                onChange={e => setFormData({ ...formData, apellido: e.target.value })}
                                style={{
                                    padding: '14px 18px',
                                    borderRadius: '12px',
                                    background: 'rgba(255,140,66,0.05)',
                                    border: '1px solid rgba(255,140,66,0.1)',
                                    color: '#fff',
                                    fontSize: '14px',
                                    outline: 'none'
                                }}
                            />
                            <input
                                placeholder="Correo electrónico corporativo"
                                type="email"
                                required
                                value={formData.email}
                                onChange={e => setFormData({ ...formData, email: e.target.value })}
                                style={{
                                    padding: '14px 18px',
                                    borderRadius: '12px',
                                    background: 'rgba(255,140,66,0.05)',
                                    border: '1px solid rgba(255,140,66,0.1)',
                                    color: '#fff',
                                    fontSize: '14px',
                                    outline: 'none'
                                }}
                            />
                            <input
                                placeholder="Contraseña de acceso"
                                type="password"
                                required
                                value={formData.password}
                                onChange={e => setFormData({ ...formData, password: e.target.value })}
                                style={{
                                    padding: '14px 18px',
                                    borderRadius: '12px',
                                    background: 'rgba(255,140,66,0.05)',
                                    border: '1px solid rgba(255,140,66,0.1)',
                                    color: '#fff',
                                    fontSize: '14px',
                                    outline: 'none'
                                }}
                            />
                            <style>
                                {`
                                input:-webkit-autofill,
                                input:-webkit-autofill:hover, 
                                input:-webkit-autofill:focus {
                                    -webkit-text-fill-color: #fff;
                                    -webkit-box-shadow: 0 0 0px 1000px #1a1a1a inset;
                                    transition: background-color 5000s ease-in-out 0s;
                                }
                                `}
                            </style>
                            <div style={{ position: 'relative' }}>
                                <div
                                    onClick={() => setIsRoleDropdownOpen(!isRoleDropdownOpen)}
                                    style={{
                                        padding: '14px 18px',
                                        borderRadius: '12px',
                                        background: 'rgba(255,140,66,0.05)',
                                        border: '1px solid rgba(255,140,66,0.1)',
                                        color: '#fff',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        fontSize: '14px',
                                        transition: 'all 0.3s ease'
                                    }}
                                >
                                    <span style={{ textTransform: 'capitalize' }}>{formData.rol}</span>
                                    <ChevronDown size={18} style={{ transform: isRoleDropdownOpen ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.3s', opacity: 0.5 }} />
                                </div>

                                {isRoleDropdownOpen && (
                                    <div style={{
                                        position: 'absolute',
                                        top: 'calc(100% + 8px)',
                                        left: 0,
                                        right: 0,
                                        background: 'rgba(15, 15, 15, 0.98)',
                                        backdropFilter: 'blur(20px)',
                                        borderRadius: '12px',
                                        border: '1px solid rgba(255,140,66,0.2)',
                                        zIndex: 1100,
                                        overflow: 'hidden',
                                        boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
                                    }}>
                                        {[
                                            { value: 'cliente', label: 'Cliente', color: '#ff8c42' },
                                            { value: 'entrenador', label: 'Entrenador', color: '#2ecc71' }
                                        ].map(opt => (
                                            <div
                                                key={opt.value}
                                                onClick={() => {
                                                    setFormData({ ...formData, rol: opt.value });
                                                    setIsRoleDropdownOpen(false);
                                                }}
                                                style={{
                                                    padding: '12px 18px',
                                                    cursor: 'pointer',
                                                    color: '#ccc',
                                                    fontSize: '14px',
                                                    fontWeight: '600',
                                                    transition: 'all 0.2s',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '10px'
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
                                                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: opt.color }}></div>
                                                {opt.label}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {formData.rol === 'cliente' && (
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#888', fontSize: '12px' }}>
                                    Meses de membresía inicial
                                    <select value={formData.meses_membresia} onChange={e => setFormData({ ...formData, meses_membresia: e.target.value })} style={{ ...inputModalStyle, background: '#1a1a1a' }}>
                                        {[1, 3, 6, 12].map(m => <option key={m} value={m}>{m} {m === 1 ? 'mes' : 'meses'}</option>)}
                                    </select>
                                </label>
                            )}
                            {formData.rol === 'cliente' && (
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#888', fontSize: '12px' }}>
                                    Plan (define los beneficios del cliente)
                                    <select value={formData.plan_membresia} onChange={e => setFormData({ ...formData, plan_membresia: e.target.value })} style={{ ...inputModalStyle, background: '#1a1a1a' }}>
                                        <option value="MENSUAL">Plan Mensual</option>
                                        <option value="TRIMESTRAL">Plan Trimestral</option>
                                        <option value="ANUAL">Plan Anual</option>
                                    </select>
                                </label>
                            )}
                            {formError && <p style={{ color: '#ff4d4d', fontSize: '13px', margin: 0 }}>{formError}</p>}
                            <button type="submit" disabled={saving} style={{ marginTop: '12px', padding: '14px', borderRadius: '12px', background: 'var(--primary-gradient)', border: 'none', color: '#fff', fontWeight: '600', cursor: saving ? 'wait' : 'pointer', opacity: saving ? 0.7 : 1 }}>
                                {saving ? 'Creando...' : 'Crear Miembro'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Member Modal */}
            {editMember && (
                <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', padding: '16px', background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                    <div className="glass-panel r-modal" style={{ width: '100%', maxWidth: '420px', padding: 'clamp(16px, 2.5vw, 32px)', borderRadius: '24px', border: '1px solid rgba(255,140,66,0.2)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: '22px', fontWeight: '800' }}>Editar miembro</h2>
                                <p style={{ margin: '4px 0 0 0', color: '#666', fontSize: '13px', textTransform: 'capitalize' }}>{editMember.rol}</p>
                            </div>
                            <div onClick={() => setEditMember(null)} style={{ background: 'rgba(255,255,255,0.05)', padding: '8px', borderRadius: '12px', cursor: 'pointer', color: '#666' }}>
                                <X size={20} />
                            </div>
                        </div>
                        <form onSubmit={handleEditUser} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                            <input placeholder="Nombre" required value={editForm.nombre} onChange={e => setEditForm({ ...editForm, nombre: e.target.value })} style={inputModalStyle} />
                            <input placeholder="Apellidos" value={editForm.apellido} onChange={e => setEditForm({ ...editForm, apellido: e.target.value })} style={inputModalStyle} />
                            <input placeholder="Correo" type="email" required value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} style={inputModalStyle} />
                            <input placeholder="Nueva contraseña (opcional)" type="password" value={editForm.password} onChange={e => setEditForm({ ...editForm, password: e.target.value })} style={inputModalStyle} />
                            {editMember.rol === 'cliente' && (
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#888', fontSize: '12px' }}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><CalendarPlus size={14} /> Extender membresía {editMember.membresia_vence ? `(vence ${formatearFecha(editMember.membresia_vence)})` : '(sin membresía)'}</span>
                                    <select value={editForm.extender_meses} onChange={e => setEditForm({ ...editForm, extender_meses: e.target.value })} style={{ ...inputModalStyle, background: '#1a1a1a' }}>
                                        <option value={0}>No extender</option>
                                        {[1, 3, 6, 12].map(m => <option key={m} value={m}>+{m} {m === 1 ? 'mes' : 'meses'}</option>)}
                                    </select>
                                </label>
                            )}
                            {editMember.rol === 'cliente' && (
                                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#888', fontSize: '12px' }}>
                                    Plan (define los beneficios del cliente)
                                    <select value={editForm.plan_membresia} onChange={e => setEditForm({ ...editForm, plan_membresia: e.target.value })} style={{ ...inputModalStyle, background: '#1a1a1a' }}>
                                        <option value="MENSUAL">Plan Mensual</option>
                                        <option value="TRIMESTRAL">Plan Trimestral</option>
                                        <option value="ANUAL">Plan Anual</option>
                                    </select>
                                </label>
                            )}
                            {formError && <p style={{ color: '#ff4d4d', fontSize: '13px', margin: 0 }}>{formError}</p>}
                            <button type="submit" disabled={saving} style={{ marginTop: '8px', padding: '14px', borderRadius: '12px', background: 'var(--primary-gradient)', border: 'none', color: '#fff', fontWeight: '600', cursor: saving ? 'wait' : 'pointer', opacity: saving ? 0.7 : 1 }}>
                                {saving ? 'Guardando...' : 'Guardar cambios'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirmation Modal */}
            {showConfirmModal && (
                <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', padding: '16px', background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                    <div className="glass-panel r-modal" style={{ width: '100%', maxWidth: '360px', padding: 'clamp(16px, 2.5vw, 32px)', borderRadius: '24px', textAlign: 'center' }}>
                        <div style={{ background: showConfirmModal.activo ? 'rgba(255,77,77,0.1)' : 'rgba(46,204,113,0.1)', color: showConfirmModal.activo ? '#ff4d4d' : '#2ecc71', width: '64px', height: '64px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
                            <AlertTriangle size={32} />
                        </div>
                        <h2 style={{ margin: '0 0 12px 0', fontSize: '20px' }}>¿Confirmar acción?</h2>
                        <p style={{ color: '#888', fontSize: '14px', lineHeight: '1.5', marginBottom: '32px' }}>
                            Estás a punto de {showConfirmModal.activo ? 'desactivar' : 'activar'} a <strong>{showConfirmModal.nombre}</strong>.
                            {showConfirmModal.activo && ' Su acceso al sistema será revocado pero su historial se mantendrá intacto.'}
                        </p>
                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button onClick={() => setShowConfirmModal(null)} style={{ flex: 1, padding: '12px', borderRadius: '12px', background: 'rgba(255,255,255,0.05)', border: 'none', color: '#fff', fontWeight: '600', cursor: 'pointer' }}>
                                Cancelar
                            </button>
                            <button
                                onClick={() => toggleUserStatus(showConfirmModal)}
                                style={{ flex: 1, padding: '12px', borderRadius: '12px', background: showConfirmModal.activo ? '#ff4d4d' : '#2ecc71', border: 'none', color: '#fff', fontWeight: '600', cursor: 'pointer' }}
                            >
                                Confirmar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MiembrosAdminTab;
