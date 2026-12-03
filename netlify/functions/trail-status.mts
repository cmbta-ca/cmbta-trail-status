// CMBTA trail status relay
//
// What it does: fetches Trailforks' public trail widgets for each CMBTA riding
// area, reads the trail names and statuses out of them, and returns one JSON
// list that the Trail conditions page on cmbta.ca can search.
//
// Why it exists: browsers block cmbta.ca from reading trailforks.com directly.
// Trailforks' widget docs allow loading widget HTML from a server, so this
// function does that and adds a header that lets cmbta.ca read the result.
//
// Served at: https://<netlify-site>/api/trail-status
// Results are cached by Netlify for 15 minutes, so Trailforks is only asked
// a few times an hour no matter how many people open the page.

import type { Config } from "@netlify/functions"
import { parse } from "node-html-parser"

// ---- Settings you might change -------------------------------------------

// Riding areas, as Trailforks region IDs. Each trail is filed under the FIRST
// area in this list that contains it, so smaller areas come before the bigger
// areas that contain them. Trailforks lists at most 200 trails per area, which
// is why we ask for the sub-areas instead of the whole Sunshine Coast.
// To find an ID: trailforks.com/widgets › Trails Status List › choose a region,
// and read rid=... from the widget code.
export const AREAS: { id: number; name: string }[] = [
  { id: 510, name: "Sprockids" },
  { id: 7514, name: "Gibsons" },
  { id: 10349, name: "B&K" },
  { id: 9668, name: "Roberts Creek" },
  { id: 3318, name: "Coast Gravity Park" },
  { id: 6406, name: "Connor Park" },
  { id: 29832, name: "Kinnikinnick Park" },
  { id: 15380, name: "Porpoise Bay" },
  { id: 1719, name: "West Sechelt" },
  { id: 3317, name: "Sechelt" }, // trails in Sechelt but not in a sub-area above
  { id: 6628, name: "Halfmoon Bay" },
  { id: 6405, name: "Halfmoon Bay" },
]

// Trails to leave out: trails owned by the Sunshine Coast dirt bike group.
// Trailforks doesn't show the owning association in its public widgets, so
// this list is kept by hand. Use the end of the trail's Trailforks address,
// e.g. "103-connector" for trailforks.com/trails/103-connector/.
// Matching trails are dropped from both "All trails" and "Latest reports".
// List checked Dec 3, 2026: every trail in our areas whose Trailforks "Local
// Trail Association" is the Sunshine Coast Dirt Bikers Association (67 trails).
export const EXCLUDE: string[] = [
  "atv-trail-550911", "back-door-541708", "bear-935640", "big-pipe", "billy-goat-719215",
  "boom-down-connector", "boom-down", "bottom-end", "bullseye-534502", "cold-start-loop",
  "combustion", "connector-534511", "cross-cut-785981", "d-i-n-k-link", "donkey-punch-801547",
  "dropin-304995", "dynamite-541712", "electric-avenue-821040", "fat-lip-688754", "fat-lip-drop-out",
  "forbidden-forest-805043", "fuel-line", "get-touit", "green-mile-785978", "hairy-b",
  "hand-grenade-566155", "hand-grenade-lower", "haul-back", "haywire-534507", "hidden-trail-785979",
  "hobie", "horseshoe-551470", "in-touit", "joe-bear-534499", "joe-s-diner-532094",
  "kaboom-940026", "kermit-532064", "kickstarter-546178", "lower-tadpole-532095", "mini-pipe-865957",
  "miss-piggy-532825", "miss-piggy-access", "montezuma-s-revenge-801561", "moto-up-north", "moto-up",
  "moto-x", "no-excuses-865951", "nugget-534503", "oversee", "pandora-534498",
  "pimp-line", "plumer-534504", "premix", "round-1", "second-helping",
  "see-2020", "short-bus-942646", "short-bus-alt-948329", "skidder-534508", "south-elk-534505",
  "spark-plug-550397", "spur-541711", "straw-line-lower", "straw-line-upper", "tnt-534732",
  "trout-lake-rd-bypass", "we-boogie",
]

// The "Latest reports" list uses the whole Southern Sunshine Coast region,
// the same as the Trailforks widget the page used before.
export const REPORTS_REGION = 3013
export const REPORTS_COUNT = 15

const CACHE_SECONDS = 15 * 60
const TRAILFORKS = "https://www.trailforks.com"

// --------------------------------------------------------------------------

const STATUS: Record<string, string> = {
  open: "open",
  minor: "caution",
  major: "warning",
  closed: "closed",
}

export type Trail = {
  name: string
  url: string
  status: string
  condition: string
  date: string
  area: string
}

export type Report = {
  name: string
  url: string
  status: string
  condition: string
  date: string
  note: string
}

// "https://www.trailforks.com/trails/103-connector/" -> "103-connector"
function slugOf(url: string): string {
  const m = url.match(/\/trails\/([^/?#]+)/)
  return m ? m[1].toLowerCase() : ""
}

function statusFrom(dotClass: string | undefined): string {
  const m = (dotClass || "").match(/tfw2-dot--(\w+)/)
  return (m && STATUS[m[1]]) || "unknown"
}

// "Wet · Nov 8, 2026" -> condition "Wet", date "Nov 8, 2026"
// "Apr 30, 2026" -> no condition. "" -> neither.
function splitAge(age: string): { condition: string; date: string } {
  const parts = age.split("·").map((s) => s.trim()).filter(Boolean)
  if (parts.length >= 2) return { condition: parts[0], date: parts.slice(1).join(" · ") }
  if (parts.length === 1) {
    const looksLikeDate = /\d|ago|today|yesterday/i.test(parts[0])
    return looksLikeDate ? { condition: "", date: parts[0] } : { condition: parts[0], date: "" }
  }
  return { condition: "", date: "" }
}

export function parseTrailList(html: string, area: string): Trail[] {
  const root = parse(html)
  return root.querySelectorAll('a[href*="/trails/"]').map((a) => {
    const href = a.getAttribute("href") || ""
    const { condition, date } = splitAge(a.querySelector(".tfw2-age")?.text.trim() || "")
    return {
      name: (a.querySelector(".tfw2-name")?.text || a.text).trim(),
      url: new URL(href, TRAILFORKS).toString(),
      status: statusFrom(a.querySelector(".tfw2-dot")?.getAttribute("class")),
      condition,
      date,
      area,
    }
  })
}

export function parseReports(html: string): Report[] {
  const root = parse(html)
  return root.querySelectorAll("ul.tfw2-list > li").flatMap((li) => {
    const a = li.querySelector('a[href*="/report/"]')
    if (!a) return []
    const nameEl = a.querySelector(".tfw2-name")
    const small = nameEl?.querySelector("small")
    // <small>Open · [icon] Ideal</small> -> condition "Ideal"
    const smallParts = (small?.text || "").split("·").map((s) => s.trim())
    const condition = smallParts.length > 1 ? smallParts[smallParts.length - 1] : ""
    small?.remove()
    return [{
      name: (nameEl?.text || "").trim(),
      url: new URL(a.getAttribute("href") || "", TRAILFORKS).toString(),
      status: statusFrom(a.querySelector(".tfw2-dot")?.getAttribute("class")),
      condition,
      date: (a.querySelector(".tfw2-age")?.text || "").trim(),
      note: (li.querySelector(".tfw2-text")?.text || "").trim(),
    }]
  })
}

async function fetchWidget(path: string): Promise<string> {
  const res = await fetch(TRAILFORKS + path, {
    headers: { "User-Agent": "CMBTA trail status relay (cmbta.ca; info@cmbta.ca)" },
  })
  if (!res.ok) {
    const body = (await res.text()).slice(0, 120).replace(/\s+/g, " ")
    throw new Error(`Trailforks HTTP ${res.status} (${res.headers.get("server") || "?"}): ${body}`)
  }
  return res.text()
}

export async function buildPayload(fetcher: (path: string) => Promise<string> = fetchWidget) {
  const failedAreas: string[] = []
  const errors: string[] = []

  const lists = await Promise.all(
    AREAS.map(async (area) => {
      try {
        const html = await fetcher(
          `/widgets/trails_status/?rid=${area.id}&activitytype=1&unsanctioned=0&condition=1`,
        )
        return parseTrailList(html, area.name)
      } catch (e) {
        failedAreas.push(area.name)
        errors.push(`${area.name}: ${(e as Error).message}`)
        return [] as Trail[]
      }
    }),
  )

  // Merge, keeping the first area each trail appears in, and skip excluded trails.
  const excluded = new Set(EXCLUDE.map((s) => s.toLowerCase().replace(/^\/|\/$/g, "")))
  const isExcluded = (url: string) => excluded.has(slugOf(url))
  const byUrl = new Map<string, Trail>()
  for (const list of lists)
    for (const t of list) if (!byUrl.has(t.url) && !isExcluded(t.url)) byUrl.set(t.url, t)
  const excludedNames = new Set(
    lists.flat().filter((t) => isExcluded(t.url)).map((t) => t.name.toLowerCase()),
  )
  const trails = [...byUrl.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "en", { numeric: true, sensitivity: "base" }),
  )

  let reports: Report[] = []
  try {
    reports = parseReports(
      await fetcher(
        `/widgets/trailreports/?rid=${REPORTS_REGION}&activitytype=1&d=1&c=1&cl=1&p=0&active=1&count=${REPORTS_COUNT}&officialonly=0&unsanctioned=1&workonly=0`,
      ),
    )
  } catch (e) {
    failedAreas.push("Latest reports")
    errors.push(`Latest reports: ${(e as Error).message}`)
  }
  // Report links point at the report, not the trail, so match those by name.
  reports = reports.filter((r) => !excludedNames.has(r.name.toLowerCase()))

  return { updated: new Date().toISOString(), trails, reports, failed: failedAreas, errors }
}

export default async (req: Request) => {
  const payload = await buildPayload()
  const nothing = payload.trails.length === 0 && payload.reports.length === 0

  return new Response(JSON.stringify(payload), {
    status: nothing ? 502 : 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      // The data is public trail info, so any site may read it.
      // This is what lets the cmbta.ca page use it.
      "Access-Control-Allow-Origin": "*",
      // Browsers keep it for 5 minutes; Netlify's CDN keeps it for 15 and
      // serves the old copy for up to an hour if Trailforks is slow or down.
      "Cache-Control": "public, max-age=300",
      "Netlify-CDN-Cache-Control": nothing
        ? "no-store"
        : `public, durable, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=3600`,
    },
  })
}

export const config: Config = {
  path: "/api/trail-status",
  method: ["GET"],
}
