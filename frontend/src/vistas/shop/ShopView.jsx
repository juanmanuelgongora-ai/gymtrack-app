import React from 'react';
import { Check, X, Sparkles } from 'lucide-react';
import { useUser } from '../../logica/UserContext';
import { usePlanes, planParaPasarela } from '../../logica/planes';

const ShopView = ({ selectedPlan, setSelectedPlan, setShowPayment, setView, onLogout, onBack, backLabel = '← Volver a mi perfil', modoRegistro = false, onVerificarPago = null }) => {
    // Catálogo oficial del servidor: cada plan suma beneficios y todos incluyen la IA
    const plans = usePlanes().map(planParaPasarela);
    const { userData } = useUser();
    const planActual = !modoRegistro ? userData?.cliente?.plan_actual?.codigo : null;

    return (
        <div style={{ width: '100%', maxWidth: '1100px', animation: 'fadeIn 0.4s' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 20px', alignItems: 'center', marginBottom: 'clamp(20px, 3vw, 32px)' }}>
                {onBack ? (
                    <button className="btn-secondary" style={{ padding: '12px 20px', display: 'flex', alignItems: 'center', gap: '8px' }} onClick={onBack}>{backLabel}</button>
                ) : (
                    <button className="btn-secondary" style={{ padding: '12px 20px', display: 'flex', alignItems: 'center', gap: '8px' }} onClick={() => onLogout ? onLogout() : setView('register')}>← Cancelar e ir al Login</button>
                )}
                {modoRegistro ? (
                    <div><h1 style={{ fontSize: 'clamp(1.6rem, 5vw, 2.4rem)' }}>Elige tu plan</h1><p style={{ color: '#888' }}>Tu cuenta se creará en cuanto el pago quede aprobado</p></div>
                ) : (
                    <div><h1 style={{ fontSize: 'clamp(1.6rem, 5vw, 2.4rem)' }}>Pagos y Tienda</h1><p style={{ color: '#888' }}>Renueva tu membresía o compra productos del gimnasio</p></div>
                )}
            </div>
            {modoRegistro ? (
                <div style={{ background: 'rgba(255,140,66,0.08)', border: '1px solid rgba(255,140,66,0.3)', borderRadius: '12px', padding: '14px 18px', marginBottom: '32px', color: '#ccc', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                    <span>Tu cuenta aún no está creada. Elige un plan y paga con Mercado Pago para activarla.</span>
                    {onVerificarPago && (
                        <button className="btn-secondary" style={{ padding: '8px 14px' }} onClick={onVerificarPago}>Ya pagué, verificar pago</button>
                    )}
                </div>
            ) : (
                <div style={{ display: 'flex', gap: '16px', marginBottom: 'clamp(20px, 3vw, 32px)' }}>
                    <button className="btn-primary" style={{ flex: 1 }}>Renovar Membresía</button>
                    <button className="btn-secondary" style={{ flex: 1 }}>Tienda de Productos</button>
                </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', borderRadius: '12px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.3)', color: '#ccc', fontSize: '14px' }}>
                <Sparkles size={18} color="#22c55e" style={{ flexShrink: 0 }} />
                <span>Todos los planes incluyen el <b style={{ color: '#fff' }}>asistente IA</b> (FitBot, rutina y plan de alimentación). Los planes más largos suman beneficios y cuestan menos por mes.</span>
            </div>
            <div className="plans-grid">
                {plans.map((p) => (
                    <div key={p.codigo || p.name} className={`plan-card ${selectedPlan?.name === p.name ? 'selected' : ''}`} onClick={() => setSelectedPlan(p)}>
                        {p.popular && <div className="popular-badge">MÁS POPULAR</div>}
                        {planActual === p.codigo && (
                            <div style={{ position: 'absolute', top: 16, right: 16, fontSize: '0.7rem', fontWeight: 700, padding: '4px 8px', borderRadius: 8, background: 'rgba(34,197,94,0.15)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.4)' }}>TU PLAN</div>
                        )}
                        <div className="plan-title">{p.name}</div>
                        <div style={{ color: '#888' }}>{p.duration}</div>
                        <div className="plan-price">$ {p.price.toLocaleString('es-CO')}</div>
                        <div style={{ color: '#aaa', fontSize: '0.85rem', marginTop: '-8px' }}>
                            $ {Number(p.precio_por_mes || p.price).toLocaleString('es-CO')} / mes
                            {p.ahorro_porcentaje > 0 && <span style={{ color: '#22c55e', fontWeight: 700 }}> · Ahorras {p.ahorro_porcentaje}%</span>}
                        </div>
                        <ul className="feature-list">
                            {(p.beneficios_texto || []).map((f, j) => (
                                <li key={j} className="feature-item" style={{ color: f.incluido ? undefined : '#555' }}>
                                    {f.incluido ? <Check size={16} color="#22c55e" style={{ flexShrink: 0 }} /> : <X size={16} color="#555" style={{ flexShrink: 0 }} />}
                                    <span style={{ textDecoration: f.incluido ? 'none' : 'line-through' }}>{f.texto}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
            <button className="btn-primary btn-green" style={{ width: '100%', marginTop: '40px', padding: 'clamp(16px, 2.5vw, 24px)' }} disabled={!selectedPlan} onClick={() => setShowPayment(true)}>
                Proceder al Pago - $ {selectedPlan ? selectedPlan.price.toLocaleString() : '0'}
            </button>
        </div>
    );
};

export default ShopView;
