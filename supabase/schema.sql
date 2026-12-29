-- BormannApp V8 : base partagée. Complète la base des V6 et V7 sans toucher aux données ; la V7 continue de marcher.
-- À exécuter une fois dans Supabase (SQL Editor > New query > coller > Run). Peut être relancé sans perte.
--
-- Principe de sécurité : les tables sont dans un schéma « bormann » que l'API de Supabase n'expose pas.
-- Le site ne peut appeler que les fonctions bormann_* ci-dessous, et toutes exigent un jeton obtenu
-- avec le code d'équipe. La clé « publishable » visible dans le site ne donne donc accès à aucune donnée.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists bormann;
revoke all on schema bormann from public;

create table if not exists bormann.equipe (
  id boolean primary key default true check (id),
  code_hash text not null,
  canal text not null default encode(extensions.gen_random_bytes(16), 'hex'),
  creee timestamptz not null default now()
);
create table if not exists bormann.sessions (
  jeton_hash text primary key, poste text not null, creee timestamptz not null default now(), expire timestamptz not null
);
create table if not exists bormann.echecs (quand timestamptz not null default now());
create sequence if not exists bormann.numero;

-- Toutes les rubriques : une ligne par fiche (séance, réservation, atelier, article, animal…)
create table if not exists bormann.fiches (
  id text primary key, type text not null, data jsonb not null default '{}', seq bigint not null,
  supprimee timestamptz, modifiee timestamptz not null default now()
);
create index if not exists fiches_seq on bormann.fiches (seq);

-- Une ligne par place et par séance : la clé primaire rend la double attribution impossible
create table if not exists bormann.places (
  seance text not null, place text not null, valeur text not null, primary key (seance, place)
);
create table if not exists bormann.plans (seance text primary key, seq bigint not null);

-- Qui a fait quoi : poste, fiche et champs touchés, sans recopier de nom de client
create table if not exists bormann.journal (
  id bigint generated always as identity primary key, quand timestamptz not null default now(),
  poste text not null, action text not null, type text, fiche text, champs text
);

-- V8 : un deuxième code, « gestion », ouvre les clients, devis, factures, règlements et dépenses
alter table bormann.equipe add column if not exists gestion_hash text;
alter table bormann.sessions add column if not exists gestion boolean not null default false;
-- Dernier numéro de facture par société et par année, avec l'empreinte de la dernière facture
create table if not exists bormann.series (serie text primary key, dernier int not null, empreinte text not null default '');
-- Liens donnés aux clients pour dessiner leur plan : ils n'ouvrent que ce plan
create table if not exists bormann.invitations (cle_hash text primary key, evenement text not null, expire timestamptz not null);
alter table bormann.series enable row level security;
alter table bormann.invitations enable row level security;

-- Deuxième protection : même si le schéma était exposé un jour, aucune ligne ne serait lisible
alter table bormann.equipe enable row level security;
alter table bormann.sessions enable row level security;
alter table bormann.echecs enable row level security;
alter table bormann.fiches enable row level security;
alter table bormann.places enable row level security;
alter table bormann.plans enable row level security;
alter table bormann.journal enable row level security;

/* ---------- accès ---------- */
create or replace function bormann.empreinte(jeton text) returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(coalesce(jeton, ''), 'sha256'), 'hex')
$$;
create or replace function bormann.poste_de(jeton text) returns text language plpgsql set search_path = '' as $$
declare p text;
begin
  select s.poste into p from bormann.sessions s where s.jeton_hash = bormann.empreinte(jeton) and s.expire > now();
  if p is null then raise exception 'session_expiree' using errcode = 'P0401'; end if;
  return p;
end $$;
create or replace function bormann.a_gestion(jeton text) returns boolean language sql stable set search_path = '' as $$
  select coalesce((select s.gestion from bormann.sessions s where s.jeton_hash = bormann.empreinte(jeton) and s.expire > now()), false)
$$;
-- Types de fiches jamais envoyés à un appareil qui n'a pas ouvert la gestion
create or replace function bormann.est_reserve(t text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(t, '') in ('client', 'prestation', 'entite', 'devis', 'facture', 'reglement', 'depense')
$$;
create or replace function bormann.nouvelle_session(poste text) returns text language plpgsql set search_path = '' as $$
declare j text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  delete from bormann.sessions where expire < now();
  insert into bormann.sessions (jeton_hash, poste, expire) values (bormann.empreinte(j), left(coalesce(nullif(nouvelle_session.poste, ''), 'Équipe'), 40), now() + interval '60 days');
  return j;
end $$;

create or replace function public.bormann_etat() returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('version', 8, 'equipe', exists (select 1 from bormann.equipe))
$$;

-- Première utilisation : la première personne choisit le code d'équipe
create or replace function public.bormann_creer_equipe(code text, poste text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if length(trim(coalesce(code, ''))) < 8 then return jsonb_build_object('erreur', 'code_court'); end if;
  perform pg_advisory_xact_lock(6001);
  if exists (select 1 from bormann.equipe) then return jsonb_build_object('erreur', 'deja_cree'); end if;
  insert into bormann.equipe (code_hash) values (extensions.crypt(trim(code), extensions.gen_salt('bf', 10)));
  return jsonb_build_object('jeton', bormann.nouvelle_session(poste));
end $$;

create or replace function public.bormann_entrer(code text, poste text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare h text;
begin
  perform pg_advisory_xact_lock(6001);
  delete from bormann.echecs where quand < now() - interval '10 minutes';
  if (select count(*) from bormann.echecs) >= 15 then return jsonb_build_object('erreur', 'patience'); end if;
  select code_hash into h from bormann.equipe;
  if h is null then return jsonb_build_object('erreur', 'pas_cree'); end if;
  if extensions.crypt(trim(coalesce(code, '')), h) <> h then
    insert into bormann.echecs default values;
    return jsonb_build_object('erreur', 'code_faux');
  end if;
  return jsonb_build_object('jeton', bormann.nouvelle_session(poste));
end $$;

create or replace function public.bormann_sortir(jeton text) returns void language sql security definer set search_path = '' as $$
  delete from bormann.sessions where jeton_hash = bormann.empreinte(jeton)
$$;

-- Changer le code déconnecte tous les autres appareils
create or replace function public.bormann_changer_code(jeton text, ancien text, nouveau text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare h text;
begin
  perform bormann.poste_de(jeton);
  perform pg_advisory_xact_lock(6001);
  delete from bormann.echecs where quand < now() - interval '10 minutes';
  if (select count(*) from bormann.echecs) >= 15 then return jsonb_build_object('erreur', 'patience'); end if;
  if length(trim(coalesce(nouveau, ''))) < 8 then return jsonb_build_object('erreur', 'code_court'); end if;
  select code_hash into h from bormann.equipe;
  if extensions.crypt(trim(coalesce(ancien, '')), h) <> h then
    insert into bormann.echecs default values;
    return jsonb_build_object('erreur', 'code_faux');
  end if;
  update bormann.equipe set code_hash = extensions.crypt(trim(nouveau), extensions.gen_salt('bf', 10)), canal = encode(extensions.gen_random_bytes(16), 'hex') where id;
  delete from bormann.sessions where jeton_hash <> bormann.empreinte(jeton);
  return jsonb_build_object('ok', true);
end $$;

-- Ouvrir la gestion sur cet appareil. La première personne qui le fait choisit le code.
create or replace function public.bormann_ouvrir_gestion(jeton text, code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e bormann.equipe%rowtype;
begin
  perform bormann.poste_de(jeton);
  perform pg_advisory_xact_lock(6001);
  delete from bormann.echecs where quand < now() - interval '10 minutes';
  if (select count(*) from bormann.echecs) >= 15 then return jsonb_build_object('erreur', 'patience'); end if;
  select * into e from bormann.equipe;
  if e.gestion_hash is null then
    if length(trim(coalesce(code, ''))) < 8 then return jsonb_build_object('erreur', 'code_court'); end if;
    if extensions.crypt(trim(code), e.code_hash) = e.code_hash then return jsonb_build_object('erreur', 'code_identique'); end if;
    update bormann.equipe set gestion_hash = extensions.crypt(trim(code), extensions.gen_salt('bf', 10)) where id;
  elsif extensions.crypt(trim(coalesce(code, '')), e.gestion_hash) <> e.gestion_hash then
    insert into bormann.echecs default values;
    return jsonb_build_object('erreur', 'code_faux');
  end if;
  update bormann.sessions set gestion = true where jeton_hash = bormann.empreinte(jeton);
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.bormann_fermer_gestion(jeton text) returns void language sql security definer set search_path = '' as $$
  update bormann.sessions set gestion = false where jeton_hash = bormann.empreinte(jeton)
$$;
-- Changer le code gestion referme la gestion sur tous les autres appareils
create or replace function public.bormann_changer_gestion(jeton text, ancien text, nouveau text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e bormann.equipe%rowtype;
begin
  perform bormann.poste_de(jeton);
  perform pg_advisory_xact_lock(6001);
  delete from bormann.echecs where quand < now() - interval '10 minutes';
  if (select count(*) from bormann.echecs) >= 15 then return jsonb_build_object('erreur', 'patience'); end if;
  if length(trim(coalesce(nouveau, ''))) < 8 then return jsonb_build_object('erreur', 'code_court'); end if;
  select * into e from bormann.equipe;
  if e.gestion_hash is null or extensions.crypt(trim(coalesce(ancien, '')), e.gestion_hash) <> e.gestion_hash then
    insert into bormann.echecs default values;
    return jsonb_build_object('erreur', 'code_faux');
  end if;
  if extensions.crypt(trim(nouveau), e.code_hash) = e.code_hash then return jsonb_build_object('erreur', 'code_identique'); end if;
  update bormann.equipe set gestion_hash = extensions.crypt(trim(nouveau), extensions.gen_salt('bf', 10)) where id;
  update bormann.sessions set gestion = false where jeton_hash <> bormann.empreinte(jeton);
  return jsonb_build_object('ok', true);
end $$;

/* ---------- lecture ---------- */
-- Renvoie seulement ce qui a changé depuis le numéro donné
create or replace function public.bormann_lire(jeton text, depuis bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare g boolean;
begin
  perform bormann.poste_de(jeton);
  g := bormann.a_gestion(jeton);
  return (select jsonb_build_object(
    'gestion', g, 'gestion_prete', (select gestion_hash is not null from bormann.equipe),
    'seq', greatest((select coalesce(max(seq), 0) from bormann.fiches), (select coalesce(max(seq), 0) from bormann.plans)),
    'canal', (select canal from bormann.equipe),
    'fiches', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'type', f.type, 'data', f.data, 'supprimee', f.supprimee is not null) order by f.seq) from bormann.fiches f where f.seq > depuis and (g or not bormann.est_reserve(f.type))), '[]'),
    'plans', coalesce((select jsonb_object_agg(p.seance, coalesce((select jsonb_object_agg(x.place, x.valeur) from bormann.places x where x.seance = p.seance), '{}')) from bormann.plans p where p.seq > depuis), '{}')
  ));
end $$;

/* ---------- écriture ---------- */
-- Un lot est appliqué en entier ou pas du tout. En cas de place déjà prise, rien n'est écrasé.
create or replace function public.bormann_ecrire(jeton text, lot jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  p text := bormann.poste_de(jeton);
  g boolean := bormann.a_gestion(jeton);
  o jsonb; a text; n bigint; v text; touche text[] := '{}'; f bormann.fiches%rowtype;
begin
  if jsonb_typeof(lot) is distinct from 'array' then return jsonb_build_object('erreur', 'lot_invalide'); end if;
  if jsonb_array_length(lot) > 5000 or length(lot::text) > 4000000 then return jsonb_build_object('erreur', 'lot_invalide'); end if;
  -- Un lot à la fois : les numéros se suivent dans l'ordre où les changements deviennent visibles
  perform pg_advisory_xact_lock(6002);
  n := nextval('bormann.numero');
  begin
    for o in select e from jsonb_array_elements(lot) with ordinality t(e, i) order by (e->>'op' <> 'liberer'), i loop
      a := o->>'op';
      f := null;
      if a in ('poser', 'effacer', 'purger') then
        select * into f from bormann.fiches where id = o->>'id';
        if not g and (bormann.est_reserve(o->>'type') or bormann.est_reserve(f.type)) then raise exception 'gestion' using errcode = 'P0403'; end if;
        -- Une facture émise ne change plus jamais ; seul un avoir la corrige
        if f.type = 'facture' and f.data ? 'numero' then raise exception 'facture_emise' using errcode = 'P0409'; end if;
        if (coalesce(f.type, o->>'type') = 'facture' or o->>'type' = 'facture') and o->'patch' ?| array['numero', 'emise', 'empreinte', 'vendeur', 'acheteur'] then raise exception 'lot' using errcode = 'P0400'; end if;
        if a = 'purger' and f.type = 'reglement' then raise exception 'reglement' using errcode = 'P0409'; end if;
      end if;
      if a = 'poser' then
        if coalesce(o->>'id', '') = '' or coalesce(o->>'type', '') = '' or jsonb_typeof(o->'patch') is distinct from 'object' then raise exception 'lot' using errcode = 'P0400'; end if;
        if f.supprimee is not null and not coalesce((o->>'retablir')::boolean, false) then raise exception 'supprimee' using errcode = 'P0409'; end if;
        insert into bormann.fiches as t (id, type, data, seq) values (o->>'id', o->>'type', o->'patch', n)
          on conflict (id) do update set data = t.data || excluded.data, type = case when t.type = 'purge' then excluded.type else t.type end, seq = n, supprimee = null, modifiee = now();
        insert into bormann.journal (poste, action, type, fiche, champs)
          values (p, case when f.id is null then 'création' else 'modification' end, o->>'type', o->>'id', (select left(string_agg(k, ', '), 200) from jsonb_object_keys(o->'patch') k));
      elsif a = 'effacer' then
        update bormann.fiches set supprimee = now(), seq = n, modifiee = now() where id = o->>'id' and supprimee is null;
        if found then insert into bormann.journal (poste, action, type, fiche) values (p, 'suppression', o->>'type', o->>'id'); end if;
      elsif a = 'purger' then
        update bormann.fiches set data = '{}', type = 'purge', supprimee = now(), seq = n, modifiee = now() where id = o->>'id' and supprimee is not null;
        if found then insert into bormann.journal (poste, action, type, fiche) values (p, 'effacement définitif', o->>'type', o->>'id'); end if;
      elsif a in ('liberer', 'placer') then
        v := null;
        select valeur into v from bormann.places where seance = o->>'seance' and place = o->>'place';
        if a = 'liberer' then
          if v is not null and v is distinct from o->>'avant' then raise exception 'place' using errcode = 'P0409'; end if;
          delete from bormann.places where seance = o->>'seance' and place = o->>'place';
        elsif v is null then
          insert into bormann.places (seance, place, valeur) values (o->>'seance', o->>'place', o->>'valeur');
        elsif v = o->>'avant' then
          update bormann.places set valeur = o->>'valeur' where seance = o->>'seance' and place = o->>'place';
        elsif v is distinct from o->>'valeur' then
          raise exception 'place' using errcode = 'P0409';
        end if;
        if not (o->>'seance') = any (touche) then touche := touche || (o->>'seance'); end if;
      else
        raise exception 'lot' using errcode = 'P0400';
      end if;
    end loop;
    insert into bormann.plans (seance, seq) select s, n from unnest(touche) s on conflict (seance) do update set seq = excluded.seq;
    insert into bormann.journal (poste, action, type, fiche) select p, 'placement', 'seance', s from unnest(touche) s;
  exception
    when sqlstate 'P0409' then return jsonb_build_object('conflit', sqlerrm);
    when sqlstate 'P0403' then return jsonb_build_object('erreur', 'gestion');
    when sqlstate 'P0400' or not_null_violation then return jsonb_build_object('erreur', 'lot_invalide');
  end;
  return jsonb_build_object('ok', true, 'seq', n);
end $$;

-- Émet une facture ou un avoir : numéro sans trou, date du serveur, copie figée des parties, empreinte
-- calculée avec celle de la facture précédente. Le tout dans une seule transaction.
create or replace function public.bormann_emettre(jeton text, facture text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  p text := bormann.poste_de(jeton);
  f bormann.fiches%rowtype; e jsonb; c jsonb; o bormann.fiches%rowtype; s bormann.series%rowtype; j date := (now() at time zone 'Europe/Paris')::date;
  cle text; num text; d jsonb; h text; n bigint;
begin
  if not bormann.a_gestion(jeton) then return jsonb_build_object('erreur', 'gestion'); end if;
  perform pg_advisory_xact_lock(6002);
  select * into f from bormann.fiches where id = facture and type = 'facture' and supprimee is null;
  if f.id is null then return jsonb_build_object('erreur', 'introuvable'); end if;
  if f.data ? 'numero' then return jsonb_build_object('ok', true, 'numero', f.data->>'numero'); end if;
  select data into e from bormann.fiches where id = f.data->>'entite' and type = 'entite' and supprimee is null;
  select data into c from bormann.fiches where id = f.data->>'client' and type = 'client' and supprimee is null;
  if e is null or c is null or jsonb_typeof(f.data->'lignes') is distinct from 'array' or jsonb_array_length(f.data->'lignes') = 0
    or coalesce(e->>'titre', '') = '' or coalesce(e->>'adresse', '') = '' or coalesce(e->>'siren', '') = '' or coalesce(c->>'titre', '') = '' or coalesce(c->>'adresse', '') = '' or coalesce(f.data->>'datePrestation', '') = ''
    then return jsonb_build_object('erreur', 'incomplet'); end if;
  if f.data->>'genre' = 'avoir' then
    select * into o from bormann.fiches where id = f.data->>'origine' and type = 'facture';
    if o.id is null or not o.data ? 'numero' or o.data->>'entite' is distinct from f.data->>'entite' then return jsonb_build_object('erreur', 'origine'); end if;
  end if;
  cle := (f.data->>'entite') || ':' || (case when e->>'mode' = 'Réel' then 'reel' else 'essai' end) || ':' || extract(year from j);
  insert into bormann.series (serie, dernier) values (cle, 0) on conflict do nothing;
  select * into s from bormann.series where serie = cle for update;
  num := (case when e->>'mode' = 'Réel' then '' else 'ESSAI-' end) || coalesce(nullif(e->>'prefixe', ''), 'F') || extract(year from j) || '-' || lpad((s.dernier + 1)::text, 4, '0');
  d := f.data || jsonb_build_object('numero', num, 'emise', to_char(j, 'YYYY-MM-DD'), 'vendeur', e, 'acheteur', c);
  h := encode(extensions.digest(s.empreinte || d::text, 'sha256'), 'hex');
  n := nextval('bormann.numero');
  update bormann.fiches set data = d || jsonb_build_object('empreinte', h, 'precedente', s.empreinte), seq = n, modifiee = now() where id = f.id;
  update bormann.series set dernier = s.dernier + 1, empreinte = h where serie = cle;
  insert into bormann.journal (poste, action, type, fiche, champs) values (p, 'émission', 'facture', f.id, num);
  return jsonb_build_object('ok', true, 'numero', num, 'seq', n);
end $$;

/* ---------- plan dessiné par le client ---------- */
-- Crée le lien d'un événement (l'ancien ne marche plus). jours = 0 : ferme le lien.
create or replace function public.bormann_inviter(jeton text, evenement text, jours int) returns jsonb language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare k text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  perform bormann.poste_de(jeton);
  delete from bormann.invitations i where i.evenement = bormann_inviter.evenement or i.expire < now();
  if coalesce(jours, 0) <= 0 then return jsonb_build_object('ok', true); end if;
  if not exists (select 1 from bormann.fiches f where f.id = bormann_inviter.evenement and f.type = 'evenement' and f.supprimee is null) then return jsonb_build_object('erreur', 'introuvable'); end if;
  insert into bormann.invitations (cle_hash, evenement, expire) values (bormann.empreinte(k), bormann_inviter.evenement, now() + make_interval(days => least(jours, 90)));
  return jsonb_build_object('ok', true, 'cle', k);
end $$;
create or replace function bormann.sans_groupes(plan jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(plan->'objets') = 'array' then plan || jsonb_build_object('objets', coalesce((select jsonb_agg(o - 'groupe' order by i) from jsonb_array_elements(plan->'objets') with ordinality t(o, i)), '[]')) else plan end
$$;
-- Le client ne reçoit que le titre, la date, le nombre de participants et le plan, sans les noms de groupes
create or replace function public.bormann_client_lire(cle text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare f bormann.fiches%rowtype;
begin
  select x.* into f from bormann.fiches x join bormann.invitations i on i.evenement = x.id where i.cle_hash = bormann.empreinte(cle) and i.expire > now() and x.type = 'evenement' and x.supprimee is null;
  if f.id is null then return jsonb_build_object('erreur', 'lien_ferme'); end if;
  return jsonb_build_object('titre', f.data->'titre', 'date', f.data->'date', 'pax', f.data->'pax', 'note', f.data->'noteClient',
    'plan', coalesce(nullif(f.data->'planClient', 'null'), bormann.sans_groupes(nullif(f.data->'plan', 'null'))),
    'lieu', (select l.data from bormann.fiches l where l.id = 'lieu' and l.supprimee is null));
end $$;
-- Le plan proposé est rangé à part : il ne remplace jamais celui du cirque
create or replace function public.bormann_client_ecrire(cle text, plan jsonb, note text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e text;
begin
  select i.evenement into e from bormann.invitations i where i.cle_hash = bormann.empreinte(cle) and i.expire > now();
  if e is null then return jsonb_build_object('erreur', 'lien_ferme'); end if;
  if jsonb_typeof(plan) is distinct from 'object' or length(plan::text) > 200000 then return jsonb_build_object('erreur', 'plan_invalide'); end if;
  perform pg_advisory_xact_lock(6002);
  update bormann.fiches set data = data || jsonb_build_object('planClient', plan, 'noteClient', left(coalesce(note, ''), 1000), 'planClientLe', to_char(now() at time zone 'Europe/Paris', 'YYYY-MM-DD HH24:MI')), seq = nextval('bormann.numero'), modifiee = now()
    where id = e and type = 'evenement' and supprimee is null;
  if not found then return jsonb_build_object('erreur', 'lien_ferme'); end if;
  insert into bormann.journal (poste, action, type, fiche) values ('Client', 'plan proposé', 'evenement', e);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.bormann_journal(jeton text, combien int default 100) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform bormann.poste_de(jeton);
  return coalesce((select jsonb_agg(to_jsonb(j) order by j.id desc) from (select * from bormann.journal order by id desc limit least(combien, 500)) j), '[]');
end $$;

/* ---------- droits : seulement ces fonctions ---------- */
revoke all on all tables in schema bormann from public;
revoke all on all functions in schema bormann from public;
do $$
declare f regprocedure; r text;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname like 'bormann\_%' loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('grant execute on function %s to %I', f, r); end if;
    end loop;
  end loop;
end $$;
notify pgrst, 'reload schema';
