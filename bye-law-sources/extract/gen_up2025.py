"""Builds up2025-extract.json from pages.txt. Every quote is located in the
whitespace-collapsed text by a forward-moving cursor; its page is derived from
the nearest preceding =====PAGE N===== marker. Values in tables are parsed from
the quoted row text itself."""
import bisect, json, re, sys

sys.stdout.reconfigure(encoding="utf-8")
SP = sys.argv[1]  # scratchpad dir
raw = open(SP + "/dl1/pages.txt", encoding="utf-8").read()
C = re.sub(r"\s+", " ", raw)
MK = [(m.start(), int(m.group(1))) for m in re.finditer(r"=====PAGE (\d+)=====", C)]
MKP = [p for p, _ in MK]
_first = C.find("3.2 Development Standards (Plot Size, FAR")
START = C.find("3.2 Development Standards (Plot Size, FAR", _first + 10)
assert START > 0


def page_at(pos):
    return MK[bisect.bisect_right(MKP, pos) - 1][1]


class Cur:
    def __init__(self, anchor, after=START, maxjump=400000):
        p = C.find(anchor, after)
        assert p >= 0 and p - after < maxjump, ("anchor", anchor)
        self.pos = p

    def at(self, q, maxjump=3000):
        if getattr(self, "lastq", None) == q:
            return self.lastpg
        p = C.find(q, self.pos)
        assert p >= 0 and p - self.pos < maxjump, ("quote", q, self.pos)
        self.pos = p + 1
        self.lastq, self.lastpg = q, page_at(p)
        return self.lastpg


UNIT = {"setback": "m", "road": "m", "height": "m", "plot": "m2", "far": "ratio", "coverage": "fraction"}


def mk(key, value, clause, quote, pg, plot=None, road=None, h=None, ac=None, **extra):
    d = {"key": key, "unit": UNIT.get(key.split(".")[0], ""),
         "when": {"plot_area_m2": plot, "road_width_m": road, "height_m": h, "area_class": ac},
         "value": value, "clause": clause, "pdf_page": pg, "printed_page": pg - 3, "quote": quote}
    d.update(extra)
    return d


def num(s):
    s = s.strip()
    if s == "Unrestricted":
        return "unrestricted"
    if s == "-":
        return "-"
    f = float(s)
    return int(f) if f == int(f) and "." not in s else f


def band(s):
    s = s.strip()
    for pat, f in [(r"≥\s*([\d.]+)\s*to\s*<\s*([\d.]+)m?", lambda a, b: [a, b]),
                   (r"Up to <\s*([\d.]+)", lambda b: [None, b]),
                   (r"<\s*([\d.]+)m?", lambda b: [None, b]),
                   (r"≥\s*([\d.]+)m?", lambda a: [a, None])]:
        m = re.fullmatch(pat, s)
        if m:
            return f(*[num(g) for g in m.groups()])
    raise ValueError(s)


def far_rows(cur, clause, rows, ac, by="road"):
    out = []
    for q in rows:
        m = re.fullmatch(r"(.*?)\s+([\d.]+)\s+([\d.]+|Unrestricted|-)", q)
        assert m, q
        b = band(m.group(1))
        pg = cur.at(q)
        kw = {"road": b} if by == "road" else {"plot": b}
        out.append(mk("far.base", num(m.group(2)), clause, q, pg, ac=ac, **kw))
        out.append(mk("far.max", num(m.group(3)), clause, q, pg, ac=ac, **kw))
    return out


def far_block(anchor, cov_quote, clause, rows, ac, cov="after_setbacks", by="road"):
    cur = Cur(anchor)
    vals = []
    if cov_quote:
        pg = cur.at(cov_quote)
        vals.append(mk("coverage.max", cov, clause, cov_quote, pg, ac=ac))
    return vals + far_rows(cur, clause, rows, ac, by)


SB_KEYS = ["setback.front", "setback.rear", "setback.side_1", "setback.side_2"]


def setback_rows(anchor, clause, rows, by="plot", extra=None, h=None):
    cur = Cur(anchor)
    out = []
    for q in rows:
        toks = q.split(" ")
        b = band(" ".join(toks[:-4]))
        pg = cur.at(q)
        for k, t in zip(SB_KEYS, toks[-4:]):
            kw = {"plot": b, "h": h} if by == "plot" else {"h": b}
            out.append(mk(k, num(t), clause, q, pg, **kw, **(extra or {})))
    return out


def setback_named(anchor, clause, q, h=[None, 15], extra=None):
    """Named row like 'Single screen cinema/ Miniplex 5 3 3 3' (height up to 15 m)."""
    cur = Cur(anchor)
    pg = cur.at(q)
    toks = q.split(" ")[-4:]
    return [mk(k, num(t), clause, q, pg, h=h, **(extra or {})) for k, t in zip(SB_KEYS, toks)]


def one(anchor, key, value, clause, quote, **kw):
    cur = Cur(anchor)
    return mk(key, value, clause, quote, cur.at(quote), **kw)


A321 = "3.2.1 Plot sizes and requirements"
A323 = "3.2.3 Building Height The maximum building height"
UPTO15 = [None, 15]


def h323(q, val):
    return one(A323, "height.max", val, "3.2.3", q)


cats = []


def add(category, use_type, id_, values, notes=()):
    cats.append({"category": category, "use_type": use_type, "id": id_, "values": values,
                 "notes": [note(c, s, q) for c, s, q in notes]})


def note(c_, s_, q_):
    pos = C.find(q_, START)
    assert pos >= 0, ("note", q_)
    pg = page_at(pos)
    return dict(clause=c_, summary=s_, quote=q_, pdf_page=pg, printed_page=pg - 3)


# ---------------- setback tables shared ----------------
SB_PLOTTED = setback_rows("3.2.4.1 Residential – Plotted Development", "3.2.4.1", [
    "Up to <150 1 0 0 0", "≥150 to <300 3 1.5 0 0", "≥300 to <500 3 3 0 0",
    "≥500 to <1200 4.5 4.5 1.5 0", "≥1200 6 6 1.5 1.5"])
for v in SB_PLOTTED:
    lo = v["when"]["plot_area_m2"][0]
    v["condition"] = "row-housing" if lo in (None, 150, 300) else ("semi-detached" if lo == 500 else "detached")
SB_GH = setback_named("3.2.4.2 Residential – Group Housing", "3.2.4.2", "Group Housing up to 15-meters 5 5 5 5")
SB_COMM = setback_rows("3.2.4.3 Commercial – Hotels", "3.2.4.3", [
    "<100 1.5 - - -", "≥100 to <300 3 - - -", "≥300 to <1000 4.5 3 1.5 1.5",
    "≥1000 to <3000 6 3 3 3", "≥3000 12 6 6 6"], h=UPTO15)
SB_CINEMA = setback_named("3.2.4.4 Other Commercial", "3.2.4.4", "Single screen cinema/ Miniplex 5 3 3 3")
SB_MALL = setback_named("3.2.4.4 Other Commercial", "3.2.4.4", "Multiplex/ Shopping Malls 9 6 6 6")
SB_PETROL_WO = setback_named("3.2.4.4 Other Commercial", "3.2.4.4", "Petrol filling station w/o Service Station 3 - - -")
SB_PETROL_W = setback_named("3.2.4.4 Other Commercial", "3.2.4.4", "Petrol filling station with Service Station 6 - - -")
SB_LPG = setback_named("3.2.4.4 Other Commercial", "3.2.4.4", "LPG Gas Godown 6 3 3 3")
SB_HEALTH = setback_rows("3.2.4.5 Community Facilities – Healthcare", "3.2.4.5", [
    "≥100 to <300 3 1.5 0 0", "≥300 to <1000 4.5 3 3 0", "≥1000 to <2000 6 3 3 3",
    "≥2000 to <4000 7.5 4.5 4.5 4.5", "≥ 4000 9 6 6 6"], h=UPTO15)
SB_EDU = setback_rows("3.2.4.6 Community Facilities – Educational", "3.2.4.6", [
    "<1000 6 3 3 -", "≥1000 to <2000 6 3 3 3", "≥2000 to <4000 9 3 3 3",
    "≥4000 to <30000 9 4.5 3 3", "≥ 30000 15 6 6 6"], h=UPTO15)
SB_MARRIAGE = setback_rows("Marriage/ Banquet/ Multipurpose Hall ≥1000", "3.2.4.7", [
    "≥1000 to <3000 12 4.5 4.5 3", "≥3000 12 5 5 5"], h=UPTO15)
SB_AUDI = setback_rows("Auditorium / Convention Centre ≥1500", "3.2.4.7", [
    "≥1500 to <3000 12 4.5 4.5 3", "≥3000 12 6 6 6"], h=UPTO15)
SB_IND = setback_rows("3.2.4.8 Industrial Buildings – height up to 15-meters", "3.2.4.8", [
    "<150 2 0 0 0", "≥150 to <300 2 1 0 0", "≥300 to <500 3 2 0 0", "≥500 to <1000 3 2.5 1.5 0",
    "≥1000 to <2000 4.5 3.0 3 0", "≥2000 to <6000 6 4.5 4.5 4.5", "≥6000 7.5 6 4.5 4.5"],
    h=UPTO15)
SB_ABOVE15 = setback_rows("3.2.4.9 All occupancy buildings with height more than 15 meters", "3.2.4.9", [
    "≥15 to <17.5 5 5 5 5", "≥17.5 to <21 6 6 6 6", "≥21 to <27 7 7 7 7", "≥27 to <33 8 8 8 8",
    "≥33 to <39 9 9 9 9", "≥39 to <45 10 10 10 10", "≥45 to <51 11 11 11 11", "≥51 15 12 12 12"], by="height")
for v in SB_PETROL_WO + SB_PETROL_W:
    if v["value"] == "-":
        v["value_note"] = "'-' printed: no setback prescribed on this side"
for v in SB_COMM + SB_EDU:
    if v["value"] == "-":
        v["value_note"] = "'-' printed: no setback prescribed on this side"

N_TELESCOPIC = ("3.2.2", "FAR is computed telescopically by plot-area slab (example: 280 sqm = 150x2.0 + 130x1.8 = 534 sqm).",
                "The calculation of floor area shall be conducted telescopically")
N_MFAR = ("3.2.2.x Note", "Max. FAR (MFAR) is computed per purchasable-FAR provisions of Chapter-9.",
          "Maximum Permissible FAR (MFAR) is calculated as per the provisions of purchasable FAR in Chapter-9")
N_ABOVE15 = ("3.2.4.9", "Buildings taller than 15 m use the 3.2.4.9 height table (entry all-occupancies-height-above-15m); Note-5: the higher of height-based and other setbacks prevails.",
             "In case of buildings where the setbacks defined based on building height in 3.2.4.9 are less than the setbacks prescribed for buildings based on other criteria, then the higher value of the setbacks will prevail.")
N_HEIGHT = ("3.2.3 Note (ii)-(iii)", "Height is also governed by aerodrome orders, protected monument/heritage distance and airport funnel zone.",
            "The maximum height of the building shall also be governed by the distance from the protected monument / heritage site, airport funnel zone and other statutory restrictions.")
N_CORNER_COMM = ("3.2.4.3 Note-1", "Commercial building with ground-floor covered area up to 500 sqm: rear and side setbacks not mandatory if light/ventilation ensured; corner plots need side setback = front.",
                 "In commercial building with covered area on ground floor up to 500 sqm, if lighting and ventilation requirements are ensured, then setbacks shall not be mandatory along the rear and the side edges")
N_CORNER4 = ("3.2.4.3 Note-4", "Corner plot side setback = front setback in new layouts; approved layouts without prescribed setback: 1.5 m up to 500 sqm, table value above 500 sqm.",
             "minimum side set-back in corner plots up to 500 square meters shall be 1.5 meters and in corner plots having area more than 500 square meters, the side set-back shall be as per the above table. 3.2.4.4")

# ================= I RESIDENTIAL =================
c1 = Cur(A321)
p = c1.at("35 (Row Housing – Single Unit)")
single = [mk("plot.min_area", 35, "3.2.1", "35 (Row Housing – Single Unit)", p, condition="row housing – single unit")]
p = c1.at("No restriction in built-up area")
single.append(mk("plot.min_area", "no_restriction", "3.2.1", "No restriction in built-up area", p, ac="built_up"))
roads_plotted = []
for q, val, cond, ac in [("7.5 (plots on one side)", 7.5, "plots on one side", None),
                         ("9 (plots on both sides)", 9, "plots on both sides", None),
                         ("4.0 m (Built-up area)", 4.0, None, "built_up")]:
    p = c1.at(q)
    d = mk("road.min_width", val, "3.2.1", q, p, ac=ac)
    if cond:
        d["condition"] = cond
    roads_plotted.append(d)
p = c1.at("150 (Row Housing – Multi Unit) 9")
multi = [mk("plot.min_area", 150, "3.2.1", "150 (Row Housing – Multi Unit) 9", p, condition="row housing – multi unit"),
         mk("road.min_width", 9, "3.2.1", "150 (Row Housing – Multi Unit) 9", p, condition="row housing – multi unit")]
typ = []
for q, val, cond in [("500 (Semi-detached) 9", 500, "semi-detached"), ("1200 (Detached) 9", 1200, "detached")]:
    p = c1.at(q)
    typ += [mk("plot.min_area", val, "3.2.1", q, p, condition=cond), mk("road.min_width", 9, "3.2.1", q, p, condition=cond)]
FAR_PLOT = far_block("3.2.2.1 Residential – Plotted Development",
                     "Single Unit/Multi-Unit (Built-up/Non-Built-up) Max. coverage after ensuring setbacks", "3.2.2.1",
                     ["≥35 to <150 2.0 2.25", "≥150 to <300 1.8 2.50", "≥300 to <500 1.75 2.50",
                      "≥500 to <1200 1.5 2.50", "≥1200 1.25 2.50"], None, by="plot")
road_single_41 = [one("4.1.3 Means of Access", "road.min_width", 9, "4.1.3",
                      "For single units, the minimum width of the road shall be 4.0 meters in built-up areas and 9-meters in non-built-up areas", ac="non_built_up")]
plotted_notes = [
    N_TELESCOPIC,
    ("3.2.4.1 Note-1", "Semi-detached: construction allowed on 40% of rear setback (not with stilt floor; corner plots only after side setback).",
     "Construction shall be permitted on 40 percent of the rear setback, in semi-detached buildings."),
    ("3.2.4.1 Note-2", "Corner plot side setback = front setback in new layouts; in approved layouts without prescribed setback, 1.5 m for corner plots up to 500 sqm.",
     "The side setback in a corner plot in the new layouts shall be the same as the front setback of the concerned plot."),
    ("3.2.4.1 Note-4", "Sub-divided plots keep setbacks of the original plot.",
     "the set-back in the sub-divided plots shall be as per the original plot."),
    ("4.1.6 Note-2", "Built-up area plots < 35 sqm: base FAR 2.0 and max coverage after 3.2.4.1 setbacks.",
     "For residential plots less than 35 square meters in built-up area, base FAR of 2.0 shall be allowed"),
    ("9.2.3 Note-3", "Says max permissible FAR for plotted is 2.0 irrespective of road width, yet its own table (and 3.2.2.1) give 2.25/2.50 - contradiction.",
     "the maximum permissible (purchasable) FAR is 2.0 irrespective of the width of the approach road"),
    ("4.3.5(ii)/4.4.3(ii)", "EWS/LIG and affordable housing in plotted development: max permissible FAR 2.0.",
     "The maximum permissible FAR for EWS and LIG housing in plotted development shall be 2.0."),
]
add("I Residential", "Plotted Development – Single Unit", "residential-plotted-single-unit",
    single + roads_plotted + road_single_41 + typ + FAR_PLOT +
    [h323("1 Plotted – Single-Unit 15", 15)] + SB_PLOTTED,
    plotted_notes + [("4.1.1(ii)", "Single unit: three or fewer storeys, height not exceeding 15 m (up to 3 independent units, one per floor).",
                      "Single-unit refers to residential building having one independent residential unit on one floor or combination of floors with three or less storeys and height not exceeding 15-meters.")])
add("I Residential", "Plotted Development – Multi Unit", "residential-plotted-multi-unit",
    multi + typ + [one("4.1.2 Minimum Plot Size", "plot.min_area", 150, "4.1.2", "The minimum plot size for multi units shall be 150 square meters."),
                   one("4.1.3 Means of Access", "road.min_width", 9, "4.1.3", "For multi-units, the minimum width of road shall be 9-meters.")] +
    FAR_PLOT + [h323("2 Plotted – Multi-unit 17.5", 17.5)] + SB_PLOTTED,
    plotted_notes + [("4.1.2(iii)", "Multi-unit: minimum carpet area 60 sqm per unit.",
                      "the minimum carpet area of each independent residential unit shall be 60 square meters.")])

c = Cur("2 Group Housing 1000 (Built-up)")
gh = []
for q, key, val, ac in [("1000 (Built-up)", "plot.min_area", 1000, "built_up"), ("9 (Built-up area)", "road.min_width", 9, "built_up"),
                        ("1500 (Non-built-up)", "plot.min_area", 1500, "non_built_up"), ("12 (Non-Built-up area)", "road.min_width", 12, "non_built_up")]:
    gh.append(mk(key, val, "3.2.1", q, c.at(q), ac=ac))
gh += far_block("3.2.2.2 Residential – Group Housing", "2(a) Group Housing (Built up) Max. coverage after ensuring setbacks", "3.2.2.2",
                ["≥9 to <12m 1.50 2.10", "≥12 to <18m 1.50 3.00", "≥18 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.25", "≥45m 1.50 Unrestricted"], "built_up")
gh += far_block("2(b) Group Housing (Non-Built up)", "2(b) Group Housing (Non-Built up) Max. coverage after ensuring setbacks", "3.2.2.2",
                ["≥12 to <18m 2.50 5.00", "≥18 to <24m 2.50 5.00", "≥24 to <45m 2.50 8.75", "≥45m 2.50 Unrestricted"], "non_built_up")
gh += [h323("3 Group Housing No Restriction", "no_restriction")] + SB_GH
add("I Residential", "Group Housing", "residential-group-housing", gh,
    [N_MFAR, N_ABOVE15, N_HEIGHT,
     ("4.2.8 Note-3", "Max 5% of availed FAR may be commercial within group housing; if in the residential building, ground floor only.",
      "A maximum of 5 percent of the availed FAR (which includes Purchasable and Premium Purchasable FAR) will be allowed for commercial purposes within a group housing project."),
     ("4.2.8 Note-8", "10% EWS + 10% LIG units mandatory (except affordable/single-unit); EWS/LIG free of FAR plus incentive FAR; shelter fee option below 4 Ha.",
      "For all housing projects (except affordable housing schemes and single-unit), 10% each of the total units shall be mandatorily reserved"),
     ("4.3.7(ii)", "EWS/LIG in group housing: no height limit in non-built-up area, 17.5 m in built-up area.",
      "in built-up area the maximum building height shall be 17.5 meters."),
     ("4.2.6", "Parks/open areas 10% of plot (plots >= 3000 sqm in zonal plan); 15% of net plot area where zonal plan not effective.",
      "provision for parks and open areas shall be made at the rate of 10% of the total plot area.")])

agh = far_block("2(c) Affordable Group Housing (Built up)", "2(c) Affordable Group Housing (Built up) Max. coverage after ensuring setbacks", "3.2.2.2",
                ["≥9 to <12m 2.00 2.40", "≥12 to <18m 2.00 4.00", "≥18 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "built_up")
agh += far_block("2(d) Affordable Group Housing (Non-Built up)", "2(d) Affordable Group Housing (Non-Built up) Max. coverage after ensuring setbacks", "3.2.2.2",
                 ["≥12 to <18m 3.00 6.00", "≥18 to <24m 3.00 6.00", "≥24 to <45m 3.00 9.00", "≥45m 3.00 Unrestricted"], "non_built_up")
c = Cur("4.4.1 Minimum Scheme Area and Plot Size")
q = "In case of Group Housing, the minimum area of the scheme in built-up area shall be 1000 square meters and 1500 square meters in non-built-up area."
p = c.at(q)
agh += [mk("scheme.min_area", 1000, "4.4.1", q, p, ac="built_up"), mk("scheme.min_area", 1500, "4.4.1", q, p, ac="non_built_up")]
q = "the minimum width of the access road shall be 9.0 meters in built-up areas and 12-meters in in non-built-up areas."
c = Cur("4.4.2 Means of Access")
p = c.at(q)
agh += [mk("road.min_width", 9.0, "4.4.2", q, p, ac="built_up"), mk("road.min_width", 12, "4.4.2", q, p, ac="non_built_up")]
c = Cur("4.4.5 Maximum Building Height")
q1 = "For affordable housing in group housing scheme, there shall be no restriction on building height in non-built-up area"
q2 = "however, in built-up area the maximum building height shall be 17.5 meters."
agh += [mk("height.max", "no_restriction", "4.4.5(ii)", q1, c.at(q1), ac="non_built_up"),
        mk("height.max", 17.5, "4.4.5(ii)", q2, c.at(q2), ac="built_up")]
agh_sb = [dict(v, applied_by_inference="3.2.4.2 group housing row applied; 4.4.4 says setbacks 'as per paragraph 3.2.4'") for v in SB_GH]
add("I Residential", "Affordable Group Housing (incl. EWS/LIG)", "residential-affordable-group-housing", agh + agh_sb,
    [N_MFAR, N_ABOVE15,
     ("4.4.1 Note-1", "Qualifies as affordable if >= 50% of units have carpet area < 60 sqm (group housing).",
      "in Group Housing, at least 50 percent of the total units shall have carpet area less than 60 square meters."),
     ("4.4.4", "Setbacks as per 3.2.4 (no separate table).",
      "The minimum setbacks for Affordable housing in plotted development and affordable group housing shall be as per paragraph 3.2.4 of the building byelaws.")])

# ================= II COMMERCIAL =================
def r321(anchor, items):
    c = Cur(anchor)
    out = []
    for q, key, val, kw in items:
        out.append(mk(key, val, "3.2.1", q, c.at(q), **kw))
    return out


NOTE_COMM_UNITS = ("5.2.5(ii) table", "Chapter-5 table gives built-up MFAR 5.25 at road >=24 to <45 m for commercial units (<=100 and >100 sqm); 3.2.2.3 gives 5.00 - see unclear.",
                   "Comm. Units up to100 sqm 1.50 0.30 0.30 2.10 0.75 0.75 3.00 1.50 2.25 5.25")
CU100_BU = far_block("4(a) Comm. Units up to100 sqm (Built-up)", "4(a) Comm. Units up to100 sqm (Built-up) Max. coverage after ensuring setbacks", "3.2.2.3",
                     ["<12m 1.50 2.10", "≥12 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.00", "≥45m 1.50 Unrestricted"], "built_up")
CU100_NBU = far_block("4(b) Comm. Units up to100 sqm (Non-Built up)", "4(b) Comm. Units up to100 sqm (Non-Built up) Max. coverage after ensuring setbacks", "3.2.2.3",
                      ["<12m 1.75 2.45", "≥12 to <24m 1.75 3.50", "≥24 to <45m 1.75 6.13", "≥45m 1.75 Unrestricted"], "non_built_up")
CUGT_BU = far_block("4(c) Comm. Units >100 sqm (Built-up)", "4(c) Comm. Units >100 sqm (Built-up) Max. coverage after ensuring setbacks", "3.2.2.3",
                    ["≥12 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.00", "≥45m 1.50 Unrestricted"], "built_up")
CUGT_NBU = far_block("4(d) Comm. Units >100 sqm (Non-Built-up)", "4(d) Comm. Units >100 sqm (Non-Built-up) Max. coverage after ensuring setbacks", "3.2.2.3",
                     ["≥12 to <24m 1.75 3.50", "≥24 to <45m 1.75 6.13", "≥45m 1.75 Unrestricted"], "non_built_up")
H_SHOPS = h323("1 Shops / Convenient Shopping / Commercial Units No Restriction", "no_restriction")
comm_notes = [N_MFAR, N_TELESCOPIC, N_CORNER_COMM, N_CORNER4, N_ABOVE15, N_HEIGHT]

add("II Commercial/ Office Buildings", "Retail Shops", "commercial-retail-shop",
    r321("1a Retail Shops", [("≥10 to <100", "plot.min_area", 10, {"plot_range_quoted": [10, 100]}),
                             ("6 (Built-up)", "road.min_width", 6, {"ac": "built_up"}),
                             ("9 (Non-built-up)", "road.min_width", 9, {"ac": "non_built_up"})])
    + CU100_BU + CU100_NBU + [H_SHOPS] + SB_COMM,
    comm_notes + [NOTE_COMM_UNITS])
add("II Commercial/ Office Buildings", "Convenient Shopping / Commercial Units", "commercial-convenience-shopping",
    r321("1b Convenient Shopping", [("≥100 to <300 12", "plot.min_area", 100, {"plot_range_quoted": [100, 300]}),
                                    ("≥100 to <300 12", "road.min_width", 12, {})])
    + CUGT_BU + CUGT_NBU + [H_SHOPS] + SB_COMM,
    comm_notes + [NOTE_COMM_UNITS])
add("II Commercial/ Office Buildings", "Commercial Complex", "commercial-complex",
    r321("2 Commercial Complex ≥300", [("≥300 to <3000 12", "plot.min_area", 300, {"plot_range_quoted": [300, 3000]}),
                                       ("≥300 to <3000 12", "road.min_width", 12, {})])
    + CUGT_BU + CUGT_NBU + [h323("2 Commercial Complex No Restriction", "no_restriction")] + SB_COMM,
    comm_notes + [NOTE_COMM_UNITS, ("5.2.5 table footnote", "Commercial Units include Shops / Convenience Shopping / other commercial complexes; commercial complex therefore read with the >100 sqm rows.",
                                    "*Commercial Units include Shops / Convenience Shopping / other commercial complexes etc.")])
bz = far_block("3(a) Bazaar Street (Built-up)", "3(a) Bazaar Street (Built-up) Max. coverage after ensuring setbacks", "3.2.2.3",
               ["≥12 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.25", "≥45m 1.50 Unrestricted"], "built_up")
bz += far_block("3(b) Bazaar Street (Non-Built- up)", "3(b) Bazaar Street (Non-Built- up) Max. coverage after ensuring setbacks", "3.2.2.3",
                ["≥12 to <24m 1.75 3.50", "≥24 to <45m 1.75 6.13", "≥45m 1.75 Unrestricted"], "non_built_up")
c = Cur("5.1.5 Minimum Setback Based on the proposed road width")
for q in ["≥12 and <18 3.0", "≥18 and <24 4.5", "≥24 and <30 6.0", "≥30 and <36 6.0", "≥36 and <45 7.5", "≥45 and <76 7.5", "≥76 9.0"]:
    m = re.fullmatch(r"≥(\d+)(?: and <(\d+))? ([\d.]+)", q)
    bz.append(mk("setback.front", float(m.group(3)), "5.1.5", q, c.at(q), road=[int(m.group(1)), int(m.group(2)) if m.group(2) else None]))
bz.append(one("5.1.2 Means of Access", "road.min_width", 12, "5.1.2", "The right-of-way of the bazaar street shall be minimum 12-meters"))
bz.append(one("5.1.3 Maximum Building Height", "height.max", "no_restriction", "5.1.3", "There shall be no restriction on building height for bazaar streets."))
add("II Commercial/ Office Buildings", "Bazaar Street (from 3.2.2.3 / 5.1; not a row of 3.2.1)", "commercial-bazaar-street", bz,
    [N_MFAR, ("3.2.4.3 Note-3", "Same front-setback table, but first band printed '>12 and <18' (5.1.5 prints '≥12 and <18').", ">12 and <18 3.0"),
     ("5.1.3(ii)", "Commercial on ground and first floors only; residential above.", "Commercial use shall be permitted on the ground and first floors only"),
     ("5.1.4 table", "Chapter-5 adds built-up/non-built-up road up to 12 m: base = max (1.50 / 1.75).", "Bazaar Street 1.50 NA NA 1.50")])

mall = r321("3 Shopping mall ≥3000", [("≥3000 18", "plot.min_area", 3000, {}), ("≥3000 18", "road.min_width", 18, {})])
mall += far_block("5(a) Shopping malls (Built up)", "5(a) Shopping malls (Built up) Max. coverage after ensuring setbacks", "3.2.2.3",
                  ["≥18 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "built_up")
mall += far_block("5(b) Shopping malls (Non- Built up)", "5(b) Shopping malls (Non- Built up) Max. coverage after ensuring setbacks", "3.2.2.3",
                  ["≥18 to <24m 3.00 6.00", "≥24 to <45m 3.00 10.50", "≥45m 3.00 Unrestricted"], "non_built_up")
mall += [h323("3 Shopping mall No Restriction", "no_restriction")] + SB_MALL
add("II Commercial/ Office Buildings", "Shopping Mall", "commercial-shopping-mall", mall,
    [N_MFAR, N_ABOVE15, N_HEIGHT, ("5.2.5(iii)", "Skylit atrium in malls not counted in FAR; kiosks max 20% of atrium area.",
                                   "Construction of skylighted Atrium shall be allowed in the shopping malls. Such atriums shall not be counted in FAR calculations.")])

hotel_far = far_block("6(a) Hotels (Built up)", "6(a) Hotels (Built up) Max. coverage after ensuring setbacks", "3.2.2.3",
                      ["<12m 2.00 2.00", "≥12 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "built_up")
hotel_far += far_block("6(b) Hotels (Non-Built up)", "6(b) Hotels (Non-Built up) Max. coverage after ensuring setbacks", "3.2.2.3",
                       ["<12m 2.50 2.50", "≥12 to <24m 2.50 5.00", "≥24 to <45m 2.50 8.75", "≥45m 2.50 Unrestricted"], "non_built_up")
H_HOTEL = h323("4 Hotels No Restriction", "no_restriction")
hotel_notes = [N_MFAR, N_CORNER4, N_ABOVE15, N_HEIGHT,
               ("5.3.1", "Hotels on plots > 4000 sqm: 20% FAR for service apartments and 20% FAR for commercial.",
                "20 percent of FAR may be used for service apartments and 20 percent FAR may be used for commercial purposes for Hotels of plot size more than 4000 square meters."),
               ("5.3.2", "Minimum 6 rooms; up to 20 rooms no minimum plot; more than 20 rooms min plot 500 sqm.",
                "The minimum number of rooms in hotel building shall be six (6)."),
               ("5.3.3", "In residential areas: road 9 m for plots up to 2000 sqm, 12 m for plots > 2000 sqm.",
                "In residential areas, the minimum width of the approach road for construction of hotels shall be 9 m for plot sizes up to 2000 square meters.")]
add("II Commercial/ Office Buildings", "Hotels (<20 rooms)", "commercial-hotel-up-to-20-rooms",
    r321("4a Hotels (<20 rooms)", [("4a Hotels (<20 rooms) No restriction", "plot.min_area", "no_restriction", {}),
                                   ("6 (Built-up)", "road.min_width", 6, {"ac": "built_up"}),
                                   ("9 (plot area < 2000 sqm)", "road.min_width", 9, {"plot": [None, 2000]}),
                                   ("12 (plot area >2000 sqm)", "road.min_width", 12, {"plot": [2000, None]})])
    + hotel_far + [H_HOTEL] + SB_COMM, hotel_notes)
add("II Commercial/ Office Buildings", "Hotels (>20 rooms)", "commercial-hotel-over-20-rooms",
    r321("4b Hotels (>20 rooms)", [("4b Hotels (>20 rooms) 500", "plot.min_area", 500, {}),
                                   ("9 (plot area < 2000 sqm)", "road.min_width", 9, {"plot": [None, 2000]}),
                                   ("12 (plot area >2000 sqm)", "road.min_width", 12, {"plot": [2000, None]})])
    + hotel_far + [H_HOTEL] + SB_COMM, hotel_notes)

H_CIN = h323("5 Single screen cinema/ Miniplex/ Multiplex No Restriction", "no_restriction")
cin_notes = [N_MFAR, N_ABOVE15, N_HEIGHT]
add("II Commercial/ Office Buildings", "Single Screen Cinema", "commercial-single-screen-cinema",
    r321("5a Single Screen Cinema", [("5a Single Screen Cinema 500 12", "plot.min_area", 500, {}), ("5a Single Screen Cinema 500 12", "road.min_width", 12, {})])
    + far_block("7(a) Single Screen Cinema", "7(a) Single Screen Cinema (Built-up/Non-built up) Max. coverage after ensuring setbacks", "3.2.2.3",
                ["≥12 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], None)
    + [H_CIN] + SB_CINEMA, cin_notes)
add("II Commercial/ Office Buildings", "Miniplex", "commercial-miniplex",
    r321("5b Miniplex 700", [("5b Miniplex 700 12", "plot.min_area", 700, {}), ("5b Miniplex 700 12", "road.min_width", 12, {})])
    + far_block("7(b) Miniplex", "7(b) Miniplex (Built-up/Non- built up) Max. coverage after ensuring setbacks", "3.2.2.3",
                ["≥12 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], None)
    + [H_CIN] + SB_CINEMA, cin_notes + [("5.4.5(i)", "Minimum two screens in miniplex and multiplex.", "Provision for minimum two cinema screens under miniplex and multiplex shall be mandatory.")])
add("II Commercial/ Office Buildings", "Multiplex", "commercial-multiplex",
    r321("5c Multiplex 3000", [("5c Multiplex 3000 18", "plot.min_area", 3000, {}), ("5c Multiplex 3000 18", "road.min_width", 18, {})])
    + far_block("7(c) Multiplex (Built up)", "7(c) Multiplex (Built up) Max. coverage after ensuring setbacks", "3.2.2.3",
                ["≥18 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "built_up")
    + far_block("7(d) Multiplex (Non-Built up)", "7(d) Multiplex (Non-Built up) Max. coverage after ensuring setbacks", "3.2.2.3",
                ["≥18 to <24m 3.00 6.00", "≥24 to <45m 3.00 10.50", "≥45m 3.00 Unrestricted"], "non_built_up")
    + [H_CIN] + SB_MALL,
    cin_notes + [("5.4.2", "Min plot 3000 sqm (and 18 m road, 5.4.3) not mandatory when multiplex replaces an existing cinema hall or on a site identified for multiplex.",
                  "The above-mentioned plot size for multiplex shall not be mandatory if multiplexes are proposed on the same land after demolishing existing cinema halls")])


def petrol_far(anchor, q, ac):
    c = Cur(anchor)
    pg = c.at(q)
    m = re.search(r"(\d+)% ≥(\d+)m ([\d.]+)(?: (-))?$", q)
    out = [mk("coverage.max", int(m.group(1)) / 100, "3.2.2.3", q, pg, ac=ac),
           mk("road.min_width", int(m.group(2)), "3.2.2.3", q, pg, ac=ac, note="road band printed in 3.2.2.3 FAR table"),
           mk("far.base", num(m.group(3)), "3.2.2.3", q, pg, ac=ac)]
    if m.group(4):
        out.append(mk("far.max", "-", "3.2.2.3", q, pg, ac=ac, value_note="'-' printed: no max FAR above base"))
    return out


H_PETROL = h323("6 Petrol Pump / Filling Station 6", 6)
petrol_notes = [("3.2.1 Note", "MoPNG / competent-authority amendments automatically prevail for petrol pumps.",
                 "For Petrol Pump/Filling Station, in case any amendment is issued by MoPNG or any competent authority, it shall automatically prevail."),
                ("5.5.2 Note", "Plot size prescribed by oil companies (letter of intent) prevails.",
                 "Any other plot size prescribed by the oil companies (in the letter of intent) shall prevail over the above provision."),
                ("5.5.3", "Road: 12 m built-up, 18 m non-built-up (3.2.1 says 24), 9 m for 2w/3w-only stations.",
                 "Petrol pump/ filling station will be located on a minimum 12-meter-wide road in the built-up area and a minimum 18-meter-wide road in the non-built-up area."),
                ("5.5.8(ii)", "Buffer strip min 12 m long x 3 m wide between road and station, in addition to setback.",
                 "which shall be at least 12 meters long and 3 meters wide and shall be in addition to the setback.")]
add("II Commercial/ Office Buildings", "Petrol Pump/ Filling Station without service station (CNG/PNG/EV)", "commercial-petrol-pump-without-service",
    r321("6a Petrol Pump/ Filling Station without service station", [
        ("224 (16 x 14) -2w/3w", "plot.min_area", 224, {"condition": "exclusively 2-wheeler/3-wheeler"}),
        ("510 (30 x 17)", "plot.min_area", 510, {"condition": "all vehicles"}),
        ("12 (Built-up) 24 (Non-Built-up) 6b", "road.min_width", 12, {"ac": "built_up"}),
        ("12 (Built-up) 24 (Non-Built-up) 6b", "road.min_width", 24, {"ac": "non_built_up"})])
    + [one("5.5.3 Means of Access", "road.min_width", 18, "5.5.3", "a minimum 18-meter-wide road in the non-built-up area", ac="non_built_up"),
       one("5.5.3 Means of Access", "road.min_width", 9, "5.5.3", "exclusively for 2-wheeler/ 3-wheeler vehicles, the approach shall be on a minimum of 9-meter-wide roads", condition="exclusively 2-wheeler/3-wheeler")]
    + petrol_far("8(a) Petrol Filling Station w/o", "8(a) Petrol Filling Station w/o service station (Built up) 10% ≥12m 0.10 -", "built_up")
    + petrol_far("8(b) Petrol Filling Station w/o", "8(b) Petrol Filling Station w/o service station (Non Built up) 10% ≥24m 0.15", "non_built_up")
    + [H_PETROL] + SB_PETROL_WO, petrol_notes)
add("II Commercial/ Office Buildings", "Petrol Pump/ Filling Station with service station (CNG/PNG/EV)", "commercial-petrol-pump-with-service",
    r321("6b Petrol Pump/ Filling Station with service station", [
        ("1080 (36 x 30) 12 (Built-up) 24 (Non-Built-up)", "plot.min_area", 1080, {}),
        ("1080 (36 x 30) 12 (Built-up) 24 (Non-Built-up)", "road.min_width", 12, {"ac": "built_up"}),
        ("1080 (36 x 30) 12 (Built-up) 24 (Non-Built-up)", "road.min_width", 24, {"ac": "non_built_up"})])
    + [one("5.5.3 Means of Access", "road.min_width", 18, "5.5.3", "a minimum 18-meter-wide road in the non-built-up area", ac="non_built_up")]
    + petrol_far("8(c) Petrol Filling Station with", "8(c) Petrol Filling Station with service station (Built up) 20% ≥12m 0.20 -", "built_up")
    + petrol_far("8(d) Petrol Filling Station with", "8(d) Petrol Filling Station with service station (Non-Built up) 10% ≥24m 0.15", "non_built_up")
    + [H_PETROL] + SB_PETROL_W, petrol_notes)

lpg = r321("7 LPG / Gas Godown 520", [("7 LPG / Gas Godown 520 (26 x20) 18", "plot.min_area", 520, {}), ("7 LPG / Gas Godown 520 (26 x20) 18", "road.min_width", 18, {})])
c = Cur("9 LPG / Gas Go down 25%")
q = "9 LPG / Gas Go down 25% ≥18m 0.30 0.30"
pg = c.at(q)
lpg += [mk("coverage.max", 0.25, "3.2.2.3", q, pg), mk("far.base", 0.30, "3.2.2.3", q, pg), mk("far.max", 0.30, "3.2.2.3", q, pg)]
lpg += [h323("LPG / Gas Go down 6", 6)] + SB_LPG
add("II Commercial/ Office Buildings", "LPG / Gas Godown", "commercial-lpg-gas-godown", lpg,
    [("5.6.4", "Says MINIMUM height of gas godown 6 m and no construction above it (3.2.3 says maximum 6).",
      "Minimum height of the gas godown shall be 6-meters and no construction shall be allowed above the gas godown."),
     ("5.6.6", "Front 6 m and 3 m on other sides.", "Minimum front setback of 6-meter and 3-meter on other sides of the building shall be ensured"),
     ("5.6.2 Note", "Plot size prescribed by concerned PSUs prevails.", "Any other plot size prescribed by the concerned PSUs shall prevail over the above provision.")])


def simple_far(anchor, cov_q, rows, ac):
    return far_block(anchor, cov_q, "3.2.2.3", rows, ac)


add("II Commercial/ Office Buildings", "Service Apartment", "commercial-service-apartment",
    r321("8 Service Apartment No restriction", [("8 Service Apartment No restriction 12", "plot.min_area", "no_restriction", {}),
                                                ("8 Service Apartment No restriction 12", "road.min_width", 12, {})])
    + simple_far("10(a) Service Apartment", "10(a) Service Apartment (Built- up) Max. coverage after ensuring setbacks",
                 ["≥12 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "built_up")
    + simple_far("10(b) Service Apartment", "10(b) Service Apartment (Non- Built up) Max. coverage after ensuring setbacks",
                 ["≥12 to <24m 2.50 5.00", "≥24 to <45m 2.50 8.75", "≥45m 2.50 Unrestricted"], "non_built_up"),
    [N_MFAR, N_ABOVE15, ("5.3.10(iii)", "Standalone service apartments: 20% of FAR may be office, conference, retail, guest rooms.",
                         "Where standalone service apartments are planned on a plot, 20 percent of its FAR may be used for office, conference facilities, retail and guest rooms.")])
add("II Commercial/ Office Buildings", "Cold Storage", "commercial-cold-storage",
    r321("9 Cold Storage 1000", [("9 Cold Storage 1000 18", "plot.min_area", 1000, {}), ("9 Cold Storage 1000 18", "road.min_width", 18, {})])
    + simple_far("11 Cold Storage Max. coverage", "11 Cold Storage Max. coverage after ensuring setbacks", ["≥18m 1.20 1.20"], None),
    [N_ABOVE15])
add("II Commercial/ Office Buildings", "Warehousing/ Storage Godown", "commercial-warehousing",
    r321("10 Warehousing/ Storage Godown", [("10 Warehousing/ Storage Godown No restriction 12", "plot.min_area", "no_restriction", {}),
                                            ("10 Warehousing/ Storage Godown No restriction 12", "road.min_width", 12, {})])
    + simple_far("12(a) Storage/Warehousing", "12(a) Storage/Warehousing (Built up) Max. coverage after ensuring setbacks", ["≥12m 0.80 0.80"], "built_up")
    + simple_far("12(b) Storage/Warehousing", "12(b) Storage/Warehousing (Non-Built up) Max. coverage after ensuring setbacks", ["≥12m 1.20 1.20"], "non_built_up"),
    [N_ABOVE15])
add("II Commercial/ Office Buildings", "Wholesale Market", "commercial-wholesale-market",
    r321("11 Wholesale Market No restriction", [("11 Wholesale Market No restriction 12", "plot.min_area", "no_restriction", {}),
                                                ("11 Wholesale Market No restriction 12", "road.min_width", 12, {})])
    + simple_far("14(a) Wholesale Business", "14(a) Wholesale Business (Built) Max. coverage after ensuring setbacks", ["≥12m 1.20 1.20"], "built_up")
    + simple_far("14(b) Wholesale Business", "14(b) Wholesale Business (Non- Built) Max. coverage after ensuring setbacks", ["≥12m 1.50 1.50"], "non_built_up"),
    [N_ABOVE15])
add("II Commercial/ Office Buildings", "Fruit & Vegetable Market (row 13 of 3.2.2.3; not a row of 3.2.1)", "commercial-fruit-vegetable-market",
    simple_far("13 Fruit & Vegetable Market", "13 Fruit & Vegetable Market Max. coverage after ensuring setbacks", ["≥12m 1.00 1.00"], None),
    [N_ABOVE15])
add("II Commercial/ Office Buildings", "Office Buildings", "commercial-office",
    r321("12 Office Buildings No restriction", [("12 Office Buildings No restriction 12", "plot.min_area", "no_restriction", {}),
                                                ("12 Office Buildings No restriction 12", "road.min_width", 12, {})])
    + simple_far("15(a) Office Buildings", "15(a) Office Buildings (Built up) Max. coverage after ensuring setbacks",
                 ["≥18 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "built_up")
    + simple_far("15(b) Office Buildings", "15(b) Office Buildings (Non- Built up) Max. coverage after ensuring setbacks",
                 ["≥18 to <24m 2.50 5.00", "≥24 to <45m 2.50 8.75", "≥45m 2.50 Unrestricted"], "non_built_up"),
    [N_MFAR, N_ABOVE15])
add("II Commercial/ Office Buildings", "Other Commercial", "commercial-other",
    r321("13 Other Commercial No restriction", [("13 Other Commercial No restriction", "plot.min_area", "no_restriction", {}),
                                                ("9m (Built-up area) 12m (Non-built-up area) III", "road.min_width", 9, {"ac": "built_up"}),
                                                ("9m (Built-up area) 12m (Non-built-up area) III", "road.min_width", 12, {"ac": "non_built_up"})])
    + simple_far("16(a) Other Commercial", "16(a) Other Commercial (Built up) Max. coverage after ensuring setbacks",
                 ["<12m 1.50 2.10", "≥12 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.25", "≥45m 1.50 Unrestricted"], "built_up")
    + simple_far("16(b) Other Commercial", "16(b) Other Commercial (Non- Built) Max. coverage after ensuring setbacks",
                 ["≥12 to <24m 1.75 3.50", "≥24 to <45m 1.75 6.13", "≥45m 1.75 Unrestricted"], "non_built_up"),
    [N_MFAR, N_ABOVE15, ("5.2.3", "Other Commercial (plot > 300 sqm): min road 12 m.", "Other Commercial (plot size >300 sqm) 12")])

# ================= III COMMUNITY FACILITIES =================
def hfar(anchor, cov_q, rows, ac, clause="3.2.2.4"):
    return far_block(anchor, cov_q, clause, rows, ac)


HN = [N_MFAR, N_ABOVE15, N_HEIGHT]
add("III Community Facilities/ PSP", "Non-Bedded Medical Establishments (Diagnostic Centre/ OPD clinics/ dispensary/ Pathology Lab/ Veterinary Clinics)", "community-health-non-bedded",
    r321("1 Non-Bedded Medical Establishments (Diagnostic Centre/ OPD clinics/ 100 9", [("OPD clinics/ 100 9", "plot.min_area", 100, {}), ("OPD clinics/ 100 9", "road.min_width", 9, {})])
    + hfar("3.2.2.4 Community Facilities – Healthcare", "Pathology Lab / Veterinary Clinics) Max. coverage after ensuring setbacks",
           ["<12m 1.50 2.10", "≥12 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.25", "≥45m 1.50 Unrestricted"], None)
    + [one(A323, "height.max", "no_restriction", "3.2.3", "Pathology Lab / Veterinary Clinics) No Restriction")] + SB_HEALTH,
    HN + [("6.1.4 Note-2", "No purchasable/premium FAR for non-bedded establishments on roads up to 12 m; base FAR is the max - conflicts with 2.10 in both tables.",
           "No purchasable or premium purchasable FAR shall be allowed for non-bedded medical establishments permissible on roads up to 12 meters. Base FAR shall be the maximum permissible FAR.")])
add("III Community Facilities/ PSP", "Nursing Homes / Veterinary Hospitals / Maternity Hospitals/ Small Hospitals (Up to 50 beds)", "community-health-up-to-50-beds",
    r321("2 Nursing Homes / Veterinary Hospitals / Maternity Hospitals/ Small Hospitals (Up to 50 beds) 300 12",
         [("(Up to 50 beds) 300 12", "plot.min_area", 300, {}), ("(Up to 50 beds) 300 12", "road.min_width", 12, {})])
    + hfar("2(a) Nursing Homes", "(Up to 50 beds) (Built up) Max. coverage after ensuring setbacks",
           ["≥12 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.25", "≥45m 1.50 Unrestricted"], "built_up")
    + hfar("2(b) Nursing Homes", "(Up to 50 beds) (Non-Built up) Max. coverage after ensuring setbacks",
           ["≥12 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "non_built_up")
    + [one(A323, "height.max", "no_restriction", "3.2.3", "50 beds) No Restriction")] + SB_HEALTH, HN)
add("III Community Facilities/ PSP", "Hospitals (> 50 beds)", "community-health-hospital-over-50-beds",
    r321("3 Hospitals (> 50 beds) 3000", [("3 Hospitals (> 50 beds) 3000 18", "plot.min_area", 3000, {}), ("3 Hospitals (> 50 beds) 3000 18", "road.min_width", 18, {})])
    + hfar("3(a) Hospital > 50 beds", "3(a) Hospital > 50 beds (Built up) Max. coverage after ensuring setbacks",
           ["≥18 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.25", "≥45m 1.50 Unrestricted"], "built_up")
    + hfar("3(b) Hospital > 50 beds", "3(b) Hospital > 50 beds (Non-Built up) Max. coverage after ensuring setbacks",
           ["≥18 to <24m 2.50 5.00", "≥24 to <45m 2.50 8.75", "≥45m 2.50 Unrestricted"], "non_built_up")
    + [one(A323, "height.max", "no_restriction", "3.2.3", "3 Hospitals (> 50 beds) No Restriction")] + SB_HEALTH, HN)
add("III Community Facilities/ PSP", "Nursing Institutes (Nursing college)", "community-health-nursing-institute",
    r321("4 Nursing Institutes 2000", [("4 Nursing Institutes 2000 18", "plot.min_area", 2000, {}), ("4 Nursing Institutes 2000 18", "road.min_width", 18, {})])
    + hfar("4(a) Nursing college", "4(a) Nursing college (Built up) Max. coverage after ensuring setbacks",
           ["≥18 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.25", "≥45m 1.50 Unrestricted"], "built_up")
    + hfar("4(b) Nursing college", "4(b) Nursing college (Non-Built up) Max. coverage after ensuring setbacks",
           ["≥18 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "non_built_up")
    + [one(A323, "height.max", "no_restriction", "3.2.3", "4 Nursing Institutes No Restriction")] + SB_HEALTH, HN)
mc = r321("5 Medical College As per NMC", [("5 Medical College As per NMC/ MCI norms 24", "plot.min_area", "as_per_NMC_MCI_norms", {}),
                                           ("5 Medical College As per NMC/ MCI norms 24", "road.min_width", 24, {})])
mc += hfar("6(a) Medical College", "6(a) Medical College (Built up) Max. coverage after ensuring setbacks",
           ["≥24 to <45m 1.50 5.25", "≥45m 1.50 Unrestricted"], "built_up")
c = Cur("6(b) Medical College")
for q in ["≥24 to <45m 2.50 8.75"]:
    mc += far_rows(c, "3.2.2.4", [q], "non_built_up")
q = "(Non-Built up) Max. coverage after ensuring setbacks ≥45m 2.50 Unrestricted"
pg = c.at(q)
mc += [mk("coverage.max", "after_setbacks", "3.2.2.4", q, pg, ac="non_built_up"),
       mk("far.base", 2.5, "3.2.2.4", q, pg, ac="non_built_up", road=[45, None]),
       mk("far.max", "unrestricted", "3.2.2.4", q, pg, ac="non_built_up", road=[45, None])]
mc += [one(A323, "height.max", "no_restriction", "3.2.3", "5 Medical College No Restriction")] + SB_HEALTH
add("III Community Facilities/ PSP", "Medical College", "community-health-medical-college", mc,
    HN + [("3.2.2.4 numbering", "Rows numbered 6(a)/6(b) (no row 5) in the FAR table.", "6(a) Medical College (Built up)")])

EDU_SCH = (far_block("1(a) Schools (Nursery/Primary)", "1(a) Schools (Nursery/Primary) (Built up) Max. coverage after ensuring setbacks", "3.2.2.5",
                     ["<12m 1.00 1.40", "≥12 to <24m 1.00 2.00", "≥24 to <45m 1.00 3.00", "≥45m 1.00 3.00"], "built_up")
           + far_block("1(b) Schools (Nursery/Primary)", "1(b) Schools (Nursery/Primary) (Non-Built up) Max. coverage after ensuring setbacks", "3.2.2.5",
                       ["<12m 1.20 1.40", "≥12 to <24m 1.20 2.40", "≥24 to <45m 1.20 3.60", "≥45m 1.20 3.60"], "non_built_up"))
EDU_HI = (far_block("2(a) Secondary/Intercollege", "Universities (Built up) Max. coverage after ensuring setbacks", "3.2.2.5",
                    ["≥12 to <24m 1.00 2.00", "≥24 to <45m 1.00 3.50", "≥45m 1.00 Unrestricted"], "built_up")
          + far_block("2(b) Secondary/Intercollege", "Universities (Non-Built up) Max. coverage after ensuring setbacks", "3.2.2.5",
                      ["≥12 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "non_built_up"))
EN = [N_MFAR, N_ABOVE15, N_HEIGHT, ("6.2.2", "CPWD / board / AICTE / UGC spatial norms prevail where they differ (e.g. CBSE 1000 sqm playground).",
                                    "differ from the above norms as defined by regulatory/affiliated agencies shall prevail.")]
add("III Community Facilities/ PSP", "Nursery", "community-education-nursery",
    r321("B Education Facilities 1 Nursery 500 9", [("1 Nursery 500 9", "plot.min_area", 500, {}), ("1 Nursery 500 9", "road.min_width", 9, {})])
    + EDU_SCH + [one(A323, "height.max", "no_restriction", "3.2.3", "1 Nursery No Restriction")] + SB_EDU,
    EN + [("6.2.3 Note", "Nursery/Creche/Play School/Day Care permissible within 25% FAR in residential buildings.",
           "Nursery/Creche/Play School/Day Care shall be permissible within 25 percent FAR in residential buildings.")])
add("III Community Facilities/ PSP", "Primary", "community-education-primary",
    r321("2 Primary 1000", [("2 Primary 1000", "plot.min_area", 1000, {}),
                            ("9m (Built-up area) 12m (Non-built-up area) 3 Secondary", "road.min_width", 9, {"ac": "built_up"}),
                            ("9m (Built-up area) 12m (Non-built-up area) 3 Secondary", "road.min_width", 12, {"ac": "non_built_up"})])
    + EDU_SCH + [one(A323, "height.max", "no_restriction", "3.2.3", "2 Primary No Restriction")] + SB_EDU, EN)
add("III Community Facilities/ PSP", "Secondary/High School/Inter College/ Law College", "community-education-secondary",
    r321("3 Secondary/High School/Inter College/ Law College 2000 12", [("Law College 2000 12", "plot.min_area", 2000, {}), ("Law College 2000 12", "road.min_width", 12, {})])
    + EDU_HI + [one(A323, "height.max", "no_restriction", "3.2.3", "3 High School No Restriction")] + SB_EDU, EN)
add("III Community Facilities/ PSP", "Degree College/Technical Institution", "community-education-degree-college",
    r321("4 Degree College/Technical Institution 5000 18", [("Technical Institution 5000 18", "plot.min_area", 5000, {}), ("Technical Institution 5000 18", "road.min_width", 18, {})])
    + EDU_HI + [one(A323, "height.max", "no_restriction", "3.2.3", "4 Technical Institution No Restriction")] + SB_EDU, EN)
add("III Community Facilities/ PSP", "Universities", "community-education-university",
    r321("5 Universities 20000 24", [("5 Universities 20000 24", "plot.min_area", 20000, {}), ("5 Universities 20000 24", "road.min_width", 24, {})])
    + EDU_HI + [one(A323, "height.max", "no_restriction", "3.2.3", "5 Universities No Restriction")] + SB_EDU, EN)

PA = "3.2.2.6"
MAR_FAR = (far_block("3.2.2.6 Community Facilities – Public Amenities", "Building (Built up) Max. coverage after ensuring setbacks", PA,
                     ["≥12 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "built_up")
           + far_block("1(b) Marriage Hall", "Building (Non-Built up) Max. coverage after ensuring setbacks", PA,
                       ["≥12 to <24m 3.00 6.00", "≥24 to <45m 3.00 10.50", "≥45m 3.00 Unrestricted"], "non_built_up"))
add("III Community Facilities/ PSP", "Marriage Hall/ Banquet/ Multipurpose Hall", "community-marriage-hall",
    r321("1 Marriage Hall/ Banquet/ Multipurpose Hall 750", [
        ("750 (Built-up area) 12", "plot.min_area", 750, {"ac": "built_up"}),
        ("750 (Built-up area) 12", "road.min_width", 12, {"ac": "built_up"}),
        ("1000 - 3000 (Non-built up area) 12", "plot.min_area", 1000, {"ac": "non_built_up"}),
        ("1000 - 3000 (Non-built up area) 12", "road.min_width", 12, {"ac": "non_built_up", "plot": [1000, 3000]}),
        (">3000 24", "road.min_width", 24, {"plot": [3000, None]})])
    + MAR_FAR + [one(A323, "height.max", "no_restriction", "3.2.3", "1 Marriage / Banquet/ Multipurpose Hall No Restriction")] + SB_MARRIAGE,
    [N_MFAR, N_ABOVE15, N_HEIGHT, ("6.3.3", "Road by plot size: 750-3000 sqm -> 12 m; > 3000 sqm -> 24 m.", "750 - 3000 12 > 3000 24")])
add("III Community Facilities/ PSP", "Auditorium / Convention Centre", "community-auditorium",
    r321("2 Auditorium / Convention Centre 1500 18", [("1500 18 2000 24", "plot.min_area", 1500, {"road": [18, 24]}),
                                                       ("1500 18 2000 24", "plot.min_area", 2000, {"road": [24, None]})])
    + [one("6.4.2 Means of Access", "road.min_width", 18, "6.4.2", "minimum 18-meter-wide existing road in the built-up area", ac="built_up"),
       one("6.4.2 Means of Access", "road.min_width", 24, "6.4.2", "minimum 24-meter-wide existing road in the non-built-up area", ac="non_built_up")]
    + far_block("2 (a) Auditorium", "Centre (<4 Ha) (Built up) Max. coverage after ensuring setbacks", PA,
                ["≥18 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], "built_up", )
    + far_block("2 (b) Auditorium", "seating capacity) (Non-Built up) Max. coverage after ensuring setbacks", PA,
                ["≥24 to <45m 3.00 10.50", "≥45m 3.00 Unrestricted"], "non_built_up")
    + [one(A323, "height.max", "no_restriction", "3.2.3", "2 Auditorium / Convention Centre No Restriction")] + SB_AUDI,
    [N_MFAR, N_ABOVE15, N_HEIGHT, ("3.2.2.6 rows 2(a)/2(b)", "Built-up row is for < 4 Ha; non-built-up row is for >= 4 Ha with min 4000 seats.",
                                    "Centre (≥4Ha and min. 4000 seating capacity) (Non-Built up)")])
add("III Community Facilities/ PSP", "Religious Buildings", "community-religious",
    r321("1 Religious Buildings No restriction", [("1 Religious Buildings No restriction No restriction", "plot.min_area", "no_restriction", {}),
                                                  ("1 Religious Buildings No restriction No restriction", "road.min_width", "no_restriction", {})])
    + MAR_FAR, [N_MFAR, ("3.2.2.6 row 1", "Religious Building shares the Marriage Hall FAR row.", "Multipurpose Hall/ Religious Building (Built up)")])
add("III Community Facilities/ PSP", "Guest House/ Standalone Hostels", "community-guest-house-hostel",
    r321("2 Guest House/ Standalone Hostels 400 9", [("Hostels 400 9", "plot.min_area", 400, {}), ("Hostels 400 9", "road.min_width", 9, {})])
    + far_block("3 Guest House/ Standalone Hostels Max.", "3 Guest House/ Standalone Hostels Max. coverage after ensuring setbacks", PA,
                ["<12m 1.50 2.10", "≥12 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.25", "≥45m 1.50 Unrestricted"], None), [N_MFAR, N_ABOVE15])
c = Cur("4 Utilities & Services 10%")
q = "4 Utilities & Services 10% 0.10"
pg = c.at(q)
add("III Community Facilities/ PSP", "Utilities & Services", "community-utilities",
    r321("3 Utilities & Services No restriction 12", [("3 Utilities & Services No restriction 12", "plot.min_area", "no_restriction", {}),
                                                      ("3 Utilities & Services No restriction 12", "road.min_width", 12, {})])
    + [mk("coverage.max", 0.10, PA, q, pg), mk("far.base", 0.10, PA, q, pg)], [N_ABOVE15])
wb = r321("4 Weigh-bridge 525", [("4 Weigh-bridge 525 (25m width x 21m depth) 18", "plot.min_area", 525, {}),
                                 ("4 Weigh-bridge 525 (25m width x 21m depth) 18", "road.min_width", 18, {}),
                                 ("24 (>10L population cities)", "road.min_width", 24, {"condition": "cities with > 10 lakh population"})])
c = Cur("3.2.4.7 Community Facilities – Public Amenity")
q = "Weigh-bridge facility shall be provided with minimum 6m front and 3m rear & side setback."
pg = c.at(q)
wb += [mk("setback.front", 6, "3.2.4.7 Note-1", q, pg), mk("setback.rear", 3, "3.2.4.7 Note-1", q, pg),
       mk("setback.side_1", 3, "3.2.4.7 Note-1", q, pg), mk("setback.side_2", 3, "3.2.4.7 Note-1", q, pg)]
add("III Community Facilities/ PSP", "Weigh-bridge", "community-weigh-bridge", wb, [N_ABOVE15])
add("III Community Facilities/ PSP", "Other community facilities", "community-other",
    r321("5 Other community facilities No restriction", [("5 Other community facilities No restriction 12", "plot.min_area", "no_restriction", {}),
                                                         ("5 Other community facilities No restriction 12", "road.min_width", 12, {})])
    + far_block("5 Other institutional/ PSP", None, PA, ["≥12 to <24m 2.00 4.00", "≥24 to <45m 2.00 7.00", "≥45m 2.00 Unrestricted"], None),
    [N_MFAR, N_ABOVE15, ("3.2.2.6 row 5", "FAR row is labelled 'Other institutional/ PSP'; its ground-coverage cell is blank.", "5 Other institutional/ PSP")])

# ================= IV AGRICULTURE =================
c = Cur("3.2.2.7 Other Uses")
q = "1 Farmhouse 20% for non- farm activities ≥7 0.20 0.20"
pg = c.at(q)
fh = r321("IV Agriculture 1 Farmhouse 4000 7", [("1 Farmhouse 4000 7", "plot.min_area", 4000, {}), ("1 Farmhouse 4000 7", "road.min_width", 7, {})])
fh += [mk("coverage.max", 0.20, "3.2.2.7", q, pg, condition="non-farm activities"), mk("far.base", 0.20, "3.2.2.7", q, pg), mk("far.max", 0.20, "3.2.2.7", q, pg),
       h323("1 Farmhouse No restriction", "no_restriction")]
c2 = Cur("7.2.6 Minimum Set back")
q2 = "The distance of the non-farm building from the boundary line of the plot shall be at least 9 meters on all sides except the guard room."
pg2 = c2.at(q2)
fh += [mk(k, 9, "7.2.6", q2, pg2, condition="non-farm building") for k in SB_KEYS]
AGRI_NOTE = ("3.2.2.7 Note-2", "Other activities permitted in agriculture use: 50% of the activity's base FAR (e.g. industry 2.0 -> 1.0).",
             "50 percent of permissible base FAR of the activity.")
add("IV Agriculture", "Farmhouse", "agriculture-farmhouse", fh,
    [AGRI_NOTE, ("7.2.7", "Tree plantation on 50% of plot, at least 100 trees per hectare.", "Tree plantation shall be done on 50 percent of the plot in which at least 100 trees planted per hectare.")])
q = "2 Dairy Farms 20% ≥7 0.20 0.20"
pg = c.at(q)
df = r321("2 Dairy Farms 2000 7", [("2 Dairy Farms 2000 7", "plot.min_area", 2000, {}), ("2 Dairy Farms 2000 7", "road.min_width", 7, {})])
df += [one("7.3.2 Minimum Plot Size", "plot.min_area", 1000, "7.3.2", "The minimum plot size for dairy farm/ gaushala shall be 1000 square meters.")]
df += [mk("coverage.max", 0.20, "3.2.2.7", q, pg), mk("far.base", 0.20, "3.2.2.7", q, pg), mk("far.max", 0.20, "3.2.2.7", q, pg),
       h323("2 Dairy Farms No restriction", "no_restriction")]
c3 = Cur("7.3.6 Minimum Setback")
for q3 in ["≥ 1000 to < 4000 6", "≥ 4000 up to < 7000 9", "≥ 7000 up to < 15000 10", "≥ 15000 10"]:
    m = re.fullmatch(r"≥ (\d+)(?: (?:to|up to) < (\d+))? (\d+)", q3)
    pg3 = c3.at(q3)
    rng = [int(m.group(1)), int(m.group(2)) if m.group(2) else None]
    df += [mk(k, int(m.group(3)), "7.3.6", q3, pg3, plot=rng, condition="setbacks on all sides") for k in SB_KEYS]
add("IV Agriculture", "Dairy Farms", "agriculture-dairy-farm", df, [AGRI_NOTE])

# ================= V INDUSTRIAL =================
IND_NOTES = [N_MFAR, N_ABOVE15, ("7.1.6", "Up to 15 m: 3.2.4.8; above 15 m: 3.2.4.9.", "Minimum setbacks for industrial buildings, flatted factories, data centres and MSME units up to 15- meter height shall be per paragraph 3.2.4.8"),
             ("7.1.5", "Hostels/dormitories in industrial areas permitted up to 20% of FAR.", "both in-situ and private development of hostels and dormitories in industrial areas shall be permitted, max. up to 20% of FAR."),
             ("7.1.8", "Guard/generator room in 5% of plot (max 50 sqm up to 4000 sqm plots; 100 sqm above) allowed in setback near entrance.",
              "Provision for construction of guard room, generator room in 5 percent of plot area")]
ind = r321("1 Industrial Buildings (other than MSME) No restriction", [("MSME) No restriction 9 7 (in agriculture land use)", "plot.min_area", "no_restriction", {}),
                                                                      ("MSME) No restriction 9 7 (in agriculture land use)", "road.min_width", 9, {}),
                                                                      ("7 (in agriculture land use)", "road.min_width", 7, {"condition": "in agriculture land use"})])
ind += far_block("1 Industrial Buildings (other than MSME) Max.", "MSME) Max. coverage after ensuring setbacks", "3.2.2.7",
                 ["<12m 2.00 2.00", "≥12 to <24m 2.50 5.00", "≥24 to <45m 2.50 8.75", "≥45m 2.50 Unrestricted"], None)
ind += [h323("1 Industrial buildings (other than MSME) No Restriction", "no_restriction")] + SB_IND
add("V Industrial", "Industrial Buildings (other than MSME)", "industrial-general", ind, IND_NOTES)
c = Cur("2 Flatted factories/ MSME/ Data Centers")
FF = far_rows(c, "3.2.2.7", ["<12m 3.00 3.00", "≥12 to <24m 3.00 6.00"], None)
q = "Max. coverage after ensuring setbacks ≥24 to <45m 3.00 10.50"
pg = c.at(q)
FF += [mk("coverage.max", "after_setbacks", "3.2.2.7", q, pg), mk("far.base", 3.0, "3.2.2.7", q, pg, road=[24, 45]), mk("far.max", 10.5, "3.2.2.7", q, pg, road=[24, 45])]
FF += far_rows(c, "3.2.2.7", ["≥45m 3.00 Unrestricted"], None)
add("V Industrial", "Flatted factories", "industrial-flatted-factory",
    r321("2 Flatted factories No restriction 12", [("2 Flatted factories No restriction 12", "plot.min_area", "no_restriction", {}),
                                                   ("2 Flatted factories No restriction 12", "road.min_width", 12, {})])
    + FF + [h323("2 Flatted factories/ Data Centers No Restriction", "no_restriction")] + SB_IND, IND_NOTES)
add("V Industrial", "Data Centers", "industrial-data-center",
    r321("3 Data Centers No restriction 12", [("3 Data Centers No restriction 12", "plot.min_area", "no_restriction", {}),
                                              ("3 Data Centers No restriction 12", "road.min_width", 12, {})])
    + FF + [h323("2 Flatted factories/ Data Centers No Restriction", "no_restriction")] + SB_IND, IND_NOTES)
add("V Industrial", "MSME", "industrial-msme",
    r321("4 MSME No restriction 9", [("4 MSME No restriction 9", "plot.min_area", "no_restriction", {}), ("4 MSME No restriction 9", "road.min_width", 9, {})])
    + [one("7.1.3 Means of Access", "road.min_width", 7, "7.1.3", "units) 7-meters (Agriculture Use Zones)", condition="agriculture use zone")]
    + FF + [h323("3 MSME No Restriction", "no_restriction")] + SB_IND, IND_NOTES)

# ================= VI MIXED USE =================
mu = r321("VI Mixed Use Refer Chapter-8", [("18/24 (based on whether the population of development area is less than or greater than 10 lakhs", "road.min_width", 18, {"condition": "development area population < 10 lakh"}),
                                           ("18/24 (based on whether the population of development area is less than or greater than 10 lakhs", "road.min_width", 24, {"condition": "development area population > 10 lakh"})])
mu += [one("8.1.3 Development Standards", "plot.min_area", "no_restriction", "8.1.3", "Minimum Plot Size No restriction No restriction No restriction No restriction No restriction")]
c = Cur("8.1.3.1 Floor Area Ratio (FAR)")
for q, ac in [("MU Built-up Area 2.00 NA NA 2.00 1.00 1.00 4.00 2.00 3.00 7.00 2.00 UR UR", "built_up"),
              ("MU non-built-up Area 2.50 NA NA 2.50 1.25 1.25 5.00 2.50 3.75 8.75 2.50 UR UR", "non_built_up")]:
    pg = c.at(q)
    t = q.split(" Area ")[1].split(" ")
    base = num(t[0])
    for rng, mx in [([None, 12], t[3]), ([12, 24], t[6]), ([24, 45], t[9]), ([45, None], t[12])]:
        mu.append(mk("far.base", base, "8.1.3.1", q, pg, road=rng, ac=ac))
        mu.append(mk("far.max", "unrestricted" if mx == "UR" else num(mx), "8.1.3.1", q, pg, road=rng, ac=ac))
mu += [h323("VI Mixed Use No Restriction", "no_restriction")] + SB_COMM
add("VI Mixed Use", "Mixed Use", "mixed-use", mu,
    [N_ABOVE15, ("8.1.3", "Setbacks 'as applicable for higher use'; coverage subject to setbacks; mixing 0-100% (MP zones/layout plots).", "Minimum Setbacks As applicable for higher use"),
     ("8.1.3 Note-2", "Plot size must meet the minimum for the higher use (3.2.1).", "The plot size shall be equal to or more than the minimum plot size requirements for higher use as defined in paragraph 3.2.1."),
     ("8.1.3 Note-3", "Mixing in single/multi-unit plots keeps 4.1.4 height limits.", "For mixing in plots identified as single and multi-units, the height restrictions as defined under paragraph 4.1.4 shall prevail."),
     ("8.1.3.1 Note-3", "Along 18/24 m roads (8.1.2(d)) base FAR and purchasable conditions of the principal use apply, not this table.",
      "For 8.1.2 (d), base FAR of principal use shall be availed, and purchasable FAR and premium purchasable FAR conditions of the principal use shall prevail."),
     ("8.1.3.1 Note-2", "Bazaar street FAR per 5.1.4.", "The FAR of Bazaar Streets shall be as per paragraph 5.1.4.")])

# ================= VII RECREATIONAL =================
c = Cur("Recreational 1 Stadium/ Sports Complex 20%")
q = "1 Stadium/ Sports Complex 20% ≥12m 0.4 0.4"
pg = c.at(q)
st = r321("1 Stadium/ Sports Complex No restriction 18", [("1 Stadium/ Sports Complex No restriction 18", "plot.min_area", "no_restriction", {}),
                                                         ("1 Stadium/ Sports Complex No restriction 18", "road.min_width", 18, {})])
st += [mk("coverage.max", 0.20, "3.2.2.7", q, pg), mk("road.min_width", 12, "3.2.2.7", q, pg, note="road band printed in FAR table"),
       mk("far.base", 0.4, "3.2.2.7", q, pg), mk("far.max", 0.4, "3.2.2.7", q, pg), h323("1 Stadium/ Sports Complex No Restriction", "no_restriction")]
add("VII Recreational", "Stadium/ Sports Complex", "recreational-stadium", st, [N_ABOVE15])
q = "2 Amusement Park 20% ≥12m 1.0 1.0"
pg = c.at(q)
ap = r321("2 Amusement Park No restriction 18", [("2 Amusement Park No restriction 18", "plot.min_area", "no_restriction", {}),
                                                ("2 Amusement Park No restriction 18", "road.min_width", 18, {})])
ap += [mk("coverage.max", 0.20, "3.2.2.7", q, pg), mk("road.min_width", 12, "3.2.2.7", q, pg, note="road band printed in FAR table"),
       mk("far.base", 1.0, "3.2.2.7", q, pg), mk("far.max", 1.0, "3.2.2.7", q, pg), h323("2 Amusement Park No Restriction", "no_restriction")]
add("VII Recreational", "Amusement Park", "recreational-amusement-park", ap, [N_ABOVE15])
add("VII Recreational", "Memorial", "recreational-memorial",
    r321("3 Memorial No restriction 9", [("3 Memorial No restriction 9", "plot.min_area", "no_restriction", {}), ("3 Memorial No restriction 9", "road.min_width", 9, {})])
    + [h323("3 Memorial No Restriction", "no_restriction")], [N_ABOVE15])

# ================= VIII TRANSPORTATION =================
TR_FAR = far_block("1 Multi-level Parking/ Bus Terminal/ Transportation Hub", "Transportation Hub Max. coverage after ensuring setbacks", "3.2.2.7",
                   ["≥12 to <24m 1.50 3.00", "≥24 to <45m 1.50 5.25", "≥45m 1.50 Unrestricted"], None)
mlp = r321("1 Multi-level Parking 800", [("800 for built-up area", "plot.min_area", 800, {"ac": "built_up"}),
                                         ("1000 for non-built-up area", "plot.min_area", 1000, {"ac": "non_built_up"}),
                                         ("9 (built up)", "road.min_width", 9, {"ac": "built_up"}),
                                         ("12 (non built up)", "road.min_width", 12, {"ac": "non_built_up"})])
c = Cur("3.3.4.12 Multi-level parking Under the parking spaces")
for q, key, val, kw in [("In case of built-up area, the facility may be provided in 750 square meters.", "plot.min_area", 750, {"ac": "built_up"}),
                        ("FAR of 3.0 shall be allowed.", "far.max", 3.0, {}),
                        ("If the height of the parking block is up to 15 meters, the minimum set-back shall be 3 meters", "setback.all_sides", 3, {"h": [None, 15]})]:
    mlp.append(mk(key, val, "3.3.4.12", q, c.at(q), **kw))
mlp += TR_FAR + [h323("1 Multi-level Parking No Restriction", "no_restriction")]
add("VIII Transportation", "Multi-level Parking", "transport-multi-level-parking", mlp,
    [N_MFAR, N_ABOVE15, ("3.3.4.12(vi)", "Up to 25% of floor area may be commercial/office/entertainment.",
                         "a maximum of 25 percent of the total floor area can be used for commercial/office and entertainment purposes.")])
add("VIII Transportation", "Bus Terminal", "transport-bus-terminal",
    r321("2 Bus Terminal No restriction 12", [("2 Bus Terminal No restriction 12", "plot.min_area", "no_restriction", {}), ("2 Bus Terminal No restriction 12", "road.min_width", 12, {})])
    + TR_FAR + [h323("2 Bus Terminal No Restriction", "no_restriction")], [N_MFAR, N_ABOVE15])
add("VIII Transportation", "Transportation Hub", "transport-hub",
    r321("3 Transportation Hub No restriction 12", [("3 Transportation Hub No restriction 12", "plot.min_area", "no_restriction", {}), ("3 Transportation Hub No restriction 12", "road.min_width", 12, {})])
    + TR_FAR + [h323("3 Transportation Hub No Restriction", "no_restriction")], [N_MFAR, N_ABOVE15])

# ================= Parks (3.2.2.7) =================
c = Cur("Parks and Open Spaces")
po = []
for q, ac in [("Open spaces (Built-up area) 5% 0.1*", "built_up"), ("Open spaces (Non-Built-up area) 5% 0.1*", "non_built_up")]:
    pg = c.at(q)
    po += [mk("coverage.max", 0.05, "3.2.2.7", q, pg, ac=ac), mk("far.base", 0.1, "3.2.2.7", q, pg, ac=ac)]
add("Parks and Open Spaces (3.2.2.7; not a row of 3.2.1)", "Open spaces", "parks-open-spaces", po,
    [("3.2.2.7 Note-3", "FAR 0.1 is only for ancillary use.", "*Note-3: Only for ancillary use.")])

# ================= All occupancies > 15 m =================
add("All occupancies", "All occupancy buildings with height more than 15 m (other than plotted single units up to 15 m / multi-units up to 17.5 m)",
    "all-occupancies-height-above-15m", SB_ABOVE15,
    [("3.2.4.9 Note-1", "On two or more roads, the side toward the wider road is the front.", "the side of the building towards the wider road shall be considered as the front."),
     ("3.2.4.9 Note-2", "Alternative stepped setbacks: up to 33 m -> 6 m all sides at ground with one setback above; 33-45 m -> 8 m; >45-51 m -> 10 m with two setbacks; shortfall compensated on upper floors.",
      "Up to height of 33m, with one setback on the subsequent floors, the minimum setback on all fours sides on ground floor shall be 6m."),
     ("3.2.4.9 Note-3", "Margin between two blocks = setback for the higher block or 6 m, whichever is higher; block length max 200 m.",
      "The margin between two blocks shall be the required setback based on the height of the higher block or 6m whichever is higher."),
     ("3.2.4.9 Note-4", "Varying-height blocks: edge setback by the higher block along that edge.", "the setbacks to be left along the edges of the plots shall be based on the height of the higher building block along that edge."),
     N_ABOVE15])

# ================= Room minimums =================
rooms = []
c = Cur("3.3.1 Room Sizes and Dimensions 3.3.1.1 Habitable rooms")
for q, name in [("a) Single room 9.5 2.4 2.75", "only_one_room.single_room"),
                ("b) EWS/LIG unit with one multipurpose room 12.5 2.4 2.75", "only_one_room.ews_lig_multipurpose_room"),
                ("a) First room 9.5 2.4 2.75", "two_rooms.first_room"),
                ("b) Second room 7.5 2.1 2.75", "two_rooms.second_room"),
                ("1) First room 9 2.4 2.75", "two_rooms.ews_lig.first_room"),
                ("2) Second room 6.5 2.1 2.75", "two_rooms.ews_lig.second_room"),
                ("1) Single bedded room 7.5 2.4 2.75", "hostel.single_bedded_room"),
                ("2) Double bedded room 12.5 3 2.75", "hostel.double_bedded_room")]:
    pg = c.at(q)
    a, w, h = q.split(" ")[-3:]
    for suf, val, unit in [("area", a, "m2"), ("width", w, "m"), ("height", h, "m")]:
        rooms.append(dict(mk(f"room.min.{name}.{suf}", num(val), "3.3.1.1", q, pg), unit=unit))
c = Cur("3.3.1.2 Kitchen")
for q, name in [("i) Kitchen with dining 7.50 2.10 2.75", "kitchen_with_dining"),
                ("ii) Kitchen without dining 5.00 1.80 2.75", "kitchen_without_dining"),
                ("iii) Kitchen without a separate store 4.50 1.80 2.75", "kitchen_without_separate_store"),
                ("iv) Kitchen in an EWS/LIG unit 3.30 1.80 2.75", "kitchen_ews_lig"),
                ("v) Pantry 3.00 1.40 2.40", "pantry")]:
    pg = c.at(q)
    a, w, h = q.split(" ")[-3:]
    for suf, val, unit in [("area", a, "m2"), ("width", w, "m"), ("height", h, "m")]:
        rooms.append(dict(mk(f"room.min.{name}.{suf}", num(val), "3.3.1.2", q, pg), unit=unit))
q = "vi) Commercial kitchen 50 sqm or 25 percent of floor area whichever is minimum."
rooms.append(dict(mk("room.min.commercial_kitchen.area", 50, "3.3.1.2", q, c.at(q)), unit="m2",
                  value_note="50 sqm or 25 percent of floor area whichever is minimum"))
c = Cur("3.3.1.3 Bathrooms and Water Closet")
for q, items in [("Minimum area of an independent bathroom shall be 1.5 square meters, and its minimum width shall be 1.0 meters",
                  [("bathroom.area", 1.5, "m2"), ("bathroom.width", 1.0, "m")]),
                 ("Minimum area of an independent water closet/powder room shall be 1.1 square meter, and its minimum width shall be 0.9 meters",
                  [("water_closet.area", 1.1, "m2"), ("water_closet.width", 0.9, "m")]),
                 ("The height of a bathroom or water closet measured from floor surface to the bottom of ceiling shall not be less than 2.2 meter",
                  [("bathroom_or_wc.height", 2.2, "m")]),
                 ("Minimum floor area of a combined bathroom and water closet shall be at least 2.8 square meters, and its minimum width shall be at least 1.2 meters",
                  [("combined_bath_wc.area", 2.8, "m2"), ("combined_bath_wc.width", 1.2, "m")])]:
    pg = c.at(q)
    for k, v, u in items:
        rooms.append(dict(mk(f"room.min.{k}", v, "3.3.1.3", q, pg), unit=u))
c = Cur("3.3.1.1 Habitable rooms")
for q, k, v in [("The minimum clear head room under a beam, folded plates or eaves shall be 2.4 m.", "room.min.habitable.clear_headroom_under_beam", 2.4),
                ("A minimum door width of 900 mm shall be provided for all rooms in public buildings.", "room.min.door_width_public_buildings_mm", 900),
                ("The minimum height of habitable room in commercial, institutional and assembly buildings shall be 3.00 meters.", "room.min.habitable.height_commercial_institutional_assembly", 3.00)]:
    rooms.append(mk(k, v, "3.3.1.1(ii)", q, c.at(q)))
rooms[-2]["unit"] = "mm"
for r in rooms:
    r["when"] = {"plot_area_m2": None, "road_width_m": None, "height_m": None, "area_class": None}

# ================= Purchasable FAR 9.2 =================
c = Cur("9.2 Purchasable & Premium Purchasable FAR 9.2.1 Permissibility")


def Q(q):
    return {"quote": q, "pdf_page": c.at(q, maxjump=8000)}


pf = {
    "clause": "9.2",
    "permissibility": [dict(summary="Only on vacant plot / construction not begun / new additional building / additional floors where structure designed for it / occupied buildings after structural safety certification.",
                            clause="9.2.1(i)", **Q("purchasable and premium purchasable FAR in built-up and non-built-up areas shall be permissible to the Applicant only in the following cases"))],
    "eligibility": [
        dict(summary="Purchasable FAR on min 9 m road for residential plotted (built-up and non-built-up) and group housing in built-up areas; all others need ROW >= 12 m.",
             clause="9.2.1(ii)", min_road_m={"plotted_residential": 9, "group_housing_built_up": 9, "others": 12},
             **Q("Purchasable FAR shall be allowed on minimum 9-m for residential plotted development in built up and non-built up, and group housing in built up areas.")),
        dict(summary="Criteria: height-based setbacks provided; group housing units allowed in relation to PFAR; structural safety; fire NOC; parking for total floor area after purchase.",
             clause="9.2.2(i)", **Q("Provision of setback according to the height of the building shall be made as per the standards prescribed in the building byelaws.")),
        dict(summary="Not a matter of right; decided by Vice Chairman on technical committee recommendation (setback, structural safety, fire safety, parking, infrastructure adequacy).",
             clause="9.2.4(iv)", **Q("Purchasable FAR is an enabling provision and shall not be permitted to any applicant as a matter of right.")),
    ],
    "computation_table": [],
    "notes": [],
    "plotted_table_note3": [],
    "charge_formula": {},
    "p_factor_table": [],
}
c = Cur("9.2.3 Computation of Purchasable & Premium Purchasable FAR The computation")
for q, rng, b in [("Up to 12m B1 Up to 20% of B1 Up to 20% of B1 140% of B1", [None, 12], "B1"),
                  ("≥12 to <24m B2 Up to 50% of B2 Up to 50% of B2 200% of B1", [12, 24], "B2"),
                  ("≥24 to <45m B3 Up to 100% of B3 Up to 150% of B3 350% of B1", [24, 45], "B3"),
                  ("≥45m B4 Up to 100% of B4 Unrestricted Unrestricted", [45, None], "B4")]:
    parts = re.findall(r"Up to (\d+)% of B\d|(\d+)% of B1|Unrestricted", q)
    pg = c.at(q)
    row = {"road_width_m": rng, "base": b, "quote": q, "pdf_page": pg, "printed_page": pg - 3, "clause": "9.2.3"}
    toks = re.findall(r"Up to \d+% of B\d|\d+% of B1|Unrestricted", q)
    row["pfar"], row["ppfar"], row["mfar"] = toks[0], toks[1], toks[2]
    pf["computation_table"].append(row)
for cl, s, q in [("9.2.3 Note-1", "Where chapter-3 to chapter-7 limits differ from this table, the chapter figures prevail (Appendix-16).",
                  "In case of any difference in the prescribed limits of maximum permissible FAR in chapter-3 to chapter-7 and the table above, the figures in respective chapters will prevail."),
                 ("9.2.3 Note-2", "PFAR, PPFAR, MFAR rounded to second decimal.", "PFAR, PPFAR and MFAR calculated above shall be rounded off to second decimal."),
                 ("9.2.3 Note-3", "CONTRADICTION: text says plotted max permissible FAR is 2.0 irrespective of road width, but the table that follows gives 2.25 (35-150) and 2.50 (all larger slabs), matching 3.2.2.1/4.1.6.",
                  "In case of residential plotted development for both single and multi-units, the maximum permissible (purchasable) FAR is 2.0 irrespective of the width of the approach road, as follows:")]:
    d = dict(clause=cl, summary=s, **Q(q))
    pf["notes"].append(d)
for q in ["≥35 - 150 2.00 2.25", "≥150 - 300 1.80 2.50", "≥300 - 500 1.75 2.50", "≥500 - 1200 1.50 2.50", "≥1200 1.25 2.50"]:
    m = re.fullmatch(r"≥(\d+)(?: - (\d+))? ([\d.]+) ([\d.]+)", q)
    pg = c.at(q)
    pf["plotted_table_note3"].append({"plot_area_m2": [int(m.group(1)), int(m.group(2)) if m.group(2) else None], "far.base": float(m.group(3)),
                                      "far.max": float(m.group(4)), "quote": q, "pdf_page": pg, "printed_page": pg - 3, "clause": "9.2.3 Note-3"})
pf["charge_formula"] = dict(clause="9.2.5", formula="C = Le x Rc x P/Pp",
                            definitions={"C": "Charge", "Le": "Proportional land requirement = FP / FAR (sq.m.)",
                                         "FP": "Permissible additional floor area (sq.m.) as per PFAR/PPFAR",
                                         "FAR": "Permissible FAR as per Master Plan / Byelaws (Base FAR)",
                                         "Rc": "Current rate of land = DM circle rate; else Authority's current residential rate",
                                         "P/Pp": "Factor coefficient by land use (P for PFAR, Pp for PPFAR)"},
                            **Q("C = Le x Rc x P/Pp"))
pf["charge_formula"]["le_quote"] = "i.e. FP ÷ FAR"
c.at("i.e. FP ÷ FAR")
pf["charge_formula"]["rc_note_quote"] = "The current rate of land refers to the circle rate determined by the District Magistrate"
c.at(pf["charge_formula"]["rc_note_quote"])
for q, cat in [("1 Commercial 0.50 1.00", "Commercial"), ("2 Mixed Use 0.45 0.90", "Mixed Use"),
               ("3 Office Buildings / Institutional 0.45 0.90", "Office Buildings / Institutional"), ("4 Hotels 0.40 0.80", "Hotels"),
               ("5 Residential (Plotted) 0.40 -", "Residential (Plotted)"), ("6 Residential (Group Housing) 0.40 0.80", "Residential (Group Housing)"),
               ("7 Industrial 0.40 0.80", "Industrial"), ("8 Community Facilities and Infrastructure 0.20 0.40", "Community Facilities and Infrastructure")]:
    pg = c.at(q)
    t = q.split(" ")
    pf["p_factor_table"].append({"land_use": cat, "P": num(t[-2]), "Pp": num(t[-1]), "quote": q, "pdf_page": pg, "printed_page": pg - 3, "clause": "9.2.5"})
q = "Total Charge Rs 9,52,00,000"
pf["worked_example"] = dict(summary="Group housing, non-built-up, plot 2000 sqm, road 30 m, Rc 35000 Rs/sqm: PFAR 2.5 -> FP 5000, Le 2000, P 0.40, C Rs 2,80,00,000; PPFAR availed 3.0 -> FP 6000, Le 2400, Pp 0.80, C Rs 6,72,00,000; total Rs 9,52,00,000.",
                            clause="9.2.5 Example", **Q(q))
for k in ("permissibility", "eligibility", "notes"):
    for d in pf[k]:
        d["printed_page"] = d["pdf_page"] - 3
for d in (pf["charge_formula"], pf["worked_example"]):
    d["printed_page"] = d["pdf_page"] - 3

out = {"source": {"title": "Uttar Pradesh Development Authority Building Construction and Development Byelaws 2025",
                  "version": "PRF3, 3 July 2025", "government_order": "GO 1323/2025 (supersedes 2008 bye-laws)",
                  "url": "https://invest.up.gov.in/wp-content/uploads/2026/08/Model_Building_Byla_250826.pdf",
                  "extracted_from": "pages.txt (per-page text); printed page = PDF page - 3",
                  "conventions": "when ranges [from_inclusive, to_exclusive], null = unbounded/not applicable; value '-' = cell printed as '-'; height_m [null,15] marks setback tables titled 'height up to 15-meters' (3.2.4.2-3.2.4.8)"},
       "categories": cats, "room_minimums": rooms, "purchasable_far": pf,
       "unclear": json.load(open(SP + "/unclear.json", encoding="utf-8"))}
json.dump(out, open(SP + "/up2025-extract.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok", len(cats), sum(len(x["values"]) for x in cats), len(rooms))
