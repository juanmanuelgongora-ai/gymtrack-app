import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

/**
 * Se suscribe a los avisos en tiempo real del microservicio de chat (Socket.IO).
 * Envía el token de la sesión; el microservicio lo valida con Laravel y mete el socket
 * en su sala personal (y en "admins" si es administrador). Cada aviso llega como
 * { id, tipo, titulo, mensaje, datos, fecha } y se entrega a onAviso.
 * También se reenvía como evento de ventana "gymtrack:aviso" para que cualquier
 * pestaña abierta pueda refrescar sus datos.
 */
export default function useAvisosTiempoReal(token, onAviso) {
    const callbackRef = useRef(onAviso);
    useEffect(() => {
        callbackRef.current = onAviso;
    }, [onAviso]);

    useEffect(() => {
        if (!token) return undefined;
        // Mismo origen: el gateway (Docker) o Vite (desarrollo) reenvían /socket.io al microservicio
        const socket = io(window.location.origin, { transports: ['websocket', 'polling'] });

        // Se repite en cada reconexión para volver a entrar a las salas
        socket.on('connect', () => {
            socket.emit('autenticar', { token }, (res) => {
                if (!res?.ok) console.warn('[Avisos] Suscripción rechazada:', res?.error);
            });
        });

        socket.on('notificacion', (aviso) => {
            callbackRef.current?.(aviso);
            window.dispatchEvent(new CustomEvent('gymtrack:aviso', { detail: aviso }));
        });

        return () => socket.disconnect();
    }, [token]);
}
