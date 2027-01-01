import { Link } from 'react-router-dom'
import { useTitrePage } from '../utils/useTitrePage'
import '../css/ConditionsGenerales.css'

// Public contact address of the team.
const CONTACT_EMAIL = 'contactmeowprojectlegalteam@gmail.com'

function ConditionsGenerales() {
  useTitrePage("Conditions d'utilisation")
  return (
    <div>
      <Link to="/" className="cg-back">← Retour à l'accueil</Link>

      <main className="cg-box">
        <h1 className="cg-title">Conditions Générales d'Utilisation</h1>
        <p className="cg-updated">Dernière mise à jour : 1er janvier 2027</p>

        <section className="cg-section">
          <h2>1. Objet</h2>
          <p>
            Transcendence est un jeu de rôle multijoueur en ligne, dans lequel un
            maître du jeu animé par une intelligence artificielle raconte l'histoire. Il s'agit
            d'un projet pédagogique réalisé dans le cadre du cursus 42. Les présentes
            conditions encadrent l'utilisation du site. En créant un compte, tu les acceptes.
          </p>
        </section>

        <section className="cg-section">
          <h2>2. Compte utilisateur</h2>
          <p>
            L'inscription demande un pseudo, une adresse email et un mot de passe. Tu es
            responsable de la confidentialité de ton mot de passe et de toute activité réalisée
            depuis ton compte. Les informations fournies doivent être exactes. Un pseudo ne peut
            être utilisé que par un seul compte, sans distinction de majuscules.
          </p>
        </section>

        <section className="cg-section">
          <h2>3. Règles de conduite</h2>
          <p>
            Dans ton pseudo, tes parties, les discussions de lobby et tes messages privés ou de
            groupe, tu t'engages à ne pas : tenir de propos haineux, harcelants, discriminatoires ou illégaux ; usurper
            l'identité d'un autre joueur ; tenter d'accéder à des comptes ou des parties qui ne
            sont pas les tiens ; perturber le service (attaques, envoi massif de requêtes,
            exploitation de failles) ; ou contourner les règles du jeu par un moyen automatisé.
          </p>
          <p>
            Tu peux bloquer un joueur depuis la page Amis, et nous signaler un abus à l'adresse
            indiquée en bas de cette page.
          </p>
        </section>

        <section className="cg-section">
          <h2>4. Contenu généré par l'IA</h2>
          <p>
            Le récit, les dialogues et les descriptions sont générés par un modèle
            d'intelligence artificielle. Ils peuvent être imprécis, incohérents ou inattendus.
            Ils appartiennent à l'univers fictif du jeu et ne constituent ni un conseil ni une
            information fiable. Les textes que tu écris dans le jeu sont transmis à ce modèle
            pour produire la suite de l'histoire (voir la politique de confidentialité).
          </p>
        </section>

        <section className="cg-section">
          <h2>5. Propriété intellectuelle</h2>
          <p>
            Les univers, personnages, textes, illustrations et le code du site sont la propriété
            de l'équipe du projet ou utilisés avec l'autorisation de leurs auteurs. Tu conserves
            tes droits sur les messages que tu écris, et tu nous autorises à les afficher à
            leurs destinataires (joueurs de ta partie ou membres de la conversation) et à les
            conserver le temps nécessaire au fonctionnement du site.
          </p>
        </section>

        <section className="cg-section">
          <h2>6. Disponibilité du service</h2>
          <p>
            Le site est proposé tel quel, sans garantie de disponibilité continue. Il peut être
            interrompu pour maintenance ou en cas d'incident. Les parties en cours peuvent être
            perdues en cas de panne ou de réinitialisation des données, notamment pendant la
            phase de développement.
          </p>
        </section>

        <section className="cg-section">
          <h2>7. Suspension et suppression</h2>
          <p>
            Un compte qui ne respecte pas ces conditions peut être suspendu ou supprimé sans
            préavis. Tu peux demander la suppression de ton compte à tout moment en écrivant à
            l'adresse indiquée ci-dessous.
          </p>
        </section>

        <section className="cg-section">
          <h2>8. Responsabilité</h2>
          <p>
            Les responsables du projet ne peuvent être tenus pour responsables des dommages
            indirects liés à l'utilisation du site, de la perte de données de jeu ou du contenu
            publié par les joueurs. Chaque joueur est responsable des messages qu'il publie.
          </p>
        </section>

        <section className="cg-section">
          <h2>9. Données personnelles</h2>
          <p>
            Le traitement de tes données est décrit dans notre{' '}
            <Link to="/politique-confidentialite" className="cg-link">
              politique de confidentialité
            </Link>
            .
          </p>
        </section>

        <section className="cg-section">
          <h2>10. Modification des conditions et droit applicable</h2>
          <p>
            Ces conditions peuvent évoluer ; la date de dernière mise à jour figure en haut de
            cette page. Elles sont soumises au droit français. Pour toute question :{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="cg-link">{CONTACT_EMAIL}</a>.
          </p>
        </section>
      </main>
    </div>
  )
}

export default ConditionsGenerales
