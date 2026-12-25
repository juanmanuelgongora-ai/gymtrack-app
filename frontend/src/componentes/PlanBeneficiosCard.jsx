import React from 'react';
import { Crown, Check, X, Sparkles, ArrowUpRight } from 'lucide-react';
import { textoLimite } from '../logica/planes';

/*
 * Tarjeta "Mi plan": muestra el plan del cliente, qué incluye y cuánto ha usado.
 * Recibe el resultado de usePlanBeneficios().plan.
 */
export default function PlanBeneficiosCard({ plan, onMejorar }) {
  if (!plan) return null;
  const b = plan.beneficios || {};
  const uso = plan.uso || {};
  const lista = plan.beneficios_texto || [];
  const esMaximo = plan.nivel >= 3;

  return (
    <section className="glass-panel" style={{ padding: 24, borderRadius: 20, marginBottom: 24, border: '1px solid rgba(255,140,66,0.25)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(255,140,66,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Crown size={22} color="#ff8c42" />
          </div>
          <div>
            <p className="text-secondary" style={{ margin: 0, fontSize: '0.8rem' }}>Tu membresía</p>
            <h3 style={{ margin: 0 }}>{plan.nombre}</h3>
          </div>
        </div>
        {!esMaximo && onMejorar && (
          <button className="secondary-btn" onClick={onMejorar} style={{ display: 'flex', alignItems: 'center', gap: 6, borderColor: '#ff8c42', color: '#ff8c42' }}>
            <ArrowUpRight size={16} /> Mejorar plan
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 12, marginBottom: 16 }}>
        <div className="force-mini-card">
          <span className="text-secondary" style={{ fontSize: '0.75rem' }}>Clases reservadas a la vez</span>
          <strong style={{ display: 'block', marginTop: 6 }}>{textoLimite(uso.clases_reservadas ?? 0, b.clases_simultaneas)}</strong>
        </div>
        <div className="force-mini-card">
          <span className="text-secondary" style={{ fontSize: '0.75rem' }}>Objetivos activos</span>
          <strong style={{ display: 'block', marginTop: 6 }}>{textoLimite(uso.objetivos_activos ?? 0, b.objetivos_activos)}</strong>
        </div>
        <div className="force-mini-card">
          <span className="text-secondary" style={{ fontSize: '0.75rem' }}>Asistente IA</span>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, color: '#22c55e' }}><Sparkles size={16} /> Incluido</strong>
        </div>
      </div>

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 8 }}>
        {lista.map(item => (
          <li key={item.texto} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', color: item.incluido ? '#ddd' : '#666' }}>
            {item.incluido ? <Check size={16} color="#22c55e" /> : <X size={16} color="#666" />}
            <span style={{ textDecoration: item.incluido ? 'none' : 'line-through' }}>{item.texto}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Aviso compacto para funciones que el plan actual no incluye. */
export function AvisoMejoraPlan({ titulo, texto, onMejorar }) {
  return (
    <div style={{ textAlign: 'center', padding: 32, border: '1px dashed rgba(255,140,66,0.4)', borderRadius: 16, background: 'rgba(255,140,66,0.05)' }}>
      <Crown size={40} color="#ff8c42" />
      <h3 style={{ margin: '12px 0 6px' }}>{titulo}</h3>
      <p className="text-secondary" style={{ margin: '0 auto', maxWidth: 480 }}>{texto}</p>
      {onMejorar && (
        <button className="primary-btn" onClick={onMejorar} style={{ marginTop: 16, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ArrowUpRight size={16} /> Ver planes
        </button>
      )}
    </div>
  );
}
