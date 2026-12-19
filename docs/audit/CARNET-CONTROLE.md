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
  site_analytics_events/sessions, manager_team_members/invitations (0 politique = accès via RPC seulement),
  portfolio_items (liens et fichiers du portfolio, colonne url affichée en href sur la fiche publique)
- Edge Functions : admin-users, create-payment, delete-account, payment-webhook (tombstone 410),
  saspay-webhook (HMAC + horodatage 300 s), subscription-notifications (en-tête x-kora-cron-secret)
- Schéma `mon_coeur` (découvert le 08/12, migration 20261207234008 appliquée en base, ABSENTE du dépôt) : rôle Postgres
  `mon_coeur` (LOGIN, 3 connexions, pas de bypassrls, 0 table public/storage accessible), 12 fonctions SECURITY DEFINER
  réservées à session_user='mon_coeur' (déconnecter un compte, suspendre un talent, maintenance, inscriptions,
  coupe-circuit `revoquer_acces`), table echecs_auth (hook mot de passe), trigger `mon_coeur_inscriptions_fermees`
  sur auth.users. Non exécutable par anon/authenticated (vérifié). L'alerte « RLS sans politique » sur
  mon_coeur.echecs_auth est un faux positif (table non exposée).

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
- query_logs : la colonne texte s'appelle `event_message` (pas `body`) ; `select *` est refusé. Requête efficace pour
  les erreurs HTTP : `select log_attributes['response.status_code'] code, count(*) … where source='edge_logs' group by code`.
  postgres_logs est dominé par le cron `expire_due_subscriptions` (1/min) : filtrer `ilike '%does not exist%' or '%error%'`.
- Storage : les buckets PUBLICS servent les fichiers sans RLS (/object/public/…) ; une politique SELECT ouverte n'y sert
  qu'à LISTER le bucket. Test rapide en lecture seule (sans confirmation) : bloc DO avec `set local role anon` puis
  `count(*) from storage.objects where bucket_id=…` et `raise exception` du résultat.
- Les blocs DO en lecture seule (set role + select + raise exception) passent SANS confirmation ; seuls ceux qui
  contiennent INSERT/UPDATE/DELETE déclenchent la question (vérifié encore le 07/12 : expiration à 180 s).
- `new URL("javascript:…")` est valide : toute validation de lien doit vérifier `protocol` http/https (React 18 ne bloque
  pas les href javascript:). Chercher `href={` avec des données utilisateur à chaque contrôle front.
- `npm audit fix --omit=dev` (sans --force) ne touche que package-lock.json et passe lint/tests/build.
- Détecter les changements faits directement en base : comparer `supabase_migrations.schema_migrations` (version desc)
  avec `ls supabase/migrations` — c'est ainsi qu'a été trouvé `mon_coeur` le 08/12.
- Logique métier (08/12) : RPC relues et saines — update_request_status, create_kora_transaction, create_manager_talent,
  ensure_subscription_for_user, get_manager_analytics/report_data, create_direct_conversation, attach_payment_proof,
  create_project_review, mark_messages_read, activate_free_plan, create_custom_category. Ne les relire que si elles
  changent (comparer pg_get_functiondef ou les migrations). `manager_has_feature('requests')` = vrai pour FREE : VOULU
  (le plan Gratuit inclut « Gestion des demandes »).
- Test lecture seule efficace (sans confirmation) : bloc DO qui usurpe un client puis un manager FREE et compte
  messages hors conversation / paiements / abonnements / transactions d'autrui (tous à 0 le 08/12).
- (10/12) Fonctions Edge relues : create-payment (auth + prix lu en base + retour limité aux origines autorisées),
  saspay-webhook (HMAC + 300 s + idempotence), delete-account (compte appelant seulement, admins exclus),
  subscription-notifications (secret à temps constant), admin-users (rôle + suspension + MFA + users.manage). Saines.
  payment-webhook n'est plus déployée. Ne les relire que si `supabase/functions` change (git log).
- App Capacitor : servie en local sous https://app.koratalent.online, SANS la CSP de vercel.json. Toute défense
  XSS côté app doit être dans le code (filtrage des URL), pas dans la CSP.
- Une PR d'audit en conflit (ex. package-lock après un npm audit fix de main) : fusionner main dans la branche
  d'audit et garder la version de main pour package*.json, puis eslint/tests/build et push (pas de force-push).
- 10/12 : le test d'écriture a encore expiré (3e fois). Ne plus le tenter tant que la tâche n'a pas changé : il coûte
  3 min et bloque execute_sql pour tout le contrôle. Faire TOUTES les lectures avant.
- MFA admin : `admin_mfa_ok()` ne bloque RIEN tant que app_settings.admin_mfa_required = false. Vérifier à chaque
  contrôle : `select value from app_settings where key='admin_mfa_required'` + nb d'admins avec facteur vérifié
  (`auth.mfa_factors status='verified'`, compter seulement).
- (11/12) Piège des tests enchaînés : après `reset role`, `request.jwt.claims` reste celui du dernier utilisateur
  usurpé. Un `set local role anon` hérite alors de son auth.uid() et voit SES fichiers (faux positif « anon liste les
  buckets privés »). Toujours refaire `set_config('request.jwt.claims','{"role":"anon"}',true)` avant de tester anon.
- (11/12) anon voit les médias (talent-profile-media, talent-portfolio) et la fiche des talents PUBLIÉS
  (politiques « Read published… » / « talent_portfolio_public_select » via is_talent_public) : voulu par le schéma.
  Seul point ouvert : cohérence avec la décision « compte obligatoire » (à trancher par Elvis, pas une faille).
- (11/12) Messagerie : messages sans politique UPDATE/DELETE, colonnes insérables = conversation_id/sender_id/body
  seulement ; read_at/delivered_at passent par mark_messages_read / mark_messages_delivered (relue, saine).
  manager_team_members/invitations : aucun GRANT à authenticated (« permission denied ») → accès RPC seulement.
  Il n'existe PAS encore de bucket pour photos/vocaux de messagerie : à auditer dès qu'il apparaît.
- Edge Functions : vérifier qu'un correctif fusionné est bien DÉPLOYÉ via list_edge_functions.updated_at
  (create-payment v17 déployée le 11/12 09:26 UTC, après les 3 × 403 OPTIONS de 09:22).
- Le statut « Vercel failure / GitHub couldn't verify an account » sur les PR d'audit = prévisualisation bloquée
  (auteur du commit non reconnu par Vercel), pas un échec de build.
- (12/12) Tables financières (payments, subscriptions, kora_transactions, kora_payouts) : aucun droit INSERT/UPDATE/DELETE
  pour authenticated (ni table ni colonne), SELECT limité au propriétaire ou à l'admin ; saspay_webhook_events fermée
  à anon ET authenticated. Test lecture par rôle (client, manager FREE, manager PRO) : 0 ligne d'autrui. Les écritures
  passent par RPC (admin_validate_payment → admin_require_permission, create_subscription_payment → rôle manager +
  SasPay + prix lu en base). Empreintes md5(prosrc) notées pour repérer un changement : requête
  `select proname, md5(prosrc) from pg_proc where pronamespace='public'::regnamespace and prosecdef and prosrc ~* '(payments|subscriptions|kora_transactions|kora_payouts)'`
  (admin_validate_payment f2987a80 depuis le 19/12 [preuve plus obligatoire, #175, relue saine], create_subscription_payment f5f99a60, attach_payment_proof 1f81d499,
  create_kora_transaction 9c5357b7, activate_free_plan eaad8dbf).
- Si main n'a pas bougé depuis la veille (`git log origin/main --since=<veille>` vide), sauter front/edge/bundle :
  appliqué le 12/12.
- Bundle mobile : `VITE_KORA_TARGET=mobile npx vite build --outDir <tmp>` puis `grep -rl lesid-01` doit donner 0
  (vérifié 0 le 11/12 après #159). Le bundle web contient /lesid-01 : normal (admin web).

- (13/12) Réglages app_settings ajoutés par le front (ex. payment_proof_enabled, #167) : vérifier que la RPC
  concernée les lit aussi (`position('<clé>' in prosrc)`), sinon le réglage ne se contrôle que dans l'interface.
  Vérifier aussi que l'écran équivalent de l'app mobile (`src/app/screens/…`) suit : #167 n'avait touché que le web.
- (13/12) anon n'a AUCUN droit sur requests/projects/profiles (« permission denied ») : entourer chaque requête anon d'un
  `begin … exception when others` dans les blocs DO, sinon le bloc s'arrête au premier refus.
- (13/12) Empreinte globale des fonctions SECURITY DEFINER de public (101 le 13/12) :
  `select count(*), md5(string_agg(proname||md5(prosrc),',' order by proname,oid)) from pg_proc where pronamespace='public'::regnamespace and prosecdef`
  → daecf7bc8d156d2ebf600b7099f30177 (13/12) ; 9b39c60fdc6940cf55bd87e916433e91 depuis le 19/12 (101 fonctions, seule
  admin_validate_payment a changé, relue). Si elle change, relire les fonctions modifiées.
- (13/12) Les erreurs HTTP Supabase : grouper edge_logs/function_edge_logs par `response.status_code` sans filtre numérique
  (le filtre `toInt32OrZero(...) >= 400` a renvoyé 0 ligne alors que la requête groupée marche).
- (14/12) Schéma mon_coeur relu : 16 fonctions SECURITY DEFINER (search_path=""), dont 12 exécutables par le seul rôle
  mon_coeur et toutes appelant `_verifier_appelant()` (session_user='mon_coeur') ; 3 internes (_journaliser, _regler,
  _verifier_appelant) ; hook_verification_mot_de_passe exécutable par supabase_auth_admin seulement (n'enregistre que
  user_id). Contrôle rapide : `select proname, proacl::text, prosrc ~ '_verifier_appelant' from pg_proc where pronamespace='mon_coeur'::regnamespace`.
  Les 3 fonctions SECURITY DEFINER du schéma storage (*_lifecycle_state) sont celles de Supabase : ignorer.
- (14/12) Le trigger `mon_coeur_inscriptions_fermees` laisse passer `raw_user_meta_data.kora_admin_invitation = true`
  (donnée fournie par l'inscrit). Ce n'est PAS un contournement tant que `validate_public_registration_consents` exige une
  invitation admin `pending` pour l'adresse. Si cette fonction change, revérifier la fermeture des inscriptions.
  `registrations_enabled` est absent de app_settings (= inscriptions ouvertes).
- (14/12) Liens portfolio hors http(s) : les lignes où `url = storage_path` sont des fichiers stockés, acceptés par la
  contrainte de #139. Requête : `select coalesce(substring(lower(url) from '^([a-z][a-z0-9+.-]*):'),'(sans schéma)'),
  storage_path is not null and url = storage_path from portfolio_items where url !~* '^https?://'` (3 lignes, toutes OK, le 14/12).
- (14/12) Les 66 fonctions SECURITY DEFINER exécutables par authenticated (alerte linter) sont listées par
  `select json_agg(proname order by proname) from pg_proc where pronamespace='public'::regnamespace and prosecdef and has_function_privilege('authenticated',oid,'EXECUTE')`.
  Le 14/12 : 66, cohérent avec le linter ; l'écart 65 → 66 du 12/12 est antérieur à l'empreinte du 13/12, inchangée depuis.
- (14/12) Empreintes de politiques (pour repérer un changement sans relire) : public 89 politiques
  `md5(string_agg(tablename||policyname||cmd||coalesce(qual,'')||coalesce(with_check,''),',' order by tablename,policyname))`
  = ba7b6b618bdcb02cdb63daf679a30b0c ; storage `md5(string_agg(policyname||cmd||coalesce(qual,'')||coalesce(with_check,''),',' order by policyname))`
  = ede7003007799812946335ab5df3be6e.

- (18/12) Empreinte complète du schéma mon_coeur (TOUTES ses fonctions, ACL comprise) :
  `select count(*), md5(string_agg(proname||md5(prosrc)||coalesce(proacl::text,''),',' order by proname)) from pg_proc where pronamespace='mon_coeur'::regnamespace`
  → 17 / 95cf678edd12ccd6e3b708822e7cb881 (16 SECURITY DEFINER + 1 non definer). Si elle change, relire.
- (18/12) Requête unique « état » qui donne d'un coup les 3 empreintes, mon_coeur, buckets, schémas, admin_mfa_required,
  admins avec MFA, présence de audit_rls_probe et liens portfolio suspects : la réutiliser telle quelle (voir contrôle du 18/12,
  ~1 s). Liens portfolio suspects = `url !~* '^https?://' and not (storage_path is not null and url = storage_path)` → 0.
- (18/12) Erreurs HTTP Supabase : filtrer `log_attributes['response.status_code'] not in ('200','201','204','206','304')`
  marche (renvoie le 101 du websocket Realtime, bénin) ; plus lisible que la requête groupée complète.
- (18/12) Commits « Landing » (#169, #170 : src/components/home, kora-home.css) = visuel seul, sans donnée de la base ni
  sink de navigation : un `git diff --stat` + grep des sinks sur le diff suffit, pas de relecture approfondie.
- Sinks de navigation sur main : `grep -rn "dangerouslySetInnerHTML\|window.open(\|location.assign\|location.href *=" src | wc -l`
  = 10 le 18/12 (référence : si le nombre monte, relire les nouveaux). Toujours 10 le 19/12.
- (19/12) Les numéros de migration du dépôt et de la base DIFFÈRENT (appliquées via MCP avec un nouvel horodatage) :
  comparer par NOM (`jq -r '.migrations[]|.version+"_"+.name'`), pas par numéro. Le 19/12 : renommage_role_dan
  et masquer_cachet_et_nettoyer_grant sont dans le dépôt mais PAS en base.
- (19/12) Vérifier une migration « renommage » massive sans la lire en entier : extraire chaque fonction recréée,
  la comparer à `pg_get_functiondef` en base (difflib) ; seules les chaînes de rôle et les messages doivent changer.
  Chercher aussi les fonctions non recréées qui contiennent la valeur littérale (regex en excluant `is_super_admin()`).
  Fait pour renommage_role_dan : 19 fonctions + 1 politique, remplacements fidèles, rien d'oublié.
- (19/12) Deux migrations qui recréent la MÊME fonction (ex. attach_payment_proof dans #168 et dans le renommage) :
  l'ordre d'application décide laquelle gagne. Vérifier à chaque nouvelle migration de main si une PR d'audit
  ouverte recrée une de ses fonctions, et renuméroter la migration d'audit pour qu'elle passe après.
- (19/12) Rôle superadmin renommé `dan` (profiles.role, access_level 'super_admin' → 'dan'). Tant que la migration
  n'est pas appliquée, la base garde 'superadmin' et le front normalise superadmin → dan (AuthContext.jsx:66).
  Les Edge Functions admin-users et delete-account de main attendent 'dan' mais les versions DÉPLOYÉES (v36 du 06/12,
  v12 du 11/12) attendent encore 'superadmin' : migration et redéploiement doivent se faire ensemble. Défense en
  profondeur vérifiée : admin_delete_user_data / delete_my_account_v2 / delete_user_data_v3 bloquent le compte DAN en
  base dans les deux états, donc un décalage ne casse que des fonctions, pas la protection du compte.
- (19/12) Erreurs postgres ponctuelles pendant une session de développement (syntax error, relation « talents »,
  signature create_request_from_talent_v2 à 9 arguments) : requêtes manuelles, pas des appels de l'app (aucun 404
  RPC dans edge_logs). Le front appelle bien la signature à 11 arguments, qui existe.

## Points à surveiller

- (19/12) ÉTAT DU JOUR. Main a beaucoup bougé le 19/12 : #175 (validation de paiement sans preuve + écrans du code
  à 6 chiffres RETIRÉS du site admin), #177-179 (landing, annonces dans l'app), #180-181 (rôle superadmin → DAN,
  tableau de bord DAN). Prod READY sur e02ffe4, 0 erreur Vercel. Migration validation_paiement_sans_preuve APPLIQUÉE
  (20261219102407) ; renommage_role_dan NON appliquée (base : 1 compte 'superadmin'). Edge Functions admin-users et
  delete-account modifiées sur main mais non redéployées (voir Règles apprises). #168 mise à jour (renumérotée après
  le renommage). En attente : #136 (unstable = prévisualisation), #139, #168 (clean), #160 et renommage_role_dan
  (migrations non appliquées). MFA admin : écrans retirés par #175, admin_mfa_required = false, 0 facteur, Leaked
  password protection désactivée → compte DAN protégé par le seul mot de passe. Signalement du 05/12 ouvert (13,8 j).
  PR #171 (landing) plus listée ouverte ; #137 et #147 ouvertes, hors audit.

- PR #139 (07/12) en attente, mise à jour le 10/12 (main fusionnée + openExternal de l'app filtré) : contrainte
  `portfolio_items_url_safe` + `safeExternalUrl` et fermeture du listing de profile-media/avatars. Plus urgente depuis
  l'app mobile (pas de CSP). 0 ligne actuelle ne bloque la contrainte. Test d'écriture XSS à rejouer.
- 7 fichiers orphelins (comptes supprimés en sept.) dans profile-media : suppression manuelle proposée à Elvis.
- PR #136 (06/12) en attente, remise à jour le 10/12 (conflit package-lock résolu, ne contient plus que la migration) :
  politiques skills UPDATE/DELETE réservées aux admins + retrait GRANT anon sur admin_login_events. Le test d'écriture prouvant la faille skills n'a PAS pu tourner :
  le rejouer (requête dans la PR) — avant correctif attendu maj=1 suppr=1, après correctif 0/0.
- Supabase Auth : « Leaked password protection » désactivée (réglage du tableau de bord, action manuelle d'Elvis).
- projects_update : un client peut encore modifier titre/budget/description de son projet après acceptation
  (statut et manager protégés par trigger). À évaluer côté métier, pas une faille prouvée.
- Signalement « talent / harcèlement » ouvert depuis le 05/12 (toujours `open` le 11/12, 5,8 j, seul en attente,
  cible signalée une seule fois) : à traiter par Elvis.
- (08/12) MFA admin NON imposé : admin_mfa_required = false et le seul superadmin n'a AUCUN facteur MFA vérifié ;
  avec « Leaked password protection » désactivée, le compte superadmin ne tient qu'au mot de passe. Action manuelle
  d'Elvis : activer le code à 6 chiffres sur son compte puis l'imposer depuis /lesid-01.
- (08/12) Migration `mon_coeur_connecteur` appliquée en base mais absente du dépôt : demander à Elvis de confirmer qu'il
  en est l'auteur et de l'ajouter à supabase/migrations ; le mot de passe du rôle mon_coeur doit rester hors du dépôt.
- (08/12) Écart métier mineur : `manager_has_feature('notifications')` = vrai pour FREE alors que la grille des plans
  la réserve à Pro. À trancher par Elvis (pas une faille).
- App mobile fusionnée le 09-10/12, #156 fusionnée et create-payment redéployée le 11/12. PR #137 et #147 ouvertes,
  hors production.
- (08/12, toujours vrai le 11/12) admin_mfa_required = false, 0 admin avec MFA vérifié.
- (11/12) PR #160 fusionnée sur main mais migration `20261211120000_masquer_cachet_et_nettoyer_grant` NON appliquée
  (attend « publie »). Aujourd'hui 0 talent n'a de cachet masqué lisible par anon, donc rien d'exposé. Après
  application : vérifier list_migrations. Elle recoupe #136 (retrait GRANT anon sur admin_login_events, déjà
  `has_table_privilege('anon',…,'SELECT') = false` en base le 11/12).
- (12/12) Rien n'a bougé depuis le 11/12 : main inchangée, #160 toujours non appliquée, #136/#139 sans conflit,
  skills toujours modifiables par tout manager, MFA admin non imposé (0 facteur), signalement du 05/12 ouvert (6,8 j).
  Supabase : 66 fonctions SECURITY DEFINER exécutables par authenticated (65 avant) → identifier la nouvelle demain
  (aucune migration nouvelle en base, donc probablement un écart de comptage du linter).
- (11/12) #136 et #139 toujours sans conflit avec main ; skills toujours modifiables par tout manager actif
  (politiques inchangées), contrainte portfolio_items_url_safe absente, Detail.jsx:541/559 toujours href={item.url}.

- (13/12) PR #168 ouverte (brouillon) : attach_payment_proof doit respecter payment_proof_enabled + écran app. Migration
  à appliquer après validation. #136 (mergeable, CI « unstable » = prévisualisation Vercel) et #139 (clean) toujours en
  attente ; #160 toujours NON appliquée ; MFA admin toujours non imposé (0 facteur) ; signalement du 05/12 ouvert (7,8 j).
- (14/12) Rien n'a bougé depuis le 13/12 : main inchangée (dernier commit #167), dernière migration en base 20261210003710,
  #136 (unstable = prévisualisation), #139 et #168 (clean) en attente, #160 toujours NON appliquée, skills toujours
  modifiables par tout manager actif, attach_payment_proof ne lit toujours pas payment_proof_enabled (#168), MFA admin
  non imposé (0 facteur), Leaked password protection désactivée, signalement du 05/12 ouvert (8,8 j).
- (13/12) Base de test minuscule (5 profils, 1 demande, 1 projet, 1 avis) : les tests de lecture par rôle prouvent peu ;
  refaire les tests requests/projects/reviews quand il y aura plus de données.

- (17/12) Deux 409 sur POST /rest/v1/subscription_notification_events (cron de notifications d'abonnement) : doublon
  refusé par contrainte d'unicité = idempotence voulue, pas une erreur.
- (17/12) App mobile (src/app) : les `src={…}` de données (avatars, médias) ne sont pas un vecteur XSS (img/video
  n'exécutent pas javascript:) ; les seuls sinks de navigation sont openExternal (liens talent, Talent.jsx:135),
  la redirection SasPay (URL renvoyée par create-payment) et les notifications système (chemins internes fixes).
  Les comptes admin/superadmin sont renvoyés vers AdminNotice (NativeApp.jsx:88). Requête de contrôle :
  `grep -rn "dangerouslySetInnerHTML\|window.open(\|location.assign\|location.href *=" src`.

## Rotation des domaines approfondis

| Date | Domaine approfondi |
|---|---|
| 2026-12-06 | (b) fonctions SECURITY DEFINER + (a) inventaire RLS par lecture de pg_policies |
| 2026-12-07 | (c) Storage (5 buckets) + contrôle front des href (portfolio) |
| 2026-12-08 | (f) logique métier (RPC demandes/projets/transactions/abonnements/messagerie/avis) + schéma mon_coeur + MFA |
| 2026-12-09 | (aucun contrôle trouvé dans le carnet) |
| 2026-12-10 | (d) Edge Functions (6) + (e) front de l'app mobile fusionnée + (g) npm audit = 0 |
| 2026-12-12 | (a) RLS des tables financières rôle par rôle (lecture) + RPC de paiement/abonnement |
| 2026-12-13 | (a) RLS requests/projects/reviews par rôle (client, manager FREE/PRO, anon) + (f) changements du 13/12 (#164 create-payment, #167 réglage preuve) |
| 2026-12-11 | (a) RLS lecture par rôle : messages, notifications, conversations, participants, manager_team_* + (c) Storage lu par anon + bundle mobile (#159) |
| 2026-12-17 | (e) front de l'app mobile : sinks de navigation, src/href, garde admin, bundle mobile sans /lesid-01, secrets |
| 2026-12-18 | mode léger + revue rapide du front landing (#169, #170) et bundle mobile |
| 2026-12-19 | (b)+(f) changements du jour : migration renommage DAN comparée fonction par fonction à la base, validation de paiement sans preuve, Edge Functions modifiées, garde admin de l'app et bundle mobile |
| 2026-12-14 | (b) fonctions SECURITY DEFINER hors public (mon_coeur : 16 fonctions, garde session_user ; storage) + triggers de auth.users (fermeture des inscriptions) |

Prochains : (f) logique métier dès qu'il y a plus de données de test, (c) bucket messagerie dès qu'il existe, (d) Edge Functions si supabase/functions change.

## Améliorations proposées du contrôle

> 17/12 : la tâche a été mise à jour. Intégré : lectures d'abord et plus de test d'écriture sans `audit_rls_probe()`,
> réinitialisation des claims avant anon, dérive de migrations dans les deux sens, empreintes, mode léger, réglages Auth
> (MFA, mots de passe fuités), signalements groupés par cible, schémas hors public, nouveaux buckets, bundle mobile,
> règle métier vérifiée en base + web + app, carnet obligatoire avec vérification du push, notification et rappel du lundi.
> Reste à faire par Elvis : créer `audit_rls_probe()`. Les propositions ci-dessous sont l'historique.

- (07/12) Deux jours de suite, AUCUN test d'écriture n'a pu être prouvé (confirmation requise). Priorité : la fonction
  `audit_rls_probe()` (service_role, lève une exception avec les résultats) ou l'autorisation préalable d'execute_sql.
  Tant que ce n'est pas fait, la règle « ne retenir que ce qui est prouvé » écarte à tort des failles lisibles dans le schéma.
- Ajouter au contrôle front un `grep "href={"` / `src={"` sur des données venant de la base (trouvé l'XSS du 07/12).

- Autoriser à l'avance (ou en lecture seule) l'outil `execute_sql` pour les blocs DO annulés, sinon aucun test
  d'écriture RLS ne peut être PROUVÉ en exécution non surveillée. Alternative : créer une fonction
  `audit_rls_probe()` réservée au service_role qui fait les tests et lève une exception — un simple `select`
  suffirait alors, sans confirmation.
- Ajouter à la tâche l'étape « réglages Auth » (protection mots de passe fuités, MFA) : non couverte par les RPC.
- Dans l'étape 2, ajouter `count(*) over (partition by target_type, target_id)` : donne directement les cibles
  signalées plusieurs fois.
- (08/12) Ajouter à l'étape 1 : « comparer les migrations appliquées en base avec celles du dépôt » (dérive de schéma)
  et « vérifier admin_mfa_required + MFA des admins ». Étendre le domaine (b) aux schémas autres que public
  (mon_coeur, etc.). Si main n'a pas bougé depuis la veille, sauter le contrôle front/edge du jour (gain de temps).

- (10/12) Le contrôle du 09/12 manque dans l'historique : vérifier que la tâche a bien tourné (liste des exécutions).
- (10/12) Remplacer définitivement le test d'écriture par une fonction `audit_rls_probe()` (service_role) : trois
  contrôles de suite sans pouvoir prouver une faille d'écriture.
- (11/12) Ajouter à l'étape 1 « migrations du dépôt non appliquées en base » (ex. #160) en plus de l'inverse : une PR
  fusionnée dont la migration n'est pas appliquée laisse la faille ouverte alors que main semble corrigé.
- (12/12) Prévoir un tableau d'empreintes md5(prosrc) de TOUTES les fonctions SECURITY DEFINER dans le carnet : une
  seule requête suffirait alors à repérer une fonction changée sans relire le code.
- (13/12) Ajouter à l'étape 3 : « pour chaque commit de main du jour qui touche une règle métier, vérifier que la règle
  est appliquée en base ET dans les deux interfaces (web + app) ». C'est ce qui a trouvé le constat du 13/12.
- (11/12) Dans l'étape 3, préciser de réinitialiser request.jwt.claims avant chaque test anon (piège constaté).
- (14/12) Quand main et la base n'ont pas bougé (2e jour de suite), le contrôle se réduit à : santé prod, signalements,
  empreintes (fonctions + politiques, notées dans les Règles apprises), npm audit, état des PR. Le domaine approfondi
  reste utile, mais les 4 PR/migrations en attente (#136, #139, #160, #168) pèsent plus que toute nouvelle recherche :
  envisager un rappel hebdomadaire séparé à Elvis pour ces validations.

- (17/12) Main, base et PR figées depuis 4 jours : le contrôle quotidien ne trouve plus rien de neuf et répète les mêmes
  4 validations en attente. Proposition : passer en mode léger (santé prod + signalements + empreintes + npm audit) tant
  que `git log origin/main` et `list_migrations` n'ont pas bougé, et réserver le domaine approfondi aux jours de changement.
- (17/12) Les contrôles des 15 et 16/12 n'apparaissent pas dans le carnet : vérifier qu'ils ont tourné, ou que le push
  sur audit/carnet n'a pas échoué.
- (18/12) Préciser le mode léger : un main qui ne bouge QUE sur des fichiers visuels (src/components/home, *.css) devrait
  compter comme « inchangé ». Ajouter à la tâche la requête « état » unique (empreintes + MFA + buckets + probe) pour
  remplacer 5 requêtes. `audit_rls_probe()` toujours absente : sans elle, #136 (skills) reste non prouvée depuis 12 jours.

- (19/12) Ajouter à l'étape 1 : « pour chaque migration nouvelle de main, chercher si une PR d'audit ouverte recrée
  la même fonction » (conflit d'ordre invisible pour git, trouvé avec #168). Et : « si supabase/functions change sur
  main sans redéploiement, noter l'écart » (cas du renommage DAN).
- (19/12) La comparaison des migrations par numéro ne marche pas (horodatages réécrits à l'application) : la tâche
  devrait dire de comparer par nom.

## Historique des contrôles

| Date | Résumé | PR ouverte |
|---|---|---|
| 2026-12-06 | Prod saine (0 erreur 24 h), 1 signalement ouvert ; skills modifiables par tout manager (corrigé, test d'écriture à rejouer) ; npm audit 8 → 3 | #136 |
| 2026-12-07 | Prod saine ; Storage : profile-media listable par anon (prouvé) ; XSS possible via lien portfolio javascript: (schéma + code, test à rejouer) | #139 |
| 2026-12-08 | Prod saine (0 erreur) ; logique métier saine (tests lecture OK) ; MFA admin non imposé (superadmin sans MFA) ; schéma mon_coeur ajouté hors dépôt, bien cloisonné | aucune |
| 2026-12-10 | Prod saine (0 erreur Vercel, 4 × 403 logout bénins) ; Edge Functions saines ; npm audit 0 ; #139 et #136 remises à jour sur main (app sans CSP → filtre openExternal) ; test d'écriture encore expiré | aucune (#139, #136 mises à jour) |
| 2026-12-11 | Prod saine (0 erreur Vercel, 3 × 403 OPTIONS create-payment avant le correctif #156 déployé) ; RLS messagerie/notifications saines par rôle ; bundle mobile sans /lesid-01 ; npm audit 0 ; aucune faille nouvelle ; #136/#139 toujours en attente | aucune |
| 2026-12-12 | Prod saine (0 erreur Vercel, 9 erreurs auth bénignes) ; tables financières saines par rôle ; npm audit 0 ; aucune faille nouvelle ; #136/#139/#160 toujours en attente | aucune |
| 2026-12-13 | Prod saine (0 erreur Vercel, 0 réponse 4xx/5xx Supabase) ; RLS requests/projects/reviews saines par rôle ; npm audit 0 ; réglage « preuve de paiement » (#167) seulement côté interface (FAIBLE, corrigé) | #168 |
| 2026-12-14 | Prod saine (0 erreur Vercel, 0 réponse 4xx/5xx Supabase) ; schéma mon_coeur et fermeture des inscriptions sains ; npm audit 0 ; aucune faille nouvelle ; #136/#139/#160/#168 toujours en attente | aucune |
| 2026-12-17 | Prod saine (0 erreur Vercel, 2 × 409 Supabase bénins) ; app mobile relue (sinks de navigation, garde admin), rien de neuf ; npm audit 0 ; #136/#139/#160/#168 toujours en attente | aucune |
| 2026-12-18 | Mode léger : prod saine (0 erreur Vercel, 0 réponse 4xx/5xx Supabase), main = landing seulement (#169/#170), empreintes inchangées, npm audit 0, bundle mobile sans /lesid-01 ; #136/#139/#160/#168 toujours en attente | aucune |
| 2026-12-19 | Prod saine (0 erreur Vercel, 6 réponses 4xx Supabase bénignes) ; renommage DAN relu (fidèle, non appliqué, à appliquer avec le redéploiement de 2 Edge Functions) ; paiement sans preuve sain ; MFA admin retiré du site ; #168 renumérotée ; npm audit 0 | aucune (#168 mise à jour) |
