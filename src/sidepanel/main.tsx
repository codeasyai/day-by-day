import { applyAppLanguage } from '../shared/i18n'
import { createRoot } from 'react-dom/client'
import { SidePanelApp } from './SidePanelApp'
import './sidepanel.css'

applyAppLanguage(document.getElementById('root')!)
createRoot(document.getElementById('root')!).render(<SidePanelApp />)
