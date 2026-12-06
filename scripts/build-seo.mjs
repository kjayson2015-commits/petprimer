// Builds the public site into a folder (default: _site) with a real, crawlable
// HTML page for every section and every pet, plus sitemap.xml and robots.txt.
// Pets and settings come from Supabase when js/config.js is filled in,
// otherwise from the starter data in js/data.js.
// Usage: node scripts/build-seo.mjs [outDir]
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.resolve(ROOT, process.argv[2] || "_site");

function loadBrowserScript(file, ctx) { vm.runInNewContext(fs.readFileSync(path.join(ROOT, file), "utf8"), ctx); }
const ctx = { window: {}, console };
loadBrowserScript("js/config.js", ctx);
loadBrowserScript("js/data.js", ctx);
const NB = ctx.window.NB;
const cfg = ctx.window.NB_CONFIG || {};

let settings = { ...NB.DEFAULT_SETTINGS };
let dogs = NB.SAMPLE_DOGS;
if (NB.configured) {
  const h = { apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${cfg.supabaseAnonKey}` };
  try {
    const [d, st] = await Promise.all([
      fetch(`${cfg.supabaseUrl}/rest/v1/pets?select=*&published=eq.true&order=sort_order.asc,created_at.desc`, { headers: h }).then(r => { if (!r.ok) throw new Error("pets " + r.status); return r.json(); }),
      fetch(`${cfg.supabaseUrl}/rest/v1/settings?select=data&id=eq.1`, { headers: h }).then(r => r.ok ? r.json() : []),
    ]);
    dogs = NB.sortPets(d.length ? d : dogs);
    if (st[0] && st[0].data) settings = { ...settings, ...st[0].data };
    console.log(`Loaded ${d.length} pets from Supabase`);
  } catch (e) { console.warn("Supabase fetch failed, using starter data:", e.message); }
}

const SITE = (settings.siteUrl || "https://example.org/").replace(/\/?$/, "/");
const BASE = new URL(SITE).pathname;
const NAME = settings.name;
const abs = (p) => new URL(p, SITE).href;
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ld = (obj) => `<script type="application/ld+json" id="ld-page">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;
const crumbs = (items) => ({ "@type": "BreadcrumbList", itemListElement: items.map(([n, p], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: abs(p) })) });
const open = dogs.filter(d => d.status === "Available");
const an = (w) => (/^[aeiou]/i.test(w) ? "an" : "a");
const kind = (d) => (d.species === "Cat" ? "cat" : "dog");
const dogSummary = (d) => `${d.name} is ${an(d.age_label || d.breed || kind(d))} ${d.age_label ? d.age_label.toLowerCase() + " " : ""}${d.breed || kind(d)} in ${d.location || "the US"} who needs ${an(d.need || "foster")} ${(d.need || "foster").toLowerCase()}. ${d.deadline ? d.deadline + ". " : ""}See how you can help.`;

const SITE_LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": abs("#org"), name: NAME, url: SITE, logo: abs("assets/logo.jpg"), email: settings.email,
      description: "We connect dogs and cats who need a foster or home with people who can help, and link every pet back to the rescue, shelter or owner caring for them.",
      sameAs: (settings.socials || []).map(s => s.url).filter(u => u && !/^https:\/\/www\.(instagram|facebook|tiktok)\.com\/?$/.test(u)) },
    { "@type": "WebSite", "@id": abs("#website"), name: NAME, url: SITE, publisher: { "@id": abs("#org") }, inLanguage: "en-US" },
  ],
};

const FAQ = [
  ["How does fostering a dog or cat work?", "You give a pet a temporary home while the rescue looks for an adopter. The rescue usually covers food, vet care and supplies, and stays in touch the whole time. You provide a safe space, a routine, and photos or updates so the pet gets noticed."],
  ["Does it cost anything to use Pet Primer?", "No. It's free for fosters, adopters, owners and rescues. If you adopt from a rescue, it may charge its own adoption fee, which goes toward the pet's care. Owners rehoming a pet here can't ask for money."],
  ["How long would I foster a pet?", "It depends on the pet and the rescue. Some need a short-term foster for a couple of weeks; others stay until they're adopted. Tell us what works for you when you offer to help."],
  ["Can I foster if I rent or have other pets?", "Often, yes. Many rescues work with renters (with landlord approval) and homes with pets. Mention it in your offer so we can match you with pets who fit your home."],
  ["Who decides if I can foster or adopt?", "The rescue, shelter or owner caring for the pet. We pass your details along; they handle screening, meet-and-greets and paperwork."],
  ["How do I list a pet?", "Use the List a Pet form. It's free for rescues and for owners rehoming their own pet. We'll share the pet with full credit and send every offer of help straight to you."],
  ["What is a boost?", "A boost puts a pet at the top of the list and on the home page, marked Urgent, for 7, 14 or 30 days ($5, $9 or $15). It's optional: every listing is free. See the Support page to boost a pet."],
];

const dogLi = (d) => `<li><a href="pets/${esc(d.slug)}/"><strong>${esc(d.name)}</strong></a> — ${d.species === "Cat" ? "Cat" : "Dog"}${d.breed ? `, ${esc(d.breed)}` : ""}${d.location ? `, ${esc(d.location)}` : ""}. Needs: ${esc(d.need || "Foster")}.${d.deadline ? ` <em>${esc(d.deadline)}</em>` : ""}</li>`;

const pages = [
  { path: "", title: `${NAME} | Adopt or Foster Dogs and Cats Who Need a Home`,
    desc: "Find dogs and cats who need a foster or forever home across the US. Free to use: we connect fosters and adopters directly with the rescues, shelters and owners caring for each pet.",
    body: `<h1>${esc(settings.heroTitle)}${esc(settings.heroAccent)}</h1><p>${esc(settings.heroText)}</p>
<h2>Pets who need a home this week</h2><ul>${open.filter(d => NB.isBoosted(d) || d.urgent || d.featured).slice(0, 8).map(dogLi).join("")}</ul>
<p><a href="pets/">See all pets needing help</a> · <a href="help/">Offer to foster or adopt</a> · <a href="list-a-pet/">List a pet</a></p>
<h2>How it works</h2><ol><li>Browse dogs and cats who need help, shared from rescues, shelters and owners.</li><li>Tell us you can foster, adopt, transport or pledge.</li><li>We connect you with the rescue or owner caring for that pet.</li></ol>` },
  { path: "pets/", title: `Dogs and Cats Needing a Foster or Home Right Now | ${NAME}`,
    desc: `Browse ${open.length} dogs and cats who need a foster, adopter or rescue. Search by city or state and offer to help in two minutes.`,
    ld: { "@context": "https://schema.org", "@type": "CollectionPage", name: "Pets needing a foster or home", url: abs("pets/"), breadcrumb: crumbs([["Home", ""], ["Pets needing help", "pets/"]]),
      mainEntity: { "@type": "ItemList", numberOfItems: open.length, itemListElement: open.map((d, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`pets/${d.slug}/`), name: d.name })) } },
    body: `<h1>Dogs and cats who need a foster or home</h1><p>Shared from rescues, shelters and owners across the US. Every pet links back to the people caring for them.</p><ul>${open.map(dogLi).join("")}</ul>` },
  { path: "how-it-works/", title: `How Fostering and Adopting Works | ${NAME}`,
    desc: "How fostering or adopting a dog or cat works, what it costs, how long it lasts, and how we connect you with the rescue or owner caring for a pet who needs you.",
    ld: { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    body: `<h1>How we connect pets with fosters and families</h1><p>${esc(settings.privateNotice)}</p><h2>Questions people ask</h2>${FAQ.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}` },
  { path: "help/", title: `Offer to Foster or Adopt a Dog or Cat | ${NAME}`,
    desc: "Tell us how you can help (foster, short-term foster, adopt, transport or pledge) and we'll introduce you to the rescue or owner caring for the pet.",
    body: `<h1>Offer to foster, adopt or help a pet</h1><p>Takes about two minutes. We'll introduce you to the rescue or owner caring for the pet.</p>` },
  { path: "list-a-pet/", title: `List a Dog or Cat for Adoption or Foster, Free | ${NAME}`,
    desc: "Rescues, shelters and owners: list a dog or cat who needs a foster or a new home. Free, credited to you, and every offer of help comes straight to you.",
    body: `<h1>List a dog or cat who needs a home</h1><p>Free for rescues, shelters and owners rehoming their own pet. We credit you, and every offer of help comes straight to you.</p>` },
  { path: "support/", title: `Support Pet Primer: Contributions and Boosts | ${NAME}`,
    desc: "Chip in to keep Pet Primer free, help new fosters with supplies, or boost an urgent dog or cat to the top of the list.",
    body: `<h1>Help more pets get seen in time</h1><p>${esc(settings.boostText)}</p><p>${esc(settings.donationDisclaimer)}</p>` },
  { path: "about/", title: `About & Contact | ${NAME}`,
    desc: "Why we built Pet Primer: one place where dogs and cats who need homes stay visible, and every offer of help reaches the right rescue or owner.",
    body: `<h1>Why Pet Primer exists</h1>${(settings.story || []).map(p => `<p>${esc(p)}</p>`).join("")}<p>Email: ${esc(settings.email)}</p>` },
  ...dogs.map(d => ({
    path: `pets/${d.slug}/`,
    title: `${d.name}${d.need ? ` Needs a ${d.need.split(",")[0]}` : ""}${d.location ? ` in ${d.location}` : ""} | ${NAME}`,
    desc: dogSummary(d).slice(0, 300),
    image: (d.photos || [])[0] ? abs(d.photos[0]) : undefined, imageAlt: (d.photos || [])[0] ? `${d.name}, ${d.breed || kind(d)}` : "",
    ld: { "@context": "https://schema.org", "@type": "WebPage", name: `${d.name} — ${d.breed || kind(d)}`, url: abs(`pets/${d.slug}/`), description: dogSummary(d),
      breadcrumb: crumbs([["Home", ""], ["Pets needing help", "pets/"], [d.name, `pets/${d.slug}/`]]),
      ...(d.posted_on ? { datePublished: d.posted_on } : {}), ...((d.photos || [])[0] ? { primaryImageOfPage: { "@type": "ImageObject", url: abs(d.photos[0]) } } : {}) },
    body: `<nav aria-label="Breadcrumb"><a href="./">Home</a> › <a href="pets/">Pets needing help</a> › ${esc(d.name)}</nav>
<h1>${esc(d.name)}</h1><p>${d.species === "Cat" ? "Cat" : "Dog"}${d.breed ? ` · ${esc(d.breed)}` : ""} · ${esc(d.sex)}${d.age_label ? ` · ${esc(d.age_label)}` : ""}${d.location ? ` · ${esc(d.location)}` : ""}</p>
<p><strong>Needs:</strong> ${esc(d.need || "Foster")}${d.deadline ? ` — ${esc(d.deadline)}` : ""}</p>
<p>${esc(d.bio)}</p>${d.ideal_home ? `<h2>The right home</h2><p>${esc(d.ideal_home)}</p>` : ""}
${d.contact ? `<h2>How to help ${esc(d.name)}</h2><p>${esc(d.contact)}</p>` : ""}
<p><a href="help/?pet=${esc(d.slug)}">I can help ${esc(d.name)}</a>${d.source_url ? ` · <a href="${esc(d.source_url)}" rel="noopener nofollow">Contact ${esc(d.source_name)}</a>` : ""}</p>
${d.source_name ? `<p><small>Shared from a public post by ${esc(d.source_name)}.</small></p>` : ""}` ,
    status: d.status,
  })),
];

const template = fs.readFileSync(path.join(ROOT, "scripts/template.html"), "utf8");
// A version on every local script and stylesheet, so browsers fetch the new files after each deploy.
const VERSION = (process.env.GITHUB_SHA || Date.now().toString(36)).slice(0, 8);
const versioned = (html) => html.replace(/(src|href)="((?:js|css)\/[^"?]+)"/g, `$1="$2?v=${VERSION}"`);
function render(p, { robots = "index, follow, max-image-preview:large" } = {}) {
  const url = abs(p.path);
  return versioned(template)
    .replaceAll("{{BASE}}", esc(BASE))
    .replaceAll("{{TITLE}}", esc(p.title))
    .replaceAll("{{DESC}}", esc(p.desc))
    .replaceAll("{{ROBOTS}}", robots)
    .replaceAll("{{URL}}", esc(url))
    .replaceAll("{{SITE_NAME}}", esc(NAME))
    .replaceAll("{{IMAGE}}", esc(p.image || abs("assets/logo.jpg")))
    .replaceAll("{{IMAGE_ALT}}", esc(p.imageAlt || `${NAME} logo`))
    .replaceAll("{{SITE_LD}}", JSON.stringify(SITE_LD).replace(/</g, "\\u003c"))
    .replaceAll("{{PAGE_LD}}", p.ld ? ld(p.ld) : "")
    .replaceAll("{{BODY}}", p.body);
}

// copy static files
fs.rmSync(OUT, { recursive: true, force: true });
const COPY = ["admin.html", "assets", "css", "js", ".nojekyll", "CNAME", "google219abc21c18bc1ba.html"];
for (const c of COPY) { const src = path.join(ROOT, c); if (fs.existsSync(src)) fs.cpSync(src, path.join(OUT, c), { recursive: true }); }
fs.writeFileSync(path.join(OUT, "admin.html"), versioned(fs.readFileSync(path.join(ROOT, "admin.html"), "utf8")));

for (const p of pages) {
  const dir = path.join(OUT, p.path);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), render(p));
}
// Old Pet Primer addresses (before the merge) send visitors to the matching new page.
const REDIRECTS = { "adopt/": "pets/", "adopt/dogs/": "pets/?type=dogs", "adopt/cats/": "pets/?type=cats", "adopt/list/": "list-a-pet/", "contact/": "about/", "about/": "about/", "community/": "", "emergency/": "", "tools/": "", "faq/": "how-it-works/", "dogs/": "pets/?type=dogs", "cats/": "pets/?type=cats", "privacy/": "about/", "terms/": "about/" };
for (const [from, to] of Object.entries(REDIRECTS)) {
  if (pages.some(p => p.path === from)) continue;
  const dest = abs(to);
  fs.mkdirSync(path.join(OUT, from), { recursive: true });
  fs.writeFileSync(path.join(OUT, from, "index.html"), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Moved | ${esc(NAME)}</title><meta name="robots" content="noindex"><link rel="canonical" href="${esc(dest)}"><meta http-equiv="refresh" content="0; url=${esc(dest)}"></head><body><p>This page has moved to <a href="${esc(dest)}">${esc(dest)}</a>.</p></body></html>`);
}
// 404 page: same app shell (handles dogs added since the last build), not indexed
fs.writeFileSync(path.join(OUT, "404.html"), render({ path: "", title: `Page not found | ${NAME}`, desc: pages[0].desc, body: `<h1>Page not found</h1><p><a href="pets/">See pets who need help</a></p>` }, { robots: "noindex, follow" }));

const today = new Date().toISOString().slice(0, 10);
const urls = pages.map(p => {
  const pri = p.path === "" ? "1.0" : p.path === "pets/" ? "0.9" : p.path.startsWith("pets/") ? (p.status === "Available" ? "0.8" : "0.4") : "0.6";
  const freq = p.path === "" || p.path === "pets/" ? "hourly" : p.path.startsWith("pets/") ? "daily" : "weekly";
  return `  <url><loc>${esc(abs(p.path))}</loc><lastmod>${today}</lastmod><changefreq>${freq}</changefreq><priority>${pri}</priority></url>`;
});
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: ${BASE}admin.html\n\nSitemap: ${abs("sitemap.xml")}\n`);
console.log(`Built ${pages.length} pages into ${path.relative(ROOT, OUT) || "."} for ${SITE}`);
