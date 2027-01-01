"""choose.py <model>: the model for the next runs. Always the owner's plan, never the key."""
import sys, json, httpx
c=httpx.Client(base_url="http://localhost:4173",timeout=60)
h={"Authorization":"Bearer "+c.post("/dev/sign-in",json={"person":"Exit test"}).json()["token"]}
r=c.put("/api/v1/ai/settings",headers=h,json={"pays":"plan","model":None if sys.argv[1]=="-" else sys.argv[1]}); r.raise_for_status(); s=r.json()
print({k:s[k] for k in("plan","pays","model","spare","thought")}); assert s["pays"]=="plan" and s["plan"]
