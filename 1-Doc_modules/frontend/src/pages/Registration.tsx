import { Link, Navigate, useLocation } from 'react-router-dom'
import { useState, type FormEvent } from 'react'
import { useJoueur } from '../context/JoueurContext'
import { useTitrePage } from '../utils/useTitrePage'
import '../css/Registration.css'

function Registration() {
  useTitrePage('Inscription')
  const { joueur, recharger } = useJoueur()
  const de: string = useLocation().state?.de ?? '/'
  const [pseudo, setPseudo] = useState('')
  const [mdp, setMdp] = useState('')
  const [email, setEmail] = useState('')
  const [cguAcceptees, setCguAcceptees] = useState(false)
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  async function gererSoumission(e: FormEvent) {
    e.preventDefault()
    setErreur('')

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
          username: pseudo,
          email,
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

      // L'inscription ouvre déjà la session.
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
      <Link to="/connexion" className="reg-back">← Retour</Link>

      <form className="reg-form" onSubmit={gererSoumission}>
        <h1 className="reg-title">Inscription</h1>
        <label className="reg-pseudo" htmlFor="inscription-pseudo">Pseudo</label>
        <input
          id="inscription-pseudo"
          type="text"
          placeholder="Nom d'aventurier"
          autoComplete="username"
          required
          minLength={3}
          maxLength={32}
          pattern="[A-Za-z0-9_\-]+"
          title="Lettres sans accent, chiffres, tiret et tiret bas"
          value={pseudo}
          onChange={(e) => setPseudo(e.target.value)}
        />

        <label className="reg-mail" htmlFor="inscription-mail">Email</label>
        <input
          id="inscription-mail"
          type="email"
          placeholder="toi@exemple.fr"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <label className="reg-mdp" htmlFor="inscription-mdp">Mot de passe</label>
        <input
          id="inscription-mdp"
          type="password"
          placeholder="8 caractères minimum"
          autoComplete="new-password"
          required
          minLength={8}
          value={mdp}
          onChange={(e) => setMdp(e.target.value)}
        />

        <label className="reg-cgu">
          <input
            type="checkbox"
            checked={cguAcceptees}
            required
            onChange={(e) => setCguAcceptees(e.target.checked)}
          />
          <span>
            J'accepte les <Link to="/conditions-generales" className="cg-link">conditions d'utilisation</Link> et
            la <Link to="/politique-confidentialite" className="cg-link">politique de confidentialité</Link>
          </span>
        </label>

        {erreur ? <p className="message-erreur" role="alert">{erreur}</p> : null}

        <button className="btn-reg-entrer" type="submit" disabled={enCours}>
          {enCours ? 'Création…' : 'Entrer'}
        </button>
      </form>
    </div>
  )
}

export default Registration
