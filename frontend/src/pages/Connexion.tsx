import { Link, Navigate, useLocation } from 'react-router-dom'
import { useState, type FormEvent } from 'react'
import { useJoueur } from '../context/JoueurContext'
import { useTitrePage } from '../utils/useTitrePage'
import '../css/Connexion.css'

function Connexion() {
  useTitrePage('Connexion')
  const { joueur, recharger } = useJoueur()
  // Page demandée avant d'être renvoyé ici (voir RequireAuth)
  const de: string = useLocation().state?.de ?? '/'
  const [identifier, setIdentifier] = useState('')
  const [mdp, setMdp] = useState('')
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  async function gererSoumission(e: FormEvent) {
    e.preventDefault()
    setErreur('')
    setEnCours(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: identifier, password: mdp }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setErreur(typeof data?.detail === 'string' ? data.detail : 'Connexion impossible.')
        return
      }

      // Une fois le joueur chargé, la redirection ci-dessous prend le relais.
      await recharger()
    } catch {
      setErreur('Impossible de joindre le serveur.')
    } finally {
      setEnCours(false)
    }
  }

  if (joueur) return <Navigate to={de} replace />

  return (
    <div className="page-compte">
      <Link to="/" className="btn-retour">← Retour</Link>
      <main className="box">
        <h1 className="box-title">Bienvenue</h1>
        <form className="form" onSubmit={gererSoumission}>
          <label className="id" htmlFor="connexion-pseudo">Pseudo ou email</label>
          <input
            id="connexion-pseudo"
            type="text"
            placeholder="Nom d'aventurier ou email"
            autoComplete="username"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />

          <label className="mdp" htmlFor="connexion-mdp">Mot de passe</label>
          <input
            id="connexion-mdp"
            type="password"
            placeholder="••••••••"
            autoComplete="current-password"
            required
            value={mdp}
            onChange={(e) => setMdp(e.target.value)}
          />

          {erreur ? <p className="message-erreur" role="alert">{erreur}</p> : null}
          <button className="btn-entrer" type="submit" disabled={enCours}>
            {enCours ? 'Connexion…' : 'Entrer'}
          </button>
        </form>

        <p className="Registration">
          Nouveau parmi nous ? <Link to="/registration" state={{ de }} className="Registration-link">Créer un compte</Link>
        </p>
      </main>
    </div>
  )
}

export default Connexion
