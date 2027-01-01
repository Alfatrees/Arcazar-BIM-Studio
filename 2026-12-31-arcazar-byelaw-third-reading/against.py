"""Holds both readings against the value each sheet carries now."""
import json,collections,sys,re
from compare import A,B,every
sys.stdout.reconfigure(encoding='utf8')
P='C:/Users/arpra/claude-api-apps/apps/2026-12-31-arcazar-byelaw-third-reading/v5-sheets/'
C=("plot_area","road_width","height","area_class","condition"); sheets={}
def val(s,k,c):
    d=sheets.setdefault(s,json.load(open(P+s+'.json',encoding='utf8')))
    for v in d['values']:
        if v['key']==k:
            for r in v.get('rows',[v]):
                case={x:r[x] for x in C if r.get(x) is not None} if 'rows' in v else {}
                if json.dumps(case,sort_keys=True)==json.dumps(json.loads(c) or {},sort_keys=True): return r['value']
            return 'NO ROW '+str([ {x:r[x] for x in C if r.get(x) is not None} for r in v.get('rows',[])])[:200]
    return 'NO KEY'
def num(x):
    try: return float(x)
    except (TypeError,ValueError): return None
if __name__=='__main__':
    g=collections.OrderedDict()
    n=collections.Counter()
    for e in every:
        a,b=A[e][0],B[e][0]; v=val(*e[1:])
        clean=all(num(x['value']) is not None and num(x['value'])==num(v) and x['rule']!='O' for x in (a,b))
        n['clean' if clean else 'look']+=1
        if not clean: g.setdefault((e[0],e[2],str(v),str(a['value'])[:110]+' '+a['rule'],str(b['value'])[:110]+' '+b['rule']),[]).append((e[1][3:],e[3]))
    print(n)
    for k,v in g.items(): print(len(v),*k,v[0] if len(v)==1 else [v[0],v[-1][0]],sep=' | ')
