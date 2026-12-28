"""Compare the deployment seed to the original private workbook, supplied separately."""
from pathlib import Path
import sys, hashlib, json, datetime, re
from openpyxl import load_workbook

seed=json.loads((Path(__file__).parents[1]/'data/initial-workout-plan.json').read_text())
file=Path(sys.argv[1])
assert hashlib.sha256(file.read_bytes()).hexdigest()==seed['sourceSHA256']
book=load_workbook(file,data_only=True)
days=seed['days']
assert len(days)==84 and len(seed['exercises'])==37
assert [sum(d['type']==t for d in days) for t in ('lifting','cardio','rest')]==[46,14,24]
assert sum(d['plannedCardioMinutes'] for d in days)==1120
assert sum(len(d['exercises']) for d in days)==431
for i,w in enumerate(seed['weeks']):
    row=list(book['Start Here'].values)[i+4]
    assert (row[0],row[2],row[3],row[4],str(row[5]))==(i+1,w['phase'],w['liftingDays'],w['plannedCardioMinutes'],w['targetRIR'])
    assert sum(d['plannedCardioMinutes'] for d in days[i*7:i*7+7])==row[4]
    sheet=book[f'Week {i+1:02}']
    source=[(j,r) for j,r in enumerate(sheet.values,1) if isinstance(r[0],datetime.datetime)]
    records=[]
    for d in days[i*7:i*7+7]:
        assert d['week']==i+1 and d['phase']==w['phase']
        if d['type']=='lifting':
            rir=list(map(int,re.findall(r'\d+',w['targetRIR'])))
            assert [d['rirMin'],d['rirMax']]==[rir[0],rir[-1]]
        for j,x in enumerate(d['exercises'],1):
            assert x['order']==j and x['targetLoadKg'] is None and x['source']['sheet']==sheet.title
            records.append((d,x['source']['row'],x['name'],x['sourceMuscles'],x['setCount'],x['rawTargetText'],x['restSec'],x['plannedCardioMinutes'],x['notes']))
        if not d['exercises']:
            x=d['restSource']
            records.append((d,x['row'],x['label'],x['muscles'],None,x['rawTargetText'],None,0,d['notes']))
    for (n,r),(d,m,*values) in zip(source,records,strict=True):
        actual=[r[0].date().isoformat(),*r[1:6],str(r[6]),r[7],r[8] or 0,r[9]]
        expected=[d['date'],d['weekday'],d['title'],*values]
        assert n==m and actual==expected,(sheet.title,n,actual,expected)
for i,d in enumerate(days):
    r=list(book['Daily Matrix'].values)[4+i]
    assert d['date']==d['originalDate']==(datetime.date(2027,1,4)+datetime.timedelta(i)).isoformat()
    assert (r[0],r[1].date().isoformat(),r[2],r[3],r[5])==(d['week'],d['date'],d['weekday'],d['title'],d['plannedCardioMinutes'])
    if d['exercises']:
        assert r[4].splitlines()==[f"{x['name']} — {x['setCount']} × {x['rawTargetText']}" for x in d['exercises']],i
    else: assert r[6]=='Rest'
print('Verified 12 weeks, 84 dates, 431 movements, 24 rest notes, 37 variants and 1,120 minutes.')
