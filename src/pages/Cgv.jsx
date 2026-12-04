import { Link } from "react-router-dom"
import LandingFooter from "@/components/landing/LandingFooter.jsx"
import LandingHeader from "@/components/landing/LandingHeader.jsx"

export default function Cgv() {
  return (
    <div className="min-h-screen bg-white text-gray-900 dark:bg-gray-950 dark:text-white kora-public-shell kora-legal-page">
      <main className="kora-content-page">
        <LandingHeader />
        <Link to="/" className="mb-8 inline-flex text-sm text-gray-500 hover:text-gray-900 dark:hover:text-white">← Retour à l'accueil</Link>
        <div className="mb-10 kora-page-intro">
          <p className="mb-3 text-sm font-medium uppercase tracking-wider text-gray-500">KORA</p>
          <h1 className="text-4xl font-bold tracking-tight">Conditions Générales de Vente</h1>
          <p className="mt-4 text-sm text-gray-500">Dernière mise à jour : 4 décembre 2026</p>
        </div>
        <article className="space-y-10 leading-7 text-gray-700 dark:text-gray-300">
          <section><h2 className="mb-3 text-2xl font-semibold text-gray-900 dark:text-white">1. Objet</h2><p>Les présentes CGV encadrent la souscription aux offres payantes KORA proposées aux managers.</p></section>
          <section><h2 className="mb-3 text-2xl font-semibold text-gray-900 dark:text-white">2. Offres et prix</h2><p>Les offres payantes (Pro et Business), leurs prix en francs CFA (XOF), leurs quotas de talents et leurs fonctionnalités sont ceux affichés sur la page <Link to="/manager/subscription" className="underline">Abonnement</Link> au moment de la souscription. Le prix applicable est affiché avant toute redirection vers le paiement. KORA ne prélève aucune commission sur les prestations convenues entre clients et managers.</p></section>
          <section><h2 className="mb-3 text-2xl font-semibold text-gray-900 dark:text-white">3. Essai gratuit</h2><p>Un nouveau compte manager bénéficie d'une période d'essai gratuite sur l'offre Gratuit, dont la durée est affichée sur la page Abonnement. L'essai est utilisable une seule fois par utilisateur et n'est pas renouvelé automatiquement.</p></section>
          <section><h2 className="mb-3 text-2xl font-semibold text-gray-900 dark:text-white">4. Paiement et activation</h2><p>Les paiements sont traités par le prestataire SasPay, sur sa page de paiement sécurisée. L'abonnement est activé automatiquement dès que SasPay confirme le paiement à KORA, pour une durée de 30 jours. Si le même abonnement est déjà actif, les 30 jours s'ajoutent à la période en cours.</p><p className="mt-3">Si la confirmation n'arrive pas dans les 30 minutes, le manager peut envoyer une preuve de paiement depuis sa page Abonnement. Un administrateur KORA la vérifie puis active l'abonnement. Un paiement en attente ne vaut pas activation tant que l'une de ces deux confirmations n'a pas eu lieu.</p></section>
          <section><h2 className="mb-3 text-2xl font-semibold text-gray-900 dark:text-white">5. Durée et expiration</h2><p>Les abonnements payants durent 30 jours, sans renouvellement automatique. À l'expiration, le compte manager passe en lecture seule : ses données et ses talents sont conservés, mais ses talents sont retirés de la recherche publique et ne peuvent plus recevoir de demandes jusqu'au renouvellement.</p></section>
          <section><h2 className="mb-3 text-2xl font-semibold text-gray-900 dark:text-white">6. Remboursement</h2><p>Sauf disposition légale impérative contraire ou erreur imputable à KORA, les paiements ne sont pas remboursables une fois l'abonnement correctement activé. Une demande liée à un paiement erroné ou non identifié peut être adressée à KORA pour vérification.</p></section>
          <section><h2 className="mb-3 text-2xl font-semibold text-gray-900 dark:text-white">7. Suspension</h2><p>KORA peut suspendre ou limiter l'accès à une offre payante en cas de fraude, utilisation abusive, violation des CGU ou risque de sécurité. Les droits légalement applicables du client restent préservés.</p></section>
          <section><h2 className="mb-3 text-2xl font-semibold text-gray-900 dark:text-white">8. Modification des offres</h2><p>KORA peut modifier ses offres et tarifs pour les nouvelles souscriptions. Le prix applicable à une souscription déjà validée reste celui accepté lors de cette souscription, sous réserve des règles contractuelles applicables.</p></section>
          <section><h2 className="mb-3 text-2xl font-semibold text-gray-900 dark:text-white">9. Relation entre utilisateurs</h2><p>L'abonnement KORA donne accès aux fonctionnalités de la plateforme. KORA agit comme intermédiaire technique de mise en relation et ne garantit pas l'exécution, le prix ou la qualité d'une prestation négociée directement entre utilisateurs.</p></section>
          <section><h2 className="mb-3 text-2xl font-semibold text-gray-900 dark:text-white">10. Contact</h2><p>Pour toute question relative à un paiement ou abonnement : <a className="underline" href="mailto:kora.contact1@gmail.com">kora.contact1@gmail.com</a>.</p><p className="mt-3"><Link to="/conditions" className="underline">Consulter les CGU</Link>.</p></section>
        </article>
      </main>
      <LandingFooter />
    </div>
  )
}
