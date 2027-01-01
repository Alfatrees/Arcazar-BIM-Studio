"""Compares the two readings: one line per (sheet, key, case)."""
import json,collections,sys
sys.stdout.reconfigure(encoding='utf8')
G=json.load(open('open-groups.json',encoding='utf8')); 
every=[(g['group'],v['sheet'],v['key'],json.dumps(c,sort_keys=True)) for g in G for v in g['values'] for c in v['cases']]
def table(name):
    out={}
    for n,o in enumerate(json.load(open(name,encoding='utf8'))):
        for e in every:
            if e[0]!=o['group']: continue
            if o['sheets']!='all' and e[1] not in o['sheets']: continue
            if o['key']!='all' and (e[2] not in o['key'] if isinstance(o['key'],list) else e[2]!=o['key']): continue
            if o['cases']!='all' and e[3] not in [json.dumps(c,sort_keys=True) for c in o['cases']]: continue
            out.setdefault(e,[]).append(o)
    return out
A,B=table('reader-A.json'),table('reader-B.json')
if __name__=='__main__':
    print(len(every),len(A),len(B),'double',sum(len(v)>1 for v in A.values()),sum(len(v)>1 for v in B.values()))
    n=collections.Counter(); diff=collections.OrderedDict()
    for e in every:
        a,b=A.get(e,[None])[0],B.get(e,[None])[0]
        if a is None or b is None: n['missing']+=1; continue
        same=str(a['value'])==str(b['value'])
        n[('same' if same else 'other', 'O' in (a['rule'],b['rule']), )]+=1
        k=(e[0],str(a['value'])[:90],a['rule'],str(b['value'])[:90],b['rule'])
        if not same or 'O' in (a['rule'],b['rule']): diff.setdefault(k,[]).append(e)
    print(n,collections.Counter(A[e][0]['rule'] for e in every if e in A))
    for k,v in diff.items(): print(len(v),k,sorted({(x[1].replace('da-',''),x[2]) for x in v})[:2])
