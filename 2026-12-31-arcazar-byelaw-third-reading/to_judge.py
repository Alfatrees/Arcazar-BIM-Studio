import json,collections
from compare import A,B,every
from against import val
g=collections.OrderedDict()
for e in every:
    a,b=A[e][0],B[e][0]; v=val(*e[1:])
    ALL=[e[1],e[2],json.loads(e[3])]
    if not(a['other_figures'] or b['other_figures'] or a['rule']=='O' or b['rule']=='O' or a['rule'] in 'LU'): continue
    k=(e[0],id(a),id(b),str(v)[:80])
    g.setdefault(k,dict(group=e[0],sheet_now=None if str(v).startswith('NO') else v,at=[],reader_A=a,reader_B=b,all=[]))
    g[k]['at'].append(ALL); g[k]['all'].append(ALL)
if __name__=='__main__':
    out=[]
    for i,x in enumerate(g.values(),1):
        if len(x['at'])>4: x['more']=len(x['at'])-4; x['at']=x['at'][:4]
        for r in ('reader_A','reader_B'): x[r]={k:x[r][k] for k in ('value','condition','clause','page_of_pdf','paper','rule','why','other_figures','stricter')}
        out.append({'no':i,**{k:v for k,v in x.items() if k!='all'}})
    json.dump(out,open('to-judge.json','w',encoding='utf8'),ensure_ascii=False,indent=1); print(len(out),len({x['group'] for x in out}))
