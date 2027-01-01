import json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
SP = sys.argv[1]
raw = open(SP + "/dl1/pages.txt", encoding="utf-8").read()
C = re.sub(r"\s+", " ", raw)
pages = {}
for m in re.finditer(r"=====PAGE (\d+)=====(.*?)(?======PAGE \d+=====|\Z)", raw, re.S):
    pages[int(m.group(1))] = re.sub(r"\s+", " ", m.group(2)).strip()
J = json.load(open(SP + "/up2025-extract.json", encoding="utf-8"))

STR_OK = {"after_setbacks": "after ensuring setbacks", "unrestricted": ("Unrestricted", " UR"), "no_restriction": "no restriction",
          "-": "-", "as_per_NMC_MCI_norms": "NMC/ MCI"}
fails, n, pagechk = [], 0, 0


def nums(q):
    return [float(x) for x in re.findall(r"\d+(?:\.\d+)?", q.replace(",", ""))]


def walk(o, path):
    global n, pagechk
    if isinstance(o, dict):
        if "quote" in o:
            n += 1
            q = re.sub(r"\s+", " ", o["quote"])
            if q not in C:
                fails.append((path, "quote not found", q))
            pg = o.get("pdf_page")
            if pg is not None:
                if q not in pages.get(pg, ""):
                    fails.append((path, f"quote not on pdf_page {pg}", q))
                else:
                    pagechk += 1
                if o.get("printed_page") != pg - 3:
                    fails.append((path, "printed_page != pdf-3", q))
                head = pages.get(pg, "").split(" ")[0]
                if head.isdigit() and int(head) != pg - 3:
                    fails.append((path, f"page header {head} != {pg-3}", q))
            if "value" in o:
                v = o["value"]
                if isinstance(v, (int, float)) and not isinstance(v, bool):
                    cands = {float(v)}
                    if o.get("key") == "coverage.max":
                        cands.add(round(v * 100, 6))
                    if not cands & set(nums(q)):
                        fails.append((path, f"value {v} not in quote", q))
                elif isinstance(v, str):
                    tok = STR_OK.get(v)
                    toks = tok if isinstance(tok, tuple) else (tok,)
                    if tok is None or not any(t.lower() in q.lower() for t in toks):
                        fails.append((path, f"string value {v} not evidenced", q))
            for k in ("far.base", "far.max", "P", "Pp"):
                if isinstance(o.get(k), (int, float)) and float(o[k]) not in nums(q):
                    fails.append((path, f"{k} {o[k]} not in quote", q))
        for k, v in o.items():
            walk(v, f"{path}.{k}")
    elif isinstance(o, list):
        for i, v in enumerate(o):
            walk(v, f"{path}[{i}]")


walk(J, "$")
print("quotes checked:", n, "page-verified:", pagechk, "failures:", len(fails))
for f in fails[:40]:
    print(f)
for c in J["categories"]:
    print(f'{c["category"]} | {c["id"]}: {len(c["values"])} values, {len(c["notes"])} notes')
print("rooms", len(J["room_minimums"]), "unclear", len(J["unclear"]))
