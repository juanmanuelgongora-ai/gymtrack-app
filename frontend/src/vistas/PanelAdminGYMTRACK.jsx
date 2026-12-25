import React, { useState } from 'react';
import {
    Activity,
    Users,
    Calendar,
    DollarSign,
    Bell,
    LogOut,
    User as UserIcon,
    MapPin,
    Clock,
    UserCheck
} from 'lucide-react';
import EstadisticasAdminTab from './tabs-admin/EstadisticasAdminTab';
import MiembrosAdminTab from './tabs-admin/MiembrosAdminTab';
import ClasesAdminTab from './tabs-admin/ClasesAdminTab';
import IngresosAdminTab from './tabs-admin/IngresosAdminTab';
import SolicitudesEntrenadorTab from './tabs-admin/SolicitudesEntrenadorTab';
import ChatSoporte from '../componentes/ChatSoporte';
import AvisosToast from '../componentes/AvisosToast';
import { ICONOS_AVISO } from '../logica/iconosAviso';
import useAvisosTiempoReal from '../logica/useAvisosTiempoReal';
import usePestanaVisible from '../logica/usePestanaVisible';

// A qué pestaña lleva cada tipo de aviso
const TAB_DE_AVISO = { pago_pendiente: 'ingresos', pago_completado: 'ingresos', solicitud_entrenador: 'solicitudes', nuevo_cliente: 'miembros' };

const PanelAdminGYMTRACK = ({ onLogout, userData }) => {
    const [activeTab, setActiveTab] = useState('estadisticas');
    const menuRef = usePestanaVisible(activeTab);
    const [pendingCount, setPendingCount] = useState(0);

    const [avisos, setAvisos] = useState([]);          // historial de la sesión (campana)
    const [toasts, setToasts] = useState([]);          // avisos emergentes
    const [noLeidos, setNoLeidos] = useState(0);
    const [panelAvisos, setPanelAvisos] = useState(false);

    const fetchPendientesCount = React.useCallback(async () => {
        try {
            const token = localStorage.getItem('gymtrack_token');
            const res = await fetch('/api/admin/entrenadores/pendientes', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Accept': 'application/json'
                }
            });
            if (res.ok) {
                const data = await res.json();
                setPendingCount(data.length);
            }
        } catch (error) {
            console.error('Error fetching pending count:', error);
        }
    }, []);

    React.useEffect(() => {
        fetchPendientesCount();
        // Respaldo por si el microservicio de tiempo real no está disponible
        const interval = setInterval(fetchPendientesCount, 120000);
        return () => clearInterval(interval);
    }, [fetchPendientesCount]);

    // Avisos en tiempo real (Socket.IO): pagos, solicitudes de entrenador y nuevos clientes
    useAvisosTiempoReal(localStorage.getItem('gymtrack_token'), (aviso) => {
        setAvisos(prev => [aviso, ...prev].slice(0, 20));
        setNoLeidos(n => n + 1);
        setToasts(prev => [...prev, aviso].slice(-3));
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== aviso.id)), 7000);
        if (aviso.tipo === 'solicitud_entrenador') fetchPendientesCount();
    });

    const abrirAviso = (aviso) => {
        if (TAB_DE_AVISO[aviso.tipo]) setActiveTab(TAB_DE_AVISO[aviso.tipo]);
        setToasts(prev => prev.filter(t => t.id !== aviso.id));
        setPanelAvisos(false);
    };

    const renderTabContent = () => {
        switch (activeTab) {
            case 'estadisticas': return <EstadisticasAdminTab />;
            case 'miembros': return <MiembrosAdminTab />;
            case 'clases': return <ClasesAdminTab />;
            case 'ingresos': return <IngresosAdminTab />;
            case 'solicitudes': return <SolicitudesEntrenadorTab />;
            default: return <EstadisticasAdminTab />;
        }
    };

    const tabs = [
        { id: 'estadisticas', label: 'Estadísticas', icon: <Activity size={20} /> },
        { id: 'miembros', label: 'Miembros', icon: <Users size={20} /> },
        { id: 'clases', label: 'Clases', icon: <Calendar size={20} /> },
        { id: 'ingresos', label: 'Ingresos', icon: <DollarSign size={20} /> },
        { id: 'solicitudes', label: 'Solicitudes', icon: <UserCheck size={20} />, badge: pendingCount },
    ];

    const currentDate = new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });

    return (
        <div className="panel-admin" style={{
            // La imagen apuntaba a una ruta local de Windows (C:/Users/...) que no existe en el navegador ni en Docker
            backgroundImage: 'radial-gradient(circle at 20% 0%, rgba(255, 107, 53, 0.12), transparent 45%), linear-gradient(rgb(13, 13, 13), rgb(10, 10, 10))',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundAttachment: 'fixed',
            minHeight: '100vh',
            color: '#fff',
            fontFamily: 'var(--font-main)'
        }}>
            <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                {/* Header */}
                <div className="glass-panel admin-cabecera" style={{
                    padding: 'clamp(16px, 2.5vw, 32px)',
                    borderRadius: '24px',
                    marginBottom: 'clamp(16px, 2.5vw, 32px)',
                    gap: '16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
                    border: '1px solid rgba(255,255,255,0.05)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(12px, 2vw, 24px)', minWidth: 0 }}>
                        <div className="admin-avatar" style={{
                            width: '80px',
                            height: '80px',
                            flexShrink: 0,
                            background: 'var(--primary-gradient)',
                            borderRadius: '20px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: 'var(--primary-glow)'
                        }}>
                            <UserIcon size={40} color="#fff" />
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <h1 style={{ fontSize: 'clamp(20px, 2.4vw, 32px)', fontWeight: '700', margin: '0 0 8px 0' }}>Panel de Administración</h1>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', alignItems: 'center', fontSize: '13px' }}>
                                <span style={{
                                    background: 'rgba(255,140,66,0.2)',
                                    color: '#ff8c42',
                                    padding: '4px 12px',
                                    borderRadius: '100px',
                                    fontWeight: '600'
                                }}>Admin</span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#888' }}>
                                    <MapPin size={14} /> FitZone Center
                                </span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#888' }}>
                                    <Clock size={14} /> {currentDate}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: 'clamp(8px, 1.5vw, 16px)', alignItems: 'center', flexShrink: 0 }}>
                        <div className="admin-campana" style={{ position: 'relative', cursor: 'pointer' }} onClick={() => { setPanelAvisos(v => !v); setNoLeidos(0); }} title="Avisos en tiempo real">
                            <div className="glass-panel" style={{
                                padding: '12px',
                                borderRadius: '12px',
                                background: 'rgba(255,255,255,0.05)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <Bell size={24} />
                            </div>
                            {(noLeidos > 0 || pendingCount > 0) && (
                                <div className="admin-contador" style={{
                                    position: 'absolute',
                                    top: '-5px',
                                    right: '-5px',
                                    background: '#ff4d4d',
                                    color: '#fff',
                                    fontSize: '10px',
                                    fontWeight: '700',
                                    padding: '2px 6px',
                                    borderRadius: '10px',
                                    border: '2px solid #0d0d0d'
                                }}>{noLeidos > 0 ? noLeidos : pendingCount}</div>
                            )}
                            {panelAvisos && (
                                <div className="admin-avisos" onClick={e => e.stopPropagation()} style={{ position: 'absolute', right: 0, top: '60px', width: '340px', maxHeight: 'min(420px, 70vh)', overflowY: 'auto', background: '#161618', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', boxShadow: '0 12px 40px rgba(0,0,0,0.6)', zIndex: 1000, padding: '12px', cursor: 'default' }}>
                                    <p style={{ margin: '4px 6px 10px', fontWeight: 700, fontSize: '14px' }}>Avisos en tiempo real</p>
                                    {pendingCount > 0 && (
                                        <div onClick={() => { setActiveTab('solicitudes'); setPanelAvisos(false); }} style={{ padding: '10px', borderRadius: '10px', background: 'rgba(168,85,247,0.1)', color: '#c4b5fd', fontSize: '13px', marginBottom: '8px', cursor: 'pointer' }}>
                                            {pendingCount} {pendingCount === 1 ? 'solicitud de entrenador pendiente' : 'solicitudes de entrenador pendientes'}
                                        </div>
                                    )}
                                    {avisos.length === 0 ? (
                                        <p style={{ color: '#666', fontSize: '13px', margin: '6px' }}>Sin avisos nuevos en esta sesión. Aquí aparecerán los pagos y solicitudes en cuanto lleguen.</p>
                                    ) : avisos.map(a => {
                                        const color = ICONOS_AVISO[a.tipo]?.color || '#ff8c42';
                                        return (
                                            <div key={a.id} onClick={() => abrirAviso(a)} style={{ padding: '10px', borderRadius: '10px', borderLeft: `3px solid ${color}`, background: 'rgba(255,255,255,0.03)', marginBottom: '6px', cursor: 'pointer' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                                                    <b style={{ fontSize: '13px' }}>{a.titulo}</b>
                                                    <span style={{ fontSize: '11px', color: '#666', whiteSpace: 'nowrap' }}>{new Date(a.fecha).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                                {a.mensaje && <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#aaa' }}>{a.mensaje}</p>}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                        <div
                            onClick={onLogout}
                            className="glass-panel"
                            style={{
                                padding: '12px',
                                borderRadius: '12px',
                                background: 'rgba(255,77,77,0.1)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                color: '#ff4d4d',
                                border: '1px solid rgba(255,77,77,0.2)'
                            }}
                        >
                            <LogOut size={24} />
                        </div>
                    </div>
                </div>

                {/* Navigation Tabs */}
                <div className="r-pestanas" ref={menuRef} style={{
                    gap: 'clamp(8px, 1vw, 12px)',
                    marginBottom: 'clamp(20px, 3vw, 40px)'
                }}>
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            data-activa={activeTab === tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                padding: 'clamp(11px, 1.3vw, 16px) clamp(14px, 2.4vw, 32px)',
                                borderRadius: '16px',
                                border: activeTab === tab.id ? '1px solid #ff8c42' : '1px solid rgba(255,255,255,0.05)',
                                background: activeTab === tab.id ? 'rgba(255,140,66,0.1)' : 'rgba(255,255,255,0.02)',
                                color: activeTab === tab.id ? '#fff' : '#888',
                                cursor: 'pointer',
                                fontWeight: activeTab === tab.id ? '600' : '400',
                                transition: 'all 0.3s ease',
                            }}
                        >
                            <div style={{ color: activeTab === tab.id ? '#ff8c42' : '#888' }}>
                                {tab.icon}
                            </div>
                            {tab.label}
                            {tab.badge > 0 && (
                                <span style={{ background: '#ef4444', color: '#fff', borderRadius: '10px', padding: '2px 8px', fontSize: '12px', fontWeight: 'bold' }}>{tab.badge}</span>
                            )}
                        </button>
                    ))}
                </div>

                {/* Content Area */}
                <div style={{ width: '100%', minHeight: '600px' }}>
                    {renderTabContent()}
                </div>

                <div style={{ textAlign: 'center', marginTop: '60px', color: '#666', fontSize: '13px' }}>
                    © 2026 GYM TRACK Admin Panel. Todos los derechos reservados.
                </div>
            </div>
            <ChatSoporte user={userData || { nombre: 'Administrador', rol: 'admin' }} />
            <AvisosToast avisos={toasts} onCerrar={(id) => setToasts(prev => prev.filter(t => t.id !== id))} onAbrir={abrirAviso} />
        </div >
    );
};

export default PanelAdminGYMTRACK;
