import './css/index.css'
import './css/commun.css'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { JoueurProvider } from './context/JoueurContext.tsx'
import { SocialProvider } from './context/SocialContext.tsx'

import App from './App.tsx'
 
createRoot(document.getElementById('root')!).render(
  <JoueurProvider>
  <SocialProvider>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </SocialProvider>
  </JoueurProvider>
)
