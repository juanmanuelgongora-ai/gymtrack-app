import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useUser } from '../logica/UserContext';
import {
  Play, Dumbbell, Activity, Target, Flame, CheckCircle2,
  BookOpen, ChevronRight, Award, Apple, BarChart3, CircleDot, User, Construction, LogOut, CalendarDays
} from 'lucide-react';
import '../estilos/PanelClienteGYMTRACK.css';

// Import Tabs
import AlimentacionTab from './tabs/AlimentacionTab';
import ObjetivosTab from './tabs/ObjetivosTab';
import EjerciciosTab from './tabs/EjerciciosTab';
import PerfilTab from './tabs/PerfilTab';
import RutinaTab from './tabs/RutinaTab';
import LogrosTab from './tabs/LogrosTab';
import ChatbotIATab from './tabs/ChatbotIATab';
import ClasesTab from './tabs/ClasesTab';
import AchievementNotification from '../componentes/AchievementNotification';
import StreakBadge from '../componentes/StreakBadge';
import RutinaDelDia from '../componentes/RutinaDelDia';
import ResumenNutricional from '../componentes/ResumenNutricional';
import BodyMetricsWidget from '../componentes/BodyMetricsWidget';
import ChatSoporte from '../componentes/ChatSoporte';
import AvisosToast from '../componentes/AvisosToast';
import useAvisosTiempoReal from '../logica/useAvisosTiempoReal';
import usePestanaVisible from '../logica/usePestanaVisible';

const PanelClienteGYMTRACK = ({ onLogout, activeTab, setActiveTab, autoStartPlan, setAutoStartPlan, setView }) => {
  const { token, userData } = useUser();
  const menuRef = usePestanaVisible(activeTab);
  const clienteData = userData?.cliente || {};

  const userFirstName = userData?.nombre || 'Usuario';
  const [navImgError, setNavImgError] = useState(false);
  const userInitials = `${userData?.nombre?.charAt(0) || ''}${userData?.apellido?.charAt(0) || ''}`.toUpperCase();
  const [stats, setStats] = useState({ entrenamientos_mes: 0, racha_dias: 0, progreso_fuerza: 0, progreso_peso: 0, variacion_peso: 0 });
  const [activitySummary, setActivitySummary] = useState({
    porcentaje_asistencia: 0,
    dias_activos: 0,
    dias_planificados: 3,
    minutos_totales: 0,
    dias_entrenados_semana: [false, false, false, false, false, false, false]
  });
  const [todayRoutine, setTodayRoutine] = useState(null);
  const [toasts, setToasts] = useState([]);

  const [rutinaData, setRutinaData] = useState(null);
  // Aviso en tiempo real cuando el entrenador ajusta la rutina: se recarga sin refrescar la página
  useAvisosTiempoReal(token, async (aviso) => {
    setToasts(prev => [...prev, aviso].slice(-3));
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== aviso.id)), 7000);
    if (aviso.tipo !== 'rutina_revisada') return;
    try {
      const res = await fetch('/api/rutinas/latest', { headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        if (data.rutina?.plan_semanal?.dias) {
          setRutinaData({ ...data.rutina, semana_actual: data.semana_actual, _progreso_guardado: data.progreso_guardado || null });
          const dias = data.rutina.plan_semanal.dias;
          let dayIndex = (new Date().getDay() + 6) % 7;
          if (dayIndex >= dias.length) dayIndex = dias.length - 1;
          setTodayRoutine(dias[dayIndex]);
        }
      }
    } catch (err) {
      console.error('No se pudo recargar la rutina revisada', err);
    }
  });
  const [hitos, setHitos] = useState([]);
  const [logrosCount, setLogrosCount] = useState(0);
  const [newLogros, setNewLogros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exerciseProgress, setExerciseProgress] = useState({});

  const handleLogrosUnlocked = (logros, { avisar = true } = {}) => {
    if (logros && logros.length > 0) {
      if (avisar) setNewLogros(logros);
      setLogrosCount(prev => prev + logros.length);
    }
    // Siempre actualizamos las estadísticas (racha, etc) independientemente de si hay logros
    fetchStats();
  };

  const fetchStats = async () => {
    if (!token) return;
    try {
      const statsRes = await fetch('/api/entrenamientos/stats', { headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' } });
      if (statsRes.ok) {
        const dataStats = await statsRes.json();
        const diasActivos = dataStats.dias_entrenados ?? dataStats.entrenamientos_mes ?? 5;
        const diasPlanificados = dataStats.dias_planificados ?? 6;
        const porcentajeAsistencia = dataStats.porcentaje_asistencia ?? (diasPlanificados > 0 ? Math.min(100, Math.round((diasActivos / diasPlanificados) * 100)) : 0);

        setStats({
          entrenamientos_mes: dataStats.entrenamientos_mes,
          racha_dias: dataStats.racha_dias,
          progreso_fuerza: dataStats.progreso_fuerza || 0,
          progreso_peso: dataStats.progreso_peso || 0,
          variacion_peso: dataStats.variacion_peso || 0
        });

        setActivitySummary({
          porcentaje_asistencia: porcentajeAsistencia,
          dias_activos: diasActivos,
          dias_planificados: diasPlanificados,
          minutos_totales: dataStats.minutos_totales ?? 0,
          dias_entrenados_semana: dataStats.dias_entrenados_semana ?? [false, false, false, false, false, false, false]
        });
      }
    } catch (e) {
      console.error("Error updating stats:", e);
    }
  };

  useEffect(() => {
    if (rutinaData && rutinaData.id) {
      // progreso_guardado from DB takes priority; fallback to localStorage
      if (rutinaData._progreso_guardado && Object.keys(rutinaData._progreso_guardado).length > 0) {
        setExerciseProgress(rutinaData._progreso_guardado);
      } else {
        const saved = localStorage.getItem(`gymtrack_rutina_${rutinaData.id}`);
        if (saved) {
          try {
            setExerciseProgress(JSON.parse(saved));
          } catch (e) {
            console.error(e);
          }
        }
      }
    }
  }, [rutinaData]);

  const isTodayCompleted = (dayPlan) => {
    if (!dayPlan || !dayPlan.ejercicios || dayPlan.ejercicios.length === 0) return false;
    return dayPlan.ejercicios.every(ej => {
      const exId = ej.id || ej.nombre || ej.ejercicio_nombre;
      const progress = exerciseProgress[exId];
      if (!progress) return false;
      return progress.completedSets.length >= (ej.series || 3);
    });
  };

  useEffect(() => {
    if (activeTab === 'inicio' && token) {
      const fetchData = async () => {
        try {
          const [routineRes, statsRes, hitosRes, logrosRes] = await Promise.all([
            fetch('/api/rutinas/latest', { headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' } }),
            fetch('/api/entrenamientos/stats', { headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' } }),
            fetch('/api/hitos', { headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' } }),
            fetch('/api/logros', { headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' } })
          ]);

          if (routineRes.ok) {
            const data = await routineRes.json();
            if (data.rutina?.plan_semanal?.dias) {
              // Attach progreso_guardado from DB to the rutina object
              const rutinaWithProgress = { ...data.rutina, _progreso_guardado: data.progreso_guardado || null };
              setRutinaData(rutinaWithProgress);
              const dias = data.rutina.plan_semanal.dias;
              let dayIndex = (new Date().getDay() + 6) % 7;
              if (dayIndex >= dias.length) dayIndex = dias.length - 1;
              setTodayRoutine(dias[dayIndex]);
            } else {
              // Si no existe rutina para este cliente, intentar generarla automáticamente
              try {
                const genRes = await fetch('/api/rutinas/generar', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                    'Accept': 'application/json'
                  },
                  body: JSON.stringify({
                    objetivo: clienteData.objetivo_principal || 'Mejorar condición física',
                    frecuencia: clienteData.nivel_actividad || '3-4 veces'
                  })
                });
                if (genRes.ok) {
                  const genData = await genRes.json();
                  if (genData.rutina?.plan_semanal?.dias) {
                    setRutinaData(genData.rutina);
                    const dias = genData.rutina.plan_semanal.dias;
                    let dayIndex = (new Date().getDay() + 6) % 7;
                    if (dayIndex >= dias.length) dayIndex = dias.length - 1;
                    setTodayRoutine(dias[dayIndex]);
                  }
                }
              } catch (errGen) {
                console.error("Error auto-generando rutina en panel:", errGen);
              }
            }
          }
          if (statsRes.ok) {
            const dataStats = await statsRes.json();
            setStats({
              entrenamientos_mes: dataStats.entrenamientos_mes,
              racha_dias: dataStats.racha_dias,
              progreso_fuerza: dataStats.progreso_fuerza || 0,
              progreso_peso: dataStats.progreso_peso || 0,
              variacion_peso: dataStats.variacion_peso || 0
            });
            const diasActivos = dataStats.dias_entrenados ?? dataStats.entrenamientos_mes ?? 0;
            const diasPlanificados = dataStats.dias_planificados ?? 3;
            const porcentajeAsistencia = dataStats.porcentaje_asistencia ?? (diasPlanificados > 0 ? Math.min(100, Math.round((diasActivos / diasPlanificados) * 100)) : 0);

            setActivitySummary({
              porcentaje_asistencia: porcentajeAsistencia,
              dias_activos: diasActivos,
              dias_planificados: diasPlanificados,
              minutos_totales: dataStats.minutos_totales ?? 0,
              dias_entrenados_semana: dataStats.dias_entrenados_semana ?? [false, false, false, false, false, false, false]
            });
          }
          if (hitosRes.ok) {
            const dataHitos = await hitosRes.json();
            setHitos(Array.isArray(dataHitos) ? dataHitos : []);
          }
          if (logrosRes.ok) {
            const dataLogros = await logrosRes.json();
            setLogrosCount(dataLogros.filter(l => l.obtenido).length);
          }
        } catch (e) {
          console.error(e);
        } finally {
          setLoading(false);
        }
      };
      fetchData();
    }
  }, [activeTab, token]);

  const metricCards = [
    { title: stats.racha_dias.toString(), subtitle: 'Días consecutivos', icon: Flame, stat: '-', trend: 'neutral' },
    { title: stats.entrenamientos_mes.toString(), subtitle: 'Entrenamientos este mes', icon: Activity, stat: `${stats.progreso_fuerza}%`, trend: stats.progreso_fuerza > 50 ? 'up' : 'neutral' },
    { title: stats.variacion_peso.toString(), subtitle: 'kg variados este mes', icon: Target, stat: stats.variacion_peso <= 0 ? 'Meta' : 'Aviso', trend: stats.variacion_peso <= 0 ? 'up' : 'down' },
    { title: logrosCount.toString(), subtitle: 'Logros desbloqueados', icon: Award, stat: 'Estatus', trend: 'neutral' },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'inicio':
        return (
          <>
            <header className="dashboard-header" style={{ animation: 'fadeIn 0.5s ease' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
                <div>
                  <h1 className="glow-text" style={{ margin: 0 }}>¡Hola, {userFirstName}!</h1>
                  <p className="subtitle-text">{new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                </div>
                <StreakBadge count={stats.racha_dias} loading={loading} />
              </div>
              <button className="primary-btn pulse-glow" onClick={() => {
                if (todayRoutine) {
                  setAutoStartPlan(todayRoutine);
                  setActiveTab('rutina');
                }
              }}>
                <Play size={20} fill="currentColor" />
                Iniciar Entrenamiento
              </button>
            </header>

            <section className="metrics-grid" style={{ animation: 'fadeIn 0.6s ease' }}>
              {metricCards.map((card, idx) => {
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
              <div className="routines-list" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                {loading || !rutinaData?.plan_semanal?.dias ? (
                  <RutinaDelDia loading={true} />
                ) : (
                  rutinaData.plan_semanal.dias.map((diaPlan, index) => {
                    const isToday = todayRoutine?.dia === diaPlan.dia;

                    const today = new Date();
                    const currentIdx = rutinaData.plan_semanal.dias.findIndex(d => d.dia === todayRoutine?.dia);
                    const dayIndexDiff = index - (currentIdx >= 0 ? currentIdx : 0);
                    const planDate = new Date(today);
                    planDate.setDate(today.getDate() + dayIndexDiff);
                    const dateString = planDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' });
                    const formattedDate = dateString.charAt(0).toUpperCase() + dateString.slice(1);

                    return (
                      <RutinaDelDia
                        key={index}
                        todayRoutine={diaPlan}
                        isTodayCompleted={isTodayCompleted(diaPlan)}
                        exerciseProgress={exerciseProgress}
                        loading={loading}
                        isToday={isToday}
                        dateString={formattedDate}
                        onStartExercise={(ex) => {
                          setAutoStartPlan({ ...diaPlan, ejercicios: [ex] });
                          setActiveTab('rutina');
                        }}
                        onStartRoutine={() => {
                          setAutoStartPlan(diaPlan);
                          setActiveTab('rutina');
                        }}
                        onViewDetails={() => setActiveTab('rutina')}
                      />
                    );
                  })
                )}
              </div>

              <section className="sidebar-section">
                <ResumenNutricional
                  onViewPlan={() => setActiveTab('alimentacion')}
                  onLogFood={() => setActiveTab('alimentacion')}
                />

                <div className="sidebar-card glass-panel">
                  <div className="card-header">
                    <div className="header-icon-box"><Activity size={20} color="#ff6b35" /></div>
                    <div>
                      <h3>Actividad Semanal</h3>
                      <p>Últimos 7 días</p>
                    </div>
                    <button className="link-btn">Ver más <ChevronRight size={16} /></button>
                  </div>
                  <div className="activity-days">
                    {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((day, idx) => {
                      const completed = activitySummary.dias_entrenados_semana[idx];
                      return (
                        <div className={`day ${completed ? 'active' : ''}`} key={day}>
                          <span>{day}</span>
                          <div className="day-indicator">{completed ? '✓' : '-'}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="activity-summary">
                    <div className="metric-card">
                      <span>% Asistencia</span>
                      <strong>{activitySummary.porcentaje_asistencia}%</strong>
                    </div>
                    <div className="metric-card">
                      <span>Días activos</span>
                      <strong>{activitySummary.dias_activos}/{activitySummary.dias_planificados}</strong>
                    </div>
                    <div className="metric-card">
                      <span>Minutos entrenados</span>
                      <strong>{activitySummary.minutos_totales}</strong>
                    </div>
                  </div>
                </div>

                <div className="sidebar-card glass-panel">
                  <div className="card-header">
                    <div className="header-icon-box"><Target size={20} color="#ff6b35" /></div>
                    <h3>Mis Objetivos</h3>
                  </div>
                  <div className="goal-list">
                    {hitos.length > 0 ? hitos.slice(0, 3).map((hito, idx) => (
                      <div className="goal-item" key={idx}>
                        <div className="goal-info">
                          <span>{hito.titulo}</span>
                          <span className="goal-value">{hito.progreso_porcentaje}%</span>
                        </div>
                        <div className="progress-bar">
                          <div
                            className="progress"
                            style={{
                              width: `${Math.min(100, hito.progreso_porcentaje)}%`,
                              background: hito.progreso_porcentaje >= 100
                                ? 'linear-gradient(90deg, #22c55e, #4ade80)'
                                : 'linear-gradient(90deg, #ff6b35, #ff8c42)'
                            }}
                          ></div>
                        </div>
                      </div>
                    )) : (
                      <>
                        <div className="goal-item">
                          <div className="goal-info">
                            <span>Perder peso</span>
                            <span className="goal-value">{stats.progreso_peso}%</span>
                          </div>
                          <div className="progress-bar"><div className="progress" style={{ width: `${stats.progreso_peso}%`, background: 'linear-gradient(90deg, #22c55e, #4ade80)' }}></div></div>
                        </div>
                        <div className="goal-item">
                          <div className="goal-info">
                            <span>Aumentar fuerza</span>
                            <span className="goal-value">{stats.progreso_fuerza}%</span>
                          </div>
                          <div className="progress-bar"><div className="progress" style={{ width: `${stats.progreso_fuerza}%`, background: 'linear-gradient(90deg, #ff6b35, #ff8c42)' }}></div></div>
                        </div>
                      </>
                    )}
                  </div>
                  <button className="link-btn mt-1" onClick={() => setActiveTab('objetivos')}>
                    Ver todos los hitos <ChevronRight size={16} />
                  </button>
                </div>

                <BodyMetricsWidget clienteData={clienteData} onViewHistory={() => setActiveTab('perfil')} />
              </section>
            </div>
          </>
        );
      case 'rutina':
        return <RutinaTab
          autoStartPlan={autoStartPlan}
          setAutoStartPlan={setAutoStartPlan}
          rutinaActivaData={rutinaData}
          onLogrosUnlocked={handleLogrosUnlocked}
        />;
      case 'objetivos':
        return <ObjetivosTab onLogrosUnlocked={handleLogrosUnlocked} />;
      case 'alimentacion':
        return <AlimentacionTab token={token} />;
      case 'ejercicios':
        return <EjerciciosTab />;
      case 'perfil':
        return <PerfilTab onLogrosUnlocked={handleLogrosUnlocked} setView={setView} setActiveTab={setActiveTab} />;
      case 'logros':
        return <LogrosTab />;
      case 'clases':
        return <ClasesTab />;
      case 'chatbot':
        return <ChatbotIATab token={token} />;
      default:
        return (
          <div className="placeholder-container glass-panel" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '80px 20px', textAlign: 'center', marginTop: '40px', minHeight: '50vh' }}>
            <Construction size={40} color="#ff6b35" />
            <h2 className="glow-text">{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} en Construcción</h2>
            <button className="secondary-btn" onClick={() => setActiveTab('inicio')}>Volver al Inicio</button>
          </div>
        );
    }
  };

  return (
    <div className="panel-cliente-wrapper">
      <nav className="navbar">
        <div className="nav-brand" onClick={() => setActiveTab('inicio')} style={{ cursor: 'pointer' }}>
          <div className="nav-logo-icon"><Activity color="#fff" size={24} /></div>
          <div className="brand-text">
            <h2>GYM TRACK</h2>
            <p>Entrena con datos, mejora con resultados</p>
          </div>
        </div>
        <div className="nav-links" ref={menuRef}>
          {['inicio', 'rutina', 'clases', 'objetivos', 'logros', 'alimentacion', 'ejercicios', 'perfil'].map(tab => (
            <button key={tab} data-activa={activeTab === tab} className={`nav-btn ${activeTab === tab ? 'active' : ''}`} onClick={() => setActiveTab(tab)}>
              {tab === 'inicio' && <Dumbbell size={18} />}
              {tab === 'rutina' && <Activity size={18} />}
              {tab === 'clases' && <CalendarDays size={18} />}
              {tab === 'objetivos' && <Target size={18} />}
              {tab === 'logros' && <Award size={18} />}
              {tab === 'alimentacion' && <Apple size={18} />}
              {tab === 'ejercicios' && <Dumbbell size={18} />}
              {tab === 'perfil' && <CircleDot size={18} />}
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
        <div className="nav-user">
          <div className="user-info">
            <span className="user-name">{userFirstName}</span>
            <span className="user-level">Nivel {clienteData.nivel_actividad || 'Principiante'}</span>
          </div>
          <div className="user-avatar" style={{ overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: userData?.foto_url && !navImgError ? 'transparent' : '#ff6b35', fontWeight: 'bold', fontSize: '0.9rem', color: 'white' }}>
            {userData?.foto_url && !navImgError ? (
              <img
                src={userData.foto_url}
                alt=""
                onError={() => setNavImgError(true)}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              userInitials || <User color="#fff" size={20} />
            )}
          </div>
          <button className="secondary-btn" style={{ padding: '8px', marginLeft: '12px', color: '#ff6b35' }} onClick={onLogout} title="Cerrar Sesión">
            <LogOut size={18} />
          </button>
        </div>
      </nav>
      <main className="dashboard-main">{renderContent()}</main>
      <AchievementNotification
        achievements={newLogros}
        onClose={() => setNewLogros([])}
      />
      <ChatSoporte user={userData} />
      <AvisosToast
        avisos={toasts}
        onCerrar={(id) => setToasts(prev => prev.filter(t => t.id !== id))}
        onAbrir={(a) => { if (a.tipo === 'rutina_revisada') setActiveTab('rutina'); setToasts(prev => prev.filter(t => t.id !== a.id)); }}
      />
    </div>
  );
};

export default PanelClienteGYMTRACK;
