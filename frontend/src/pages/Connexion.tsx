import { Link, useNavigate } from 'react-router-dom'
import { useState, type FormEvent } from 'react'
import { useJoueur } from '../context/JoueurContext'
import ChampTexte from '../composants/ChampTexte'
import '../css/Connexion.css'

function Connexion() {
  const [pseudo, setPseudo] = useState('')
  const [mdp, setMdp] = useState('')
  const [erreur, setErreur] = useState('')
  const [erreurs, setErreurs] = useState({ pseudo: '', mdp: '' })
  const [enCours, setEnCours] = useState(false)
  const navigate = useNavigate()
  const { rafraichir } = useJoueur()

  async function gererSoumission(e: FormEvent) {
    e.preventDefault()
    setErreur('')

    const trouvees = { pseudo: pseudo.trim() ? '' : 'Indique ton pseudo.', mdp: mdp ? '' : 'Indique ton mot de passe.' }
    setErreurs(trouvees)
    if (trouvees.pseudo || trouvees.mdp) return

    setEnCours(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: pseudo.trim(), password: mdp }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setErreur(typeof data?.detail === 'string' ? data.detail : 'Connexion impossible.')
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
      <header className="header-connexion">
        <span className="Transcendence">Transcendence</span>
      </header>

      <Link to="/" className="btn-retour">← Retour</Link>
      <main className="box">
        <h1 className="box-title">Bienvenue</h1>
        <form className="form" onSubmit={gererSoumission} noValidate>
          <ChampTexte
            libelle="Pseudo"
            classeLibelle="id"
            type="text"
            autoComplete="username"
            maxLength={32}
            erreur={erreurs.pseudo}
            placeholder="Nom d'aventurier"
            value={pseudo}
            onChange={(e) => setPseudo(e.target.value)}
          />

          <ChampTexte
            libelle="Mot de passe"
            classeLibelle="mdp"
            type="password"
            autoComplete="current-password"
            maxLength={128}
            erreur={erreurs.mdp}
            placeholder="••••••••"
            value={mdp}
            onChange={(e) => setMdp(e.target.value)}
          />

          <button className="btn-entrer" type="submit" disabled={enCours}>{enCours ? 'Connexion…' : 'Entrer'}</button>
          {erreur ? <p role="alert">{erreur}</p> : null}
        </form>

        <p className="Registration">
          Nouveau parmi nous ? <Link to="/Registration" className="Registration-link">Créer un compte</Link>
        </p>
      </main>
    </div>
  )
}

export default Connexion