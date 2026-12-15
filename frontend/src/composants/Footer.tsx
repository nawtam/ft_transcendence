import { Link } from 'react-router-dom'
import '../css/Footer.css'

// Pied de page affiché sur toutes les pages : accès aux textes légaux.
function Footer() {
  return (
    <footer className="site-footer">
      <nav aria-label="Informations légales">
        <Link to="/conditions-generales">Conditions d'utilisation</Link>
        <Link to="/politique-confidentialite">Politique de confidentialité</Link>
      </nav>
      <p>© 2026 Transcendence — projet 42</p>
    </footer>
  )
}

export default Footer
