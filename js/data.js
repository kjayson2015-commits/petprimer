/* =====================================================================
   Data layer: talks to Supabase when configured, otherwise runs a
   demo store saved in this browser (so the admin can be tried safely).
   ===================================================================== */
(function () {
  const cfg = window.NB_CONFIG || {};
  const configured = !!(cfg.supabaseUrl && cfg.supabaseAnonKey &&
    !String(cfg.supabaseUrl).includes("YOUR_") && !String(cfg.supabaseAnonKey).includes("YOUR_"));
  const sb = configured && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;

  const DEFAULT_SETTINGS = {
    name: "Pet Primer",
    shortName: "Pet Primer",
    logoUrl: "assets/logo.jpg",
    location: "the United States",
    email: "petprimer.care@gmail.com",
    siteUrl: "https://petprimer.online/",
    heroBadge: "Connecting dogs and cats with fosters & families",
    heroTitle: "Some pets just need one person to say yes",
    heroAccent: " — could it be you?",
    heroText: "Every day, rescues, shelters and owners post dogs and cats who need a foster or a new home, fast. We gather them in one place, and when you offer to help, we connect you directly with the people caring for them.",
    stats: ["Free to adopt and list", "Dogs & cats across the US", "Fosters save lives"],
    noticeOn: true,
    noticeText: "Pets here are shared from rescues, shelters and owners. Situations change fast, so always confirm with the contact listed on each pet.",
    fees: [],
    feeIncludes: [],
    privateNotice: "Pet Primer is a connector, not a shelter. We don't house pets or charge adoption fees. We share dogs and cats who need a foster or a home, and introduce people who can help to the rescue or owner caring for them. Each rescue does its own screening, contracts and fees.",
    privatePoints: ["Every pet credits and links to its rescue or owner", "Free for fosters, adopters and rescues", "We mark pets safe as soon as we hear", "Rescues and owners can ask us to edit or remove a post"],
    donationDisclaimer: "Pet Primer is a private, independent project. Contributions are not tax-deductible. They keep the site running, boost urgent pets' posts and help new fosters with supplies.",
    payments: [
      { label: "Venmo", handle: "@your-venmo-handle", note: "Add the pet's name in the memo if it's for a boost" },
      { label: "PayPal", handle: "paypal.me/your-link", note: "Choose 'Friends & Family'" },
      { label: "Cash App", handle: "$your-cashtag", note: "Add the pet's name in the note if it's for a boost" },
    ],
    wishlists: [],
    needs: [
      { title: "Crates and carriers", text: "The first thing every new foster asks for." },
      { title: "Flea & tick prevention", text: "Most shelter pets need it the day they leave." },
      { title: "Leads, collars and litter boxes", text: "So a foster can take a pet home the same day." },
    ],
    sponsorTiers: [
      { amount: 5, label: "Boost a pet for 7 days" },
      { amount: 9, label: "Boost a pet for 14 days" },
      { amount: 15, label: "Boost a pet for 30 days" },
    ],
    boostText: "A boost puts a pet at the top of the list and on the home page, marked Urgent, for 7, 14 or 30 days. Send the amount with the pet's name in the note and we'll switch the boost on within a day.",
    socials: [
      { label: "Instagram", url: "https://www.instagram.com/petprimer.care/" },
      { label: "X", url: "https://x.com/PetPrimer1" },
    ],
    story: [
      "Pet Primer started with a Facebook feed full of dogs and cats who needed homes. Hundreds of people would comment and share, but the rescues and owners kept asking the same question: who can actually take them?",
      "The pets are out there, and so are the people willing to help. They just weren't finding each other in time. Posts get buried within hours, and the details that matter (where the pet is, who to contact, the deadline) get lost in long threads.",
      "So we built one place where those pets stay visible. Every pet links back to the rescue, shelter or owner who posted it. When you say \"I can help,\" we pass your details straight to them, and they take it from there.",
    ],
  };

  /* Starter pets shared from public rescue & shelter posts on Facebook (Nov 2026).
     Each listing credits and links back to the group that posted it. */
  const SAMPLE_DOGS = [
    { slug: "cary", photos: ["assets/pets/cary-1.jpg"], name: "Cary", breed: "Shepherd mix", age_label: "1½ years", age_group: "Young", weight: 55, size: "Large", sex: "Female", status: "Available", energy: "Medium",
      need: "Foster", location: "San Bernardino, CA", shelter_id: "A854130", deadline: "On the euthanasia list",
      source_name: "Philozoia Animal Rescue", source_url: "https://www.facebook.com/philozoia", posted_on: "2026-11-12",
      contact: "Philozoia will pull Cary from Devore Animal Shelter as soon as a foster says yes. Message Philozoia on Facebook and mention Cary (ID A854130).",
      spay_neuter: false, vaccines: false, kids: false, dogs: true, cats: false, house_trained: false, featured: true, urgent: true,
      traits: ["Soft eyes, slow tail wag", "Easy to handle", "Shares a kennel nicely"], coat: "#A8794A", ear: "#4E3524",
      bio: "Cary is a 55-pound shepherd mix, only a year and a half old, and she's on the euthanasia list at Devore Animal Shelter. The rescue describes her as gentle and easy to handle, with a slow, happy tail wag. She even shares her kennel calmly with other dogs.",
      routine: "", ideal_home: "A foster who can give her a quiet place to decompress while the rescue finds her family. She's done well around other dogs at the shelter." },
    { slug: "sally-and-micah", photos: ["assets/pets/sally-and-micah-1.jpg", "assets/pets/sally-and-micah-2.jpg", "assets/pets/sally-and-micah-3.jpg"], name: "Sally & Micah", breed: "Terrier mix mama & her puppy", age_label: "Mom + puppy", age_group: "Puppy", weight: 0, size: "Medium", sex: "Female & male", status: "Available", energy: "Medium",
      need: "Foster", location: "California", shelter_id: "", deadline: "Needs a new foster now",
      source_name: "The Animal Rescue Center of California", source_url: "https://www.facebook.com/thearcofca", posted_on: "2026-11-12",
      contact: "Fill out a foster application with The Animal Rescue Center of California, or message them on Facebook about Sally & Micah.",
      spay_neuter: false, vaccines: true, kids: true, dogs: true, cats: false, house_trained: false, featured: true, urgent: true,
      traits: ["Mama & baby", "Already in rescue care", "Need to stay together"], coat: "#E7D3B5", ear: "#B48A5E",
      bio: "Mama Sally and her little boy Micah are already safe with a rescue, but their foster home can't keep them any longer. They need a new temporary home where they can stay together and keep growing up happy.",
      routine: "", ideal_home: "A calm foster home with room for a mom and her puppy. The rescue answers questions about their needs and how fostering works." },
    { slug: "muneca", photos: ["assets/pets/muneca-1.jpg", "assets/pets/muneca-2.jpg"], name: "Muneca", breed: "Akita & German Shepherd mix", age_label: "About 8 years", age_group: "Senior", weight: 0, size: "Large", sex: "Female", status: "Available", energy: "Medium",
      need: "Short-term foster", location: "Los Angeles, CA", shelter_id: "A1909813", deadline: "Needed until early January",
      source_name: "West LA Shelter Volunteers", source_url: "https://www.facebook.com/westlaanimalshelter", posted_on: "2026-11-12",
      contact: "Message West LA Shelter Volunteers on Facebook about Muneca (#A1909813). Her current fosters will take her back in January.",
      spay_neuter: true, vaccines: true, kids: true, dogs: true, cats: false, house_trained: true, featured: true, urgent: false,
      traits: ["Great with kids", "Doesn't pull on leash", "Fine home alone", "Loves a sunny nap"], coat: "#C9A27A", ear: "#5B4634",
      bio: "Muneca is a sweet senior whose foster family is traveling for the holidays. Her fosters rave about her: friendly, great with kids, loves being petted, and easy on long walks. She's potty trained and stays calm when left home alone, with no barking or separation anxiety.",
      routine: "Long walks (no pulling), lots of pets, and quiet time at home.", ideal_home: "Anyone who can host her for a few weeks until early January. Her fosters will take her back after that if she hasn't been adopted." },
    { slug: "bruno", photos: ["assets/pets/bruno-1.jpg"], name: "Bruno", breed: "Pit Bull mix", age_label: "Adult", age_group: "Adult", weight: 0, size: "Large", sex: "Male", status: "Available", energy: "Medium",
      need: "Foster", location: "Maryland (Prince George's County area)", shelter_id: "", deadline: "Needs a foster immediately or goes to boarding",
      source_name: "Perfectly Paired Pitties (P3)", source_url: "https://www.facebook.com/search/top?q=Perfectly%20Paired%20Pitties%20P3", posted_on: "2026-11-11",
      contact: "Message Perfectly Paired Pitties (P3) on Facebook as soon as possible. They're closed to new dogs until Bruno has a foster, so helping him also frees them to save the next dog on the shelter's urgent list.",
      spay_neuter: false, vaccines: false, kids: false, dogs: false, cats: false, house_trained: false, featured: true, urgent: true,
      traits: ["Loving & loyal", "Big progress so far", "Needs an only-pet home"], coat: "#9A6A4C", ear: "#6E4A35",
      bio: "Bruno has come a long way since joining his rescue. Then his foster family had to move out of the country, and he lost the routine and stability he'd come to rely on. He's struggling with the change. If no one steps in, his only option is boarding, which would undo a lot of his progress. His rescue calls him a loving, loyal guy who is absolutely worth the effort.",
      routine: "Bruno does best with structure: a steady daily routine, calm walks, and time to decompress after big changes.",
      ideal_home: "A single male foster with large-breed experience, no other pets and no children, who can take him right away. Even a few months would help." },
    { slug: "norie-and-nixie", photos: ["assets/pets/norie-and-nixie-1.jpg", "assets/pets/norie-and-nixie-2.jpg"], name: "Norie & Nixie", breed: "French Bulldogs", age_label: "Adults", age_group: "Adult", weight: 0, size: "Small", sex: "Female", status: "Available", energy: "Medium",
      need: "Foster", location: "Phoenix area, AZ", shelter_id: "", deadline: "Fosters needed this week",
      source_name: "Freedom Frenchie Rescue", source_url: "https://www.freedomfrenchierescue.org", posted_on: "2026-11-12",
      contact: "Apply to foster at freedomfrenchierescue.org and mention Norie & Nixie. The rescue covers vet care; fosters provide a home, food, rides to appointments, and photos.",
      spay_neuter: false, vaccines: false, kids: false, dogs: true, cats: false, house_trained: false, featured: false, urgent: true,
      traits: ["Bonded pair", "Came in together", "Frenchie charm"], coat: "#D9CBB8", ear: "#8C7B6A",
      bio: "Norie (black, white and tan, usually seen in a striped sweater) and Nixie (a merle girl with one brown eye and one pale blue eye) came into the shelter together and seem to be bonded. The rescue hopes to keep them together. Bonded pairs are much harder to place, which is why a foster who can take both would make all the difference.",
      routine: "", ideal_home: "A foster home that can take both girls together." },
    { slug: "chiquita-and-churro", photos: ["assets/pets/chiquita-and-churro-1.jpg", "assets/pets/chiquita-and-churro-2.jpg"], name: "Chiquita & Churro", breed: "French Bulldogs", age_label: "Adults", age_group: "Adult", weight: 0, size: "Small", sex: "Female", status: "Available", energy: "Medium",
      need: "Foster", location: "Phoenix area, AZ", shelter_id: "", deadline: "Fosters needed this week",
      source_name: "Freedom Frenchie Rescue", source_url: "https://www.freedomfrenchierescue.org", posted_on: "2026-11-12",
      contact: "Apply to foster at freedomfrenchierescue.org and say whether you can take Chiquita, Churro, or both.",
      spay_neuter: false, vaccines: false, kids: false, dogs: true, cats: false, house_trained: false, featured: false, urgent: true,
      traits: ["Possibly bonded", "Could be fostered apart", "Frenchies"], coat: "#4A403A", ear: "#2B2522",
      bio: "Chiquita is a cream Frenchie with a gray muzzle and big ears who loves riding in the car in her purple shirt. Churro is a fawn girl with a sweet, serious face. They are two of six Frenchies who need foster homes this week, and the rescue is testing how they do apart, so they may be able to go to separate homes.",
      routine: "", ideal_home: "A foster for one or both. The rescue will help match you." },
    { slug: "fonzi", photos: ["assets/pets/fonzi-1.jpg"], name: "Fonzi", breed: "French Bulldog", age_label: "Adult", age_group: "Adult", weight: 0, size: "Small", sex: "Female", status: "Available", energy: "Medium",
      need: "Foster", location: "Phoenix area, AZ", shelter_id: "", deadline: "Fosters needed this week",
      source_name: "Freedom Frenchie Rescue", source_url: "https://www.freedomfrenchierescue.org", posted_on: "2026-11-11",
      contact: "Apply to foster at freedomfrenchierescue.org and mention Fonzi.",
      spay_neuter: false, vaccines: false, kids: false, dogs: false, cats: false, house_trained: false, featured: true, urgent: true,
      traits: ["Black & tan beauty", "Big soulful eyes", "Sweater weather fan"], coat: "#2B2421", ear: "#1C1715",
      bio: "Fonzi is a black-and-tan Frenchie with tan eyebrow spots and huge, soulful eyes, usually seen bundled up in her black hoodie. She's one of six Frenchies Freedom Frenchie Rescue needs to place in foster homes this week. The rescue has received only two foster applications in the last six weeks.",
      routine: "", ideal_home: "A foster in the Phoenix area who can give her a quiet home, food, rides to vet appointments, and photos to help find her family. The rescue covers vet care." },
    { slug: "bijou", photos: ["assets/pets/bijou-1.jpg"], name: "Bijou", breed: "French Bulldog", age_label: "Adult", age_group: "Adult", weight: 0, size: "Small", sex: "Female", status: "Available", energy: "Medium",
      need: "Foster", location: "Phoenix area, AZ", shelter_id: "", deadline: "Fosters needed this week",
      source_name: "Freedom Frenchie Rescue", source_url: "https://www.freedomfrenchierescue.org", posted_on: "2026-11-11",
      contact: "Apply to foster at freedomfrenchierescue.org and mention Bijou.",
      spay_neuter: false, vaccines: false, kids: false, dogs: false, cats: false, house_trained: false, featured: false, urgent: true,
      traits: ["Fawn with a dark mask", "Bright amber eyes", "Looks up at you adoringly"], coat: "#D9A86C", ear: "#8B6A4A",
      bio: "Bijou is a fawn Frenchie with a dark mask and bright amber eyes who sits and gazes straight up at whoever is holding the camera. She's one of six Frenchies Freedom Frenchie Rescue needs to place in foster homes this week.",
      routine: "", ideal_home: "A foster in the Phoenix area. The rescue covers vet care; you provide a home, food, rides to appointments, and photos." },
    { slug: "francis", name: "Francis", breed: "French Bulldog", age_label: "Adult", age_group: "Adult", weight: 0, size: "Small", sex: "Female", status: "Available", energy: "Low",
      need: "Foster", location: "Phoenix area, AZ", shelter_id: "", deadline: "Fosters needed this week",
      source_name: "Freedom Frenchie Rescue", source_url: "https://www.freedomfrenchierescue.org", posted_on: "2026-11-12",
      contact: "Apply to foster at freedomfrenchierescue.org and mention Francis. They'll explain her medical needs before you commit.",
      spay_neuter: false, vaccines: false, kids: false, dogs: false, cats: false, house_trained: false, featured: false, urgent: true,
      traits: ["Special needs", "Needs a patient foster", "Big heart"], coat: "#EDE3D6", ear: "#B9A893",
      bio: "Francis has medical needs, and the rescue says finding a foster for her has felt nearly impossible. The rescue covers her care. She needs a home to recover in, plus someone to drive her to appointments and share updates.",
      routine: "", ideal_home: "A patient foster who can handle vet visits and send photos and videos to help find her family." },
    { slug: "princess", photos: ["assets/pets/princess-1.jpg"], name: "Princess", breed: "Pit Bull mix", age_label: "Young", age_group: "Young", weight: 0, size: "Medium", sex: "Female", status: "Available", energy: "Medium",
      need: "Adopter, foster or rescue", location: "Rockdale County, GA", shelter_id: "AC5364", deadline: "Listed for euthanasia 11/13",
      source_name: "Urgent Shelter Dogs", source_url: "https://www.facebook.com/UrgentShelterDogs", posted_on: "2026-11-12",
      contact: "Contact Rockdale County Animal Control about Princess (#AC5364), or comment on Urgent Shelter Dogs' post to pledge or offer to foster.",
      spay_neuter: false, vaccines: false, kids: false, dogs: false, cats: false, house_trained: false, featured: true, urgent: true,
      traits: ["Loves her stuffed toys", "Gentle", "Left behind"], coat: "#2F2B2A", ear: "#1E1B1A",
      bio: "Princess's sister was adopted, and Princess was left behind at Rockdale County Animal Control. She holds on to her stuffed toys in her kennel. She needs an adopter, a foster, or a rescue to step in, and pledges help a rescue say yes.",
      routine: "", ideal_home: "Anyone in or near Georgia who can adopt or foster, or a rescue that can pull her with pledges." },
  ].map((d, i) => ({ id: "demo-" + d.slug, species: "Dog", photos: [], adoption_fee: "", published: true, sort_order: i, created_at: new Date(Date.UTC(2026, 10, 12, 20) - i * 36e5).toISOString(), ...d }));

  const SAMPLE_TAILS = [];

  const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : "id-" + Math.random().toString(36).slice(2) + Date.now());
  const slugify = (s) => String(s || "pet").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "pet";

  /* ---------- demo store (this browser only) ---------- */
  const KEY = "pp_demo_store_v1";
  let mem = null;
  function demoLoad() {
    if (mem) return mem;
    try { const raw = localStorage.getItem(KEY); if (raw) mem = JSON.parse(raw); } catch (e) {}
    if (!mem) mem = { pets: SAMPLE_DOGS, happy_tails: SAMPLE_TAILS, applications: [], messages: [], settings: {},
      admins: [{ user_id: "demo-admin", email: "demo@admin", role: "owner", created_at: new Date().toISOString() }] };
    return mem;
  }
  function demoSave() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} }
  const sortRows = (t, rows) => {
    const r = [...rows];
    if (t === "pets" || t === "happy_tails") r.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || String(b.created_at).localeCompare(String(a.created_at)));
    else r.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return r;
  };

  const demo = {
    async settings() { return { ...DEFAULT_SETTINGS, ...(demoLoad().settings || {}) }; },
    async saveSettings(data) { demoLoad().settings = data; demoSave(); },
    async publicList(t) { return sortRows(t, demoLoad()[t].filter(r => r.published !== false)); },
    async list(t) { return sortRows(t, demoLoad()[t]); },
    async insert(t, row) { const r = { id: uid(), created_at: new Date().toISOString(), ...row }; demoLoad()[t].push(r); demoSave(); return r; },
    async update(t, id, patch) { const s = demoLoad(); s[t] = s[t].map(r => r.id === id ? { ...r, ...patch, updated_at: new Date().toISOString() } : r); demoSave(); return s[t].find(r => r.id === id); },
    async remove(t, id) { const s = demoLoad(); s[t] = s[t].filter(r => r.id !== id); demoSave(); },
    async submit(t, row) { await demo.insert(t, { status: "New", ...row }); },
    async upload(file) {
      return await new Promise((res, rej) => {
        const img = new Image(); const fr = new FileReader();
        fr.onload = () => { img.onload = () => {
          const max = 900, sc = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement("canvas"); c.width = img.width * sc; c.height = img.height * sc;
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.8)); };
          img.onerror = rej; img.src = fr.result; };
        fr.onerror = rej; fr.readAsDataURL(file);
      });
    },
    async signIn() { return { email: "demo@admin" }; },
    async signInLink() {},
    async signOut() {},
    async currentUser() { return null; },
    async isAdmin() { return true; },
    async resetPassword() {},
    async listAdmins() { return demoLoad().admins; },
    async addAdmin(email, role) { const s = demoLoad(); s.admins.push({ user_id: uid(), email, role: role || "staff", created_at: new Date().toISOString() }); demoSave(); },
    async removeAdmin(id) { const s = demoLoad(); s.admins = s.admins.filter(a => a.user_id !== id); demoSave(); },
    async resetDemo() { mem = null; try { localStorage.removeItem(KEY); } catch (e) {} },
    async submitPet(row, contact) { const r = await demo.insert("pets", { ...row, published: false, featured: false, urgent: false, boosted_until: null }); const st = demoLoad(); (st.pet_contacts = st.pet_contacts || []).push({ pet_id: r.id, ...contact }); demoSave(); },
    async getContact(id) { return ((demoLoad().pet_contacts || []).find(c => c.pet_id === id)) || null; },
    async saveContact(id, contact) { const st = demoLoad(); st.pet_contacts = (st.pet_contacts || []).filter(c => c.pet_id !== id).concat([{ pet_id: id, ...contact }]); demoSave(); },
  };

  /* ---------- Supabase store ---------- */
  const chk = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const live = sb && {
    async settings() { const r = chk(await sb.from("settings").select("data").eq("id", 1).maybeSingle()); return { ...DEFAULT_SETTINGS, ...((r && r.data) || {}) }; },
    async saveSettings(data) { chk(await sb.from("settings").upsert({ id: 1, data, updated_at: new Date().toISOString() })); },
    async publicList(t) {
      let q = sb.from(t).select("*").eq("published", true);
      q = q.order("sort_order", { ascending: true }).order("created_at", { ascending: false });
      const r = await q;
      // Until supabase/008_merge_adoption.sql has been run, show the starter pets instead of an error.
      if (r.error && /does not exist|schema cache|PGRST205|42P01/i.test(`${r.error.code || ""} ${r.error.message || ""}`)) return t === "pets" ? SAMPLE_DOGS : [];
      return chk(r);
    },
    async list(t) {
      let q = sb.from(t).select("*");
      if (t === "pets" || t === "happy_tails") q = q.order("sort_order", { ascending: true });
      return chk(await q.order("created_at", { ascending: false }));
    },
    async insert(t, row) { return chk(await sb.from(t).insert(row).select().single()); },
    async update(t, id, patch) {
      if (t === "pets") patch = { ...patch, updated_at: new Date().toISOString() };
      return chk(await sb.from(t).update(patch).eq("id", id).select().single());
    },
    async remove(t, id) { chk(await sb.from(t).delete().eq("id", id)); },
    async submit(t, row) { chk(await sb.from(t).insert({ status: "New", ...row })); },
    async upload(file) {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${new Date().getFullYear()}/${uid()}.${ext}`;
      chk(await sb.storage.from("photos").upload(path, file, { cacheControl: "31536000", upsert: false }));
      return sb.storage.from("photos").getPublicUrl(path).data.publicUrl;
    },
    async signIn(email, password) { const r = chk(await sb.auth.signInWithPassword({ email, password })); return r.user; },
    async signInLink(email) { chk(await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: window.location.href.split("#")[0] } })); },
    async signOut() { await sb.auth.signOut(); },
    async currentUser() { const r = await sb.auth.getSession(); return r.data && r.data.session ? r.data.session.user : null; },
    async isAdmin() { return !!chk(await sb.rpc("is_admin")); },
    async resetPassword(email) { chk(await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.href.split("#")[0] })); },
    async listAdmins() { return chk(await sb.from("admins").select("*").order("created_at")); },
    async addAdmin(email, role) { chk(await sb.rpc("add_admin", { p_email: email, p_role: role || "staff" })); },
    async removeAdmin(id) { chk(await sb.rpc("remove_admin", { p_user_id: id })); },
    async resetDemo() {},
    // The public List a Pet form: goes in hidden, through a database function, so visitors never need to read the table.
    async submitPet(row, contact) { chk(await sb.rpc("submit_pet", { p: row, p_contact: contact.contact || "", p_phone: contact.phone || "" })); },
    // Listers' private contact details (admins only).
    async getContact(id) { return chk(await sb.from("pet_contacts").select("*").eq("pet_id", id).maybeSingle()); },
    async saveContact(id, contact) { chk(await sb.from("pet_contacts").upsert({ pet_id: id, contact: contact.contact || "", phone: contact.phone || "", updated_at: new Date().toISOString() })); },
  };

  const isBoosted = (d) => !!(d && d.boosted_until && new Date(d.boosted_until) > new Date());
  // Active boosts first, then the admin's order, then newest.
  const sortPets = (rows) => [...rows].sort((a, b) => (isBoosted(b) - isBoosted(a)) || ((a.sort_order || 0) - (b.sort_order || 0)) || String(b.created_at).localeCompare(String(a.created_at)));
  window.NB = { isBoosted, sortPets, SAMPLE_DOGS, configured, mode: configured ? "live" : "demo", api: configured ? live : demo, DEFAULT_SETTINGS, slugify, uid, supabase: sb };
})();
