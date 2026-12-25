// Avisos y confirmaciones con el diseño de GymTrack, en lugar de alert() y confirm() del navegador.
// Se pueden llamar desde cualquier parte; la ventana la dibuja <Dialogos /> (montado en main.jsx).
//
//   avisarError('No se pudo guardar', data.message);
//   avisar({ tipo: 'exito', titulo: 'Medición guardada' });
//   if (!(await confirmar({ titulo: '¿Eliminar?', aceptar: 'Eliminar', peligro: true }))) return;

export const SIN_CONEXION = 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';

let cola = [];
let siguienteId = 1;
const oyentes = new Set();

const actualizar = (nuevaCola) => {
  cola = nuevaCola;
  oyentes.forEach((avisarCambio) => avisarCambio());
};

const abrir = (dialogo) =>
  new Promise((resolver) => {
    // Si el mismo aviso ya está abierto no se repite (p. ej. doble clic sin conexión)
    const ultimo = cola[cola.length - 1];
    if (ultimo && !ultimo.confirmacion && !dialogo.confirmacion
      && ultimo.titulo === dialogo.titulo && ultimo.texto === dialogo.texto) {
      resolver(true);
      return;
    }
    actualizar([...cola, { ...dialogo, id: siguienteId++, resolver }]);
  });

/** Mensaje con un solo botón. tipo: 'exito' | 'error' | 'info' */
export const avisar = ({ tipo = 'info', titulo, texto, boton }) => abrir({ tipo, titulo, texto, boton });

/** Error con título corto; sin texto, explica que falló la conexión */
export const avisarError = (titulo, texto = SIN_CONEXION) => avisar({ tipo: 'error', titulo, texto });

/** Pregunta con dos botones. Devuelve una promesa: true si acepta, false si cancela */
export const confirmar = ({ titulo, texto, aceptar = 'Aceptar', cancelar = 'Cancelar', peligro = false }) =>
  abrir({ tipo: peligro ? 'peligro' : 'pregunta', titulo, texto, aceptar, cancelar, confirmacion: true });

// ---- Uso interno de <Dialogos /> ----
export const suscribir = (oyente) => {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
};

export const leerActual = () => cola[0] || null;

export const responder = (id, respuesta) => {
  const dialogo = cola.find((d) => d.id === id);
  if (!dialogo) return;
  actualizar(cola.filter((d) => d.id !== id));
  dialogo.resolver(respuesta);
};
