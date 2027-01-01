"""Writes third-list.json for the sheet builder: for every value the second reading left open, each
of its cases with the figure of the readers (never of the sheet), the judges' verdict and the words.
Values come from reader A, reader B and the two judges; where all agree the case is settled."""
import json,re,sys,collections
from compare import A,B,every
sys.stdout.reconfigure(encoding='utf8')
R='C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App/'
J={x['no']:x for f in('judge-1','judge-2') for x in json.load(open(f+'.json',encoding='utf8'))}
import to_judge as T   # gives every[] -> number
CASE=("plot_area","road_width","height","area_class","condition")
text=lambda c: json.dumps(c or {},sort_keys=True)
def num(x,key):
    """The figure a reader or a judge wrote: '20 %', '3.0', 'below 100 (...)', 'no largest plot'."""
    if isinstance(x,(int,float)): return float(x)
    s=str(x).strip().lower()
    if key=='plot.max_area' and s.startswith(('no ','no_')): return 'no_restriction'
    if key=='far.purchasable.share' and s.startswith('no'): return 'no_restriction'
    if key=='setback.second_road' and 'front' in s: return 'front'
    if s.startswith(('no restriction','no_restriction','unrestricted')): return 'no_restriction'
    if key=='coverage.max' and s.startswith(('the largest cover','maximum','after')): return 'after_setbacks'
    if s.startswith('never applies'): return None
    m=re.search(r'\d+(?:\.\d+)?',s)
    if not m: return s
    v=float(m[0]); return v/100 if re.match(r'\s*%',s[m.end():]) else v
same=lambda a,b: a==b or (isinstance(a,(int,float)) and isinstance(b,(int,float)) and abs(a-b)<1e-9)

# ---- the words beside a value that is settled or printed two ways, by judge's number or by rule
OPEN={
3:"The bye-law prints two figures for the least plot of a dairy farm: 1000 m² in clause 7.3.2 (PDF page 111) and 2000 m² in clause 3.2.1 (page 50). From 2000 m² both are met; between the two the sheet says that it is not known.",
12:"Clause 9.2.5 (PDF page 121) prints 0.50 for commercial uses and 0.40 for hotels, and names service apartments in neither. The sheet uses 0.50, the dearer.",
43:"The bye-law prints two figures for this road: 5.00 (PDF page 53) in clause 3.2.2.3 and 5.25 (PDF page 93) in clause 5.2.5. The sheet uses 5.00, the lower.",
54:"Clauses 3.2.1 and 5.3.3 (PDF pages 49, 94) print 9 m for this hotel, the zoning table 15.3.2 (page 163) 12 m. The sheet uses 9 m; a road of 12 m meets both.",
55:"Clause 3.2.1 (PDF page 49) prints 6 m for this hotel in a built-up area, the zoning table 15.3.2 (page 163) 9 m; in a residential area clause 5.3.3 (page 94) asks 9 m. A road of 9 m meets all.",
56:"Clause 3.2.1 (PDF page 49) prints both 6 m and 12 m for this hotel on a plot above 2000 m², clause 5.3.3 (page 94) 12 m. A road of 12 m meets all; below it the sheet says that it is not known.",
63:"Clause 9.2.1(ii) (PDF page 119) lets floor area be bought from a road of 12 m, while clause 3.2.2.3 (page 55) prints a bought ratio for a narrower road. The sheet uses 12 m, the stricter.",
64:"Clause 9.2.1(ii) (PDF page 119) lets floor area be bought from a road of 12 m, while clauses 3.2.2.3 and 5.2.5 (pages 52, 53, 93) print a bought ratio for a narrower road. The sheet uses 12 m, the stricter.",
67:"For this station outside a built-up area clauses 3.2.1 and 3.2.2.3 (PDF pages 49, 54) print 24 m, clause 5.5.3 and the zoning table 15.3.2 (pages 99, 163) 18 m. A road of 24 m meets all; between the two the sheet says that it is not known.",
76:"Clauses 3.2.1 and 5.2.3 (PDF pages 49, 92) print 6 m for a shop in a built-up area, the zoning table 15.3.2 (page 163) 9 m. The sheet uses 6 m; a road of 9 m meets both.",
92:"The zoning table 15.3.2 (PDF page 164) prints 18 m in one row and, in built-up and residential zones, 24 m in another. The sheet uses 18 m; a road of 24 m meets both.",
93:"Clause 6.3.3 (PDF page 106) prints 12 m for a marriage hall on a plot up to 3000 m², the zoning table 15.3.2 (page 165) 18 or 24 m. The sheet uses 12 m; a road of 24 m meets both.",
94:"Clause 3.2.1 (PDF page 50) prints no least road for a religious building, the zoning table 15.3.2 (page 164) 12 m, and 18 m in agriculture and highway zones. The sheet uses 3.2.1.",
97:"On a road of exactly 12 m clause 3.2.2.7 prints 2.50 and clause 7.1.5 (PDF page 109) 2.00. Above 12 m 2.50 is plain; the sheet uses it from 12 m.",
98:"On a road of exactly 12 m clause 3.2.2.7 gives 5.00 and clause 7.1.5 (PDF page 109) 2.00. Above 12 m 5.00 is plain; the sheet uses it from 12 m.",
135:"The ratio of this slice is plain. How the slices below it add up is not: clause 3.2.2 (PDF page 51) says “telescopically” and also “beginning from one level below”. The sheet works every slice from zero.",
144:"For a multi-unit house on a plot under 300 m² clause 3.2.4.1 (PDF page 64) prints 15 m, clauses 3.2.3 and 4.1.4 (pages 62, 83) 17.5 m. The sheet uses 15 m, the lower.",
149:"The bye-law prints two figures for the least plot of a parking building in a built-up area: 750 m² in clause 3.3.4.12 (PDF page 81) and 800 m² in clause 3.2.1 (page 51). From 800 m² both are met; between the two the sheet says that it is not known.",
}
OPEN[136]=OPEN[137]=OPEN[135]
MET={4,57,150}  # larger than every printed figure: this case itself is settled
FAR12={'far.max':"A road of exactly 12 m stands in two columns of the table of this use, with {x:.2f} and {o} (PDF page {p}). It belongs to the wider one, {x:.2f}: clause 9.2.1(ii) (PDF page 119) says “12 m and above”, and so do the tables of chapter 3."}
SHARE12="A road of exactly 12 m stands in two rows of § 9.2.3 (PDF page 119), 50 % and 20 %. It belongs to the row from 12 m, 50 %: clause 9.2.1(ii) on the same page says “12 m and above”."
NOBUY="The table of this use prints no floor area above the base{w}, so nothing can be bought: by § 9.2.3 Note-1 the figures of the use's own chapter go before the general table (PDF page 119)."

# What the judges said with a settled figure: where it is another one.
Z="(table 15.3.2, PDF page {}, with condition {} of clause 15.3.3, page 167)."
CONDITION={
('da-commercial-office','road.min_width'):"In a residential zone 24 m for an office of the government, a corporation or a business; there a private office or a bank may take up to 25 % of the floor area allowed "+Z.format(164,'3 and 6').replace('condition ','conditions ',1),
('da-commercial-wholesale-market','road.min_width'):"In a mixed-use zone 24 m "+Z.format(163,'3'),
('da-community-education-degree-college','road.min_width'):"In a built-up or a residential zone 24 m for a technical, management or similar institute "+Z.format(164,'3'),
('da-community-education-secondary','road.min_width'):"In an agriculture or a highway facility zone 18 m "+Z.format(164,'2'),
('da-commercial-bazaar-street','far.purchasable.factor'):"A plot used wholly for another permitted use pays the factor of that use.",
('da-mixed-use','far.purchasable.factor'):"On a layout plot along a road of 18 or 24 m (clause 8.1.2 d) the factor of the highest use holds: 0.50 with commerce.",
('da-residential-group-housing','road.min_width'):"For one plot of group housing. A layout of several projects needs 12 m above 1000 m² (clause 3.1.1.3, Note a).",
**{('da-mixed-use',f'setback.{side}'):"By the setbacks of commercial buildings, which hold where commerce is the highest use on the plot; else the table of the highest use holds (clause 8.1.3)." for side in ('front','rear','side_1','side_2')},
}
second=json.load(open('v5-review/review/verified-list.json',encoding='utf8')) if __import__('os').path.exists('v5-review/review') else json.load(open('v5-review/verified-list.json',encoding='utf8'))
comp=json.load(open('v5-review/comparison.json',encoding='utf8'))
fig={}
for c in comp:
    t=isinstance(c['conditions'],list)
    for case,v in zip(c['conditions'] if t else [None],c['value'] if t else [c['value']]):
        for s in c['sheets']: fig[s,c['key'],text(case)]=v
no={}
# The judges' numbers are those of the list they were given: each must still name the same cases.
given=json.load(open('to-judge.json',encoding='utf8'))
assert [(x['group'],x['at']) for x in given]==[(x['group'],x['at'][:4]) for x in T.g.values()], 'the list the judges saw is not this one'
for i,x in enumerate(T.g.values(),1):
    pass
for e in every:
    a,b=A[e][0],B[e][0]
    k=next((n for n,x in enumerate(T.g.values(),1) if any(at==[e[1],e[2],json.loads(e[3])] for at in x['all'])),None)
    no[e[1],e[2],text(json.loads(e[3]))]=(k,a,b)
openkeys={(x['sheet'],x['key']) for x in second if x['status']!='verified'}
out=[];bad=[];tally=collections.Counter()
for s,key in sorted(openkeys):
    sheet=json.load(open(f'v6-shape/{s}.json',encoding='utf8'))
    v=next(v for v in sheet['values'] if v['key']==key)
    old=[text(x['case']) for x in second if x['sheet']==s and x['key']==key]
    for r in v.get('rows',[{}]):
        case={k:r[k] for k in CASE if r.get(k) is not None}
        held=r['value'] if 'value' in r else v['value']
        c=text(case); verdict,note,value='AGREE',None,None
        HAND=json.load(open('hand.json',encoding='utf8'))
        h=next((x for x in HAND if x['sheet']==s and x['key']==key and text(x['case'])==c),None)
        if h: value,note,verdict=h['value'],h['note'],h.get('verdict','AGREE')
        elif (s,key,c) in no:
            k,a,b=no[s,key,c]; va,vb=num(a['value'],key),num(b['value'],key)
            if k in J:
                j=J[k]; value=num(j['value'],key)
                if k in OPEN: verdict,note,value='OPEN',OPEN[k],va if same(va,vb) else None
                if k in MET: note=None; value=None
            else: value=va if va is not None else vb
            if value is None: value=vb if vb is not None else va
            # what the two readers say must be what the judge says, else it is for the hand list
            if k not in J and not (same(va,vb) or va is None or vb is None): bad.append((s,key,c,'readers differ',a['value'],b['value']))
            if verdict=='AGREE' and k in J and key in('far.max','far.purchasable.share') and case.get('road_width')==[12,24]:
                if key=='far.purchasable.share' and value==.5: note=SHARE12
                elif key=='far.max':
                    o=re.search(r'(\d\.\d+)',J[k]['other']); p=re.search(r'(?:S1 p|page )(\d+)',J[k]['other']); note=FAR12['far.max'].format(x=float(value),o=f'{float(o[1]):.2f}',p=p[1])
            if key=='far.purchasable.share' and value==0: note=NOBUY.format(w='' if case.get('road_width')==[12,24] else ' on a road below 12 m')
        elif (s,key,c) in fig: value=fig[s,key,c]
        elif 'condition' not in case or 'seats' in case['condition']:
            # The same reading, on a sheet that now also holds the road or the site the row is printed for.
            up=[text({a:b for a,b in case.items() if a not in drop}) for drop in(('road_width',),('plot_area','condition'))]
            hit=next((no[s,key,u] for u in up if (s,key,u) in no),None)
            if hit is None or (hit[0] in J): bad.append((s,key,c,'nobody read it','sheet',held)); continue
            va,vb=num(hit[1]['value'],key),num(hit[2]['value'],key)
            if not same(va,vb): bad.append((s,key,c,'readers differ',va,vb)); continue
            value=va
        else: bad.append((s,key,c,'nobody read it','sheet',held)); continue
        if not same(value,held): bad.append((s,key,c,'sheet',held,'reading',value,no.get((s,key,c),(None,))[0]))
        if s=='da-community-auditorium' and key in('coverage.max','far.base','far.max'):
            note="The bye-law prints this only for a built-up site under 4 hectares, and outside built-up areas for a site from 4 hectares with at least 4000 seats (clause 3.2.2.6, PDF page 58). For any other site it prints nothing, so the sheet finds no rule there."
        if (more:=CONDITION.get((s,key))) and verdict=='AGREE': note=f"{note} {more}" if note else more
        tally[verdict]+=1
        out.append(dict(sheet=s,key=key,case=case or None,value=held if same(value,held) else value,clause=r.get('clause',v['clause']),verdict=verdict,note=note))
if bad:
    for b in bad: print(*b,sep=' | ')
    sys.exit('nothing written')
json.dump(out,open('third-list.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print(len(openkeys),'values',len(out),'cases',tally,len(bad),'to look at')
for b in bad: print(*b,sep=' | ')
kv=collections.defaultdict(set)
for x in out: kv[x['sheet'],x['key']].add(x['verdict'])
print('settled',sum(v=={'AGREE'} for v in kv.values()),'two ways',[ '%s %s'%k for k,v in kv.items() if v!={'AGREE'}])
