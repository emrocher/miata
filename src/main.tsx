import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/michroma'
import '@fontsource-variable/jost'
import '@fontsource-variable/big-shoulders-display'
import './app.css'
import App from './App'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
