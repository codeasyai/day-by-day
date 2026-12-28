import { applyAppLanguage } from '../shared/i18n'
import { createRoot } from 'react-dom/client'
import { PanelApp } from './PanelApp'
import './panel.css'

applyAppLanguage(document.getElementById('root')!)
createRoot(document.getElementById('root')!).render(<PanelApp />)
