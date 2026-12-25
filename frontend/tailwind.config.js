/** @type {import('tailwindcss').Config} */
// Tailwind se compila en el build (antes se cargaba desde cdn.tailwindcss.com en index.html).
// Con el CDN el <style> de Tailwind podía quedar después del CSS de la app y sus utilidades
// (p-24 = 96px, mb-24 = 96px, gap-12 = 48px...) pisaban las clases propias del mismo nombre
// definidas en src/estilos/*.css (p-24 = 24px...). Ahora src/estilos/tailwind.css se importa
// primero en main.jsx, así que el CSS propio siempre va después y gana, en desarrollo y en Docker.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {} },
  plugins: [],
}
