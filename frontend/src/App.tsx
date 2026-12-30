import { Navigate, Routes, Route, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import RequireAuth from './composants/RequireAuth'
import Header from './composants/Header'
import Footer from './composants/Footer'
import RappelPartie from './composants/RappelPartie'
import Annonces from './composants/Annonces'

import Home from './pages/Home'
import Connexion from './pages/Connexion'
import Registration from './pages/Registration'
import ConditionsGenerales from './pages/ConditionsGenerales'
import PolitiqueConfidentialite from './pages/PolitiqueConfidentialite'
import Amis from './pages/Amis'
import Messages from './pages/Messages'
import Classement from './pages/Classement'
import Notifications from './pages/Notifications'
import Profil from './pages/Profil'
import DetailPartie from './pages/DetailPartie'
import Parametres from './pages/Parametres'
import Sauvegardes from './pages/Sauvegardes'
import Introuvable from './pages/Introuvable'
import UniversePage from './pages/multi/universePage'
import Lobby from './pages/multi/lobby'
import Game from './pages/multi/game'

function App() {
  // La page de jeu occupe tout l'écran : ni header, ni footer.
  const { pathname } = useLocation()
  const enJeu = pathname.endsWith('/jouer')

  // Chaque nouvelle page s'ouvre en haut.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
    {!enJeu && <Header />}
    <RappelPartie />
    <Annonces />
    <div className="contenu-app">
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/connexion" element={<Connexion />} />
      <Route path="/registration" element={<Registration />} />
      <Route path="/conditions-generales" element={<ConditionsGenerales />} />
      <Route path="/politique-confidentialite" element={<PolitiqueConfidentialite />} />

      <Route path="/amis" element={<RequireAuth><Amis /></RequireAuth>} />
      <Route path="/messages" element={<RequireAuth><Messages /></RequireAuth>} />
      <Route path="/messages/:pseudo" element={<RequireAuth><Messages /></RequireAuth>} />
      <Route path="/messages/groupe/:groupeId" element={<RequireAuth><Messages /></RequireAuth>} />
      <Route path="/classement" element={<RequireAuth><Classement /></RequireAuth>} />
      <Route path="/sauvegardes" element={<RequireAuth><Sauvegardes /></RequireAuth>} />
      <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
      <Route path="/profil" element={<RequireAuth><Profil /></RequireAuth>} />
      <Route path="/profil/:pseudo" element={<RequireAuth><Profil /></RequireAuth>} />
      <Route path="/historique/:partieId" element={<RequireAuth><DetailPartie /></RequireAuth>} />
      <Route path="/parametres" element={<RequireAuth><Parametres /></RequireAuth>} />

      <Route path="/univers/:universeId" element={<RequireAuth><UniversePage /></RequireAuth>} />
      <Route path="/univers/:universeId/partie/:gameId" element={<RequireAuth><Lobby /></RequireAuth>} />
      <Route path="/univers/:universeId/partie/:gameId/jouer" element={<RequireAuth><Game /></RequireAuth>} />

      {/* L'ancien hub est devenu l'accueil. */}
      <Route path="/hub" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Introuvable />} />
    </Routes>
    </div>
    {!enJeu && <Footer />}
    </>
  )
}

export default App
