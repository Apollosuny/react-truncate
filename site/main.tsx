import { createRoot, hydrateRoot } from 'react-dom/client'
import { App } from './app'
import './styles.css'

const root = document.getElementById('root')!

// `vite dev` serves the empty template; the production build is prerendered.
if (root.firstElementChild) hydrateRoot(root, <App />)
else createRoot(root).render(<App />)
