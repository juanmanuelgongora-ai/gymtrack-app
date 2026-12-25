import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { X } from 'lucide-react';
import '../estilos/Ventana.css';

/** Capa donde se dibujan las ventanas: fuera del panel, por encima de todo y con animación de salida */
export function CapaVentana({ children }) {
  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>{children}</AnimatePresence>
    </MotionConfig>,
    document.body
  );
}

/**
 * Ventana de aviso de GymTrack. Va dentro de <CapaVentana> y siempre con una key.
 * tono: 'exito' | 'aviso' | 'error'. El botón con data-principal recibe el foco al abrir.
 */
export default function Ventana({ tono = 'aviso', Icono, adorno, antetitulo, titulo, texto, children, botones, onEscape, onCerrar, etiquetaCerrar = 'Cerrar' }) {
  const ventana = useRef(null);
  const id = useId();

  // El foco entra a la ventana y, al cerrarla, vuelve a donde estaba
  useEffect(() => {
    const anterior = document.activeElement;
    ventana.current?.querySelector('[data-principal]')?.focus();
    return () => {
      const actual = document.activeElement;
      if (!actual || actual === document.body) anterior?.focus?.();
    };
  }, []);

  const alTeclear = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onEscape?.();
      return;
    }
    if (e.key !== 'Tab') return;
    // El tabulador no se sale de la ventana
    const lista = [...ventana.current.querySelectorAll('button:not(:disabled)')];
    const borde = e.shiftKey ? lista[0] : lista[lista.length - 1];
    if (document.activeElement === borde) {
      e.preventDefault();
      (e.shiftKey ? lista[lista.length - 1] : lista[0])?.focus();
    }
  };

  return (
    <motion.div
      className="ventana-fondo"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: 0.2 } }}
      onKeyDown={alTeclear}
    >
      <motion.div
        ref={ventana}
        className={`ventana ventana-${tono}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        aria-describedby={texto ? `${id}-texto` : undefined}
        initial={{ opacity: 0, y: 32, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.97, transition: { duration: 0.15 } }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      >
        {onCerrar && (
          <button type="button" className="ventana-cerrar" onClick={onCerrar} aria-label={etiquetaCerrar}>
            <X size={20} />
          </button>
        )}

        <div className="ventana-icono">
          {adorno}
          <motion.div
            className="ventana-circulo"
            initial={{ scale: 0.4 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 14, delay: 0.1 }}
          >
            <Icono size={38} aria-hidden="true" />
          </motion.div>
        </div>

        {antetitulo && <p className="ventana-antetitulo">{antetitulo}</p>}
        <h2 id={`${id}-titulo`}>{titulo}</h2>
        {texto && <p id={`${id}-texto`} className="ventana-texto">{texto}</p>}

        {children}

        <div className="ventana-botones">{botones}</div>
      </motion.div>
    </motion.div>
  );
}
