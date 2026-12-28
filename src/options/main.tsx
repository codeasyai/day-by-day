import { applyAppLanguage } from '../shared/i18n'
import { createRoot } from 'react-dom/client'
import { OptionsApp } from './OptionsApp'
import './options.css'

applyAppLanguage(document.getElementById('root')!)
createRoot(document.getElementById('root')!).render(<OptionsApp />)
