import json,re,sys
sys.stdout.reconfigure(encoding="utf8")
R=r"C:/Users/arpra/claude-api-apps/apps/2026-12-25-arcazar-review/agent-runs/villa/expected.json"
T=open(sys.argv[1],encoding="utf8").read()
exp=json.load(open(R,encoding="utf8"))["rooms"]
card=T[T.index("Compare side by side Programme of rooms"):T.index("Every room the brief names is now a row")]
found=[(round(float(m[1])/0.09290304,1),m[2]) for m in re.finditer(r"([\d.]+) m² “([^”]+)”",card)]
print(len(exp),"rows expected;",len(found),"rows found")
left=list(found)
for n,c,a in exp:
    want=(a or 0)*c
    hit=next((f for f in left if a and abs(f[0]-want)<0.6),None) or (next((f for f in left if a is None and "terrace" in f[1]),None))
    print("ok " if hit else "MISSING",n,c,a,hit); 
    if hit: left.remove(hit)
print("beyond the list:",left)
