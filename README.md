# KORA

KORA est une plateforme qui met en relation des clients avec des talents via leurs managers. Elle centralise la découverte de profils, les demandes, les messages, les projets, les notifications et la gestion des talents.

## Règle produit : 0 donnée fictive

KORA ne doit jamais présenter comme réelle une donnée qui n'existe pas réellement dans la base ou dans un service connecté.

Cela s'applique notamment aux :
- avis et témoignages ;
- statistiques et compteurs ;
- revenus et transactions ;
- projets et notifications ;
- badges et vérifications ;
- utilisateurs, talents et partenaires ;
- tarifs et fonctionnalités ;
- résultats de recherche ;
- contenus de démonstration.

Lorsqu'aucune donnée réelle n'existe, l'interface doit afficher un état vide explicite ou masquer l'élément. Exemple : « Aucun avis publié pour le moment », et non « 0,0/5 » ou un témoignage de démonstration.

## Stack

- React + Vite
- React Router
- Tailwind CSS + composants UI
- Framer Motion
- Supabase Auth
- Supabase PostgreSQL + RLS
- Supabase Storage
- Supabase Edge Functions
- Vercel pour le déploiement
- SasPay pour les abonnements Manager
- Capacitor pour l'application Android (`npm run cap:sync`)

## Rôles

### Client
Le client peut notamment :
- rechercher et filtrer les talents publiés ;
- consulter les profils ;
- gérer ses favoris ;
- envoyer et suivre ses demandes ;
- échanger via la messagerie ;
- gérer ses projets ;
- recevoir ses notifications.

### Manager
Le manager peut notamment :
- gérer son profil ;
- créer et gérer les profils de ses talents ;
- gérer les demandes ;
- gérer ses projets et échanges ;
- souscrire à une offre.

Les talents ne créent pas directement de compte public : ils sont gérés par leur manager.

### Admin / Super Admin
Les comptes administrateurs sont gérés séparément et ne constituent pas un rôle d'inscription publique.

## Abonnements Manager

Les formules sont pilotées par la table `plans` de Supabase et éditables par le Super Admin (Administration → Paramètres → Formules et tarifs, RPC `admin_update_plan`). Aucun prix n'est écrit dans le code : l'interface, l'Edge Function `create-payment` et la confirmation SasPay lisent le montant en base.

Valeurs au 4 décembre 2026 :

| Formule | Prix | Talents | Droits |
|---|---:|---:|---|
| Gratuit (`FREE`) | 0 XOF, essai de 30 jours | 1 | Talents, messagerie, demandes, notifications, tableau de bord |
| Pro (`PRO`) | 2 500 XOF / mois | 3 | Idem Gratuit, plusieurs talents |
| Business (`BUSINESS`) | 5 000 XOF / mois | Illimité | Idem Pro + projets, analyses avancées, équipe, exports PDF/Excel |

- Les droits techniques par formule sont définis dans `get_my_manager_plan_access` et `manager_has_feature` ; la colonne `plans.features` est le texte affiché.
- Durée : 30 jours, sans renouvellement automatique. Un paiement du même plan pendant une période active prolonge cette période.
- Expiration : compte en lecture seule ; les talents sont retirés de la recherche publique et ne reçoivent plus de demandes jusqu'au renouvellement.
- Commission KORA sur les prestations : 0 %.

## Paiements

- Prestataire : SasPay (page de paiement hébergée).
- Activation : automatique à la réception d'un webhook SasPay signé (`saspay-webhook` → `saspay_confirm_subscription_payment`).
- Secours : si SasPay n'a pas confirmé après 30 minutes, le manager peut envoyer une preuve ; un administrateur la vérifie et valide (`admin_validate_payment`).
- Les paiements de prestations entre clients et managers ne passent pas par KORA.

Aucun paiement fictif, succès de paiement fictif ou transaction de démonstration ne doit être créé dans l'environnement de production.

## Modération

- Le manager publie lui-même ses talents (abonnement actif requis).
- Un talent rejeté ou suspendu par la modération ne peut être republié que par un administrateur (trigger `protect_talent_profile_fields`).

## Données et sécurité

- Authentification via Supabase Auth.
- PostgreSQL avec RLS.
- Les autorisations sensibles sont contrôlées côté serveur / base de données.
- Les secrets ne doivent jamais être exposés dans le frontend.
- Les fonctions privilégiées doivent vérifier l'utilisateur et leurs permissions.
- Les données personnelles doivent respecter les mécanismes d'export et de suppression prévus par KORA.
- Ne jamais utiliser une donnée de démonstration comme donnée de production.

## Développement local

Pré-requis :
- Node.js 18+
- npm
- accès aux variables d'environnement Supabase nécessaires au projet

Installation :

```bash
npm install
npm run dev
```

Build :

```bash
npm run build
```

Preview :

```bash
npm run preview
```

## Structure principale

```
src/
  components/
  hooks/
  i18n/
  lib/
  pages/
  App.jsx
  main.jsx

supabase/
  migrations/
  functions/
```

## Données publiques

Les statistiques publiques, catégories, profils publiés et avis visibles doivent être chargés depuis les données réelles disponibles.

Si une table ne contient aucune donnée :
- ne pas inventer de valeur ;
- ne pas utiliser de fallback marketing fictif ;
- afficher un état vide cohérent.

## Avis

Les avis affichés publiquement doivent provenir de la table `reviews` et être visibles selon les règles prévues par la base.

Aucun témoignage statique ou utilisateur de démonstration ne doit être conservé dans le frontend.

## Vérification des talents

Le statut « Vérifié KORA » doit uniquement refléter une vérification réellement enregistrée et autorisée. Un manager ne doit pas pouvoir transformer arbitrairement un profil en profil vérifié.

Les notes, nombre d'avis et projets terminés doivent également provenir de données réelles.

## Internationalisation

KORA est conçu avec le français comme langue par défaut et l'anglais comme langue disponible. Les pages doivent utiliser les mécanismes i18n existants et ne doivent pas laisser de clés de traduction visibles à l'utilisateur.

## Responsive

L'interface est mobile-first. Toute nouvelle page ou modification doit être vérifiée au minimum sur des largeurs proches de 360 px, 390 px et 430 px, puis sur tablette et desktop.

## Environnement de production

Avant une mise en production, vérifier au minimum :

1. build frontend ;
2. authentification ;
3. RLS et permissions ;
4. création et publication d'un talent ;
5. demandes et messagerie ;
6. notifications ;
7. abonnement SasPay ;
8. expiration d'abonnement ;
9. suppression/export de compte ;
10. absence de données fictives ;
11. affichage FR/EN ;
12. responsive mobile.

## Important

Ce README décrit le fonctionnement actuel attendu de KORA. Il ne contient volontairement aucun compte de démonstration, aucune statistique inventée, aucun utilisateur fictif et aucune ancienne tarification.
