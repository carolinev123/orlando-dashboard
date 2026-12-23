"""Aggregate raw Orlando + ACS data into a compact, privacy-safe data.js for the prototype.
Output contains only neighborhood-level aggregates and street number ranges, never individual records."""
import json, re, math, statistics as S, datetime as D, hashlib, sys, collections as C
from shapely.geometry import shape, mapping, Point
from shapely.ops import transform

RAW = sys.argv[1]; OUT = sys.argv[2]
MIN_N = 10
CUR = (D.date(2025, 12, 1), D.date(2026, 12, 1))
PREV = (D.date(2024, 12, 1), D.date(2025, 12, 1))
MONTHS = [(D.date(2025 + (11 + i) // 12, (11 + i) % 12 + 1, 1)) for i in range(12)]  # Dec 2025..Nov 2026

def load(n): return json.load(open(f"{RAW}/{n}"))
def day(s): return D.date.fromisoformat(s[:10]) if s else None
def med(v): return round(S.median(v), 1) if len(v) >= MIN_N else None

# ---------- neighborhoods
feats = load("nbhd.geojson")["features"]
K = math.cos(math.radians(28.5))
proj = lambda x, y, z=None: (x * K * 111.32, y * 110.57)  # km, good enough for area ratios
nb = {}
for f in feats:
    name = f["properties"]["neighborhoodname"].strip()
    g = shape(f["geometry"]).buffer(0)
    nb[name] = {"geom": g, "pg": transform(proj, g)}
names = sorted(nb)

# ---------- ACS tracts -> neighborhood estimates (area-weighted)
acs = load("acs.json"); tr = load("tracts.geojson")["features"]
tg = {f["properties"]["geoid"]: transform(proj, shape(f["geometry"]).buffer(0)) for f in tr}
cols = {"tot": "B03002001", "wnh": "B03002003", "bnh": "B03002004", "anh": "B03002006", "hisp": "B03002012"}
demo = {}
for n in names:
    pg = nb[n]["pg"]; pop = 0; parts = C.Counter(); inc_w = 0; inc_sum = 0; moe_sum = 0
    for gid, t in tg.items():
        if not pg.intersects(t): continue
        a = pg.intersection(t).area
        if a <= 0: continue
        w = a / t.area
        d = acs["data"].get(gid)
        if not d: continue
        e = d["B03002"]["estimate"]
        tp = (e.get(cols["tot"]) or 0) * w
        pop += tp
        for k, c in cols.items(): parts[k] += (e.get(c) or 0) * w
        ie = d["B19013"]["estimate"].get("B19013001"); im = d["B19013"]["error"].get("B19013001")
        if ie and tp > 0:
            inc_w += tp; inc_sum += ie * tp; moe_sum += (im or ie) * tp
    r = {"pop": round(pop)}
    if pop >= 300 and inc_w > 0:
        r["income"] = round(inc_sum / inc_w, -2)
        r["incomeRelMoe"] = round(moe_sum / inc_sum, 2)
        shares = {k: parts[k] / parts["tot"] for k in ("wnh", "bnh", "anh", "hisp")} if parts["tot"] else {}
        r["shares"] = {k: round(v, 2) for k, v in shares.items()}
        top = max(shares, key=shares.get) if shares else None
        r["race"] = top if top and shares[top] >= 0.5 else "mixed"
    demo[n] = r
incs = sorted(d["income"] for d in demo.values() if "income" in d)
t1, t2 = incs[len(incs) // 3], incs[2 * len(incs) // 3]
for d in demo.values():
    if "income" in d:
        d["incomeGroup"] = "low" if d["income"] < t1 else ("mid" if d["income"] < t2 else "high")
        d["uncertain"] = d["incomeRelMoe"] > 0.4

# ---------- service metrics
EXCL = {"Ticket", "Business Tax Receipt", "Towing and Zoning Endpoints"}
code = [r for r in load("code.json") if r.get("case_type") not in EXCL and r.get("nbrhd_descript", "").strip()]
permits = [r for r in load("permits.json") if r.get("neighborhood", "").strip() and r.get("processed_date")]

def collect(rows, nbkey, datekey, valfn):
    out = C.defaultdict(lambda: {"cur": [], "prev": [], "m": C.defaultdict(list), "opened": 0, "closed": 0})
    for r in rows:
        dt = day(r.get(datekey)); n = r[nbkey].strip()
        if not dt: continue
        v = valfn(r)
        for key in (n, "__city__"):
            o = out[key]
            if CUR[0] <= dt < CUR[1]:
                o["opened"] += 1
                if v is not None:
                    o["closed"] += 1; o["cur"].append(v); o["m"][dt.strftime("%Y-%m")].append(v)
            elif PREV[0] <= dt < PREV[1] and v is not None:
                o["prev"].append(v)
    return out

def code_val(r):
    if r.get("caseinfostatus") != "Closed" or r.get("days_to_resolve") in (None, ""): return None
    return float(r["days_to_resolve"])
def permit_val(r):
    v = (day(r["issue_permit_date"]) - day(r["processed_date"])).days  # day_to_issuance field is empty in the source
    return v if 0 <= v < 3650 else None

agg = {"code": collect(code, "nbrhd_descript", "casedt", code_val),
       "permits": collect(permits, "neighborhood", "issue_permit_date", permit_val)}

def summarize(o):
    return {"n": len(o["cur"]), "opened": o["opened"], "value": med(o["cur"]), "prev": med(o["prev"]),
            "trend": [med(o["m"].get(m.strftime("%Y-%m"), [])) for m in MONTHS]}

metrics = {}
for key, a in agg.items():
    metrics[key] = {"city": summarize(a["__city__"]), "nb": {n: summarize(a[n]) for n in names if n in a}}
    # equity groups: pool raw values of neighborhoods in each group
    for gname, gfn in (("income", lambda d: d.get("incomeGroup")), ("race", lambda d: d.get("race"))):
        pools = C.defaultdict(list)
        for n in names:
            g = gfn(demo[n])
            if g and n in a: pools[g] += a[n]["cur"]
        metrics[key][gname] = {g: {"n": len(v), "value": med(v)} for g, v in pools.items()}

# ---------- address index (street -> [[lo, hi, nbIdx]]) built from public city records, numbers merged to ranges
SUF = {"AVENUE": "AVE", "STREET": "ST", "ROAD": "RD", "DRIVE": "DR", "BOULEVARD": "BLVD", "LANE": "LN", "COURT": "CT",
       "CIRCLE": "CIR", "PLACE": "PL", "PARKWAY": "PKWY", "TRAIL": "TRL", "TERRACE": "TER", "HIGHWAY": "HWY", "WAY": "WAY"}
def norm_addr(s):
    s = re.sub(r"\s+", " ", re.sub(r"[^A-Z0-9 ]", " ", s.upper())).replace(" ORLANDO FL", "").strip()
    s = re.sub(r"\b(UNIT|APT|STE|SUITE|BLDG|#)\b.*$", "", s).strip()
    m = re.match(r"^(\d+)[A-Z]? (.+)$", s)
    if not m: return None
    words = [SUF.get(w, w) for w in m.group(2).split()]
    return int(m.group(1)), " ".join(words)
idx = {n: i for i, n in enumerate(names)}
pts = C.defaultdict(lambda: C.defaultdict(list))
for f, ak, nk in (("addr_code.json", "derived_address", "nbrhd_descript"), ("addr_permit.json", "permit_address", "neighborhood")):
    for r in load(f):
        a = r.get(ak); n = (r.get(nk) or "").strip()
        if not a or n not in idx: continue
        p = norm_addr(a)
        if p and 0 < p[0] < 100000: pts[p[1]][idx[n]].append(p[0])
streets = {}
for st, byn in pts.items():
    rows = []
    for ni, nums in byn.items():
        nums.sort(); lo = prev = nums[0]
        for x in nums[1:] + [None]:
            if x is None or x - prev > 400:
                rows.append([lo, prev, ni]); lo = x
            if x is not None: prev = x
    rows.sort(); streets[st] = rows

# ---------- geometry for "use my location" (simplified, ~30 m)
geo = {}
for n in names:
    g = nb[n]["geom"].simplify(0.0003, preserve_topology=True)
    m = mapping(g)
    rnd = lambda c: [[[round(x, 5), round(y, 5)] for x, y in ring] for ring in c]
    polys = [m["coordinates"]] if m["type"] == "Polygon" else m["coordinates"]
    geo[n] = [rnd(p) for p in polys]

out = {
    "generated": D.date.today().isoformat(),
    "window": {"start": CUR[0].isoformat(), "end": (CUR[1] - D.timedelta(days=1)).isoformat()},
    "months": [m.strftime("%Y-%m") for m in MONTHS],
    "incomeCuts": [t1, t2],
    "neighborhoods": names, "demo": demo, "metrics": metrics, "streets": streets, "geo": geo,
    "sources": {
        "code": {"name": "City of Orlando Open Data, Code Enforcement Cases (k6e8-nw6w)", "url": "https://data.cityoforlando.net/d/k6e8-nw6w", "updated": "2026-12-21"},
        "permits": {"name": "City of Orlando Open Data, Permit Applications (ryhf-m453)", "url": "https://data.cityoforlando.net/d/ryhf-m453", "updated": "2026-12-20"},
        "acs": {"name": "US Census Bureau, American Community Survey 2020-2024 5-year estimates (tables B19013, B03002), via Census Reporter", "url": "https://censusreporter.org/data/table/?table=B19013&geo_ids=140|05000US12095", "updated": "2025-12"},
        "nbhd": {"name": "City of Orlando Open Data, Orlando Neighborhoods (yskk-n7cw)", "url": "https://data.cityoforlando.net/d/yskk-n7cw", "updated": "2026-10-09"},
        "vz": {"name": "City of Orlando, 2025 Vision Zero Progress Report", "url": "https://engage.orlando.gov/visionzero/news_feed/2025-vision-zero-progress-report-is-live", "updated": "2025-10"},
    },
}
s = json.dumps(out, separators=(",", ":"))
open(OUT, "w").write("window.ORL_DATA=" + s + ";\n")
print("bytes", len(s), "streets", len(streets), "t1/t2", t1, t2)
print("city", {k: metrics[k]["city"]["value"] for k in metrics}, {k: metrics[k]["city"]["n"] for k in metrics})
for k in metrics: print(k, "income", metrics[k]["income"], "race", metrics[k]["race"])
print("groups", C.Counter(d.get("incomeGroup") for d in demo.values()), C.Counter(d.get("race") for d in demo.values()), "uncertain", sum(1 for d in demo.values() if d.get("uncertain")))
print("nb with code value", sum(1 for v in metrics["code"]["nb"].values() if v["value"] is not None), "permits", sum(1 for v in metrics["permits"]["nb"].values() if v["value"] is not None))
