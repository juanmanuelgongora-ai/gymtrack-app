import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useUser } from '../logica/UserContext';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Target, Zap, TrendingUp, Dumbbell, Flag, Calendar, Scale, ArrowDownRight, Loader2 } from 'lucide-react';

/*
 * Gráfica de "Mis Objetivos".
 * Muestra el avance de UN objetivo (hito) desde que se creó hasta hoy, comparado con su meta.
 * Los puntos son reales: el valor inicial, cada "Actualizar avance" y, en objetivos de
 * fuerza/hipertrofia en kg, el peso máximo de cada entrenamiento registrado con ese ejercicio.
 */

const TIPO_CONFIG = {
  peso: { icon: <Scale size={16} />, color: '#ff6b35', label: 'Peso' },
  fuerza: { icon: <TrendingUp size={16} />, color: '#3b82f6', label: 'Fuerza' },
  hipertrofia: { icon: <Zap size={16} />, color: '#a855f7', label: 'Hipertrofia' },
  habito: { icon: <Calendar size={16} />, color: '#22c55e', label: 'Constancia' },
  resistencia: { icon: <Flag size={16} />, color: '#eab308', label: 'Resistencia' },
  composicion: { icon: <Dumbbell size={16} />, color: '#ec4899', label: 'Composición' },
  default: { icon: <Target size={16} />, color: '#8b5cf6', label: 'Objetivo' },
};

const ESTADO_LABELS = { en_progreso: 'En progreso', completado: 'Completado', abandonado: 'Abandonado' };

const num = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
};

const formatFecha = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
};

const diasRestantes = (fechaLimite) => {
  if (!fechaLimite) return null;
  const limite = new Date(fechaLimite);
  if (Number.isNaN(limite.getTime())) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.ceil((limite - hoy) / 86400000);
};

const ChartTooltip = ({ active, payload, unidad }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  const signo = item.variacion > 0 ? '+' : '';
  return (
    <div className="glass-panel" style={{ padding: '12px 14px', border: '1px solid rgba(255,255,255,0.12)' }}>
      <p className="text-secondary" style={{ margin: 0, fontSize: '0.78rem' }}>{formatFecha(item.fecha)} · {item.fuente_texto}</p>
      <p style={{ margin: '6px 0 0', fontSize: '1rem', fontWeight: 700, color: '#fff' }}>{item.valor} {unidad}</p>
      <p className="text-secondary" style={{ margin: '4px 0 0', fontSize: '0.8rem' }}>Cambio: {signo}{item.variacion} {unidad}</p>
      <p className="text-secondary" style={{ margin: '4px 0 0', fontSize: '0.8rem' }}>Avance hacia la meta: {item.progreso}%</p>
    </div>
  );
};

// Lista vacía fija: un `[]` por defecto en los props crea un arreglo nuevo en cada
// render y dispara los efectos sin parar (era el bug de Perfil > Estadísticas).
const SIN_OBJETIVOS = [];

export default function ForceProgressAnalytics({ objectives = SIN_OBJETIVOS }) {
  const { token } = useUser();
  const [selectedId, setSelectedId] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [historial, setHistorial] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const wrapperRef = useRef(null);

  const options = useMemo(
    () => (objectives || []).map(o => ({
      ...o,
      cfg: TIPO_CONFIG[o.tipo] || TIPO_CONFIG.default,
      estadoTexto: ESTADO_LABELS[o.estado] || 'En progreso',
    })),
    [objectives],
  );

  // Selección por defecto: el primer objetivo en progreso
  useEffect(() => {
    if (options.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !options.some(o => o.id === selectedId)) {
      const next = options.find(o => o.estado === 'en_progreso') || options[0];
      setSelectedId(next.id);
    }
  }, [options, selectedId]);

  const selected = options.find(o => o.id === selectedId) || null;
  // Volver a pedir el historial cuando el objetivo cambia de valor
  const reloadKey = selected ? `${selected.id}|${selected.valor_actual}|${selected.updated_at}` : '';

  useEffect(() => {
    if (!selected || !token) {
      setHistorial(null);
      return undefined;
    }
    let cancelado = false;
    const cargar = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/hitos/${selected.id}/historial`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!cancelado) setHistorial(data);
      } catch (e) {
        console.error('Error cargando historial del objetivo:', e);
        if (!cancelado) {
          setHistorial(null);
          setError('No se pudo cargar el historial de este objetivo.');
        }
      } finally {
        if (!cancelado) setLoading(false);
      }
    };
    cargar();
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey, token]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setDropdownOpen(false);
    };
    if (dropdownOpen) window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpen]);

  if (options.length === 0) {
    return (
      <section className="force-progress-panel glass-panel">
        <div className="force-placeholder" style={{ textAlign: 'center', padding: 24 }}>
          <TrendingUp size={48} className="text-brand" />
          <h2 className="glow-text">Gráfica de objetivos</h2>
          <p className="text-secondary">Crea un objetivo con "Nuevo Hito" para ver aquí cómo avanzas hacia tu meta.</p>
        </div>
      </section>
    );
  }

  // Si el historial aún no llega, usamos los datos del propio objetivo
  const unidad = historial?.unidad ?? selected?.unidad ?? '';
  const inicial = num(historial?.inicial ?? selected?.valor_inicial);
  const meta = num(historial?.objetivo ?? selected?.meta_valor);
  const actual = num(historial?.actual ?? selected?.valor_actual);
  const progreso = Math.min(100, Math.max(0, Number(historial?.progreso ?? selected?.progreso_porcentaje ?? 0)));
  const bajar = meta < inicial;
  const puntos = historial?.puntos ?? [];
  const falta = num(Math.abs(meta - actual));
  const yaCumplido = progreso >= 100;
  const dias = diasRestantes(selected?.fecha_limite);

  const valoresY = [...puntos.map(p => p.valor), meta, inicial];
  const minY = Math.min(...valoresY);
  const maxY = Math.max(...valoresY);
  const margen = Math.max(1, (maxY - minY) * 0.15);
  const dominioY = [Math.floor(minY - margen), Math.ceil(maxY + margen)];

  const donutData = [
    { name: 'Avance', value: progreso },
    { name: 'Falta', value: Math.max(0, 100 - progreso) },
  ];

  const fuenteTexto = historial?.sincroniza_entrenamientos
    ? `Se actualiza solo con tus entrenamientos que incluyan "${selected?.titulo}" y con "Actualizar avance".`
    : 'Se actualiza cada vez que usas "Actualizar avance" en la tarjeta del objetivo.';

  const metricas = [
    { label: 'Inicio', value: `${inicial} ${unidad}` },
    { label: bajar ? 'Mejor marca (más baja)' : 'Mejor marca', value: `${num(historial?.mejor ?? actual)} ${unidad}` },
    { label: 'Te falta', value: yaCumplido ? '¡Meta cumplida!' : `${falta} ${unidad}` },
    historial?.sincroniza_entrenamientos
      ? { label: 'Entrenamientos con este ejercicio', value: `${historial?.sesiones_registradas ?? 0}` }
      : { label: 'Actualizaciones registradas', value: `${historial?.actualizaciones ?? 0}` },
    {
      label: 'Fecha límite',
      value: dias === null ? 'Sin fecha' : dias < 0 ? `Vencida hace ${Math.abs(dias)} días` : dias === 0 ? 'Hoy' : `Quedan ${dias} días`,
    },
    { label: 'Último registro', value: formatFecha(historial?.ultima_actualizacion ?? selected?.updated_at) },
  ];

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
          <h2>Avance de mi objetivo</h2>
          <p className="text-secondary">Elige un objetivo para ver cómo te acercas a tu meta.</p>
        </div>
        <div className="force-selector">
          <button className="force-select-toggle" type="button" onClick={() => setDropdownOpen(prev => !prev)}>
            <span className="option-icon" style={{ background: selected?.cfg.color }}>{selected?.cfg.icon}</span>
            <div className="option-copy">
              <strong>{selected?.titulo || 'Selecciona un objetivo'}</strong>
              <small>{selected?.cfg.label} · {selected?.estadoTexto}</small>
            </div>
            <ArrowDownRight size={18} className={dropdownOpen ? 'rotate' : ''} />
          </button>
          {dropdownOpen && (
            <div className="force-select-menu glass-panel">
              {options.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`force-select-item ${item.id === selectedId ? 'selected' : ''}`}
                  onClick={() => { setSelectedId(item.id); setDropdownOpen(false); }}
                >
                  <span className="option-icon" style={{ background: item.cfg.color }}>{item.cfg.icon}</span>
                  <div className="option-copy">
                    <strong>{item.titulo}</strong>
                    <small>{item.cfg.label} · {item.estadoTexto}</small>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="force-progress-grid">
        <div className="force-progress-chart">
          <div className="chart-title">
            <span>Evolución hacia la meta ({bajar ? 'bajar' : 'subir'} de {inicial} a {meta} {unidad})</span>
            <small>{fuenteTexto}</small>
          </div>
          <div className="chart-wrapper" style={{ position: 'relative' }}>
            {loading && puntos.length === 0 ? (
              <div style={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Loader2 className="animate-spin" size={32} color="#ff6b35" />
              </div>
            ) : error ? (
              <div style={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <p className="text-secondary">{error}</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={puntos} margin={{ top: 16, right: 24, left: 0, bottom: 4 }}>
                  <defs>
                    <linearGradient id="objetivoGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ff6b35" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#ff6b35" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#9698a6', fontSize: 12 }} />
                  <YAxis domain={dominioY} tickLine={false} axisLine={false} tick={{ fill: '#9698a6', fontSize: 12 }} width={44} />
                  <Tooltip content={<ChartTooltip unidad={unidad} />} cursor={{ stroke: 'rgba(255,255,255,0.14)', strokeDasharray: '3 3' }} />
                  <ReferenceLine y={meta} stroke="#4ade80" strokeDasharray="6 4"
                    label={{ value: `Meta ${meta} ${unidad}`, position: 'insideTopRight', fill: '#4ade80', fontSize: 12 }} />
                  <Area type="monotone" dataKey="valor" stroke="none" fill="url(#objetivoGradient)" baseValue={dominioY[0]} />
                  <Line type="monotone" dataKey="valor" stroke="#ff6b35" strokeWidth={3}
                    dot={{ fill: '#ff6b35', stroke: '#0d0d0d', strokeWidth: 3, r: 5 }} activeDot={{ r: 7 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
          {puntos.length === 1 && (
            <p className="text-secondary" style={{ fontSize: '0.8rem', marginTop: 8 }}>
              Solo hay un registro. La línea aparece cuando actualices tu avance o registres un entrenamiento.
            </p>
          )}

          <div className="force-mini-metrics">
            {[
              { label: 'Valor inicial', value: `${inicial} ${unidad}`, accent: '#9698a6' },
              { label: 'Valor actual', value: `${actual} ${unidad}`, accent: '#ff6b35' },
              { label: 'Meta', value: `${meta} ${unidad}`, accent: '#22c55e' },
            ].map(m => (
              <div key={m.label} className="force-mini-card">
                <span className="text-secondary" style={{ fontSize: '0.75rem' }}>{m.label}</span>
                <strong style={{ display: 'block', marginTop: 8, color: m.accent }}>{m.value}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="force-progress-summary">
          <div className="summary-card chart-donut-card">
            <div className="summary-title">
              <div>
                <h3>Progreso del objetivo</h3>
                <p className="text-secondary">Cuánto del camino llevas recorrido</p>
              </div>
            </div>
            <div className="donut-chart">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={donutData} dataKey="value" startAngle={90} endAngle={-270} innerRadius={68} outerRadius={88} paddingAngle={progreso > 0 && progreso < 100 ? 4 : 0} stroke="transparent">
                    {donutData.map((entry, index) => (
                      <Cell key={entry.name} fill={index === 0 ? (yaCumplido ? '#4ade80' : '#ff6b35') : '#2f3341'} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">
                <span>{progreso}%</span>
                <small>Completado</small>
              </div>
            </div>
          </div>

          <div className="summary-card metrics-grid">
            {metricas.map(item => (
              <div className="metric-box force-summary-card" key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.section>
  );
}
