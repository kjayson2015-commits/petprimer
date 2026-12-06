-- =====================================================================
-- Pet Primer: adoption & contributions site (merged with New Beginnings)
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- Safe to run again. Old Pet Primer tables (notes, community, adopt_listings)
-- are left untouched; the new site simply stops using them.
-- =====================================================================

-- ---------- Team ----------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  role       text not null default 'staff' check (role in ('owner','staff')),
  created_at timestamptz not null default now()
);

-- An admin is anyone on the Team list, or an existing Pet Primer editor (profiles.is_admin).
create or replace function public.is_admin()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare ok boolean;
begin
  if exists (select 1 from public.admins where user_id = auth.uid()) then return true; end if;
  if to_regclass('public.profiles') is not null then
    execute 'select coalesce((select is_admin from public.profiles where id = $1), false)' into ok using auth.uid();
    return coalesce(ok, false);
  end if;
  return false;
end $$;

create or replace function public.add_admin(p_email text, p_role text default 'staff')
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Only admins can add admins'; end if;
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then raise exception 'No user with that email. Create the user first in Supabase → Authentication → Users.'; end if;
  insert into public.admins(user_id, email, role) values (uid, lower(p_email), coalesce(p_role,'staff'))
  on conflict (user_id) do update set role = excluded.role;
end; $$;

create or replace function public.remove_admin(p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can remove admins'; end if;
  if p_user_id = auth.uid() then raise exception 'You cannot remove yourself'; end if;
  delete from public.admins where user_id = p_user_id;
end; $$;

-- ---------- Pets (dogs and cats) ----------
create table if not exists public.pets (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique not null,
  species       text not null default 'Dog' check (species in ('Dog','Cat')),
  name          text not null check (char_length(name) between 1 and 60),
  breed         text default '',
  age_label     text default '',
  age_group     text default 'Adult' check (age_group in ('Puppy','Young','Adult','Senior')),
  weight        int  default 0,
  size          text default 'Medium' check (size in ('Small','Medium','Large')),
  sex           text default 'Unknown',
  status        text default 'Available' check (status in ('Available','Pending','Adopted')),
  energy        text default 'Medium',
  spay_neuter   boolean default false,
  vaccines      boolean default false,
  kids          boolean default false,
  dogs          boolean default false,
  cats          boolean default false,
  house_trained boolean default false,
  featured      boolean default false,
  urgent        boolean default false,
  boosted_until timestamptz,
  traits        text[] default '{}',
  bio           text default '',
  routine       text default '',
  ideal_home    text default '',
  photos        text[] default '{}',
  coat          text default '#C98B52',
  ear           text default '#7A4E2D',
  adoption_fee  text default '',
  need          text default 'Foster',
  location      text default '',
  shelter_id    text default '',
  deadline      text default '',
  source_name   text default '',
  source_url    text default '',
  contact       text default '',
  lister_type   text default 'rescue' check (lister_type in ('rescue','owner')),
  posted_on     date,
  published     boolean default true,
  sort_order    int default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists pets_public_idx on public.pets (published, status, sort_order);

-- Listers' private contact details: only admins can read them.
create table if not exists public.pet_contacts (
  pet_id     uuid primary key references public.pets(id) on delete cascade,
  contact    text default '',
  phone      text default '',
  updated_at timestamptz not null default now()
);

-- ---------- Offers to help, messages, happy tails, settings ----------
create table if not exists public.applications (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  dog_id     uuid references public.pets(id) on delete set null,
  dog_name   text default '',
  name       text not null,
  email      text not null,
  phone      text default '',
  status     text not null default 'New' check (status in ('New','Reviewing','Approved','Declined','Withdrawn')),
  data       jsonb not null default '{}',
  notes      text default ''
);

create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name       text not null,
  email      text not null,
  topic      text default '',
  message    text not null,
  status     text not null default 'New' check (status in ('New','Replied','Archived'))
);

create table if not exists public.happy_tails (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  adopter    text default '',
  quote      text default '',
  photo      text default '',
  published  boolean default true,
  sort_order int default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
insert into public.settings(id, data) values (1, '{}') on conflict (id) do nothing;

-- ---------- The public "List a pet" form ----------
-- Goes in hidden (never featured or boosted) for an admin to check, with the
-- lister's contact stored privately. Visitors never get to read either table.
create or replace function public.submit_pet(p jsonb, p_contact text default '', p_phone text default '')
returns void language plpgsql security definer set search_path = public as $$
declare new_id uuid; s text;
begin
  if coalesce(trim(p->>'name'), '') = '' then raise exception 'Please give the pet a name'; end if;
  if char_length(coalesce(p->>'bio', '')) > 3000 or char_length(coalesce(p_contact, '')) > 200 then raise exception 'That listing is too long'; end if;
  s := lower(regexp_replace(left(p->>'name', 40), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(md5(random()::text), 1, 5);
  insert into public.pets (slug, species, name, breed, age_label, sex, size, status, need, location, deadline, bio,
    kids, dogs, cats, house_trained, source_name, source_url, lister_type, contact, posted_on, published, featured, urgent, boosted_until, photos, sort_order)
  values (s,
    case when p->>'species' = 'Cat' then 'Cat' else 'Dog' end,
    left(trim(p->>'name'), 60), left(coalesce(p->>'breed', ''), 80), left(coalesce(p->>'age_label', ''), 40),
    case when p->>'sex' in ('Female','Male','Female & male') then p->>'sex' else 'Unknown' end,
    case when p->>'size' in ('Small','Medium','Large') then p->>'size' else 'Medium' end,
    'Available', left(coalesce(p->>'need', 'Foster'), 40), left(coalesce(p->>'location', ''), 80), left(coalesce(p->>'deadline', ''), 120),
    left(coalesce(p->>'bio', ''), 3000),
    coalesce((p->>'kids')::boolean, false), coalesce((p->>'dogs')::boolean, false), coalesce((p->>'cats')::boolean, false), coalesce((p->>'house_trained')::boolean, false),
    left(coalesce(p->>'source_name', ''), 120), left(coalesce(p->>'source_url', ''), 400),
    case when p->>'lister_type' = 'owner' then 'owner' else 'rescue' end,
    left(coalesce(p->>'contact', ''), 400), current_date, false, false, false, null, '{}', 0)
  returning id into new_id;
  insert into public.pet_contacts (pet_id, contact, phone) values (new_id, left(coalesce(p_contact, ''), 200), left(coalesce(p_phone, ''), 40));
end; $$;
grant execute on function public.submit_pet(jsonb, text, text) to anon, authenticated;

-- ---------- Security rules ----------
alter table public.admins       enable row level security;
alter table public.pets         enable row level security;
alter table public.pet_contacts enable row level security;
alter table public.applications enable row level security;
alter table public.messages     enable row level security;
alter table public.happy_tails  enable row level security;
alter table public.settings     enable row level security;

drop policy if exists "admins read" on public.admins;
create policy "admins read" on public.admins for select using (public.is_admin());

drop policy if exists "public read pets" on public.pets;
drop policy if exists "admin all pets"   on public.pets;
create policy "public read pets" on public.pets for select using (published or public.is_admin());
create policy "admin all pets"   on public.pets for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin all contacts" on public.pet_contacts;
create policy "admin all contacts" on public.pet_contacts for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public apply"   on public.applications;
drop policy if exists "admin all apps" on public.applications;
create policy "public apply"   on public.applications for insert with check (status = 'New' and notes = '');
create policy "admin all apps" on public.applications for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public message"     on public.messages;
drop policy if exists "admin all messages" on public.messages;
create policy "public message"     on public.messages for insert with check (status = 'New');
create policy "admin all messages" on public.messages for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read tails" on public.happy_tails;
drop policy if exists "admin all tails"   on public.happy_tails;
create policy "public read tails" on public.happy_tails for select using (published or public.is_admin());
create policy "admin all tails"   on public.happy_tails for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read settings" on public.settings;
drop policy if exists "admin write settings" on public.settings;
create policy "public read settings" on public.settings for select using (true);
create policy "admin write settings" on public.settings for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Photos: anyone can view, only admins can upload or change ----------
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict (id) do nothing;
drop policy if exists "photos upload own folder" on storage.objects;  -- old member uploads (community board)
drop policy if exists "photos delete own" on storage.objects;
drop policy if exists "public read photos"  on storage.objects;
drop policy if exists "admin upload photos" on storage.objects;
drop policy if exists "admin update photos" on storage.objects;
drop policy if exists "admin delete photos" on storage.objects;
create policy "public read photos"  on storage.objects for select using (bucket_id = 'photos');
create policy "admin upload photos" on storage.objects for insert with check (bucket_id = 'photos' and public.is_admin());
create policy "admin update photos" on storage.objects for update using (bucket_id = 'photos' and public.is_admin());
create policy "admin delete photos" on storage.objects for delete using (bucket_id = 'photos' and public.is_admin());

-- ---------- Bring over the pets already on Pet Primer (Adopt listings) ----------
do $$
begin
  if to_regclass('public.adopt_listings') is not null then
    insert into public.pets (id, slug, species, name, breed, age_label, sex, size, status, need, location, bio, traits, photos,
                             source_name, lister_type, contact, posted_on, published, created_at, updated_at)
    select l.id,
           trim(both '-' from lower(regexp_replace(l.name, '[^a-zA-Z0-9]+', '-', 'g'))) || '-' || substr(l.id::text, 1, 5),
           case when l.pet = 'cats' then 'Cat' else 'Dog' end,
           left(l.name, 60), '', coalesce(l.age, ''),
           case l.sex when 'male' then 'Male' when 'female' then 'Female' else 'Unknown' end,
           case l.size when 'small' then 'Small' when 'large' then 'Large' else 'Medium' end,
           case when l.status = 'adopted' then 'Adopted' else 'Available' end,
           'Adopter',
           l.area || case when l.country = 'UK' then ', UK' else '' end,
           trim(replace(l.about, 'Shared by Pet Primer from a public Facebook rehoming post. Email us and we''ll put you in touch with the owner.', '')),
           case when coalesce(l.good_with, '') <> '' then array['Good with: ' || l.good_with] else '{}'::text[] end,
           case when l.photo_url is not null then array[l.photo_url] else '{}'::text[] end,
           case when l.about like '%public Facebook rehoming post%' then 'Facebook' else '' end,
           l.lister,
           'Send an offer with the "I can help" button and we''ll pass it straight to the ' || case when l.lister = 'rescue' then 'rescue.' else 'owner.' end,
           l.created_at::date, true, l.created_at, l.updated_at
    from public.adopt_listings l
    where l.removed = false
    on conflict do nothing;

    insert into public.pet_contacts (pet_id, contact)
    select c.listing_id, c.contact from public.adopt_contacts c
    join public.pets p on p.id = c.listing_id
    on conflict (pet_id) do nothing;
  end if;
end $$;

-- ---------- Starter pets from New Beginnings (shared from rescue posts, Nov 2026) ----------
insert into public.pets (slug, species, name, breed, age_label, age_group, weight, size, sex, status, energy, need, location, shelter_id, deadline, source_name, source_url, contact, posted_on, spay_neuter, vaccines, kids, dogs, cats, house_trained, featured, urgent, traits, coat, ear, bio, routine, ideal_home, photos, published, sort_order, lister_type) values
('cary', 'Dog', 'Cary', 'Shepherd mix', '1½ years', 'Young', 55, 'Large', 'Female', 'Available', 'Medium', 'Foster', 'San Bernardino, CA', 'A854130', 'On the euthanasia list', 'Philozoia Animal Rescue', 'https://www.facebook.com/philozoia', 'Philozoia will pull Cary from Devore Animal Shelter as soon as a foster says yes. Message Philozoia on Facebook and mention Cary (ID A854130).', '2026-11-12'::date, false, false, false, true, false, false, true, true, array['Soft eyes, slow tail wag', 'Easy to handle', 'Shares a kennel nicely']::text[], '#A8794A', '#4E3524', 'Cary is a 55-pound shepherd mix, only a year and a half old, and she''s on the euthanasia list at Devore Animal Shelter. The rescue describes her as gentle and easy to handle, with a slow, happy tail wag. She even shares her kennel calmly with other dogs.', '', 'A foster who can give her a quiet place to decompress while the rescue finds her family. She''s done well around other dogs at the shelter.', array['assets/pets/cary-1.jpg']::text[], true, 0, 'rescue'),
('sally-and-micah', 'Dog', 'Sally & Micah', 'Terrier mix mama & her puppy', 'Mom + puppy', 'Puppy', 0, 'Medium', 'Female & male', 'Available', 'Medium', 'Foster', 'California', '', 'Needs a new foster now', 'The Animal Rescue Center of California', 'https://www.facebook.com/thearcofca', 'Fill out a foster application with The Animal Rescue Center of California, or message them on Facebook about Sally & Micah.', '2026-11-12'::date, false, true, true, true, false, false, true, true, array['Mama & baby', 'Already in rescue care', 'Need to stay together']::text[], '#E7D3B5', '#B48A5E', 'Mama Sally and her little boy Micah are already safe with a rescue, but their foster home can''t keep them any longer. They need a new temporary home where they can stay together and keep growing up happy.', '', 'A calm foster home with room for a mom and her puppy. The rescue answers questions about their needs and how fostering works.', array['assets/pets/sally-and-micah-1.jpg', 'assets/pets/sally-and-micah-2.jpg', 'assets/pets/sally-and-micah-3.jpg']::text[], true, 1, 'rescue'),
('muneca', 'Dog', 'Muneca', 'Akita & German Shepherd mix', 'About 8 years', 'Senior', 0, 'Large', 'Female', 'Available', 'Medium', 'Short-term foster', 'Los Angeles, CA', 'A1909813', 'Needed until early January', 'West LA Shelter Volunteers', 'https://www.facebook.com/westlaanimalshelter', 'Message West LA Shelter Volunteers on Facebook about Muneca (#A1909813). Her current fosters will take her back in January.', '2026-11-12'::date, true, true, true, true, false, true, true, false, array['Great with kids', 'Doesn''t pull on leash', 'Fine home alone', 'Loves a sunny nap']::text[], '#C9A27A', '#5B4634', 'Muneca is a sweet senior whose foster family is traveling for the holidays. Her fosters rave about her: friendly, great with kids, loves being petted, and easy on long walks. She''s potty trained and stays calm when left home alone, with no barking or separation anxiety.', 'Long walks (no pulling), lots of pets, and quiet time at home.', 'Anyone who can host her for a few weeks until early January. Her fosters will take her back after that if she hasn''t been adopted.', array['assets/pets/muneca-1.jpg', 'assets/pets/muneca-2.jpg']::text[], true, 2, 'rescue'),
('bruno', 'Dog', 'Bruno', 'Pit Bull mix', 'Adult', 'Adult', 0, 'Large', 'Male', 'Available', 'Medium', 'Foster', 'Maryland (Prince George''s County area)', '', 'Needs a foster immediately or goes to boarding', 'Perfectly Paired Pitties (P3)', 'https://www.facebook.com/search/top?q=Perfectly%20Paired%20Pitties%20P3', 'Message Perfectly Paired Pitties (P3) on Facebook as soon as possible. They''re closed to new dogs until Bruno has a foster, so helping him also frees them to save the next dog on the shelter''s urgent list.', '2026-11-11'::date, false, false, false, false, false, false, true, true, array['Loving & loyal', 'Big progress so far', 'Needs an only-pet home']::text[], '#9A6A4C', '#6E4A35', 'Bruno has come a long way since joining his rescue. Then his foster family had to move out of the country, and he lost the routine and stability he''d come to rely on. He''s struggling with the change. If no one steps in, his only option is boarding, which would undo a lot of his progress. His rescue calls him a loving, loyal guy who is absolutely worth the effort.', 'Bruno does best with structure: a steady daily routine, calm walks, and time to decompress after big changes.', 'A single male foster with large-breed experience, no other pets and no children, who can take him right away. Even a few months would help.', array['assets/pets/bruno-1.jpg']::text[], true, 3, 'rescue'),
('norie-and-nixie', 'Dog', 'Norie & Nixie', 'French Bulldogs', 'Adults', 'Adult', 0, 'Small', 'Female', 'Available', 'Medium', 'Foster', 'Phoenix area, AZ', '', 'Fosters needed this week', 'Freedom Frenchie Rescue', 'https://www.freedomfrenchierescue.org', 'Apply to foster at freedomfrenchierescue.org and mention Norie & Nixie. The rescue covers vet care; fosters provide a home, food, rides to appointments, and photos.', '2026-11-12'::date, false, false, false, true, false, false, false, true, array['Bonded pair', 'Came in together', 'Frenchie charm']::text[], '#D9CBB8', '#8C7B6A', 'Norie (black, white and tan, usually seen in a striped sweater) and Nixie (a merle girl with one brown eye and one pale blue eye) came into the shelter together and seem to be bonded. The rescue hopes to keep them together. Bonded pairs are much harder to place, which is why a foster who can take both would make all the difference.', '', 'A foster home that can take both girls together.', array['assets/pets/norie-and-nixie-1.jpg', 'assets/pets/norie-and-nixie-2.jpg']::text[], true, 4, 'rescue'),
('chiquita-and-churro', 'Dog', 'Chiquita & Churro', 'French Bulldogs', 'Adults', 'Adult', 0, 'Small', 'Female', 'Available', 'Medium', 'Foster', 'Phoenix area, AZ', '', 'Fosters needed this week', 'Freedom Frenchie Rescue', 'https://www.freedomfrenchierescue.org', 'Apply to foster at freedomfrenchierescue.org and say whether you can take Chiquita, Churro, or both.', '2026-11-12'::date, false, false, false, true, false, false, false, true, array['Possibly bonded', 'Could be fostered apart', 'Frenchies']::text[], '#4A403A', '#2B2522', 'Chiquita is a cream Frenchie with a gray muzzle and big ears who loves riding in the car in her purple shirt. Churro is a fawn girl with a sweet, serious face. They are two of six Frenchies who need foster homes this week, and the rescue is testing how they do apart, so they may be able to go to separate homes.', '', 'A foster for one or both. The rescue will help match you.', array['assets/pets/chiquita-and-churro-1.jpg', 'assets/pets/chiquita-and-churro-2.jpg']::text[], true, 5, 'rescue'),
('fonzi', 'Dog', 'Fonzi', 'French Bulldog', 'Adult', 'Adult', 0, 'Small', 'Female', 'Available', 'Medium', 'Foster', 'Phoenix area, AZ', '', 'Fosters needed this week', 'Freedom Frenchie Rescue', 'https://www.freedomfrenchierescue.org', 'Apply to foster at freedomfrenchierescue.org and mention Fonzi.', '2026-11-11'::date, false, false, false, false, false, false, true, true, array['Black & tan beauty', 'Big soulful eyes', 'Sweater weather fan']::text[], '#2B2421', '#1C1715', 'Fonzi is a black-and-tan Frenchie with tan eyebrow spots and huge, soulful eyes, usually seen bundled up in her black hoodie. She''s one of six Frenchies Freedom Frenchie Rescue needs to place in foster homes this week. The rescue has received only two foster applications in the last six weeks.', '', 'A foster in the Phoenix area who can give her a quiet home, food, rides to vet appointments, and photos to help find her family. The rescue covers vet care.', array['assets/pets/fonzi-1.jpg']::text[], true, 6, 'rescue'),
('bijou', 'Dog', 'Bijou', 'French Bulldog', 'Adult', 'Adult', 0, 'Small', 'Female', 'Available', 'Medium', 'Foster', 'Phoenix area, AZ', '', 'Fosters needed this week', 'Freedom Frenchie Rescue', 'https://www.freedomfrenchierescue.org', 'Apply to foster at freedomfrenchierescue.org and mention Bijou.', '2026-11-11'::date, false, false, false, false, false, false, false, true, array['Fawn with a dark mask', 'Bright amber eyes', 'Looks up at you adoringly']::text[], '#D9A86C', '#8B6A4A', 'Bijou is a fawn Frenchie with a dark mask and bright amber eyes who sits and gazes straight up at whoever is holding the camera. She''s one of six Frenchies Freedom Frenchie Rescue needs to place in foster homes this week.', '', 'A foster in the Phoenix area. The rescue covers vet care; you provide a home, food, rides to appointments, and photos.', array['assets/pets/bijou-1.jpg']::text[], true, 7, 'rescue'),
('francis', 'Dog', 'Francis', 'French Bulldog', 'Adult', 'Adult', 0, 'Small', 'Female', 'Available', 'Low', 'Foster', 'Phoenix area, AZ', '', 'Fosters needed this week', 'Freedom Frenchie Rescue', 'https://www.freedomfrenchierescue.org', 'Apply to foster at freedomfrenchierescue.org and mention Francis. They''ll explain her medical needs before you commit.', '2026-11-12'::date, false, false, false, false, false, false, false, true, array['Special needs', 'Needs a patient foster', 'Big heart']::text[], '#EDE3D6', '#B9A893', 'Francis has medical needs, and the rescue says finding a foster for her has felt nearly impossible. The rescue covers her care. She needs a home to recover in, plus someone to drive her to appointments and share updates.', '', 'A patient foster who can handle vet visits and send photos and videos to help find her family.', array[]::text[], true, 8, 'rescue'),
('princess', 'Dog', 'Princess', 'Pit Bull mix', 'Young', 'Young', 0, 'Medium', 'Female', 'Available', 'Medium', 'Adopter, foster or rescue', 'Rockdale County, GA', 'AC5364', 'Listed for euthanasia 11/13', 'Urgent Shelter Dogs', 'https://www.facebook.com/UrgentShelterDogs', 'Contact Rockdale County Animal Control about Princess (#AC5364), or comment on Urgent Shelter Dogs'' post to pledge or offer to foster.', '2026-11-12'::date, false, false, false, false, false, false, true, true, array['Loves her stuffed toys', 'Gentle', 'Left behind']::text[], '#2F2B2A', '#1E1B1A', 'Princess''s sister was adopted, and Princess was left behind at Rockdale County Animal Control. She holds on to her stuffed toys in her kennel. She needs an adopter, a foster, or a rescue to step in, and pledges help a rescue say yes.', '', 'Anyone in or near Georgia who can adopt or foster, or a rescue that can pull her with pledges.', array['assets/pets/princess-1.jpg']::text[], true, 9, 'rescue')
on conflict (slug) do nothing;

-- =====================================================================
-- FIRST ADMIN: existing Pet Primer editors are already admins. To add
-- yourself, sign in once at petprimer.online/admin.html with "Email me a
-- sign-in link" (or create the user in Authentication → Users), then run:
--
--   insert into public.admins (user_id, email, role)
--   select id, email, 'owner' from auth.users where email = 'you@example.com';
-- =====================================================================
select (select count(*) from public.pets) as pets, (select count(*) from public.pet_contacts) as private_contacts;
