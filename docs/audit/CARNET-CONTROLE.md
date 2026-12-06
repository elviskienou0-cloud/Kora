# Carnet du contrôle quotidien KORA

Ce carnet est lu au début de chaque contrôle quotidien (18 h, Ouagadougou) et mis à jour à la fin.
Il vit sur la branche `audit/carnet` (jamais fusionnée, sans effet sur le site).

## Repères fixes

- Dépôt : elviskienou0-cloud/Kora (branche de production : main)
- Supabase : projet lhqbvswhfudcsrtvqzqj
- Vercel : projet prj_JmKHtVvpdL2Amx90ZUd0fPpeyo5n, équipe team_NbVLqVOFoPGox78ufq8SO3tR
- Site : https://koratalent.online (admin sur /lesid-01 depuis la PR #135 ; /admin et /superadmin = 404)
- Rôles : anon, client, manager (free / pro / business), admin, superadmin
- Tables sensibles : profiles, talent_profiles, requests, projects, conversations, conversation_participants,
  messages, notifications, payments, subscriptions, reports, reviews, admin_* ; buckets avatars, profile-media,
  talent-profile-media, talent-portfolio, payment-proofs
- Tables découvertes le 06/12 à surveiller aussi : skills (catalogue PARTAGÉ), talent_profile_skills,
  admin_login_events (MFA, PR #134), kora_transactions, kora_payouts, saspay_webhook_events,
  site_analytics_events/sessions, manager_team_members/invitations (0 politique = accès via RPC seulement)
- Edge Functions : admin-users, create-payment, delete-account, payment-webhook (tombstone 410),
  saspay-webhook (HMAC + horodatage 300 s), subscription-notifications (en-tête x-kora-cron-secret)

## Règles apprises (à respecter à chaque contrôle)

- Tester les droits en se faisant passer pour un rôle dans un bloc `DO $$ … $$` avec
  `set_config('request.jwt.claims', …)` + `set local role authenticated`, et terminer par `raise exception`
  pour que TOUT soit annulé. Ne jamais laisser de donnée de test en production.
- ⚠️ `execute_sql` demande une CONFIRMATION HUMAINE pour tout bloc DO contenant UPDATE/DELETE (même annulé) :
  sans réponse, l'outil expire au bout de 180 s et ne doit plus être appelé de tout le contrôle.
  → Faire TOUTES les requêtes en lecture (inventaire, pg_policies, signalements) AVANT tout test d'écriture,
  et ne lancer qu'UN seul test d'écriture, en dernier, regroupant tous les cas.
- Ne jamais appeler `delete_user_data*`, ni rien qui supprime un compte, même dans un test annulé.
- Le refus « Vous pourrez publier un avis après avoir terminé un projet » et « Vous avez déjà signalé cet élément »
  sont des garde-fous voulus, pas des bugs (les 400 sur POST /rest/v1/reports et /rpc/create_talent_review
  dans edge_logs viennent de là).
- Les images talent en `storage://talent-profile-media/…` passent par `resolveTalentProfileMediaBatch`.
- Faux positifs Supabase « anon peut exécuter une fonction SECURITY DEFINER » : can_review_talent,
  get_talent_manager_profile (renvoie seulement id/nom/avatar/rôle d'un talent public), is_talent_public,
  record_site_analytics → voulus. L'alerte « authenticated peut exécuter … » (≈65 fonctions) est structurelle :
  ne vérifier que les fonctions NOUVELLES depuis le dernier contrôle.
- Toutes les fonctions SECURITY DEFINER de public ont un search_path fixé (06/12). Requête d'inventaire rapide :
  `select proname, proconfig, has_function_privilege('anon',oid,'EXECUTE') from pg_proc where pronamespace='public'::regnamespace and prosecdef`.
- Logs Supabase (query_logs) : edge_logs → `log_attributes['response.status_code']`, `['request.path']`,
  `['request.method']`. Le filtre `ilike '%error%'` sur postgres_logs/auth_logs a renvoyé 0 ligne (à valider).
- Garde-fous en base déjà en place (ne pas re-signaler) : prevent_role_escalation + protect_profile_identity_and_role
  (rôle, suspension), protect_talent_profile_fields (verified, rating, managed_by, statuts modération),
  enforce_project_workflow (client/manager), prepare_user_report (statut forcé à open, 10/24 h),
  protect_payment_validation_fields, handle_new_user (rôle limité à client/manager).
- `npm audit fix --omit=dev` (sans --force) ne touche que package-lock.json et passe lint/tests/build.

## Points à surveiller

- PR #136 (06/12) en attente : politiques skills UPDATE/DELETE réservées aux admins + retrait GRANT anon
  sur admin_login_events + npm audit fix. Le test d'écriture prouvant la faille skills n'a PAS pu tourner :
  le rejouer (requête dans la PR) — avant correctif attendu maj=1 suppr=1, après correctif 0/0.
- Dépendances restantes (changement majeur) : react-router-dom 6 → 7 (redirections ouvertes), zod 3 → 4.6.7.
- Supabase Auth : « Leaked password protection » désactivée (réglage du tableau de bord, action manuelle d'Elvis).
- projects_update : un client peut encore modifier titre/budget/description de son projet après acceptation
  (statut et manager protégés par trigger). À évaluer côté métier, pas une faille prouvée.
- Signalement « talent / harcèlement » ouvert depuis le 05/12 : vérifier qu'il est traité.

## Rotation des domaines approfondis

| Date | Domaine approfondi |
|---|---|
| 2026-12-06 | (b) fonctions SECURITY DEFINER + (a) inventaire RLS par lecture de pg_policies |

Prochains : (c) Storage, (f) logique métier, (d) Edge Functions, (e) Front, (g) dépendances, puis (a) avec tests d'écriture.

## Améliorations proposées du contrôle

- Autoriser à l'avance (ou en lecture seule) l'outil `execute_sql` pour les blocs DO annulés, sinon aucun test
  d'écriture RLS ne peut être PROUVÉ en exécution non surveillée. Alternative : créer une fonction
  `audit_rls_probe()` réservée au service_role qui fait les tests et lève une exception — un simple `select`
  suffirait alors, sans confirmation.
- Ajouter à la tâche l'étape « réglages Auth » (protection mots de passe fuités, MFA) : non couverte par les RPC.
- Dans l'étape 2, ajouter `count(*) over (partition by target_type, target_id)` : donne directement les cibles
  signalées plusieurs fois.

## Historique des contrôles

| Date | Résumé | PR ouverte |
|---|---|---|
| 2026-12-06 | Prod saine (0 erreur 24 h), 1 signalement ouvert ; skills modifiables par tout manager (corrigé, test d'écriture à rejouer) ; npm audit 8 → 3 | #136 |
