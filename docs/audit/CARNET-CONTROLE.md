# Carnet du contrôle quotidien KORA

Ce carnet est lu au début de chaque contrôle quotidien (18 h, Ouagadougou) et mis à jour à la fin.
Il vit sur la branche `audit/carnet` (jamais fusionnée, sans effet sur le site).

## Repères fixes

- Dépôt : elviskienou0-cloud/Kora (branche de production : main)
- Supabase : projet lhqbvswhfudcsrtvqzqj
- Vercel : projet prj_JmKHtVvpdL2Amx90ZUd0fPpeyo5n, équipe team_NbVLqVOFoPGox78ufq8SO3tR
- Site : https://koratalent.online (adresse admin = constante ADMIN_HOME de src/lib/adminRoutes.js, depuis la PR #135 ;
  /admin et /superadmin = 404). Ne pas recopier cette adresse ici : le dépôt et cette branche sont PUBLICS.
- ⚠️ Dépôt GitHub PUBLIC depuis sa création (23/09/2026) : ce carnet, les PR d'audit et le code sont lisibles par tous.
- Rôles : anon, client, manager (free / pro / business), admin, superadmin
- Tables sensibles : profiles, talent_profiles, requests, projects, conversations, conversation_participants,
  messages, notifications, payments, subscriptions, reports, reviews, admin_* ; buckets avatars, profile-media,
  talent-profile-media, talent-portfolio, payment-proofs
- Tables découvertes le 06/12 à surveiller aussi : skills (catalogue PARTAGÉ), talent_profile_skills,
  admin_login_events (MFA, PR #134), kora_transactions, kora_payouts, saspay_webhook_events,
  site_analytics_events/sessions, manager_team_members/invitations (0 politique = accès via RPC seulement),
  portfolio_items (liens et fichiers du portfolio, colonne url affichée en href sur la fiche publique)
- Edge Functions : admin-users, create-payment, delete-account, payment-webhook (tombstone 410),
  saspay-webhook (HMAC + horodatage 300 s), subscription-notifications (en-tête x-kora-cron-secret),
  security-scan (25/12, #197 : même secret x-kora-cron-secret, verify_jwt=false, lancée toutes les 15 min par le workflow
  security-scan.yml ; écrit des notifications type=security pour le compte DAN et app_settings.security_last_scan)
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
- Bundle mobile : `VITE_KORA_TARGET=mobile npx vite build --outDir <tmp>` puis `grep -rl <ADMIN_HOME>` doit donner 0
  (vérifié 0 le 11/12 après #159 et le 20/12). Le bundle web contient l'adresse : normal (admin web).
  Piège (20/12) : extraire l'adresse par regex depuis adminRoutes.js renvoie « /home » (branche mobile) → faux positif
  de 13 fichiers. Lire la valeur de la branche web (`: "/…"`), pas la première chaîne trouvée.

- (13/12) Réglages app_settings ajoutés par le front (ex. payment_proof_enabled, #167) : vérifier que la RPC
  concernée les lit aussi (`position('<clé>' in prosrc)`), sinon le réglage ne se contrôle que dans l'interface.
  Vérifier aussi que l'écran équivalent de l'app mobile (`src/app/screens/…`) suit : #167 n'avait touché que le web.
- (13/12) anon n'a AUCUN droit sur requests/projects/profiles (« permission denied ») : entourer chaque requête anon d'un
  `begin … exception when others` dans les blocs DO, sinon le bloc s'arrête au premier refus.
- (13/12) Empreinte globale des fonctions SECURITY DEFINER de public (101 le 13/12) :
  `select count(*), md5(string_agg(proname||md5(prosrc),',' order by proname,oid)) from pg_proc where pronamespace='public'::regnamespace and prosecdef`
  → daecf7bc8d156d2ebf600b7099f30177 (13/12) ; 9b39c60fdc6940cf55bd87e916433e91 le 19/12 (101) ; 47fdaa6ba44cab4d7a74cb41d38dde7f depuis le 20/12 (102 : renommage DAN
  appliqué + admin_security_score ajoutée, relue saine : is_super_admin + lecture seule, md5(prosrc) d6d12005). Si elle change, relire les fonctions modifiées.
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
  = ba7b6b618bdcb02cdb63daf679a30b0c (14/12) → 209485bd0c4c86372cc8be51496bfc44 depuis le 20/12 (89, skills_admin_update/delete de #136) ; storage `md5(string_agg(policyname||cmd||coalesce(qual,'')||coalesce(with_check,''),',' order by policyname))`
  = ede7003007799812946335ab5df3be6e (14/12) → 22 / 3b56987b042f77b57f7bb5ebbf923e9f depuis le 20/12 (#139 : avatars_owner_select,
  profile_media_owner_select ; anon liste 0 fichier vérifié).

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
  = 10 le 18/12 et le 19/12 ; 11 depuis le 20/12 (+ liveUpdate.js : URL fixes APK / Play, sain).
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

- (20/12) Mises à jour de l'app sans réinstallation (#184-188) relues : manifeste signé ECDSA P-256 couvrant canal, version,
  min_native, sha256 et taille ; version strictement croissante (pas de retour arrière rejouable) ; dézippage protégé
  (chemin canonique, 5 000 entrées, 120 Mo) ; clé privée seulement dans le secret KORA_UPDATE_SIGNING_KEY ; workflow sur
  push main uniquement (pas de pull_request_target). Contrôle rapide : télécharger manifest-direct.json et le zip par
  l'API REST (`gh api -H 'Accept: application/octet-stream' repos/…/releases/assets/<id>` ; `gh release download` passe
  par GraphQL et est refusé), vérifier la signature avec la clé de UpdateVerifier.java (node crypto.verify) et grep de
  l'adresse admin / sb_secret_ dans le zip → signature valide, 0, 0 le 20/12.
- (20/12) Session de l'app Android rangée dans SharedPreferences (@capacitor/preferences, MODE_PRIVATE) : même niveau de
  protection que le localStorage de la WebView, pas un recul. Tout changement natif impose NATIVE_LEVEL + nouvel APK.
- (20/12) android/app/kora-preview.keystore est suivi dans le dépôt PUBLIC depuis #138 : clé de PRÉVISUALISATION seulement
  (la clé définitive vient du secret KORA_RELEASE_KEYSTORE_B64). Ne jamais l'utiliser pour un APK distribué.
- (20/12) Migration masquer_cachet_et_nettoyer_grant (#160) : absente de schema_migrations, MAIS son contenu est en place
  (trigger mask_hidden_daily_rate avec fins de ligne CRLF = créé à la main ; GRANT anon sur admin_login_events retiré).
  Pour une migration « non appliquée », vérifier l'objet lui-même avant de la déclarer manquante.
- (20/12) Migrations du dépôt appliquées le 19-20/12 avec un nouvel horodatage : renommage_role_dan (19:27 UTC),
  score_securite_dan, audit_skills_catalogue_admin_only, audit_storage_listing_portfolio_url. Edge Functions admin-users v37
  et delete-account v13 redéployées le 19/12 à 19:30 UTC, juste après le renommage : décalage DAN résolu.

- (23/12) Un 500 de subscription-notifications se diagnostique en 2 requêtes : edge_logs filtrés sur status 401 (chemin RPC
  appelé par la fonction, user-agent Deno) puis `function_logs` récents (`select timestamp, event_message from logs where
  source='function_logs'`) qui donnent le code PostgREST. PGRST303 « JWT issued at future » = horloge Supabase, pas KORA.
  Ne pas relancer le workflow soi-même : il envoie des e-mails (interdit au contrôle).
- (21/12) Le cron GitHub « subscription expiry notifications » (prévu 08:00 UTC) part avec 6 à 11 h de retard, parfois
  deux fois ou pas du tout (aucun run le 14/12). Contrôle : `gh api repos/…/actions/workflows/subscription-expiry-notifications.yml/runs?per_page=10`.
  Un jour sans run n'est pas une panne de KORA ; deux jours de suite = à signaler.
- (21/12) Alertes linter attendues : 7 « RLS sans politique » (mon_coeur.echecs_auth, manager_team_invitations/members,
  saspay_webhook_events, site_analytics_events/sessions, subscription_notification_events : accès RPC/service seulement),
  4 anon SECURITY DEFINER (faux positifs connus), 67 authenticated (66 + admin_security_score du 20/12), mots de passe
  fuités, 33 index inutilisés. Ne relever qu'un écart à ces nombres.

- (24/12) PGRST303 persistant : les 401 navigateur se repèrent par tranche de 5 min avec
  `toStartOfFiveMinutes(timestamp)`, `countIf(status='401')` et `any(user_agent)` sur edge_logs /rest/v1/%. L'horloge de la
  base est juste (clock_timestamp() = heure réelle) : le décalage se situe entre Auth et PostgREST. Le shell n'atteint pas
  *.supabase.co (proxy 403) : impossible de lire l'en-tête Date de l'API depuis le contrôle.
- (24/12) #183 (version Google Play) relue : seuls les textes et les liens vers l'abonnement changent, les droits restent
  contrôlés par manager_has_feature en base. Saine. `sb_secret_` dans le bundle mobile = littéral de supabase-js (test de
  préfixe), pas un secret.

- (25/12) #197 security-scan relue : secret comparé à temps constant AVANT tout accès, clé service lue côté serveur, réponse
  sans détail (le dépôt est public), noms échappés dans l'e-mail, lecture seule des traces (messages : id/sender_id seulement).
  Version déployée v1 = dépôt (comparer `get_edge_function` aux fichiers, seule différence : saut de ligne final). Le dernier
  passage se lit sans appel : `select value from app_settings where key='security_last_scan'` (à ajouter à la requête « état »).
- (25/12) Espace CEO (#194-#196) : écritures directes du front sur categories / reviews / notifications / app_settings, toutes
  bornées en base par is_admin() / is_super_admin() (politiques inchangées, empreinte 89 identique) ; préférences
  `security_seen` rangées dans le profil du DAN lui-même. Bundle mobile : 0 trace de CeoShell / security_last_scan.
- (25/12) Linter performance : « unused index » passé de 33 à 113 sans migration (statistiques remises à zéro après un
  redémarrage de la base ?). Ce n'est pas une alerte de sécurité ; ne réagir qu'à un changement des lints SECURITY.

- (31/12) Une erreur auth isolée « 500: error finding user: timeout: context already done » sur POST /token (refresh) est
  un délai côté Supabase Auth, pas un bug KORA : ne la signaler que si elle se répète (≥ 3 en 24 h).
- (30/12) Les RPC admin qui agissent sur un compte (admin_suspend_user, admin_reactivate_user, admin_update_user…) doivent
  protéger le rôle `dan` EN BASE, pas seulement dans l'Edge Function admin-users. Contrôle rapide :
  `select proname, prosrc ~ $$'dan'$$ from pg_proc where pronamespace='public'::regnamespace and prosecdef and prosrc ~* 'target_role'`.
  `is_admin()` exclut les comptes suspendus : une suspension du DAN le couperait de tout (y compris la réactivation).
  admin_access_profiles : compter les délégués avec users.manage (`permissions->>'users.manage'` ou `'*'`) = 0 le 30/12.
- (30/12) Tester une migration sans toucher la production : Postgres local jetable (`/usr/lib/postgresql/*/bin/initdb`,
  sous l'utilisateur postgres, dans un dossier lisible par lui comme /var/tmp/<nom> : le scratchpad ne l'est pas), avec des
  fonctions et une table `profiles` factices. Ne pas mettre `rm` dans un `su -c` : le garde-fou le refuse ; supprimer le
  dossier ensuite avec un chemin littéral.
- (01/01) Un filtre query_logs qui renvoie 0 ligne se valide par `select source, count(*) from logs group by source` :
  si postgres_logs/auth_logs/edge_logs ont des lignes, le 0 est réel (vérifié le 01/01).
- (30/12) #198 (« Couper l'accès » d'un admin) relue : front web seul, appelle admin_suspend_user puis set_admin_access_profile
  (réservée au DAN) ; rien dans le bundle mobile.

## Points à surveiller

- (02/01) ÉTAT DU JOUR (mode léger, 3e jour). Main = #198 (928fad4, prod READY depuis le 29/12 22:15 UTC, 0 erreur Vercel 24 h).
  Migrations (écarts connus seulement : mon_coeur_connecteur en base seule, masquer_cachet_et_nettoyer_grant dépôt seul),
  empreintes (102/89/22/17), buckets (5), schémas, linter sécurité (7/4/67/1), Edge Functions (versions 37/18/7/1/13/7) :
  identiques. 0 réponse 4xx/5xx Supabase, 0 erreur postgres/auth. security_last_scan 02/01 16:57 UTC, 0 alerte. Cron
  notifications OK le 02/01 (15:11). npm audit 0. 0 lien portfolio suspect. 0 délégué users.manage. PR #192 (9 jours) et
  #199 (3 jours) ouvertes, clean. 1 SIGNALEMENT OUVERT : talent, « Profil faux ou trompeur », du 29/12 11:43 UTC
  (4,2 jours), signalé 1 fois, toujours non traité.
- Dépôt PUBLIC : ce carnet (faiblesses ouvertes, comptes, empreintes) et les PR d'audit sont lisibles par tous, ainsi que
  l'adresse admin (aussi présente dans le bundle web). Proposé à Elvis le 20/12 : déplacer le carnet dans un dépôt privé
  (ou une note privée) et supprimer la branche audit/carnet du dépôt public ; ne plus écrire de détail exploitable ici.
- Compte DAN : admin_mfa_required = false, 0 facteur MFA vérifié, « Leaked password protection » désactivée → compte
  protégé par le seul mot de passe (action manuelle d'Elvis : activer le MFA sur son compte puis l'imposer, et activer la
  protection dans Auth > Settings). Le score de sécurité DAN ne compte PAS ces deux réglages.
- Migration mon_coeur_connecteur : en base, absente du dépôt (depuis le 08/12). Volontaire ? Le mot de passe du rôle doit
  rester hors dépôt (d'autant plus que le dépôt est public).
- masquer_cachet_et_nettoyer_grant : contenu en place à la main, entrée absente de schema_migrations (sans risque).
- Écarts métier à trancher par Elvis (pas des failles) : manager_has_feature('notifications') vrai pour FREE ;
  projects_update laisse le client modifier titre/budget/description après acceptation ; attach_payment_proof ne lit pas
  payment_proof_enabled (#168 fermée sans fusion : la preuve est facultative depuis #175, donc sans effet pratique).
- 7 fichiers orphelins (comptes supprimés en sept.) dans profile-media : suppression manuelle proposée à Elvis.
- Base de test minuscule : refaire les tests requests/projects/reviews par rôle quand il y aura plus de données.
- Workflows GitHub : actions tierces référencées par étiquette (softprops/action-gh-release@v2) avec contents: write et le
  secret de signature dans le même job. FAIBLE : épingler par SHA réduirait le risque de chaîne d'approvisionnement.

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
| 2026-12-17 | (e) front de l'app mobile : sinks de navigation, src/href, garde admin, bundle mobile sans adresse admin, secrets |
| 2026-12-18 | mode léger + revue rapide du front landing (#169, #170) et bundle mobile |
| 2026-12-19 | (b)+(f) changements du jour : migration renommage DAN comparée fonction par fonction à la base, validation de paiement sans preuve, Edge Functions modifiées, garde admin de l'app et bundle mobile |
| 2026-12-20 | (e)+(d) app native : mises à jour signées (plugin Java, script de signature, workflow, bundle publié vérifié), session native, liens externes ; (c) listing des buckets après #139 ; (b) admin_security_score |
| 2026-12-21 | mode léger (main, migrations, empreintes inchangés) |
| 2026-12-22 | mode léger (2e jour : main, migrations, empreintes, linter inchangés) |
| 2026-12-23 | mode léger (3e jour) + diagnostic de l'échec du cron de notifications d'abonnement |
| 2026-12-25 | (d) Edge Function security-scan (#197, version déployée comparée au dépôt) + (e)/(a) espace CEO (#194-#196) : écritures front bornées par les politiques, bundle mobile |
| 2026-12-24 | changements du jour : #190 (reprise PGRST303 côté client), #183 (Google Play) relue, bundle mobile ; diagnostic cron notifications |
| 2026-12-26 | mode léger (main, migrations, empreintes, linter inchangés depuis le 25/12) |
| 2026-12-27 | mode léger (2e jour) |
| 2026-12-28 | mode léger (3e jour) + rappel du lundi |
| 2026-12-29 | mode léger (4e jour) |
| 2026-12-30 | (f)+(b) #198 : coupure d'accès admin vérifiée en base (is_admin, suspension, garde DAN) + bundle mobile |
| 2026-12-31 | mode léger (main, migrations, empreintes, linter inchangés depuis le 30/12) |
| 2027-01-01 | mode léger (2e jour) |
| 2027-01-02 | mode léger (3e jour) |
| 2026-12-14 | (b) fonctions SECURITY DEFINER hors public (mon_coeur : 16 fonctions, garde session_user ; storage) + triggers de auth.users (fermeture des inscriptions) |

Prochains : (f) logique métier dès qu'il y a plus de données de test, (c) bucket messagerie dès qu'il existe, (d) Edge Functions si supabase/functions change, (f) version Google Play (#183 : paiement masqué seulement dans l'interface ?).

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

- (20/12) Le dépôt est public : le carnet ne devrait plus vivre sur une branche de ce dépôt. Proposition : un dépôt privé
  `kora-audit` (ou une note privée) lu et écrit par la tâche ; la tâche devrait alors pointer vers lui.
- (20/12) Préciser dans la tâche comment extraire l'adresse admin pour le contrôle du bundle mobile (valeur web de
  ADMIN_HOME), et ajouter le contrôle du bundle publié dans la release app-bundle (signature + grep).
- (20/12) Pour les migrations « dépôt non appliquées », vérifier l'objet créé (trigger, politique) avant d'alerter.

- (21/12) Le mode léger tient en 6 appels : requête « état » (empreintes + MFA + buckets + probe), list_migrations comparé
  par nom, list_edge_functions, Vercel (déploiements + erreurs), query_logs (2 requêtes), signalements. Proposition : écrire
  la requête « état » et la comparaison des migrations dans la tâche pour qu'elles soient reprises telles quelles.
- (21/12) Rappel du lundi : aucune PR d'audit en attente, mais trois actions manuelles restent ouvertes depuis des jours
  (MFA DAN, protection des mots de passe fuités, carnet hors du dépôt public). La tâche pourrait les sortir du rappel
  hebdomadaire une fois faites, en lisant app_settings et le linter.

- (22/12) Le mode léger a tenu en 3 tours d'appels (requête « état » étendue avec auth_exec et reports_open, list_migrations
  comparé par nom avec comm, Vercel + query_logs + advisors en parallèle). Proposition : quand le mode léger dure plus de
  3 jours, regrouper l'historique en une ligne (« 21-24/12 mode léger, RAS ») pour garder le carnet court.

- (23/12) subscription-notifications : un seul essai par jour, sans nouvelle tentative. Proposition de code (non faite, à
  valider) : réessayer une fois après 2 s quand PostgREST renvoie PGRST303, et ajouter `workflow_dispatch` de rattrapage le soir
  si le run du matin a échoué. La tâche pourrait aussi lire le dernier run de ce workflow à l'étape 2 (fait aujourd'hui).

- (24/12) Ajouter à l'étape 2 la lecture du dernier run du workflow subscription-expiry-notifications, avec alerte dès le
  2e échec de suite (c'est ce qui a déclenché la PR #192). Ajouter aussi aux propositions un regroupement des 401 par
  tranche de 5 min et par user-agent : utile pour distinguer un incident de plateforme d'un test isolé.

- (25/12) Ajouter `security_last_scan` (âge du dernier passage) à la requête « état » et alerter s'il date de plus de 2 h :
  l'analyse de sécurité dépend d'un cron GitHub souvent en retard (4 passages seulement depuis la fusion de #197).
- (25/12) Pour chaque nouvelle Edge Function, la tâche pourrait dire de comparer la version déployée au dépôt (get_edge_function
  + diff) : fait aujourd'hui en 2 appels.

- (26/12) Le scan security-scan tourne environ toutes les 4 à 7 h (cron GitHub en retard) et non toutes les 15 min : le seuil
  d'alerte « dernier passage > 2 h » proposé le 25/12 serait toujours rouge. Proposer plutôt > 12 h.

- (27/12) Le mode léger tient en 2 tours : (1) requête « état » + list_migrations + list_edge_functions + Vercel ;
  (2) comparaison des migrations par nom (comm), PR + cron + npm audit dans un seul appel shell, query_logs × 2, advisors
  (compter les lints avec jq). Proposition : inscrire cette requête « état » (avec security_last_scan, abonnements échus,
  reports_open) telle quelle dans la tâche.

- (28/12) Le cron « subscription expiry notifications » n'avait pas encore tourné à 17:40 UTC le 28/12 (habituellement
  14:45-15:35 UTC ces derniers jours) : un retard, pas une panne tant que le run du 29/12 passe. La requête « état » de ce
  jour (15 colonnes, ~1 s) couvre tout le mode léger côté base : la copier dans la tâche.

- (29/12) La requête « état » gagne à porter aussi `reports_open` : c'est elle qui a repéré le signalement du jour avant la
  requête détaillée. Proposition : quand le mode léger dure plus de 3 jours, regrouper les lignes de l'historique et de la
  rotation (« 21-29/12 mode léger ») pour garder le carnet court ; la tâche pourrait l'autoriser explicitement.

- (30/12) Ajouter au domaine (f) : « pour chaque RPC admin qui agit sur un autre compte, vérifier que le compte DAN est
  protégé en base » (trouvé aujourd'hui : protection seulement dans l'Edge Function). Et compter dans la requête « état » les
  délégués admin avec users.manage : c'est ce qui rend ce type de faille exploitable.

- (31/12) Le mode léger a tenu en 3 tours (requête « état » 16 colonnes + list_migrations + list_edge_functions ; Vercel +
  query_logs × 2 + advisors + signalements ; un seul appel shell pour déploiements, lints, workflows et npm audit). Proposition :
  ajouter `delegues_users_manage` et `garde_dan` (voir 30/12) à la requête « état » de la tâche, ils y sont désormais.
- (01/01) Un signalement ouvert depuis plus de 3 jours n'entre dans aucun cas de notification (seul un NOUVEAU signalement
  y entre). Proposition : notifier aussi un signalement non traité depuis plus de 3 jours, une seule fois, pour qu'il ne
  reste pas en attente sans qu'Elvis le sache.
- (02/01) Le mode léger a tenu en 3 tours : (1) requête « état » 14 colonnes + list_migrations + list_edge_functions +
  Vercel (déploiements, erreurs) ; (2) comparaison des migrations par nom + npm audit (un appel shell), query_logs × 2
  (codes HTTP hors 2xx/304/101 groupés ; erreurs postgres/auth/edge par source avec countIf), advisors comptés avec jq,
  signalements. Proposition : la requête query_logs « par source avec countIf » remplace les deux filtres ilike et
  valide d'elle-même le 0 (le total de lignes par source apparaît à côté).

## Historique des contrôles

| Date | Résumé | PR ouverte |
|---|---|---|
| 2026-12-06 | Prod saine (0 erreur 24 h), 1 signalement ouvert ; skills modifiables par tout manager (corrigé, test d'écriture à rejouer) ; npm audit 8 → 3 | #136 |
| 2026-12-07 | Prod saine ; Storage : profile-media listable par anon (prouvé) ; XSS possible via lien portfolio javascript: (schéma + code, test à rejouer) | #139 |
| 2026-12-08 | Prod saine (0 erreur) ; logique métier saine (tests lecture OK) ; MFA admin non imposé (superadmin sans MFA) ; schéma mon_coeur ajouté hors dépôt, bien cloisonné | aucune |
| 2026-12-10 | Prod saine (0 erreur Vercel, 4 × 403 logout bénins) ; Edge Functions saines ; npm audit 0 ; #139 et #136 remises à jour sur main (app sans CSP → filtre openExternal) ; test d'écriture encore expiré | aucune (#139, #136 mises à jour) |
| 2026-12-11 | Prod saine (0 erreur Vercel, 3 × 403 OPTIONS create-payment avant le correctif #156 déployé) ; RLS messagerie/notifications saines par rôle ; bundle mobile sans adresse admin ; npm audit 0 ; aucune faille nouvelle ; #136/#139 toujours en attente | aucune |
| 2026-12-12 | Prod saine (0 erreur Vercel, 9 erreurs auth bénignes) ; tables financières saines par rôle ; npm audit 0 ; aucune faille nouvelle ; #136/#139/#160 toujours en attente | aucune |
| 2026-12-13 | Prod saine (0 erreur Vercel, 0 réponse 4xx/5xx Supabase) ; RLS requests/projects/reviews saines par rôle ; npm audit 0 ; réglage « preuve de paiement » (#167) seulement côté interface (FAIBLE, corrigé) | #168 |
| 2026-12-14 | Prod saine (0 erreur Vercel, 0 réponse 4xx/5xx Supabase) ; schéma mon_coeur et fermeture des inscriptions sains ; npm audit 0 ; aucune faille nouvelle ; #136/#139/#160/#168 toujours en attente | aucune |
| 2026-12-17 | Prod saine (0 erreur Vercel, 2 × 409 Supabase bénins) ; app mobile relue (sinks de navigation, garde admin), rien de neuf ; npm audit 0 ; #136/#139/#160/#168 toujours en attente | aucune |
| 2026-12-18 | Mode léger : prod saine (0 erreur Vercel, 0 réponse 4xx/5xx Supabase), main = landing seulement (#169/#170), empreintes inchangées, npm audit 0, bundle mobile sans adresse admin ; #136/#139/#160/#168 toujours en attente | aucune |
| 2026-12-19 | Prod saine (0 erreur Vercel, 6 réponses 4xx Supabase bénignes) ; renommage DAN relu (fidèle, non appliqué, à appliquer avec le redéploiement de 2 Edge Functions) ; paiement sans preuve sain ; MFA admin retiré du site ; #168 renumérotée ; npm audit 0 | aucune (#168 mise à jour) |
| 2026-12-20 | Prod saine (0 erreur Vercel, 0 réponse 4xx/5xx Supabase) ; #136/#139 fusionnées et appliquées (vérifié), renommage DAN appliqué avec redéploiement ; mises à jour signées de l'app saines ; dépôt public expose ce carnet (ÉLEVÉ, action d'Elvis) ; 0 signalement ; npm audit 0 | aucune |
| 2026-12-21 | Mode léger : prod saine (0 erreur Vercel, 0 réponse 4xx/5xx Supabase), main/migrations/empreintes inchangés, 0 signalement, npm audit 0, aucune faille nouvelle ; rappel du lundi envoyé (MFA DAN, mots de passe fuités, carnet public) | aucune |
| 2026-12-22 | Mode léger : prod saine (0 erreur Vercel, 0 réponse 4xx/5xx Supabase), main/migrations/empreintes/linter inchangés, 0 signalement, npm audit 0, aucune faille nouvelle | aucune |
| 2026-12-23 | Mode léger : prod saine (0 erreur Vercel), main/migrations/empreintes/linter inchangés, 0 signalement, npm audit 0 ; cron notifications d'abonnement en échec (500, PGRST303 horloge Supabase) | aucune |
| 2026-12-24 | Prod READY (0 erreur Vercel) mais 344 × 401 PGRST303 côté client et cron notifications en échec 2e jour (horloge Supabase) ; #190 relu sain ; empreintes inchangées, 0 signalement, npm audit 0 | #192 |
| 2026-12-25 | Prod READY (0 erreur Vercel), 6 PR de main relues (espace CEO, analyse de sécurité automatique) sans faille ; horloge Supabase revenue à la normale (0 × 401 navigateur), cron notifications OK ; empreintes inchangées, 0 signalement, npm audit 0 ; #192 toujours en attente | aucune |
| 2026-12-26 | Mode léger : prod READY (0 erreur Vercel, 0 réponse 4xx/5xx Supabase), main/migrations/empreintes/linter inchangés, 0 signalement, npm audit 0 ; #192 toujours en attente, sans conflit | aucune |
| 2026-12-27 | Mode léger : prod READY (0 erreur Vercel, 0 réponse 4xx/5xx Supabase), main/migrations/empreintes/linter inchangés, 0 signalement, npm audit 0 ; #192 toujours en attente, sans conflit | aucune |
| 2026-12-28 | Mode léger : prod READY (0 erreur Vercel, 0 réponse 4xx/5xx Supabase), main/migrations/empreintes/linter inchangés, 0 signalement, npm audit 0 ; rappel du lundi envoyé (#192, MFA DAN, mots de passe fuités, carnet public) | aucune |
| 2026-12-29 | Mode léger : prod READY (0 erreur Vercel, 0 réponse 4xx/5xx Supabase), main/migrations/empreintes/linter inchangés, npm audit 0 ; 1 nouveau signalement (profil talent, 29/12) ; #192 toujours en attente, sans conflit | aucune |
| 2026-12-30 | Prod READY (0 erreur Vercel, 0 réponse 4xx/5xx Supabase) ; #198 relue ; admin_suspend_user ne protège pas le compte DAN (MOYEN, non exploitable faute d'admin délégué, corrigé) ; empreintes inchangées, npm audit 0 ; 1 signalement ouvert (29/12) | #199 |
| 2026-12-31 | Mode léger : prod READY (0 erreur Vercel, 0 réponse 4xx/5xx Supabase, 1 erreur auth isolée), main/migrations/empreintes/linter inchangés, npm audit 0 ; 1 signalement ouvert (29/12) ; #192 et #199 en attente, sans conflit | aucune |
| 2027-01-01 | Mode léger : prod READY (0 erreur Vercel, 0 réponse 4xx/5xx Supabase), main/migrations/empreintes/linter inchangés, npm audit 0 ; 1 signalement ouvert (29/12, 3,2 jours) ; #192 et #199 en attente, sans conflit | aucune |
| 2027-01-02 | Mode léger : prod READY (0 erreur Vercel, 0 réponse 4xx/5xx Supabase), main/migrations/empreintes/linter inchangés, npm audit 0 ; 1 signalement ouvert (29/12, 4,2 jours) ; #192 et #199 en attente, sans conflit | aucune |
