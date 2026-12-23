"""Download City of Orlando street closures and write closures.js for the prototype.

Two official City of Orlando sources, combined:
  1. The "View Road Closures" notices page (title, dates, address, type, and a link to each notice):
     https://www.orlando.gov/Parking-Transportation/View-Road-Closures
  2. The GIS map service behind the city's road closure map (each closed street as a line, with times):
     https://gis.orlando.gov/server/rest/services/Traffic_Control/Road_Closures_Public_Viewing_Layers/MapServer

Usage:  python3 tools/build_closures.py            (run from the orlando-dashboard folder)

Standard library only. Contact names, emails and phone numbers in the map service are never requested.
Streets are matched to neighborhoods by testing points along each line against the boundaries in data.js.
Notices with no map line are matched by the neighborhood named in their title or address.
"""
import json, math, re, sys, html, unicodedata, datetime as D
import urllib.request, urllib.parse, http.cookiejar

NOTICES = "https://www.orlando.gov/Parking-Transportation/View-Road-Closures"
MAP = "https://gis.orlando.gov/portal/apps/webappviewer/index.html?id=107d8edc9c4b407ba48bab4d31db0612"
GIS = "https://gis.orlando.gov/server/rest/services/Traffic_Control/Road_Closures_Public_Viewing_Layers/MapServer"
LAYERS = {1: "construction", 2: "event", 3: "advisory", 6: "construction", 7: "event", 8: "advisory"}  # 6-8 = planned
WANT = ["OBJECTID", "street", "description", "direction", "starttime", "endtime", "altroute", "url", "identifier", "PublicView", "Venue"]
UA = "orlando-community-dashboard-prototype/1.0"
ALIASES = {"downtown": "Central Business District"}

jar = http.cookiejar.CookieJar()
web = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
web.addheaders = [("User-Agent", UA)]


def fetch(url, data=None):
    return web.open(url, data, timeout=60).read().decode("utf-8")


def clean(s):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", str(s or ""))).replace("\xa0", " ").split())


def fold(s):
    return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()


def codes(s):
    return set(re.findall(r"(\d{6})-C", s or ""))


# ---------- 1. notices page (3 pages via its own Next/Go form) ----------
def parse_notices(page):
    out = []
    for a in re.findall(r"<article>(.*?)</article>", page, re.S):
        g = lambda p: (lambda m: clean(m.group(1)) if m else "")(re.search(p, a, re.S))
        out.append({"url": g(r'href="([^"]+)"'), "title": g(r'list-item-title">(.*?)</h2>'),
                    "date": g(r'published-on[^>]*>(.*?)</p>'), "desc": g(r'list-item-block-desc">(.*?)</span>'),
                    "addr": g(r'list-item-address">(.*?)</p>'),
                    "tag": re.sub(r"^,\s*", "", g(r'tagged-as-list">.*?class="text">(.*?)</span></p>'))})
    return out


def notices():
    page = fetch(NOTICES)
    out = parse_notices(page)
    m = re.search(r"Page \d+ of (\d+)", page)
    for n in range(2, int(m.group(1)) + 1 if m else 1):
        hidden = {k: html.unescape(v) for k, v in re.findall(r'<input type="hidden" name="([^"]+)" id="[^"]*" value="([^"]*)"', page)}
        sel = re.search(r'<select name="([^"]+)" title="Please select the page here."', page).group(1)
        go = re.search(r'name="([^"]+)" value="Go"', page).group(1)
        cat = re.search(r'<select size="4" name="([^"]+)"', page).group(1)
        form = list(hidden.items()) + [(sel, str(n)), (go, "Go"), (cat, "Special Event Road Closure"), (cat, "Construction Road Closure")]
        page = fetch(NOTICES, urllib.parse.urlencode(form).encode())
        out += parse_notices(page)
    return [x for x in out if x["url"].startswith("https://www.orlando.gov/Parking-Transportation/View-Road-Closures/")]


def notice_dates(s):
    found = []
    for m in re.finditer(r"([A-Z][a-z]+) (\d{1,2}), (\d{4})|(\d{1,2}) ([A-Z][a-z]+) (\d{4})", s):
        mon, day, yr = (m.group(1), m.group(2), m.group(3)) if m.group(1) else (m.group(5), m.group(4), m.group(6))
        try:
            found.append(D.datetime.strptime(f"{mon} {day} {yr}", "%B %d %Y").date().isoformat())
        except ValueError:
            pass
    return (found[0], found[-1]) if found else (None, None)


# ---------- 2. GIS map service ----------
def gis(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
        return json.load(r)


def iso(ms):
    return D.datetime.fromtimestamp(ms / 1000, D.timezone.utc).strftime("%Y-%m-%dT%H:%MZ") if ms else None


def in_ring(x, y, ring):
    c, j = False, len(ring) - 1
    for i in range(len(ring)):
        (xi, yi), (xj, yj) = ring[i], ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c


def nb_at(x, y, geo):
    for n, polys in geo.items():
        for p in polys:
            if in_ring(x, y, p[0]) and not any(in_ring(x, y, h) for h in p[1:]):
                return n
    return None


def points(paths, step_km=0.03):
    k = math.cos(math.radians(28.5))
    for path in paths:
        if len(path) == 1:
            yield path[0]
        for (x1, y1), (x2, y2) in zip(path, path[1:]):
            n = max(1, int(math.hypot((x2 - x1) * k * 111.32, (y2 - y1) * 110.57) / step_km))
            for i in range(n + 1):
                yield x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n


def segments(geo, now):
    out = []
    for lid, kind in LAYERS.items():
        fields = {f["name"] for f in gis(f"{GIS}/{lid}?f=json")["fields"]}
        q = urllib.parse.urlencode({"where": "1=1", "outFields": ",".join(f for f in WANT if f in fields),
                                    "outSR": 4326, "returnGeometry": "true", "f": "json"})
        for f in gis(f"{GIS}/{lid}/query?{q}").get("features", []):
            a = f["attributes"]
            if a.get("PublicView") not in (None, "Yes") or (a.get("endtime") and a["endtime"] / 1000 < now.timestamp()):
                continue
            g = f.get("geometry") or {}
            paths = g.get("paths") or ([[[g["x"], g["y"]]]] if "x" in g else [])
            nbs = []
            for x, y in points(paths):
                n = nb_at(x, y, geo)
                if n and n not in nbs:
                    nbs.append(n)
            out.append({"kind": kind, "street": clean(a.get("street")), "desc": clean(a.get("description")),
                        "start": iso(a.get("starttime")), "end": iso(a.get("endtime")), "alt": clean(a.get("altroute")),
                        "codes": codes(" ".join(str(a.get(k) or "") for k in ("url", "identifier", "description"))), "nbs": nbs})
    return out


# ---------- combine ----------
def main():
    raw = open("data.js", encoding="utf-8").read()
    geo = json.loads(raw[raw.index("{"):raw.rstrip().rstrip(";").rindex("}") + 1])["geo"]
    names = {fold(n): n for n in geo}
    now = D.datetime.now(D.timezone.utc)
    today = now.date().isoformat()
    segs, items = segments(geo, now), []

    for nt in notices():
        start, end = notice_dates(nt["date"])
        if end and end < today:
            continue
        mine = [s for s in segs if not s.get("used") and s["codes"] & codes(nt["url"])]
        if not mine and "Special Event" in nt["tag"] and start:  # same event on the map, no permit number
            named = {n for k, n in names.items() if re.search(r"\b" + re.escape(k) + r"\b", fold(nt["title"] + " " + nt["addr"]))}
            mine = [s for s in segs if not s.get("used") and s["kind"] == "event" and s["codes"] == set() and s["start"]
                    and start <= s["start"][:10] <= (end or start) and named & set(s["nbs"])]
        for s in mine:
            s["used"] = True
        nbs = sorted({n for s in mine for n in s["nbs"]})
        if not nbs:  # no map line: use the neighborhood named in the notice
            text = fold(" ".join([nt["title"], nt["addr"], nt["desc"]]))
            nbs = sorted({n for k, n in names.items() if re.search(r"\b" + re.escape(k) + r"\b", text)} |
                         {n for k, n in ALIASES.items() if re.search(r"\b" + k + r"\b", text)})
        times = [s for s in mine if s["start"]]
        items.append({
            "title": nt["title"], "kind": "event" if "Special Event" in nt["tag"] else "construction",
            "desc": nt["desc"], "where": nt["addr"],
            "start": min(s["start"] for s in times) if times else start,
            "end": max((s["end"] for s in times if s["end"]), default=None) if times else end,
            "streets": [s["street"] for s in mine], "alt": next((s["alt"] for s in mine if s["alt"]), ""),
            "url": nt["url"], "nbs": nbs, "src": "notice+map" if mine else "notice",
        })

    # map lines with no notice: group lines that share a description and start day
    groups = {}
    for s in segs:
        if s.get("used"):
            continue
        groups.setdefault((s["kind"], s["desc"] or s["street"], (s["start"] or "")[:10]), []).append(s)
    for (kind, desc, _), ss in groups.items():
        one = len(ss) == 1
        items.append({
            "title": ss[0]["street"] if one or len(desc) > 80 else desc, "kind": kind,
            "desc": desc if one or len(desc) > 80 else "", "where": "",
            "start": min(s["start"] for s in ss if s["start"]) if any(s["start"] for s in ss) else None,
            "end": max((s["end"] for s in ss if s["end"]), default=None),
            "streets": [] if one else [s["street"] for s in ss], "alt": next((s["alt"] for s in ss if s["alt"]), ""),
            "url": "", "nbs": sorted({n for s in ss for n in s["nbs"]}), "src": "map",
        })

    items.sort(key=lambda i: (i["start"] or "9999", i["title"]))
    for n, i in enumerate(items):
        i["id"] = f"cl{n + 1}"
    data = {"updated": today, "notices": NOTICES, "map": MAP, "service": GIS, "items": items}
    with open("closures.js", "w", encoding="utf-8") as fh:
        fh.write("/* Generated by tools/build_closures.py from City of Orlando road closure notices and GIS map layers. */\n")
        fh.write("window.ORL_CLOSURES=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"{len(items)} closures ({sum(1 for i in items if i['nbs'])} placed in a neighborhood) -> closures.js")


if __name__ == "__main__":
    sys.exit(main())
