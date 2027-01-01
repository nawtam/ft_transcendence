import { Link } from 'react-router-dom'
import { useTitrePage } from '../utils/useTitrePage'
import '../css/ConditionsGenerales.css'

// Public contact address of the team.
const CONTACT_EMAIL = 'contactmeowprojectlegalteam@gmail.com'

function PolitiqueConfidentialite() {
  useTitrePage('Politique de confidentialité')
  return (
    <div>
      <Link to="/" className="cg-back">← Retour à l'accueil</Link>

      <main className="cg-box">
        <h1 className="cg-title">Politique de confidentialité</h1>
        <p className="cg-updated">Dernière mise à jour : 1er janvier 2027</p>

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
            <strong>Ton compte :</strong> ton pseudo, ton adresse email, la date de création du
            compte, ton mot de passe et, si tu en ajoutes une, ton image d'avatar. Tu peux la
            retirer à tout moment dans tes paramètres. Le mot de passe n'est jamais stocké en clair : seule son
            empreinte (hachage argon2, avec sel) est conservée. Il en va de même pour tes jetons
            de session.
          </p>
          <p>
            <strong>Tes parties :</strong> ton personnage, sa position, son inventaire et sa santé,
            les actions que tu écris, tes sauvegardes, l'historique de tes parties et tes
            statistiques (victoires, défaites, expérience, temps de jeu).
          </p>
          <p>
            <strong>Tes échanges avec les autres joueurs :</strong> tes amis et demandes d'ami, les
            joueurs que tu as bloqués, tes messages privés, de groupe et de lobby, tes invitations,
            tes notifications et la date de ta dernière visite.
          </p>
          <p>
            <strong>Données techniques :</strong> ton adresse IP, le type de ton navigateur et les
            pages demandées, enregistrés dans les journaux du serveur.
          </p>
        </section>

        <section className="cg-section">
          <h2>3. Pourquoi nous les utilisons</h2>
          <p>
            Ces données servent à créer ton compte, à te connecter, à faire fonctionner les parties
            (y compris la reprise après une déconnexion), le classement et la messagerie, et à
            générer l'histoire : elles sont nécessaires au service que tu demandes en t'inscrivant.
            Les données techniques servent à protéger le site, par exemple à limiter les essais de
            mot de passe : c'est notre intérêt légitime.
          </p>
          <p>
            Nous ne les utilisons ni pour de la publicité, ni pour du profilage, et nous ne les
            vendons pas.
          </p>
        </section>

        <section className="cg-section">
          <h2>4. Intelligence artificielle et prestataires tiers</h2>
          <p>
            <strong>Groq :</strong> le maître du jeu est un modèle d'intelligence artificielle
            fourni par la société américaine Groq. Pour comprendre tes actions et raconter la
            suite, nous lui transmettons le texte de tes actions, les derniers échanges de la
            partie et la scène en cours (lieu, personnages, inventaire). Ton email, ton mot de
            passe, tes messages privés et de groupe ne lui sont jamais transmis. Évite d'écrire des
            informations personnelles dans tes actions de jeu.
          </p>
          <p>
            <strong>Google Fonts :</strong> les polices d'écriture du site sont chargées depuis les
            serveurs de Google, qui reçoit donc ton adresse IP et le type de ton navigateur.
          </p>
          <p>
            Ces deux sociétés peuvent traiter ces données en dehors de l'Union européenne.
          </p>
        </section>

        <section className="cg-section">
          <h2>5. Cookies et stockage local</h2>
          <p>
            Le site utilise deux cookies, strictement nécessaires pour rester connecté :
          </p>
          <ul>
            <li>
              <strong>access_token</strong> prouve ton identité à chaque demande. Il dure 15
              minutes.
            </li>
            <li>
              <strong>refresh_token</strong> sert à renouveler le premier. Il dure 7 jours et n'est
              envoyé qu'aux routes d'authentification.
            </li>
          </ul>
          <p>
            Ils sont supprimés quand tu te déconnectes. Nous n'utilisons aucun cookie publicitaire,
            aucun outil de mesure d'audience ni le stockage local du navigateur. Ces cookies ne
            demandent donc pas de consentement préalable.
          </p>
        </section>

        <section className="cg-section">
          <h2>6. Durée de conservation</h2>
          <p>
            Les données de ton compte, tes messages, tes amis, tes statistiques et ton historique
            sont conservés tant que ton compte existe. Tes sauvegardes manuelles le sont jusqu'à ce
            que tu les supprimes ; seules les 20 dernières sauvegardes automatiques sont gardées.
            Les sessions expirent au bout de 7 jours et les notifications sont effacées après 30
            jours.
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
            Tous les joueurs connectés peuvent voir ton pseudo, ton avatar, tes statistiques et ta
            place au classement. Seuls tes amis voient si tu es en ligne et l'historique de tes
            parties.
          </p>
          <p>
            Tes actions et tes messages de lobby sont visibles des joueurs de la même partie. Tes
            messages privés et de groupe ne sont visibles que des membres de la conversation. Ton
            adresse email n'est jamais affichée aux autres joueurs.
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
