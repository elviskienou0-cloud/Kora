# Carnet du contrôle quotidien KORA

Ce carnet est lu au début de chaque contrôle quotidien (18 h, Ouagadougou) et mis à jour à la fin.
Il vit sur la branche `audit/carnet` (jamais fusionnée, sans effet sur le site).

## Repères fixes

- Dépôt : elviskienou0-cloud/Kora (branche de production : main)
- Supabase : projet lhqbvswhfudcsrtvqzqj
- Vercel : projet prj_JmKHtVvpdL2Amx90ZUd0fPpeyo5n, équipe team_NbVLqVOFoPGox78ufq8SO3tR
- Site : https://koratalent.online
- Rôles : anon, client, manager (free / pro / business), admin, superadmin
- Tables sensibles : profiles, talent_profiles, requests, projects, conversations, conversation_participants,
  messages, notifications, payments, subscriptions, reports, reviews, admin_* ; buckets avatars, profile-media,
  talent-profile-media, talent-portfolio, payment-proofs
- Edge Functions : delete-account, admin-users (+ les autres listées par list_edge_functions)

## Règles apprises (à respecter à chaque contrôle)

- Tester les droits en se faisant passer pour un rôle dans un bloc `DO $$ … $$` avec
  `set_config('request.jwt.claims', …)` + `set local role authenticated`, et terminer par `raise exception`
  pour que TOUT soit annulé. Ne jamais laisser de donnée de test en production.
- Ne jamais appeler `delete_user_data*`, ni rien qui supprime un compte, même dans un test annulé.
- Le refus « Vous pourrez publier un avis après avoir terminé un projet » et « Vous avez déjà signalé cet élément »
  sont des garde-fous voulus, pas des bugs.
- Les images talent en `storage://talent-profile-media/…` passent par `resolveTalentProfileMediaBatch`.

## Points à surveiller

- (vide au départ — ajouter ici ce qui doit être revérifié lors des prochains contrôles)

## Historique des contrôles

| Date | Résumé | PR ouverte |
|---|---|---|
