import { useState, useEffect } from 'react';
import {
  LayoutDashboard, Users, Activity, Calendar, MonitorPlay, LineChart, User,
  HelpCircle, Settings, Play, ChevronRight, CircleDollarSign, BarChart3, Clock,
  LogOut, TrendingUp, Construction, Dumbbell, Apple, PieChart, Star
} from 'lucide-react';
import '../estilos/PanelClienteGYMTRACK.css';

// Import Tabs
import PerfilEntrenadorTab from './tabs-entrenador/PerfilEntrenadorTab';
import HistorialEntrenamientosTab from './tabs-entrenador/HistorialEntrenamientosTab';
import PlanNutricionalTab from './tabs-entrenador/PlanNutricionalTab';
import ClientesEntrenadorTab from './tabs-entrenador/ClientesEntrenadorTab';
import ClasesEntrenadorTab from './tabs-entrenador/ClasesEntrenadorTab';
import EstadisticasTab from './tabs-entrenador/EstadisticasTab';
import ChatSoporte from '../componentes/ChatSoporte';
import { useUser } from '../logica/UserContext';
import usePestanaVisible from '../logica/usePestanaVisible';
import { fechaClaseTexto, ordenarClases } from '../logica/fechasClase';

const TAB_LABELS = {
  inicio: 'Inicio', clientes: 'Clientes', clases: 'Clases', historial: 'Historial',
  nutricion: 'Nutrición', estadisticas: 'Estadísticas', perfil: 'Perfil',
};

// Tiempo transcurrido desde el último entrenamiento de rutina de un cliente.
// Se acumula mientras el cliente no vuelva a entrenar y se reinicia cuando completa otra rutina.
const tiempoDesdeEntreno = (iso, ahora) => {
  if (!iso) return { texto: 'Sin entrenar', color: '#9ca3af', bg: 'rgba(255,255,255,0.1)' };
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return { texto: 'Sin entrenar', color: '#9ca3af', bg: 'rgba(255,255,255,0.1)' };

  const min = Math.max(0, Math.floor((ahora - fecha.getTime()) / 60000));
  const dias = Math.floor(min / 1440);
  const horas = Math.floor((min % 1440) / 60);
  const minutos = min % 60;

  let texto;
  if (min < 1) texto = 'Hace un momento';
  else if (dias === 0 && horas === 0) texto = `Hace ${minutos} min`;
  else if (dias === 0) texto = `Hace ${horas} h ${minutos} min`;
  else texto = `Hace ${dias} ${dias === 1 ? 'día' : 'días'}${horas ? ` ${horas} h` : ''}`;

  // Verde: entrenó en las últimas 48 h · Ámbar: 2 a 6 días · Rojo: 7 días o más
  if (dias < 2) return { texto, color: '#4ade80', bg: 'rgba(34,197,94,0.15)' };
  if (dias < 7) return { texto, color: '#fbbf24', bg: 'rgba(245,158,11,0.15)' };
  return { texto, color: '#f87171', bg: 'rgba(239,68,68,0.15)' };
};

const PanelEntrenadorGYMTRACK = ({ setView, userData, userAuth, onLogout }) => {
  const [activeTab, setActiveTab] = useState('inicio');
  const menuRef = usePestanaVisible(activeTab);
  // App.jsx no pasaba userData: el nombre siempre salía como "Entrenador". Se toma del contexto de sesión.
  const { userData: sessionUser } = useUser();

  const data = userData || sessionUser || userAuth?.user || {};
  const userName = `${data.nombre || 'Entrenador'} ${data.apellido || ''}`.trim();
  const firstName = data.nombre || 'Entrenador';
  const especialidad = data.entrenador?.especialidad || 'Entrenador';

  const [stats, setStats] = useState(null);
  const [realClasses, setRealClasses] = useState([]);
  // Reloj para que el tiempo desde el último entrenamiento avance sin recargar la página
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const tokenStr = userAuth?.access_token || localStorage.getItem('gymtrack_token');
        const [statsRes, classesRes] = await Promise.all([
          fetch('/api/entrenador/dashboard', { headers: { 'Authorization': `Bearer ${tokenStr}`, 'Accept': 'application/json' } }),
          fetch('/api/clases', { headers: { 'Authorization': `Bearer ${tokenStr}`, 'Accept': 'application/json' } })
        ]);

        if (statsRes.ok) setStats(await statsRes.json());
        if (classesRes.ok) setRealClasses(await classesRes.json());
      } catch (err) {
        console.error("Error fetching data:", err);
      }
    };
    fetchData();
    // Refresca el panel cada minuto: si un cliente termina su rutina, su contador se reinicia solo
    const id = setInterval(fetchData, 60000);
    return () => clearInterval(id);
  }, [userAuth]);

  const metricas = stats ? [
    { title: `$${Number(stats.ingresos_mes || 0).toLocaleString('es-CO')}`, subtitle: 'Ingresos del gimnasio (mes)', icon: CircleDollarSign, stat: 'Mes', trend: 'up' },
    { title: String(stats.clientes_activos ?? 0), subtitle: 'Clientes activos', icon: Users, stat: 'Actual', trend: 'up' },
    { title: String(stats.clases_pendientes ?? 0), subtitle: 'Mis clases pendientes', icon: Calendar, stat: 'Agenda', trend: 'neutral' },
    { title: `${stats.retencion ?? 0}%`, subtitle: 'Membresías vigentes', icon: TrendingUp, stat: 'Retención', trend: stats.retencion >= 70 ? 'up' : 'neutral' },
  ] : [
    { title: '...', subtitle: 'Ingresos del mes', icon: CircleDollarSign, stat: '-', trend: 'neutral' },
    { title: '...', subtitle: 'Clientes activos', icon: Users, stat: '-', trend: 'neutral' },
    { title: '...', subtitle: 'Clases pendientes', icon: Calendar, stat: '-', trend: 'neutral' },
    { title: '...', subtitle: 'Retención', icon: TrendingUp, stat: '-', trend: 'neutral' },
  ];

  const proximasClases = realClasses.filter(c => c.estado === 'programada').sort(ordenarClases).slice(0, 3);

  const nuevosClientes = stats?.nuevos_clientes || [];

  const renderContent = () => {
    switch (activeTab) {
      case 'inicio':
        return (
          <>
            <header className="dashboard-header" style={{ animation: 'fadeIn 0.5s ease' }}>
              <div>
                <h1 className="glow-text">¡Bienvenido de nuevo, {firstName}!</h1>
                <p className="subtitle-text">{new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
              <button className="primary-btn pulse-glow" onClick={() => setActiveTab('clases')}>
                <Play size={20} fill="currentColor" />
                Ir a mis clases
              </button>
            </header>

            <section className="metrics-grid" style={{ animation: 'fadeIn 0.6s ease' }}>
              {metricas.map((card, idx) => {
                const IconComponent = card.icon;
                return (
                  <div className={`metric-card card-${idx + 1}`} key={idx}>
                    <div className="metric-header">
                      <div className="metric-icon-box">
                        <IconComponent size={24} color="#fff" />
                      </div>
                      <span className={`metric-stat stat-${card.trend}`}>{card.stat}</span>
                    </div>
                    <div className="metric-content">
                      <h2>{card.title}</h2>
                      <p>{card.subtitle}</p>
                    </div>
                  </div>
                );
              })}
            </section>

            <div className="dashboard-split" style={{ animation: 'fadeIn 0.7s ease' }}>
              <section className="routine-section">

                {/* Resumen Semanal Chart Widget mockup */}
                <div className="sidebar-card glass-panel" style={{ marginBottom: '20px' }}>
                  <div className="card-header">
                    <div className="header-icon-box"><BarChart3 size={20} color="#ff6b35" /></div>
                    <div>
                      <h3>Resumen Semanal</h3>
                      <p>Entrenamientos registrados por los clientes</p>
                    </div>
                  </div>
                  <div className="activity-days" style={{ height: '150px', alignItems: 'flex-end', paddingTop: '20px' }}>
                    {/* Barras con datos reales (antes eran aleatorias y cambiaban en cada render) */}
                    {(stats?.actividad_semanal || ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => ({ d, sesiones: 0 }))).map((item, _i, arr) => {
                      const max = Math.max(1, ...arr.map(a => a.sesiones));
                      const height = item.sesiones > 0 ? Math.round((item.sesiones / max) * 100) : 4;
                      return (
                        <div className="day active" key={item.d} title={`${item.sesiones} sesiones`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '11px', opacity: 0.7 }}>{item.sesiones}</span>
                          <div style={{ width: '8px', height: `${height}px`, background: item.sesiones > 0 ? 'linear-gradient(to top, #ff6b35, #ff8c42)' : 'rgba(255,255,255,0.1)', borderRadius: '4px' }}></div>
                          <span>{item.d}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Próximas Clases List */}
                <div className="routine-card p-4">
                  <div className="card-header" style={{ marginBottom: '15px' }}>
                    <div className="header-icon-box"><Calendar size={20} color="#ff6b35" /></div>
                    <h3 style={{ color: 'white', fontWeight: 'bold' }}>Próximas Clases</h3>
                  </div>
                  <div className="exercise-list">
                    {proximasClases.length === 0 && (
                      <p style={{ color: '#888', fontSize: '14px', margin: 0 }}>No tienes clases programadas. El administrador asigna las clases desde su panel.</p>
                    )}
                    {proximasClases.map((clase) => (
                      <div className="exercise-item glass-panel" key={clase.id}>
                        <div className="exercise-icon" style={{ padding: '10px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px' }}>
                          <Clock size={24} color="#ff6b35" />
                        </div>
                        <div className="exercise-info" style={{ marginLeft: '15px', flex: 1 }}>
                          <h3>{clase.nombre}</h3>
                          <div className="exercise-details">
                            <span><Users size={14} /> {clase.inscritos ?? 0}/{clase.capacidad_max} inscritos</span>
                            <span>•</span>
                            <span style={{ color: '#ff6b35' }}>{fechaClaseTexto(clase)} · {clase.horario_inicio.substring(0, 5)} - {clase.horario_fin.substring(0, 5)}</span>
                          </div>
                        </div>
                        <button className="secondary-btn" onClick={() => setActiveTab('clases')}>
                          Ver Detalles
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="sidebar-section">

                {/* Valoración de los clientes */}
                <div className="sidebar-card glass-panel">
                  <div className="card-header">
                    <div className="header-icon-box"><Star size={20} color="#ffb703" /></div>
                    <div>
                      <h3>Tu valoración</h3>
                      <p>Lo que opinan tus clientes</p>
                    </div>
                    <button className="link-btn" onClick={() => setActiveTab('estadisticas')}>Ver <ChevronRight size={16} /></button>
                  </div>
                  {stats?.valoracion?.total_valoraciones > 0 ? (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '6px 0 10px' }}>
                        <span style={{ fontSize: '36px', fontWeight: 800, color: '#ffb703' }}>{stats.valoracion.promedio}</span>
                        <div>
                          <div style={{ display: 'flex', gap: '2px' }}>
                            {[1, 2, 3, 4, 5].map(n => (
                              <Star key={n} size={16} fill={n <= Math.round(stats.valoracion.promedio) ? '#ffb703' : 'none'} stroke={n <= Math.round(stats.valoracion.promedio) ? '#ffb703' : '#555'} />
                            ))}
                          </div>
                          <span style={{ fontSize: '12px', color: '#888' }}>{stats.valoracion.total_valoraciones} {stats.valoracion.total_valoraciones === 1 ? 'valoración' : 'valoraciones'}</span>
                        </div>
                      </div>
                      {(stats.valoracion.comentarios || []).filter(c => c.comentario).slice(0, 2).map((c, i) => (
                        <p key={i} style={{ margin: '0 0 8px', fontSize: '13px', color: '#ccc', lineHeight: 1.4 }}>
                          "{c.comentario}" <span style={{ color: '#777' }}>· {c.cliente}</span>
                        </p>
                      ))}
                    </>
                  ) : (
                    <p style={{ color: '#888', fontSize: '13px', margin: '6px 0 0' }}>Aún no tienes valoraciones. Tus clientes pueden valorarte desde la pestaña Clases de su panel.</p>
                  )}
                </div>

                {/* Nuevos Clientes Widget */}
                <div className="sidebar-card glass-panel">
                  <div className="card-header">
                    <div className="header-icon-box"><Users size={20} color="#3b82f6" /></div>
                    <div>
                      <h3>Nuevos Clientes</h3>
                      <p>Tiempo desde su último entrenamiento</p>
                    </div>
                    <button className="link-btn" onClick={() => setActiveTab('clientes')}>Todos <ChevronRight size={16} /></button>
                  </div>
                  <div className="metrics-list">
                    {nuevosClientes.map(cliente => {
                      const entreno = tiempoDesdeEntreno(cliente.ultimo_entrenamiento, ahora);
                      return (
                      <div className="metric-row" key={cliente.id} style={{ alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(59, 130, 246, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <User size={16} color="#3b82f6" />
                          </div>
                          <div>
                            <b style={{ display: 'block', fontSize: '14px' }}>{cliente.name}</b>
                            <span style={{ fontSize: '12px', opacity: 0.7 }}>{cliente.goal}</span>
                          </div>
                        </div>
                        <span
                          title={cliente.ultimo_entrenamiento
                            ? `Último entrenamiento: ${new Date(cliente.ultimo_entrenamiento).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}`
                            : 'Este cliente aún no ha completado ninguna rutina'}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', whiteSpace: 'nowrap', color: entreno.color, background: entreno.bg, padding: '2px 8px', borderRadius: '10px' }}
                        >
                          <Clock size={12} /> {entreno.texto}
                        </span>
                      </div>
                      );
                    })}
                  </div>
                </div>

                {/* Ingresos del Mes */}
                <div className="sidebar-card glass-panel">
                  <div className="card-header">
                    <div className="header-icon-box"><CircleDollarSign size={20} color="#42ff6e" /></div>
                    <div>
                      <h3>Ingresos del Mes</h3>
                      <p>Progreso hacia la meta</p>
                    </div>
                  </div>
                  <div className="nutrition-info">
                    <div className="cals">
                      <h4>${Number(stats?.ingresos_mes || 0).toLocaleString('es-CO')} <span>/ $5.000.000</span></h4>
                      <div className="progress-bar"><div className="progress" style={{ width: `${Math.min(100, (stats?.ingresos_mes || 0) / 50000)}%`, background: 'linear-gradient(90deg, #22c55e, #4ade80)' }}></div></div>
                    </div>
                    <div className="macros" style={{ marginTop: '15px', gap: '10px' }}>
                      <div className="macro"><CircleDollarSign size={12} color="#ffcc33" /> Mensual <b style={{ fontSize: '14px' }}>${Number(stats?.ingresos_por_tipo?.mensual || 0).toLocaleString('es-CO')}</b></div>
                      <div className="macro"><CircleDollarSign size={12} color="#ff6b35" /> Trimestral <b style={{ fontSize: '14px' }}>${Number(stats?.ingresos_por_tipo?.trimestral || 0).toLocaleString('es-CO')}</b></div>
                      <div className="macro"><CircleDollarSign size={12} color="#a855f7" /> Anual <b style={{ fontSize: '14px' }}>${Number(stats?.ingresos_por_tipo?.anual || 0).toLocaleString('es-CO')}</b></div>
                    </div>
                  </div>
                  <button className="secondary-btn full-width mt-1" onClick={() => setActiveTab('estadisticas')}><LineChart size={16} /> Ver mis estadísticas</button>
                </div>

              </section>
            </div>
          </>
        );

      case 'clientes':
        return <ClientesEntrenadorTab />;

      case 'clases':
        return <ClasesEntrenadorTab />;

      case 'estadisticas':
        return <EstadisticasTab />;

      // Placeholder para el resto de pestañas requeridas
      case 'rutinas':
      case 'calendario':
      case 'finanzas':
      case 'ayuda':
        return (
          <div className="placeholder-container glass-panel" style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            padding: '80px 20px', textAlign: 'center', marginTop: '40px', minHeight: '50vh', animation: 'fadeIn 0.4s ease'
          }}>
            <div style={{
              width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255, 107, 53, 0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px',
              border: '1px solid rgba(255, 107, 53, 0.3)', boxShadow: '0 0 30px rgba(255, 107, 53, 0.2)'
            }}>
              <Construction size={40} color="#ff6b35" />
            </div>
            <h2 className="glow-text" style={{ fontSize: '32px', marginBottom: '16px' }}>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} en Construcción</h2>
            <p className="subtitle-text" style={{ maxWidth: '400px', margin: '0 auto 32px auto', lineHeight: '1.6' }}>
              Este módulo será diseñado e implementado próximamente siguiendo la paleta de colores y el estilo de la vista principal.
            </p>
            <button className="secondary-btn" onClick={() => setActiveTab('inicio')}>
              <LayoutDashboard size={18} /> Volver al Resumen
            </button>
          </div>
        );

      case 'historial':
        return <HistorialEntrenamientosTab />;

      case 'nutricion':
        return <PlanNutricionalTab />;

      case 'configuracion':
      case 'perfil':
        return <PerfilEntrenadorTab userData={data} token={userAuth?.access_token || localStorage.getItem('gymtrack_token')} />;

      default:
        return null;
    }
  };

  return (
    <div className="panel-cliente-wrapper">
      <nav className="navbar">
        <div className="nav-brand" onClick={() => setActiveTab('inicio')} style={{ cursor: 'pointer' }}>
          <div className="nav-logo-icon">
            <Activity color="#fff" size={24} />
          </div>
          <div className="brand-text">
            <h2>GYM TRACK</h2>
            <p>Portal para Entrenadores</p>
          </div>
        </div>
        <div className="nav-links" ref={menuRef}>
          {['inicio', 'clientes', 'clases', 'historial', 'nutricion', 'estadisticas', 'perfil'].map(tab => (
            <button key={tab} data-activa={activeTab === tab} className={`nav-btn ${activeTab === tab ? 'active' : ''}`} onClick={() => setActiveTab(tab)}>
              {tab === 'inicio' && <LayoutDashboard size={18} />}
              {tab === 'clientes' && <Users size={18} />}
              {tab === 'clases' && <Calendar size={18} />}
              {tab === 'historial' && <Activity size={18} />}
              {tab === 'nutricion' && <Apple size={18} />}
              {tab === 'estadisticas' && <PieChart size={18} />}
              {tab === 'perfil' && <User size={18} />}
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>

        <div className="nav-user">
          <div className="user-info">
            <span className="user-name">{userName}</span>
            <span className="user-level">{especialidad}</span>
          </div>
          <div className="user-avatar">
            <User color="#fff" size={20} />
          </div>
          <button className={`nav-btn ${activeTab === 'configuracion' ? 'active' : ''}`} style={{ padding: '8px', marginLeft: '12px' }} title="Configuración" onClick={() => setActiveTab('configuracion')}>
            <Settings size={18} />
          </button>
          <button
            className="secondary-btn"
            style={{ padding: '8px', marginLeft: '8px', border: '1px solid rgba(255,107,53,0.3)', color: '#ff6b35', background: 'rgba(255,107,53,0.1)' }}
            title="Cerrar Sesión"
            onClick={onLogout || (() => setView('login'))}
          >
            <LogOut size={18} />
          </button>
        </div>
      </nav>

      <main className="dashboard-main">
        {renderContent()}
      </main>
      <ChatSoporte user={data} />
    </div>
  );
};

export default PanelEntrenadorGYMTRACK;

