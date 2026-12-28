"""Run axe and layout checks on an isolated loopback instance. No runtime audit dependencies."""
from pathlib import Path
import os,sys,json
from playwright.sync_api import sync_playwright,expect
url=os.getenv('FITNESS_URL','http://127.0.0.1:3000/fitness-2027/')
assert url.startswith(('http://127.0.0.1:','http://localhost:'))
axe=Path(os.environ['AXE_PATH']).read_text()
widths=[320,375,390,393,402,414,430,440]
issues=[]
with sync_playwright() as p:
 for engine in sys.argv[1:] or ['chromium','webkit']:
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROME']} if engine=='chromium' and 'CHROME' in os.environ else {}))
  for theme in ['light','dark']:
   page=b.new_page(**{**p.devices['iPhone 13'],'device_scale_factor':1},color_scheme=theme,reduced_motion='reduce' if theme=='dark' else 'no-preference')
   page.set_default_timeout(15000)
   page.add_init_script(script=axe)
   page.on('pageerror',lambda e:issues.append(str(e)))
   page.on('console',lambda c:issues.append(c.text[:150]) if c.type=='error' else None)
   routes=['today','today/2027-01-04','today/2027-01-05','today/2027-01-09','plan','month','day/ap2027-day-01','edit/ap2027-day-01','programs','library','exercise/ex-leg-press','metrics','history','progress','more','settings','backup','active','sheet']
   def btn(s):page.get_by_role('button',name=s,exact=True).first.click()
   for route in routes:
    if route=='active':
     page.goto(url+'#today/2027-01-04');btn('Start workout');page.get_by_label('Leg Press set 1 kg',exact=True).wait_for()
    elif route=='month':btn('Month')
    elif route=='sheet':btn('Readiness & notes')
    else:page.goto(url+'#'+route)
    page.wait_for_timeout(220)
    for w in widths:
     page.set_viewport_size({'width':w,'height':852})
     findings=page.evaluate("""()=>{
     const arr=[]
     if(document.documentElement.scrollWidth>innerWidth)arr.push('overflow')
     for(const el of document.querySelectorAll('button,a,input,select,summary')){
      const r=el.getBoundingClientRect()
      if (!r.width||el.closest('[hidden]')||el.type==='checkbox'||el.closest('[inert]'))continue
      if(r.width<43.9||r.height<43.9) arr.push('small '+el.outerHTML.slice(0,65))
      if((r.left<-.5||r.right>innerWidth+.5)&&!el.closest('.tabs,.month,.week'))arr.push('edge '+el.outerHTML.slice(0,65))
     }
     return [...new Set(arr)]
    }""")
     if findings:issues.append((engine,theme,route,w,findings[:2]))
    page.set_viewport_size({'width':393,'height':852})
    if engine=='chromium':
     errors=page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary.slice(-180)]).slice(0,2)])""")
     if errors:issues.append((engine,theme,route,errors))
    page.evaluate("document.documentElement.style.fontSize='24px'")
    if page.evaluate("document.documentElement.scrollWidth>innerWidth"):issues.append([route,theme,'150% overflow'])
    page.evaluate("document.documentElement.style.fontSize=''")
   print(engine,theme,len(routes),'views',len(issues),'findings so far',flush=True)
   page.context.close()
  b.close()
print(json.dumps(issues,indent=1))
assert not issues
