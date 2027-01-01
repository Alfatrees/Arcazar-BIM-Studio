import json,sys,pathlib
P="IN-UP-DA-2025-"
plotted=[P+"residential-plotted-single-unit",P+"residential-plotted-multi-unit"]
def fig(sheets,key,value,rows=(None,)):
    return [{"sheet":s,"key":key,**({} if r is None else {"row":r}),"value":value} for s in sheets for r in rows]
def way(sheets,key,method): return [{"sheet":s,"key":key,"method":method} for s in sheets]
shops=[P+"commercial-retail-shop"]; conv=[P+"commercial-convenience-shopping",P+"commercial-complex"]; mall=[P+"commercial-shopping-mall"]
Q=[
{"id":"slices","title":"How the floor area ratio is worked for a plot above 300 m²","clauses":["3.2.2.1"],"sheets":plotted,
 "text":"Is the ratio worked through every slice of the plot from zero, or only from one row below? For a plot of 600 m² the first gives 1,070 m², the second 1,025 m².",
 "readings":[{"id":"every-slice","words":"Every slice from zero","figures":way(plotted,"far.base","telescopic")},
             {"id":"one-below","words":"Only from one row below","figures":way(plotted,"far.base","one_below")}]},
{"id":"largest-ratio","title":"The largest floor area ratio of a plotted house","clauses":["3.2.2.1","9.2.3"],"sheets":plotted,
 "text":"Is it 2.0, as the words of a note say, or 2.25 and 2.50, as the tables print?",
 "readings":[{"id":"tables","words":"2.25 and 2.50, as in the tables","figures":fig(plotted,"far.max",2.25,(0,))+fig(plotted,"far.max",2.5,(1,2,3,4))},
             {"id":"note","words":"2.0, as in the note","figures":fig(plotted,"far.max",2.0,(0,1,2,3,4))}]},
{"id":"narrow-road","title":"Buying floor area on a road under 9 m","clauses":["9.2.1","9.2.3"],"sheets":plotted,
 "text":"Can floor area be bought for a plotted house on a road under 9 m?",
 "readings":[{"id":"no","words":"No, the road must be 9 m wide","figures":fig(plotted,"far.purchasable.min_road",9.0)},
             {"id":"yes","words":"Yes, whatever the width of the road","figures":fig(plotted,"far.purchasable.min_road",0.0)}]},
{"id":"road-widths","title":"Which table of road widths rules","clauses":["3.2.1","15.3.2"],
 "text":"The zoning table and the table of plot sizes print different road widths for the same use. Which one rules?",
 "note":"Where the zoning table goes by zone, plot size or number of rooms in a way the bye-law sheet does not hold, the answer is kept and shown, and the figure stays: correct it by hand.",
 "readings":[{"id":"plot-table","words":"The table of plot sizes (3.2.1)","figures":[]},
             {"id":"zoning-table","words":"The zoning table (15.3.2)","figures":
   fig([P+"commercial-retail-shop"],"road.min_width",9.0,(0,))+fig([P+"commercial-hotel-up-to-20-rooms"],"road.min_width",9.0,(0,1))
  +fig([P+"commercial-hotel-over-20-rooms"],"road.min_width",12.0,(0,))+fig([P+"community-marriage-hall"],"road.min_width",18.0,(0,))
  +fig([P+"agriculture-farmhouse",P+"agriculture-dairy-farm"],"road.min_width",9.0)+fig([P+"community-religious"],"road.min_width",12.0)}]},
{"id":"old-plots","title":"Setbacks of an old plot in a built-up area","clauses":["3.2.4.1"],"sheets":plotted,
 "text":"Do the setbacks of plotted houses bind an old plot in a built-up area? What makes a layout “new”?","readings":[]},
{"id":"semi-detached-corner","title":"The far side of a semi-detached corner plot","clauses":["3.2.4.1"],"sheets":plotted,
 "text":"On a semi-detached corner plot, does the far side keep 1.5 m or nothing?","readings":[]},
{"id":"small-multi-unit-height","title":"Height of a multi-unit house on a plot under 300 m²","clauses":["3.2.4.1","3.2.3","4.1.4"],"sheets":[plotted[1]],"order":"up-da-clarification-2026-06-18","item":7,
 "text":"Does item 7 of the clarification of 18 June 2026 mean that a multi-unit house on a plot under 300 m² may be 17.5 m high? Until this is answered, 15 m stands.",
 "readings":[{"id":"fifteen","words":"No, 15 m","figures":fig([plotted[1]],"height.max",15.0,(0,))},
             {"id":"seventeen-and-half","words":"Yes, 17.5 m","figures":fig([plotted[1]],"height.max",17.5,(0,))}]},
{"id":"shops-and-malls","title":"Shops and malls on a road of 24 to 45 m","clauses":["3.2.2.3","5.1.4","3.2.4.3"],"sheets":shops+conv+mall,
 "text":"The bye-laws print two figures for each of these three points. Which one holds?",
 "parts":[
  {"id":"shops","text":"Shops in a built-up area: the largest floor area ratio","readings":[
    {"id":"5-00","words":"5.00","figures":fig(shops,"far.max",5.0,(2,))+fig(conv,"far.max",5.0,(1,))},
    {"id":"5-25","words":"5.25","figures":fig(shops,"far.max",5.25,(2,))+fig(conv,"far.max",5.25,(1,))}]},
  {"id":"mall-ratio","text":"Malls outside a built-up area: the largest floor area ratio","readings":[
    {"id":"10-50","words":"10.50","figures":fig(mall,"far.max",10.5,(4,))},
    {"id":"9-00","words":"9.00","figures":fig(mall,"far.max",9.0,(4,))}]},
  {"id":"mall-front","text":"Malls: the front setback","readings":[
    {"id":"9-m","words":"9 m","figures":fig(mall,"setback.front",9.0,(0,))},
    {"id":"12-m","words":"12 m","figures":fig(mall,"setback.front",12.0,(0,))}]}]},
{"id":"setback-table","title":"Which setback table offices and similar uses follow","clauses":["3.2.4"],
 "sheets":[P+"commercial-office",P+"commercial-service-apartment",P+"commercial-warehousing",P+"community-guest-house-hostel"],
 "text":"Which setback table do offices, service apartments, warehouses, guest houses and hostels follow?","readings":[]},
{"id":"auditorium","title":"The ratio of an auditorium outside the built-up area","clauses":["3.2.2.6"],"sheets":[P+"community-auditorium"],
 "text":"What floor area ratio does an auditorium get on a site under 4 hectares outside the built-up area?","readings":[]},
]
if __name__=="__main__":
    root=pathlib.Path(sys.argv[1]); assert len(Q)==10 and len({q["id"] for q in Q})==10
    sheets={}
    for f in (root/"packs/rule-sheets/up").glob("da-*.json"):
        d=json.loads(f.read_text(encoding="utf-8")); sheets[d["header"]["id"]]={v["key"]:v for v in d["values"]}
    n=0
    for q in Q:
        for s_ in q.get("sheets",[]): assert s_ in sheets,(q["id"],s_)
        for part in q.get("parts",[q]):
            stands=[]
            for r in part["readings"]:
                same=True
                for g in r["figures"]:
                    n+=1; v=sheets[g["sheet"]][g["key"]]
                    if "method" in g: now=v.get("method"); new=g["method"]
                    else: now=v["rows"][g["row"]]["value"] if "row" in g else v["value"]; new=g["value"]
                    same&=now==new
                if r["figures"] and same: stands.append(r["id"])
            print(q["id"],part.get("id",""),"sheet stands on:",stands or "-")
    print(len(Q),"questions,",n,"figures, all found in the sheets")
