import { Routes, Route, useLocation } from 'react-router-dom'
import RequireAuth from './composants/RequireAuth'

import Home from './pages/Home'
import Connexion from './pages/Connexion'
import Registration from './pages/Registration'
import ConditionsGenerales from './pages/ConditionsGenerales'
import PolitiqueConfidentialite from './pages/PolitiqueConfidentialite'
import Footer from './composants/Footer'
import Profil from './pages/Profil'
import Aventure from './pages/Aventure'
import NouvelleAventure from './pages/NouvelleAventure'
import Sauvegardes from './pages/Sauvegardes'
import Introuvable from './pages/Introuvable'
import Messagerie from './composants/Messagerie'
import Avis from './composants/Avis'
import Hub from './pages/multi/hub'
import UniversePage from './pages/multi/universePage'
import Lobby from './pages/multi/lobby'
import Game from './pages/multi/game'

function App() {
  // La page de jeu occupe tout l'écran : pas de footer, et des avis plus discrets.
  const { pathname } = useLocation()
  const enJeu = pathname.endsWith('/jouer')

  return (
    <>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/connexion" element={<Connexion />} />
      <Route path="/Registration" element={<Registration />} />
      <Route path="/conditions-generales" element={<ConditionsGenerales />} />
      <Route path="/politique-confidentialite" element={<PolitiqueConfidentialite />} />
      <Route path="/Profil" element={<RequireAuth><Profil /></RequireAuth>} />
      <Route path="/Aventure" element={<RequireAuth><Aventure /></RequireAuth>} />
      <Route path="/play-Aventure" element={<RequireAuth><NouvelleAventure /></RequireAuth>} />
      <Route path="/sauvegardes" element={<RequireAuth><Sauvegardes /></RequireAuth>} />
      <Route path="/hub" element={<RequireAuth><Hub /></RequireAuth>} />
      <Route path="/univers/:universeId" element={<RequireAuth><UniversePage /></RequireAuth>} />
      <Route path="/univers/:universeId/partie/:gameId" element={<RequireAuth><Lobby /></RequireAuth>} />
      <Route path="/univers/:universeId/partie/:gameId/jouer" element={<RequireAuth><Game /></RequireAuth>} />
      <Route path="*" element={<Introuvable />} />
    </Routes>
    {!enJeu && <Footer />}
    <Avis discret={enJeu} />
    <Messagerie discret={enJeu} />
    </>
  )
}

export default App