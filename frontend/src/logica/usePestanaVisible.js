import { useEffect, useRef } from 'react';

/**
 * En pantallas pequeñas el menú de pestañas se desplaza de lado: al cambiar de pestaña
 * centra la activa para que siempre se vea. Devuelve el ref que va en el contenedor del menú.
 */
export default function usePestanaVisible(activa) {
  const menuRef = useRef(null);

  useEffect(() => {
    const menu = menuRef.current;
    const boton = menu?.querySelector('[data-activa="true"]');
    if (!boton) return;
    const izquierda = boton.offsetLeft - menu.offsetLeft - (menu.clientWidth - boton.offsetWidth) / 2;
    menu.scrollTo({ left: izquierda, behavior: 'smooth' });
  }, [activa]);

  return menuRef;
}
