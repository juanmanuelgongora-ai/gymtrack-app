import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Tailwind primero: los estilos propios (index.css, tabs.css...) van después y ganan
import './estilos/tailwind.css'
import './estilos/index.css'
import App from './App.jsx'
import Dialogos from './componentes/Dialogos.jsx'
import { UserProvider } from './logica/UserContext'
// Al final: las reglas para tablet y celular ganan sobre los estilos de cada panel
import './estilos/responsive.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <UserProvider>
      <App />
    </UserProvider>
    <Dialogos />
  </StrictMode>,
)
