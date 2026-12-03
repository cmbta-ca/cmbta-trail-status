# CMBTA trail status relay

Feeds the trail search on [cmbta.ca/trail-conditions](https://www.cmbta.ca/trail-conditions).

Live relay: https://cmbta-trail-status.netlify.app/api/trail-status (Netlify team: cmbta-admin)

Owned by the Coast Mountain Bike Trail Association. Accounts: GitHub org and Netlify team are both owned by info@cmbta.ca. The full plain-language handover doc (accounts, how to switch this off, other site code) is kept on the CMBTA Google Drive.

## How it works

```
Trailforks widgets  ──>  Netlify function (this repo)  ──>  cmbta.ca Trail conditions page
(public HTML, one         reads names + status,              search box + "Latest reports"
 list per riding area)    returns one JSON list,             and "All trails" tabs
                          cached 15 min
```

1. `netlify/functions/trail-status.mts` fetches the Trailforks "Trails Status List" widget for each riding area, plus the "Trail Reports" widget, and returns JSON at `/api/trail-status`.
2. Netlify caches the result for 15 minutes, so Trailforks is asked at most a few times an hour.
3. `squarespace/trail-search-snippet.html` is the code inside the Trail reports card on the Squarespace page. It reads that JSON and draws the tabs, search and list. If the relay is down it shows the old Trailforks widget instead.

## Making changes

- **Add or remove a riding area:** edit `AREAS` at the top of `netlify/functions/trail-status.mts`. Commit to `main` and Netlify redeploys on its own in about a minute.
- **Change the page look or wording:** edit the code block on the Trail conditions page in Squarespace, then copy the new version into `squarespace/trail-search-snippet.html` so this repo stays the record of what's live.
- **Test before committing:** `npm install` then `npm test`.

## Known limits

- Trailforks lists at most 200 trails per area. All our sub-areas are under that, but the Sechelt parent area is over it, so a few Sechelt trails late in the alphabet that aren't in any sub-area may not appear.
- This reads Trailforks' public widget HTML. If Trailforks changes that markup, the list may go empty; the page then falls back to the Trailforks widget automatically. Fix by updating the parsers and the sample HTML in `test/parse.test.mts`.
