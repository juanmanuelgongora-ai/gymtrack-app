import { useCallback, useEffect, useState } from 'react';
import { useUser } from './UserContext';

/*
 * Planes de membresía y sus beneficios.
 * El catálogo oficial vive en el backend (GET /api/planes, App\Services\PlanMembresia);
 * esta copia solo se usa si el servidor no responde, para que la pasarela no quede vacía.
 * Todos los planes incluyen la IA (FitBot, rutina IA y plan de alimentación IA).
 */
const beneficiosTexto = (b) => [
  { texto: 'Asistente IA: FitBot, rutina y plan de alimentación', incluido: true },
  { texto: 'Acceso al gimnasio, métricas, logros y racha', incluido: true },
  { texto: b.clases_simultaneas == null ? 'Clases grupales ilimitadas' : `Hasta ${b.clases_simultaneas} clases grupales reservadas a la vez`, incluido: true },
  { texto: b.objetivos_activos == null ? 'Objetivos ilimitados' : `Hasta ${b.objetivos_activos} objetivos activos`, incluido: true },
  { texto: 'Estadísticas avanzadas de progreso por ejercicio', incluido: !!b.estadisticas_avanzadas },
  { texto: 'Revisión de tu rutina por un entrenador', incluido: !!b.revision_entrenador },
  { texto: 'Seguimiento nutricional con entrenador', incluido: !!b.nutricion_entrenador },
];

const crear = (codigo, nombre, precio, meses, nivel, beneficios, popular = false) => {
  const porMes = Math.round(precio / meses);
  return {
    codigo, nombre, precio, meses, nivel, popular, beneficios,
    precio_por_mes: porMes,
    ahorro_porcentaje: Math.max(0, Math.round((1 - porMes / 180000) * 100)),
    beneficios_texto: beneficiosTexto(beneficios),
  };
};

export const PLANES_RESPALDO = [
  crear('MENSUAL', 'Plan Mensual', 180000, 1, 1, { ia: true, clases_simultaneas: 2, objetivos_activos: 3, estadisticas_avanzadas: false, revision_entrenador: false, nutricion_entrenador: false }),
  crear('TRIMESTRAL', 'Plan Trimestral', 480000, 3, 2, { ia: true, clases_simultaneas: 5, objetivos_activos: 10, estadisticas_avanzadas: true, revision_entrenador: true, nutricion_entrenador: false }, true),
  crear('ANUAL', 'Plan Anual', 1680000, 12, 3, { ia: true, clases_simultaneas: null, objetivos_activos: null, estadisticas_avanzadas: true, revision_entrenador: true, nutricion_entrenador: true }),
];

/** Forma que usa la pasarela (App.jsx / PaymentModal): name, price, duration. */
export const planParaPasarela = (p) => ({
  ...p,
  name: p.nombre,
  price: p.precio,
  duration: p.meses === 1 ? '1 mes' : `${p.meses} meses`,
});

/** Catálogo de planes (público). */
export function usePlanes() {
  const [planes, setPlanes] = useState(PLANES_RESPALDO);
  useEffect(() => {
    let cancelado = false;
    fetch('/api/planes', { headers: { Accept: 'application/json' } })
      .then(r => (r.ok ? r.json() : null))
      .then(data => { if (!cancelado && Array.isArray(data) && data.length) setPlanes(data); })
      .catch(() => { /* se queda con el catálogo de respaldo */ });
    return () => { cancelado = true; };
  }, []);
  return planes;
}

/** Plan del cliente con sesión, sus beneficios y su uso (GET /api/membresia/beneficios). */
export function usePlanBeneficios() {
  const { token, userData } = useUser();
  const [plan, setPlan] = useState(() => userData?.cliente?.plan_actual || null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    if (!token || userData?.rol !== 'cliente') { setCargando(false); return; }
    try {
      const res = await fetch('/api/membresia/beneficios', {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      if (res.ok) setPlan(await res.json());
    } catch { /* sin conexión: se usa el plan guardado en la sesión */ }
    finally { setCargando(false); }
  }, [token, userData?.rol]);

  useEffect(() => { recargar(); }, [recargar]);

  return { plan, cargando, recargar };
}

/** Texto del límite: "2/3" o "Ilimitado". */
export const textoLimite = (usado, limite) => (limite == null ? `${usado} · ilimitado` : `${usado}/${limite}`);
