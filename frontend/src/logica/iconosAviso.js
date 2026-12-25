import { CreditCard, UserCheck, UserPlus, Dumbbell } from 'lucide-react';

/** Icono y color de cada tipo de aviso en tiempo real */
export const ICONOS_AVISO = {
    pago_pendiente: { icon: CreditCard, color: '#ff8c42' },
    pago_completado: { icon: CreditCard, color: '#2ecc71' },
    solicitud_entrenador: { icon: UserCheck, color: '#a855f7' },
    nuevo_cliente: { icon: UserPlus, color: '#3b82f6' },
    rutina_revisada: { icon: Dumbbell, color: '#ff6b35' },
};
