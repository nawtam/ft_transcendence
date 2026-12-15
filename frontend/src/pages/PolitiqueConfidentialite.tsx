import { Link } from 'react-router-dom'
import '../css/ConditionsGenerales.css'

// Adresse de contact de l'équipe : à renseigner avant l'évaluation.
const CONTACT_EMAIL = 'contact@transcendence.example'

function PolitiqueConfidentialite() {
  return (
    <div>
      <header className="header">
        <span className="Transcendence">Transcendence</span>
      </header>

      <Link to="/" className="cg-back">← Retour</Link>

      <main className="cg-box">
        <h1 className="cg-title">Politique de confidentialité</h1>
        <p className="cg-updated">Dernière mise à jour : 15 décembre 2026</p>

        <section className="cg-section">
          <h2>1. Qui est responsable de tes données ?</h2>
          <p>
            Transcendence est un projet réalisé par une équipe d'étudiants dans le
            cadre du cursus 42. L'équipe est responsable du traitement de tes données. Contact :{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="cg-link">{CONTACT_EMAIL}</a>.
          </p>
        </section>

        <section className="cg-section">
          <h2>2. Données que nous collectons</h2>
          <p>
            À l'inscription : ton pseudo, ton adresse email et ton mot de passe. Le mot de passe
            n'est jamais stocké en clair, seule son empreinte (hachage argon2, avec sel) est
            conservée. Pendant l'utilisation : la date de création du compte, un jeton de session
            (stocké sous forme d'empreinte), l'état de tes parties (personnage, position,
            inventaire, santé), les actions que tu saisis dans le jeu et les messages envoyés dans
            les lobbies.
          </p>
        </section>

        <section className="cg-section">
          <h2>3. Pourquoi nous les utilisons</h2>
          <p>
            Ces données servent uniquement à créer et sécuriser ton compte, à te connecter, à
            faire fonctionner les parties solo et multijoueur (y compris la reprise après une
            déconnexion) et à générer l'histoire. Nous ne les utilisons ni pour de la publicité,
            ni pour du profilage, et nous ne les vendons pas.
          </p>
        </section>

        <section className="cg-section">
          <h2>4. Intelligence artificielle et prestataire tiers</h2>
          <p>
            Le maître du jeu est un modèle d'intelligence artificielle fourni par la société
            Groq. Pour produire la suite de l'histoire, le texte de tes actions et le contexte de
            la partie lui sont transmis. Ton email et ton mot de passe ne lui sont jamais
            transmis. Évite d'écrire des informations personnelles dans le jeu.
          </p>
        </section>

        <section className="cg-section">
          <h2>5. Cookies et stockage local</h2>
          <p>
            Le site utilise un seul cookie, strictement nécessaire : il maintient ta session
            ouverte et n'est envoyé qu'aux routes d'authentification. Nous n'utilisons aucun
            cookie publicitaire ni outil de mesure d'audience, et ce cookie ne demande donc pas
            de consentement préalable.
          </p>
        </section>

        <section className="cg-section">
          <h2>6. Durée de conservation</h2>
          <p>
            Les données de compte sont conservées tant que ton compte existe. Les jetons de
            session expirent au bout de 7 jours. Les données de partie sont conservées tant que
            la partie existe ou jusqu'à la suppression du compte.
          </p>
        </section>

        <section className="cg-section">
          <h2>7. Tes droits</h2>
          <p>
            Conformément au RGPD, tu peux demander l'accès à tes données, leur rectification,
            leur suppression, leur export, ou t'opposer à leur traitement. Ces demandes se font
            pour le moment par email à l'adresse ci-dessus, et nous répondons sous un mois. Tu
            peux aussi introduire une réclamation auprès de la CNIL.
          </p>
        </section>

        <section className="cg-section">
          <h2>8. Sécurité</h2>
          <p>
            Les échanges avec le site sont chiffrés (HTTPS). Les mots de passe sont hachés, les
            secrets techniques sont stockés dans un coffre dédié et les entrées sont validées
            côté serveur. Aucun système n'étant infaillible, nous ne pouvons pas garantir une
            sécurité absolue.
          </p>
        </section>

        <section className="cg-section">
          <h2>9. Partage avec d'autres joueurs</h2>
          <p>
            Ton pseudo et tes messages sont visibles des autres joueurs de la partie ou du lobby
            que tu rejoins. Ton adresse email n'est jamais affichée aux autres joueurs.
          </p>
        </section>

        <section className="cg-section">
          <h2>10. Mise à jour</h2>
          <p>
            Cette politique peut évoluer ; la date de dernière mise à jour figure en haut de la
            page. Consulte aussi nos{' '}
            <Link to="/conditions-generales" className="cg-link">conditions d'utilisation</Link>.
          </p>
        </section>
      </main>
    </div>
  )
}

export default PolitiqueConfidentialite
