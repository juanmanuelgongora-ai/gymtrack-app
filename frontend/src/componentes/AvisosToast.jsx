import { AnimatePresence, motion } from 'framer-motion';
import { Bell, X } from 'lucide-react';
import { ICONOS_AVISO } from '../logica/iconosAviso';


/** Pila de avisos emergentes (esquina inferior izquierda, para no tapar el chat de soporte) */
export default function AvisosToast({ avisos, onCerrar, onAbrir }) {
    return (
        <div style={{ position: 'fixed', left: '24px', bottom: '24px', zIndex: 1500, display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: 'min(360px, calc(100vw - 48px))' }}>
            <AnimatePresence>
                {avisos.map(a => {
                    const { icon: Icon, color } = ICONOS_AVISO[a.tipo] || { icon: Bell, color: '#ff8c42' };
                    return (
                        <motion.div
                            key={a.id}
                            initial={{ opacity: 0, x: -40 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -40 }}
                            onClick={() => onAbrir?.(a)}
                            style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', padding: '14px 16px', borderRadius: '14px', background: 'rgba(20,20,22,0.95)', border: `1px solid ${color}55`, boxShadow: `0 8px 30px rgba(0,0,0,0.5), 0 0 20px ${color}22`, color: '#fff', cursor: onAbrir ? 'pointer' : 'default', backdropFilter: 'blur(10px)' }}
                        >
                            <div style={{ padding: '8px', borderRadius: '10px', background: `${color}22`, color }}><Icon size={18} /></div>
                            <div style={{ flex: 1 }}>
                                <p style={{ margin: 0, fontWeight: 700, fontSize: '14px' }}>{a.titulo}</p>
                                {a.mensaje && <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#aaa', lineHeight: 1.4 }}>{a.mensaje}</p>}
                            </div>
                            <button
                                onClick={(e) => { e.stopPropagation(); onCerrar(a.id); }}
                                style={{ background: 'transparent', border: 'none', color: '#777', cursor: 'pointer', padding: 0 }}
                                aria-label="Cerrar aviso"
                            >
                                <X size={16} />
                            </button>
                        </motion.div>
                    );
                })}
            </AnimatePresence>
        </div>
    );
}
