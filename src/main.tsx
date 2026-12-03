import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import '@xyflow/react/dist/style.css'
import './styles.css'
import Studio from './App'

createRoot(document.getElementById('root')!).render(<React.StrictMode><Studio /></React.StrictMode>)
