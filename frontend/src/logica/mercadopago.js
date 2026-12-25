// Integración con Mercado Pago (Checkout Pro).
// El servidor crea la orden con el precio oficial del plan; aquí solo se lleva al usuario al checkout
// de Mercado Pago y, al volver, se pide al backend que verifique la orden.

const API_URL = '/api';
const CLAVE_ORDEN = 'gymtrack_mp_orden';

async function leerJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

/** Crea la orden en el backend y redirige al checkout de Mercado Pago. */
export async function irAPagarConMercadoPago(token, planNombre) {
  const response = await fetch(`${API_URL}/pagos/mercadopago/iniciar`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ plan: planNombre, origen: window.location.origin })
  });
  const data = await leerJson(response);
  if (!response.ok || !data.checkout_url) {
    throw new Error(data.message || 'No se pudo iniciar el pago con Mercado Pago.');
  }

  // Se guarda la orden para verificarla al volver (por si Mercado Pago no la incluye en la URL)
  localStorage.setItem(CLAVE_ORDEN, JSON.stringify({ orden_id: data.orden_id, referencia: data.referencia }));
  window.location.href = data.checkout_url; // el navegador sale de GymTrack hacia Mercado Pago
}

/** ¿La URL actual es el regreso desde Mercado Pago? (?pago=mp&...) */
export function leerRegresoMercadoPago() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('pago') !== 'mp') return null;

  let guardada = {};
  try {
    guardada = JSON.parse(localStorage.getItem(CLAVE_ORDEN) || '{}');
  } catch {
    guardada = {};
  }
  return {
    orden_id: params.get('order_id') || guardada.orden_id || null,
    external_reference: params.get('external_reference') || guardada.referencia || null,
    resultado: params.get('resultado'),
  };
}

/** Pide al backend que consulte la orden en Mercado Pago y aplique el pago. */
export async function confirmarPagoMercadoPago(token, regreso) {
  const response = await fetch(`${API_URL}/pagos/mercadopago/confirmar`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ orden_id: regreso.orden_id, external_reference: regreso.external_reference })
  });
  const data = await leerJson(response);
  if (response.ok || response.status === 400) {
    localStorage.removeItem(CLAVE_ORDEN);
  }
  return { ok: response.ok, status: response.status, data };
}

// ─── Registro nuevo: la cuenta se crea solo cuando el pago queda aprobado ───

const CLAVE_REGISTRO = 'gymtrack_registro_pendiente';

/** Registro pendiente de pago guardado en este navegador ({ token, nombre, email }) o null. */
export function leerRegistroPendiente() {
  try {
    const r = JSON.parse(localStorage.getItem(CLAVE_REGISTRO) || 'null');
    return r && r.token ? r : null;
  } catch {
    return null;
  }
}

export function guardarRegistroPendiente(registro) {
  localStorage.setItem(CLAVE_REGISTRO, JSON.stringify(registro));
}

export function borrarRegistroPendiente() {
  localStorage.removeItem(CLAVE_REGISTRO);
  localStorage.removeItem(CLAVE_ORDEN);
}

/** Crea la orden del plan para un registro pendiente y redirige al checkout de Mercado Pago. */
export async function irAPagarRegistro(registroToken, planNombre) {
  const response = await fetch(`${API_URL}/registro/pago/iniciar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ registro_token: registroToken, plan: planNombre, origen: window.location.origin })
  });
  const data = await leerJson(response);
  if (!response.ok || !data.checkout_url) {
    const error = new Error(data.message || 'No se pudo iniciar el pago con Mercado Pago.');
    error.registroInvalido = !!data.registro_invalido;
    throw error;
  }
  localStorage.setItem(CLAVE_ORDEN, JSON.stringify({ orden_id: data.orden_id, referencia: data.referencia }));
  window.location.href = data.checkout_url;
}

/** Verifica el pago del registro; si está aprobado, el backend crea la cuenta y devuelve la sesión. */
export async function confirmarPagoRegistro(registroToken, regreso) {
  const response = await fetch(`${API_URL}/registro/pago/confirmar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({
      registro_token: registroToken,
      orden_id: regreso.orden_id,
      external_reference: regreso.external_reference
    })
  });
  const data = await leerJson(response);
  return { ok: response.ok, status: response.status, data };
}

/** ¿Hay una orden de pago guardada (para el botón "Ya pagué, verificar")? */
export function hayOrdenGuardada() {
  try {
    return !!JSON.parse(localStorage.getItem(CLAVE_ORDEN) || 'null')?.orden_id;
  } catch {
    return false;
  }
}

/** Datos de la última orden guardada, en el mismo formato que el regreso desde Mercado Pago. */
export function regresoDesdeOrdenGuardada() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE_ORDEN) || 'null') || {};
    return { orden_id: g.orden_id || null, external_reference: g.referencia || null };
  } catch {
    return { orden_id: null, external_reference: null };
  }
}
