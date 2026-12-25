import React, { useSyncExternalStore } from 'react';
import { CheckCircle2, CircleHelp, Info, Trash2, TriangleAlert } from 'lucide-react';
import Ventana, { CapaVentana } from './Ventana';
import { leerActual, responder, suscribir } from '../logica/dialogos';

const ESTILO = {
  exito: { tono: 'exito', Icono: CheckCircle2 },
  info: { tono: 'aviso', Icono: Info },
  pregunta: { tono: 'aviso', Icono: CircleHelp },
  error: { tono: 'error', Icono: TriangleAlert },
  peligro: { tono: 'error', Icono: Trash2 },
};

/** Dibuja los avisos y confirmaciones que se piden con logica/dialogos.js */
export default function Dialogos() {
  const dialogo = useSyncExternalStore(suscribir, leerActual);
  const cancelar = () => responder(dialogo.id, false);

  return (
    <CapaVentana>
      {dialogo && (
        <Ventana
          key={dialogo.id}
          {...ESTILO[dialogo.tipo]}
          titulo={dialogo.titulo}
          texto={dialogo.texto}
          onEscape={cancelar}
          botones={dialogo.confirmacion ? (
            <>
              {/* Si la acción no se puede deshacer, el foco empieza en Cancelar */}
              <button
                type="button"
                data-principal={dialogo.tipo === 'peligro' ? undefined : true}
                className={dialogo.tipo === 'peligro' ? 'ventana-peligro' : 'ventana-principal'}
                onClick={() => responder(dialogo.id, true)}
              >
                {dialogo.aceptar}
              </button>
              <button
                type="button"
                data-principal={dialogo.tipo === 'peligro' ? true : undefined}
                className="ventana-secundario"
                onClick={cancelar}
              >
                {dialogo.cancelar}
              </button>
            </>
          ) : (
            <button type="button" data-principal className="ventana-principal" onClick={() => responder(dialogo.id, true)}>
              {dialogo.boton || 'Entendido'}
            </button>
          )}
        />
      )}
    </CapaVentana>
  );
}
