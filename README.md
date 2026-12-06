# Pet Primer — petprimer.online

Dogs and cats who need a foster or a new home, in one place. Rescues, shelters and owners list pets for free; people who can help send an offer, and we pass it to whoever is caring for the pet. Money comes from **contributions** and **boosts** (a rescue or owner pays $5, $9 or $15 to put a pet at the top for 7, 14 or 30 days).

- **Website:** home, Pets Needing Help (dogs and cats, filters, city/state search), a page per pet, How It Works, I Can Help, List a Pet, Support (boosts and contributions), About & Contact.
- **Admin:** `petprimer.online/admin.html` — pets (photos, boost on/off, hide/show, review new listings), offers to help, messages, happy tails, site settings, team.
- **Database & logins:** Supabase (the existing Pet Primer project).
- **Hosting:** GitHub Pages via GitHub Actions. `.github/workflows/deploy.yml` runs `scripts/build-seo.mjs` on every push and every hour, so new pets get their own search-friendly page and sitemap entry.

---

## 1. Switch the database over (once)

In Supabase → **SQL Editor → New query**, paste everything from [`supabase/008_merge_adoption.sql`](supabase/008_merge_adoption.sql) and click **Run**. It:

- creates the new tables (pets, private lister contacts, offers to help, messages, happy tails, settings, team),
- copies every pet already listed on Pet Primer (with photos and private contacts), and adds the 10 starter dogs,
- locks photo uploads to admins.

Until it's run, the website shows the starter dogs. It's safe to run more than once. The old Pet Primer tables are left alone.

## 2. Make yourself an admin

Existing Pet Primer editors (profiles marked `is_admin`) are admins already. To add someone else:

1. Open `petprimer.online/admin.html`, type the email and click **Email me a sign-in link** (works for anyone who has signed in to Pet Primer before; otherwise create them in Supabase → **Authentication → Users**).
2. In **SQL Editor**, run once with that email:

   ```sql
   insert into public.admins (user_id, email, role)
   select id, email, 'owner' from auth.users where email = 'you@example.com';
   ```

After that, add more staff from the admin's **Team** page.

## 3. Before launch: put in real payment details

Admin → **Site Settings** → payment methods: replace the placeholder Venmo, PayPal and Cash App handles with your real ones. Until then the Support page shows placeholders and nobody can pay.

## Day to day

- **New listings** from the List a Pet form arrive **hidden** in Admin → Pets. Check them, add photos, then switch on "Visible on website". Remove anything that asks for money, deposits or shipping.
- **Offers to help** arrive in Admin → Offers to help, with the lister's private contact and an "Email the lister" button.
- **Boosts:** when a payment arrives with a pet's name in the note, open Admin → Pets and click the ⚡ button (7 days) or Edit → Boost (7, 14 or 30 days). Boosted pets show first, on the home page, marked Urgent and Boosted, and drop back automatically when the boost ends.
- **Adopted:** set the pet's status to Adopted. Add a Happy Tail if the adopter shares a photo.
- **Questions** go to petprimer.care@gmail.com (set in Site Settings).

## Good to know

- Old addresses (`/adopt/`, `/adopt/list/`, `/community/`…) redirect to the matching new pages.
- Supabase's free plan pauses after a week with no visits; the hourly rebuild keeps it awake.
- GitHub pauses scheduled runs in a repo with no commits for 60 days. Push any change, or click Actions → Run workflow, to start them again.

## Files

```
scripts/template.html   page template (title, meta, structured data)
scripts/build-seo.mjs   builds every page, redirects, sitemap and robots.txt into _site/
admin.html              staff admin
js/config.js            Supabase connection
js/data.js              data layer + default site settings + starter pets
js/ui.jsx               shared components
js/site.jsx             website pages
js/admin.jsx            admin pages
css/styles.css, js/theme.js   colors, fonts and glass styles
supabase/008_merge_adoption.sql   database setup
```

Preview locally: `node scripts/build-seo.mjs _site && python3 -m http.server 8080 --directory _site`
