import React from 'react';
import { motion } from 'framer-motion';
import { CalendarCheck, Clock, Dumbbell, ListChecks, Loader2, Repeat, Save, Star, TriangleAlert, Trophy } from 'lucide-react';
import Ventana, { CapaVentana } from './Ventana';
import '../estilos/ResultadoEntrenamiento.css';

// Chispas de la celebración: posiciones fijas para que no cambien en cada render
const CHISPAS = Array.from({ length: 16 }, (_, i) => {
  const angulo = (i / 16) * Math.PI * 2;
  const distancia = i % 2 ? 92 : 68;
  return {
    x: Math.round(Math.cos(angulo) * distancia),
    y: Math.round(Math.sin(angulo) * distancia),
    color: ['#ff6b35', '#ff8c42', '#10b981', '#ffffff'][i % 4],
  };
});

const numero = (n) => Number(n).toLocaleString('es-CO', { maximumFractionDigits: 1 });

function Chispas() {
  return CHISPAS.map((chispa, i) => (
    <motion.span
      key={i}
      className="resultado-chispa"
      style={{ background: chispa.color }}
      initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
      animate={{ x: chispa.x, y: chispa.y, opacity: [0, 1, 0], scale: [0, 1, 0.4] }}
      transition={{ duration: 1.1, delay: 0.2, ease: 'easeOut' }}
    />
  ));
}

function Logros({ logros }) {
  return (
    <ul className="resultado-logros">
      {logros.map((logro, i) => (
        <li key={logro.id || i}>
          <Star size={18} aria-hidden="true" />
          <div>
            <span>Logro desbloqueado</span>
            <strong>{logro.nombre}</strong>
          </div>
          {logro.puntos > 0 && <em>+{logro.puntos} pts</em>}
        </li>
      ))}
    </ul>
  );
}

function Botones({ datos, guardando, onCerrar, onGuardar, onSalirSinGuardar }) {
  const { tipo, reintentar } = datos;

  // Al salir o tras un error se puede guardar; si no, solo queda cerrar la ventana
  if (tipo === 'salir' || reintentar) {
    return (
      <>
        <button type="button" data-principal className="ventana-principal" onClick={onGuardar} disabled={guardando}>
          {guardando ? <><Loader2 size={18} className="animate-spin" /> Guardando...</> : tipo === 'salir' ? 'Guardar y salir' : 'Intentar de nuevo'}
        </button>
        <button type="button" className="ventana-secundario" onClick={tipo === 'salir' ? onSalirSinGuardar : onCerrar} disabled={guardando}>
          {tipo === 'salir' ? 'Salir sin guardar' : 'Cerrar'}
        </button>
      </>
    );
  }

  return (
    <button type="button" data-principal className="ventana-principal" onClick={onCerrar}>
      {tipo === 'exito' ? 'Listo' : 'Entendido'}
    </button>
  );
}

/** Minutos, series y kilos (o repeticiones, si no se usó peso) de la sesión */
function Resumen({ resumen }) {
  const cifras = [
    { icono: Clock, valor: numero(resumen.minutos), texto: resumen.minutos === 1 ? 'minuto' : 'minutos' },
    { icono: ListChecks, valor: numero(resumen.series), texto: resumen.series === 1 ? 'serie' : 'series' },
    resumen.kilos > 0
      ? { icono: Dumbbell, valor: numero(resumen.kilos), texto: 'kg movidos' }
      : { icono: Repeat, valor: numero(resumen.repeticiones), texto: 'repeticiones' },
  ];

  return (
    <dl className="resultado-cifras">
      {cifras.map((cifra) => {
        const Icono = cifra.icono;
        return (
          <div key={cifra.texto}>
            <Icono size={16} aria-hidden="true" />
            <dd>{cifra.valor}</dd>
            <dt>{cifra.texto}</dt>
          </div>
        );
      })}
    </dl>
  );
}

function contenido({ tipo, resumen, mensaje }) {
  switch (tipo) {
    case 'exito':
      return {
        tono: 'exito',
        Icono: Trophy,
        titulo: resumen.completa ? '¡Rutina completada!' : '¡Entrenamiento guardado!',
        texto: 'Tu entrenamiento ya está en tu historial.',
      };
    case 'repetido':
      return {
        tono: 'aviso',
        Icono: CalendarCheck,
        titulo: 'Este día ya estaba registrado',
        texto: 'Ya habías guardado este día de tu rutina esta semana, así que no se creó otro registro.',
      };
    case 'salir':
      return {
        tono: 'aviso',
        Icono: Save,
        titulo: '¿Guardar antes de salir?',
        texto: 'Tienes series hechas que todavía no están en tu historial.',
      };
    default:
      return {
        tono: 'error',
        Icono: TriangleAlert,
        titulo: 'No se pudo guardar',
        texto: mensaje,
      };
  }
}

/**
 * Ventana que reemplaza los mensajes del navegador al terminar o cerrar un entrenamiento.
 * datos: { tipo: 'exito' | 'repetido' | 'salir' | 'error', resumen, logros, mensaje, reintentar }
 */
export default function ResultadoEntrenamiento({ datos, guardando, onCerrar, onGuardar, onSalirSinGuardar }) {
  return (
    <CapaVentana>
      {datos && (
        <Ventana
          key={datos.tipo}
          {...contenido(datos)}
          adorno={datos.tipo === 'exito' && <Chispas />}
          antetitulo={datos.resumen?.nombre}
          onEscape={guardando ? undefined : onCerrar}
          onCerrar={datos.tipo === 'salir' && !guardando ? onCerrar : undefined}
          etiquetaCerrar="Seguir entrenando"
          botones={(
            <Botones datos={datos} guardando={guardando} onCerrar={onCerrar} onGuardar={onGuardar} onSalirSinGuardar={onSalirSinGuardar} />
          )}
        >
          {datos.tipo === 'exito' && <Resumen resumen={datos.resumen} />}
          {datos.logros?.length > 0 && <Logros logros={datos.logros} />}
        </Ventana>
      )}
    </CapaVentana>
  );
}
