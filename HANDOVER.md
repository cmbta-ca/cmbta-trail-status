# CMBTA website: tech handover

Last updated: Dec 3, 2026. Keep a copy on the CMBTA Google Drive and update it when anything below changes.

This is for whoever looks after cmbta.ca next. It covers which accounts we use, the custom code on the site, and the trail search on the Trail conditions page, including how to switch it off.

## 1. Accounts

Every account is owned by **info@cmbta.ca**. Logins live in the CMBTA password manager. Personal accounts are only ever added as members, so removing a person never breaks anything.

| Service | What it does | Owner | Where to manage |
|---|---|---|---|
| Squarespace | The cmbta.ca website | info@cmbta.ca | cmbta.squarespace.com/config |
| Netlify (team: cmbta-admin) | Runs the trail search relay | info@cmbta.ca (Google sign-in) | app.netlify.com/teams/cmbta-admin |
| GitHub (org: [ORG NAME]) | Holds the relay's code | info@cmbta.ca | github.com/[ORG NAME] |
| Trailforks | Trail map, status and reports | CMBTA admins on Trailforks | trailforks.com |
| Hivepass | Memberships and renewals | info@cmbta.ca | join.hivepass.app |

**Two-factor codes:** GitHub requires two-factor for organization owners. Keep the codes in the shared password manager, not on one person's phone. [Note where they are kept.]

**When someone leaves:** remove their personal account from the GitHub org (People) and the Netlify team (Members), and change any shared passwords they knew.

## 2. Custom code on cmbta.ca

Most of the site is hand-built code, not standard Squarespace blocks. Here's where it all lives.

| Where in Squarespace | What's there |
|---|---|
| Pages › (page) › Edit › the large code block | Nearly every page (Home, Donate, Sponsor a trail day, Funders & partners, Our story, Trail conditions and others) is one big code block holding that page's HTML. Edit text by opening the block and changing the HTML. |
| Website › Website Tools › Code Injection › Header | Fonts (Alfa Slab One, Inter) and the site's shared styles. These only affect content inside the class `cmbta`. |
| Website › Website Tools › Code Injection › Footer | The site footer: the "CMBTA" description, link columns, social links and legal line. |
| Website › Website Tools › Custom CSS | Calendar colours, hiding the site header on the Trailhead pages (/volunteers and /directors), and other small fixes. |
| Settings › Developer Tools › URL Mappings | Redirects. For example /corporate-membership goes to /join, and /board-roles and /contact go to /about. |
| Site header (Edit › Edit Site Header) | Logo, menu and the "Become a member · $50" button, which goes to /join. The Instagram and Facebook icons are added by code, not by the header's Social Links setting, which stays OFF. Turning it on shows the icons twice. |

**Join links rule:** every join button on the site goes to /join. Only the /join page links out to Hivepass, which is where people pick a membership type and pay.

## 3. Trail search on the Trail conditions page

### What it is

The Trail reports card on cmbta.ca/trail-conditions has two tabs and a search box:

- **Latest reports:** the 15 most recent Trailforks reports, with comments.
- **All trails:** every bike trail in our riding areas, A to Z, with its status and latest condition.

Typing in the search box narrows either tab. It ignores capitals, spaces and punctuation, so "eldo" finds El Dorado.

### How it works

Browsers won't let cmbta.ca read trailforks.com directly. So a small program (the "relay") runs on Netlify. It fetches the public Trailforks lists for each riding area, combines them, and hands them to our page. Trailforks' own widget instructions allow this.

```
Trailforks  →  relay on Netlify (GitHub: [ORG NAME]/cmbta-trail-status)  →  Trail conditions page
```

- The relay refreshes at most every 15 minutes, so new Trailforks reports show up on our page within about 15 minutes.
- If the relay is down or slow, the page automatically shows the plain Trailforks widget instead, so the page never goes blank.
- It costs nothing at our traffic level (Netlify free plan).

### Riding areas included

Sprockids, Gibsons, B&K, Roberts Creek, Coast Gravity Park, Connor Park, Kinnikinnick Park, Porpoise Bay, West Sechelt, Sechelt and Halfmoon Bay. That's our area, Gibsons to Halfmoon Bay. Pender Harbour, Kleindale, MiddlePoint and Bowen Island are left out. The "Latest reports" tab uses Trailforks' whole Southern Sunshine Coast region, the same as before.

**Dirt bike trails are left out.** Trails owned by the Sunshine Coast dirt bike group don't appear in either tab. Trailforks doesn't show a trail's owning group publicly, so these are listed by hand in `EXCLUDE` at the top of `netlify/functions/trail-status.mts`, using the end of each trail's Trailforks address (for example `103-connector`). When the dirt bike group adds a trail, add it to that list.

The list was built on Dec 3, 2026 by checking the "Local Trail Association" on all 476 bike trails in our areas while signed in to Trailforks as CMBTA: 323 are CMBTA's, 67 belong to the Sunshine Coast Dirt Bikers Association (left out), 1 belongs to SCUMB, and 85 have no association listed (all kept). It's worth re-checking once a year, or whenever the dirt bike group builds something new.

To add or remove an area, edit the `AREAS` list at the top of `netlify/functions/trail-status.mts` on GitHub. Netlify picks up the change in about a minute.

### Known limits

- Trailforks lists at most 200 trails per area. Our sub-areas are all under that. The Sechelt parent area is over it, so a few Sechelt trails late in the alphabet that aren't in any sub-area may not show.
- If Trailforks changes how its widgets are built, the All trails list may stop loading. The page falls back to the Trailforks widget on its own, and someone comfortable with code updates the relay. The repo's README says where.

### How to switch it off (about 2 minutes)

Do this if the search ever misbehaves and nobody's around to fix it.

1. Squarespace › Pages › Trail conditions › Edit.
2. Open the page's code block.
3. Find the section that starts with `<!-- CMBTA trail search`. Delete everything from there to the closing `</script>` of that section.
4. In its place, paste the original Trailforks widget code. It's saved in a comment near the bottom of the same code block, starting with `ORIGINAL TRAILFORKS WIDGET`.
5. Save.

### Checking it's working

- Open cmbta.ca/trail-conditions, click All trails and search for a trail you know.
- The relay's raw data is at [RELAY URL]/api/trail-status. It should show a long list of trails.
- Netlify › cmbta-admin › the project › Logs › Functions shows errors if anything is failing.

## 4. Changes log

| Date | Change | Who |
|---|---|---|
| Dec 3, 2026 | All join buttons point to /join (header button, Donate and Sponsor pages) | ADS |
| Dec 3, 2026 | Full name "Coast Mountain Bike Trail Association" added to the homepage hero label, Our story, Funders & partners, Sponsor a trail day and the site footer | ADS |
| Dec 3, 2026 | Trail search added to the Trail conditions page (relay on Netlify) | ADS |
