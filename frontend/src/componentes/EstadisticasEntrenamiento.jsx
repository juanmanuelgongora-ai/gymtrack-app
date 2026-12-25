import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useUser } from '../logica/UserContext';
import { AvisoMejoraPlan } from './PlanBeneficiosCard';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Dumbbell, Flame, Clock3, CalendarCheck, Scale, ArrowDownRight, Loader2, TrendingUp } from 'lucide-react';

/*
 * Perfil > Estadísticas.
 * Resume TODO tu entrenamiento real (no depende de los objetivos):
 *  - números del mes y de la semana (/api/entrenamientos/stats);
 *  - la evolución del peso máximo de cualquier ejercicio que hayas registrado
 *    al terminar una rutina (/api/analiticas/ejercicios y /api/analiticas/historial).
 */

const formatFecha = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
};

const ChartTooltip = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  const signo = item.variacion > 0 ? '+' : '';
  return (
    <div className="glass-panel" style={{ padding: '12px 14px', border: '1px solid rgba(255,255,255,0.12)' }}>
      <p className="text-secondary" style={{ margin: 0, fontSize: '0.78rem' }}>{formatFecha(item.fecha)}</p>
      <p style={{ margin: '6px 0 0', fontSize: '1rem', fontWeight: 700, color: '#fff' }}>{item.peso} kg</p>
      <p className="text-secondary" style={{ margin: '4px 0 0', fontSize: '0.8rem' }}>Cambio vs. sesión anterior: {signo}{item.variacion} kg</p>
    </div>
  );
};

export default function EstadisticasEntrenamiento({ onMejorarPlan }) {
  const { token } = useUser();
  const [stats, setStats] = useState(null);
  const [ejercicios, setEjercicios] = useState([]);
  const [seleccionado, setSeleccionado] = useState(null);
  const [historial, setHistorial] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  // El progreso por ejercicio es un beneficio del Plan Trimestral en adelante
  const [sinBeneficio, setSinBeneficio] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
    const cargar = async () => {
      setCargando(true);
      try {
        const [statsRes, ejRes] = await Promise.all([
          fetch('/api/entrenamientos/stats', { headers }),
          fetch('/api/analiticas/ejercicios', { headers }),
        ]);
        if (statsRes.ok) setStats(await statsRes.json());
        setSinBeneficio(ejRes.status === 403);
        if (ejRes.ok) {
          const lista = await ejRes.json();
          const arr = Array.isArray(lista) ? lista : [];
          setEjercicios(arr);
          if (arr.length > 0) setSeleccionado(arr[0].titulo);
        }
      } catch (e) {
        console.error('Error cargando estadísticas:', e);
      } finally {
        setCargando(false);
      }
    };
    cargar();
  }, [token]);

  useEffect(() => {
    if (!seleccionado || !token) return undefined;
    let cancelado = false;
    const cargar = async () => {
      setCargandoHistorial(true);
      try {
        const res = await fetch(`/api/analiticas/historial?ejercicio=${encodeURIComponent(seleccionado)}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        });
        const data = res.ok ? await res.json() : null;
        if (!cancelado) setHistorial(data);
      } catch (e) {
        console.error('Error cargando historial del ejercicio:', e);
        if (!cancelado) setHistorial(null);
      } finally {
        if (!cancelado) setCargandoHistorial(false);
      }
    };
    cargar();
    return () => { cancelado = true; };
  }, [seleccionado, token]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setDropdownOpen(false);
    };
    if (dropdownOpen) window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpen]);

  if (cargando) {
    return (
      <div className="glass-panel p-48" style={{ display: 'flex', justifyContent: 'center' }}>
        <Loader2 className="animate-spin" size={36} color="#ff6b35" />
      </div>
    );
  }

  const variacionPeso = Number(stats?.variacion_peso ?? 0);
  const tarjetas = [
    { icon: <Dumbbell size={18} color="#ff6b35" />, valor: stats?.entrenamientos_mes ?? 0, label: 'Entrenamientos este mes' },
    { icon: <Clock3 size={18} color="#3b82f6" />, valor: `${stats?.minutos_totales ?? 0} min`, label: 'Tiempo entrenado este mes' },
    { icon: <Flame size={18} color="#f97316" />, valor: `${stats?.racha_dias ?? 0} días`, label: 'Racha actual' },
    { icon: <CalendarCheck size={18} color="#22c55e" />, valor: `${stats?.dias_entrenados ?? 0}/${stats?.dias_planificados ?? 0}`, label: 'Días entrenados esta semana' },
    { icon: <Scale size={18} color="#a855f7" />, valor: `${variacionPeso > 0 ? '+' : ''}${variacionPeso} kg`, label: 'Cambio de peso corporal (Historial Métrico)' },
  ];

  const sesiones = historial?.sesiones ?? [];
  const mejora = historial ? Math.round((historial.maximo - historial.inicial) * 10) / 10 : 0;

  return (
    <motion.section
      className="force-progress-panel glass-panel"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      ref={wrapperRef}
    >
      <div className="force-progress-header">
        <div>
          <h2>Mis estadísticas de entrenamiento</h2>
          <p className="text-secondary">Calculadas con los entrenamientos que registras al terminar tu rutina.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 12, marginBottom: 24 }}>
        {tarjetas.map(t => (
          <div key={t.label} className="force-mini-card">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{t.icon}<span className="text-secondary" style={{ fontSize: '0.75rem' }}>{t.label}</span></span>
            <strong style={{ display: 'block', marginTop: 8, fontSize: '1.3rem' }}>{t.valor}</strong>
          </div>
        ))}
      </div>

      <div className="force-progress-header">
        <div>
          <h3 style={{ margin: 0 }}>Progreso por ejercicio</h3>
          <p className="text-secondary">Peso máximo que levantaste en cada sesión.</p>
        </div>
        {ejercicios.length > 0 && (
          <div className="force-selector">
            <button className="force-select-toggle" type="button" onClick={() => setDropdownOpen(p => !p)}>
              <span className="option-icon" style={{ background: '#ff6b35' }}><Dumbbell size={16} /></span>
              <div className="option-copy">
                <strong>{seleccionado}</strong>
                <small>{ejercicios.find(e => e.titulo === seleccionado)?.registros_count ?? 0} sesiones</small>
              </div>
              <ArrowDownRight size={18} className={dropdownOpen ? 'rotate' : ''} />
            </button>
            {dropdownOpen && (
              <div className="force-select-menu glass-panel">
                {ejercicios.map(e => (
                  <button key={e.titulo} type="button"
                    className={`force-select-item ${e.titulo === seleccionado ? 'selected' : ''}`}
                    onClick={() => { setSeleccionado(e.titulo); setDropdownOpen(false); }}>
                    <span className="option-icon" style={{ background: '#ff6b35' }}><Dumbbell size={16} /></span>
                    <div className="option-copy">
                      <strong>{e.titulo}</strong>
                      <small>{e.registros_count} sesiones · mejor {e.mejor} kg</small>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {sinBeneficio ? (
        <AvisoMejoraPlan
          titulo="Estadísticas avanzadas"
          texto="La evolución del peso que levantas en cada ejercicio está incluida desde el Plan Trimestral. Tus entrenamientos se siguen guardando: al mejorar tu plan verás todo tu historial."
          onMejorar={onMejorarPlan}
        />
      ) : ejercicios.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 32 }}>
          <TrendingUp size={48} color="rgba(255,107,53,0.4)" />
          <h3>Aún no hay entrenamientos con peso</h3>
          <p className="text-secondary">Ve a "Rutina", inicia un ejercicio, anota el peso de cada serie y registra el entrenamiento al terminar. Aquí verás tu evolución.</p>
        </div>
      ) : (
        <>
          <div className="chart-wrapper">
            {cargandoHistorial && sesiones.length === 0 ? (
              <div style={{ height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Loader2 className="animate-spin" size={32} color="#ff6b35" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={sesiones} margin={{ top: 16, right: 24, left: 0, bottom: 4 }}>
                  <defs>
                    <linearGradient id="statsGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#9698a6', fontSize: 12 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: '#9698a6', fontSize: 12 }} width={44} domain={['dataMin - 5', 'dataMax + 5']} />
                  <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.14)', strokeDasharray: '3 3' }} />
                  <Area type="monotone" dataKey="peso" stroke="none" fill="url(#statsGradient)" />
                  <Line type="monotone" dataKey="peso" stroke="#3b82f6" strokeWidth={3}
                    dot={{ fill: '#3b82f6', stroke: '#0d0d0d', strokeWidth: 3, r: 5 }} activeDot={{ r: 7 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
          {sesiones.length === 1 && (
            <p className="text-secondary" style={{ fontSize: '0.8rem', marginTop: 8 }}>
              Solo hay una sesión con este ejercicio. Registra otra para ver la línea de progreso.
            </p>
          )}
          <div className="force-mini-metrics" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))' }}>
            {[
              { label: 'Primera marca', value: `${historial?.inicial ?? 0} kg`, accent: '#9698a6' },
              { label: 'Mejor marca', value: `${historial?.maximo ?? 0} kg`, accent: '#3b82f6' },
              { label: 'Mejora total', value: `${mejora > 0 ? '+' : ''}${mejora} kg`, accent: '#22c55e' },
              { label: 'Última sesión', value: formatFecha(historial?.ultima_actualizacion), accent: '#fff' },
            ].map(m => (
              <div key={m.label} className="force-mini-card">
                <span className="text-secondary" style={{ fontSize: '0.75rem' }}>{m.label}</span>
                <strong style={{ display: 'block', marginTop: 8, color: m.accent }}>{m.value}</strong>
              </div>
            ))}
          </div>
        </>
      )}
    </motion.section>
  );
}
