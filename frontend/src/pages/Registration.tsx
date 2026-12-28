import { Link, useNavigate } from 'react-router-dom'
import { useState, type FormEvent } from 'react'
import { useJoueur } from '../context/JoueurContext'
import ChampTexte from '../composants/ChampTexte'
import { verifierEmail, verifierNouveauMdp, verifierPseudo } from '../connexion/verifications'
import '../css/Registration.css'

function Registration() {
  const [pseudo, setPseudo] = useState('')
  const [mdp, setMdp] = useState('')
  const [email, setEmail] = useState('')
  const [cguAcceptees, setCguAcceptees] = useState(false)
  const [erreur, setErreur] = useState('')
  const [erreurs, setErreurs] = useState({ pseudo: '', email: '', mdp: '' })
  const [enCours, setEnCours] = useState(false)
  const navigate = useNavigate()
  const { rafraichir } = useJoueur()

  async function gererSoumission(e: FormEvent) {
    e.preventDefault()
    setErreur('')

    const trouvees = { pseudo: verifierPseudo(pseudo), email: verifierEmail(email), mdp: verifierNouveauMdp(mdp, pseudo, email) }
    setErreurs(trouvees)
    if (trouvees.pseudo || trouvees.email || trouvees.mdp) return

    if (!cguAcceptees) {
      setErreur('Tu dois accepter les conditions générales.')
      return
    }

    setEnCours(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: pseudo.trim(),
          email: email.trim(),
          password: mdp,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => null)
        const detail = data?.detail
        setErreur(
          typeof detail === 'string'
            ? detail
            : Array.isArray(detail)
              ? detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(' · ') || 'Inscription impossible.'
              : 'Inscription impossible.',
        )
        return
      }

      await rafraichir()
      navigate('/')
    } catch {
      setErreur('Impossible de joindre le serveur.')
    } finally {
      setEnCours(false)
    }
  }

  return (
    <div>
      <header className="header">
        <span className="Transcendence">Transcendence</span>
      </header>
      <Link to="/Connexion" className="reg-back">← Retour</Link>

      <form className="reg-form" onSubmit={gererSoumission} noValidate>
        <h1 className="reg-title">Inscription</h1>
        <ChampTexte
          libelle="Pseudo"
          classeLibelle="reg-pseudo"
          type="text"
          autoComplete="username"
          maxLength={32}
          placeholder="nom de jeu"
          value={pseudo}
          erreur={erreurs.pseudo}
          onChange={(e) => setPseudo(e.target.value)}
        />

        <ChampTexte
          libelle="mail"
          classeLibelle="reg-mail"
          type="email"
          autoComplete="email"
          placeholder="email@"
          value={email}
          erreur={erreurs.email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <ChampTexte
          libelle="Mot de passe"
          classeLibelle="reg-mdp"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          placeholder="••••••••"
          value={mdp}
          aide="8 caractères au moins."
          erreur={erreurs.mdp}
          onChange={(e) => setMdp(e.target.value)}
        />

        <label className="reg-cgu">
          <input
            type="checkbox"
            checked={cguAcceptees}
            onChange={(e) => setCguAcceptees(e.target.checked)}
          />
          J'accepte les <Link to="/conditions-generales" className="cg-link">conditions d'utilisation</Link> et
          la <Link to="/politique-confidentialite" className="cg-link">politique de confidentialité</Link>
        </label>

        {erreur ? <p role="alert">{erreur}</p> : null}

        <button className="btn-reg-entrer" type="submit" disabled={enCours}>
          {enCours ? 'Création…' : 'Entrer'}
        </button>
      </form>
    </div>
  )
}

export default Registration