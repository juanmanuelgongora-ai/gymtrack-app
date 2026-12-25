import React, { useState } from 'react';
import { CreditCard, Landmark, ShieldCheck, Info, Loader2 } from 'lucide-react';

// Medios de pago:
// - mercadopago: pasarela real de Mercado Pago (tarjeta, PSE, Efecty). Con credenciales de prueba no se cobra dinero real.
// - transferencia: transferencia manual; el administrador la valida desde Ingresos.
const METODOS = [
    { id: 'mercadopago', label: 'Mercado Pago', detalle: 'Tarjeta, PSE, Efecty', icon: CreditCard },
    { id: 'transferencia', label: 'Transferencia', detalle: 'Validación manual', icon: Landmark },
];

const PaymentModal = ({ plan, onClose, onConfirm, paymentError, procesando = false, mensajeProceso = '', soloPasarela = false }) => {
    // En un registro nuevo solo se permite la pasarela: la cuenta se crea cuando el pago se aprueba
    const metodos = soloPasarela ? METODOS.filter((m) => m.id === 'mercadopago') : METODOS;
    const [method, setMethod] = useState('mercadopago');

    const renderMethodForm = () => {
        if (method === 'mercadopago') {
            return (
                <div style={{ background: 'rgba(46,204,113,0.05)', padding: '20px', borderRadius: '12px', border: '1px dashed rgba(46,204,113,0.4)', animation: 'fadeIn 0.3s' }}>
                    <p style={{ color: '#ccc', margin: '0 0 12px 0', lineHeight: 1.5 }}>
                        Al confirmar irás a la <strong>pasarela segura de Mercado Pago</strong> para pagar con tarjeta débito/crédito, PSE o Efecty.
                        Al terminar vuelves a GymTrack y tu membresía se activa automáticamente si el pago quedó aprobado.
                    </p>
                    <details style={{ color: '#888', fontSize: '12px' }}>
                        <summary style={{ cursor: 'pointer', color: '#2ecc71' }}>Datos de prueba (credenciales de prueba)</summary>
                        <ul style={{ margin: '8px 0 0 0', paddingLeft: '18px', lineHeight: 1.7 }}>
                            <li>Abre el pago en una <strong>ventana de incógnito</strong> y paga sin iniciar sesión en Mercado Pago</li>
                            <li><strong>Aprobado:</strong> Mastercard 5254 1336 7440 3564, titular <code>APRO</code>, CVV 123, vence 11/30</li>
                            <li><strong>Rechazado:</strong> la misma tarjeta con titular <code>OTHE</code></li>
                            <li><strong>Pendiente:</strong> titular <code>CONT</code> · Visa 4013 5406 8274 6260 también sirve</li>
                            <li>Documento: CC 123456789 · correo: cualquiera</li>
                        </ul>
                    </details>
                </div>
            );
        }

        return (
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '20px', borderRadius: '12px', border: '1px solid #333', animation: 'fadeIn 0.3s' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', color: '#ff8c42' }}>
                    <Info size={18} />
                    <h4 style={{ margin: 0 }}>Datos de Transferencia</h4>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #222', paddingBottom: '8px' }}>
                        <span style={{ color: '#888' }}>Banco:</span>
                        <span>Bancolombia</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #222', paddingBottom: '8px' }}>
                        <span style={{ color: '#888' }}>Tipo:</span>
                        <span>Ahorros</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #222', paddingBottom: '8px' }}>
                        <span style={{ color: '#888' }}>Número:</span>
                        <span style={{ fontWeight: 'bold', letterSpacing: '1px' }}>457-000123-99</span>
                    </div>
                    <p style={{ fontSize: '12px', color: '#666', marginTop: '8px', fontStyle: 'italic' }}>
                        * Tu membresía se activará cuando el administrador valide la transferencia.
                    </p>
                </div>
            </div>
        );
    };

    return (
        <div className="overlay" style={{ zIndex: 1000 }}>
            <div className="payment-modal" style={{ width: '100%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px', alignItems: 'center' }}>
                    <h2 style={{ fontSize: 'clamp(1.4rem, 5vw, 1.8rem)', margin: 0 }}>Finalizar Pago</h2>
                    {!procesando && <div style={{ cursor: 'pointer', color: '#666', fontSize: '24px' }} onClick={onClose}>✕</div>}
                </div>

                <div className="summary-box" style={{ background: 'rgba(255,140,66,0.05)', padding: '20px', borderRadius: '12px', marginBottom: '24px', border: '1px solid rgba(255,140,66,0.2)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span style={{ color: '#888' }}>Membresía:</span>
                        <span style={{ fontWeight: '700' }}>{plan.name}</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', justifyContent: 'space-between', fontSize: '1.2rem', fontWeight: 700, color: '#ff8c42', borderTop: '1px solid rgba(255,140,66,0.1)', paddingTop: '12px', marginTop: '12px' }}>
                        <span>Total a Pagar:</span>
                        <span>$ {plan.price.toLocaleString('es-CO')} COP</span>
                    </div>
                </div>

                {paymentError && (
                    <div style={{ background: 'rgba(255,77,77,0.12)', border: '1px solid rgba(255,77,77,0.4)', borderRadius: '10px', padding: '12px 16px', marginBottom: '20px', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <span style={{ fontSize: '18px', lineHeight: 1 }}>&#9888;</span>
                        <div>
                            <p style={{ margin: 0, fontWeight: '700', color: '#ff4d4d', fontSize: '13px' }}>No se completó el pago</p>
                            <p style={{ margin: '4px 0 0 0', color: '#ffaaaa', fontSize: '13px', lineHeight: '1.5' }}>{paymentError}</p>
                        </div>
                    </div>
                )}

                <p style={{ color: paymentError ? '#ff8c42' : '#888', marginBottom: '8px', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: paymentError ? '700' : '400' }}>
                    {paymentError ? 'Intenta de nuevo o con otro método:' : 'Selecciona Método de Pago'}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${metodos.length}, 1fr)`, gap: '12px', marginBottom: '24px' }}>
                    {metodos.map((m) => (
                        <div
                            key={m.id}
                            onClick={() => !procesando && setMethod(m.id)}
                            style={{
                                padding: '16px 8px',
                                background: method === m.id ? 'rgba(255,140,66,0.1)' : 'rgba(255,255,255,0.03)',
                                border: `1px solid ${method === m.id ? '#ff8c42' : '#333'}`,
                                borderRadius: '12px',
                                cursor: procesando ? 'default' : 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '6px',
                                transition: 'all 0.2s ease',
                                transform: method === m.id ? 'scale(1.03)' : 'scale(1)'
                            }}
                        >
                            <m.icon size={20} color={method === m.id ? '#ff8c42' : '#888'} />
                            <span style={{ fontSize: '13px', fontWeight: '700', color: method === m.id ? 'white' : '#888' }}>{m.label}</span>
                            <span style={{ fontSize: '11px', color: '#777' }}>{m.detalle}</span>
                        </div>
                    ))}
                </div>

                <div style={{ marginBottom: '24px' }}>
                    {renderMethodForm()}
                </div>

                <div style={{ background: 'rgba(46,204,113,0.1)', padding: '12px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px', border: '1px solid rgba(46,204,113,0.2)' }}>
                    <ShieldCheck size={18} color="#2ecc71" />
                    <span style={{ fontSize: '12px', color: '#2ecc71' }}>
                        {method === 'mercadopago'
                            ? 'Los datos de tu tarjeta los recibe Mercado Pago directamente; GymTrack nunca los ve.'
                            : 'Pago 100% seguro'}
                    </span>
                </div>

                {procesando && mensajeProceso && (
                    <p style={{ color: '#ccc', fontSize: '13px', textAlign: 'center', marginBottom: '16px' }}>{mensajeProceso}</p>
                )}

                <div className="button-row" style={{ display: 'flex', gap: '16px' }}>
                    <button className="btn-secondary" style={{ flex: 1, padding: '16px' }} onClick={onClose} disabled={procesando}>Cancelar</button>
                    <button
                        className="btn-primary btn-green"
                        style={{ flex: 1, padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                        onClick={() => onConfirm(method)}
                        disabled={procesando}
                    >
                        {procesando && <Loader2 size={18} className="animate-spin" />}
                        {procesando ? 'Procesando...' : method === 'mercadopago' ? 'Ir a pagar con Mercado Pago' : 'Confirmar Transferencia'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PaymentModal;
