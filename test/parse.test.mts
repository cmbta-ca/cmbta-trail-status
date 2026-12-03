// Checks that the relay reads Trailforks widget markup correctly.
// The sample HTML below is copied from the real widgets (Dec 3, 2026).
// Run with: npm test

import assert from "node:assert/strict"
import { parseTrailList, parseReports, buildPayload, EXCLUDE } from "../netlify/functions/trail-status.mts"

const trailsHtml = `<div class="tfw2"><h3>Roberts Creek</h3><ul class="tfw2-counts">
<li><span class="tfw2-dot tfw2-dot--open"></span><b>118</b> Open</li></ul>
<ul class="tfw2-list">
<li><a href="/trails/103-connector/"><span class="tfw2-dot tfw2-dot--open" title="Open"></span><span class="tfw2-name">103 Connector</span><span class="tfw2-age">Wet · Nov 8, 2026</span></a></li>
<li><a href="/trails/1st-step/"><span class="tfw2-dot tfw2-dot--major" title="Warning"></span><span class="tfw2-name">1st Step</span><span class="tfw2-age">Ideal · Jun 2, 2026</span></a></li>
<li><a href="/trails/ankle-biter/"><span class="tfw2-dot tfw2-dot--minor" title="Caution"></span><span class="tfw2-name">Ankle Biter</span><span class="tfw2-age">Apr 30, 2026</span></a></li>
<li><a href="/trails/55-813915/"><span class="tfw2-dot tfw2-dot--open" title="Open"></span><span class="tfw2-name">55+</span></a></li>
<li><a href="/trails/b-amp-k/"><span class="tfw2-dot tfw2-dot--closed" title="Closed"></span><span class="tfw2-name">B&amp;K Logging Rd North</span><span class="tfw2-age">Ideal · 3 days ago</span></a></li>
</ul></div>`

const reportsHtml = `<div class="tfw2"><ul class="tfw2-list">
<li><a href="/report/4953930/" title="Fall conditions..."><span class="tfw2-dot tfw2-dot--open"></span><span class="tfw2-name">El Dorado<small>Open · <span aria-hidden="true" data-icon="" class="dicon_small" title="Ideal"></span> Ideal</small></span><span class="tfw2-age" title="Nov 30 20:52">Nov 30</span></a><p class="tfw2-text">Fall conditions but riding well. All large blowdown cleared from Ripped Nipple to Wilson Creek bridge, including the big hemlock.</p></li>
<li><a href="/report/4953931/"><span class="tfw2-dot tfw2-dot--minor"></span><span class="tfw2-name">Ripped Nipple<small>Caution · <span aria-hidden="true" class="dicon_small"></span> Variable</small></span><span class="tfw2-age">Nov 30</span></a></li>
</ul></div>`

const t = parseTrailList(trailsHtml, "Roberts Creek")
assert.equal(t.length, 5)
assert.deepEqual(t[0], { name: "103 Connector", url: "https://www.trailforks.com/trails/103-connector/", status: "open", condition: "Wet", date: "Nov 8, 2026", area: "Roberts Creek" })
assert.equal(t[1].status, "warning")
assert.equal(t[2].status, "caution")
assert.equal(t[2].condition, "")
assert.equal(t[2].date, "Apr 30, 2026")
assert.equal(t[3].date, "")
assert.equal(t[4].name, "B&K Logging Rd North")
assert.equal(t[4].status, "closed")
assert.equal(t[4].date, "3 days ago")

const r = parseReports(reportsHtml)
assert.equal(r.length, 2)
assert.equal(r[0].name, "El Dorado")
assert.equal(r[0].condition, "Ideal")
assert.equal(r[0].date, "Nov 30")
assert.match(r[0].note, /big hemlock\.$/)
assert.equal(r[1].status, "caution")
assert.equal(r[1].condition, "Variable")
assert.equal(r[1].note, "")

// Whole payload: duplicates merged into the first area, one area failing
// doesn't break the rest.
let calls = 0
const fake = async (path: string) => {
  calls++
  if (path.includes("trailreports")) return reportsHtml
  if (path.includes("rid=510&")) return trailsHtml // Sprockids (first)
  if (path.includes("rid=9668&")) return trailsHtml // Roberts Creek (duplicates)
  if (path.includes("rid=6405&")) throw new Error("down")
  return "<div></div>"
}
const p = await buildPayload(fake)
assert.equal(p.trails.length, 5, "duplicates merged")
assert.ok(p.trails.every((x) => x.area === "Sprockids"), "kept first area")
assert.equal(p.reports.length, 2)
assert.deepEqual(p.failed, ["Halfmoon Bay"])
assert.equal(p.trails[0].name, "1st Step", "sorted A to Z with numbers in order")

// Excluded trails drop out of both lists.
EXCLUDE.push("103-connector")
const reportsWithExcluded = reportsHtml.replace("El Dorado<small>", "103 Connector<small>")
const p2 = await buildPayload(async (path) =>
  path.includes("trailreports") ? reportsWithExcluded : path.includes("rid=510&") ? trailsHtml : "<div></div>",
)
assert.ok(!p2.trails.some((x) => x.name === "103 Connector"), "excluded from All trails")
assert.equal(p2.trails.length, 4)
assert.ok(!p2.reports.some((x) => x.name === "103 Connector"), "excluded from Latest reports")
assert.equal(p2.reports.length, 1)
EXCLUDE.splice(EXCLUDE.indexOf("103-connector"), 1)

console.log("All parser tests passed", { trails: p.trails.length, reports: p.reports.length, calls })
