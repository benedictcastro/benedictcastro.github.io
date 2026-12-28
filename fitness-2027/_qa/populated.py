"""Test long histories, records and missing weeks. Synthesizes only in-memory data on loopback."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright,expect
url=os.getenv('FITNESS_URL','http://127.0.0.1:3000/fitness-2027/')
assert url.startswith(('http://127.0.0.1:','http://localhost:'))
with sync_playwright() as p:
 for engine in sys.argv[1:] or ['chromium','webkit']:
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROME']} if engine=='chromium' and 'CHROME' in os.environ else {}))
  page=b.new_page(**{**p.devices['iPhone 13'],'viewport':{'width':393,'height':852},'device_scale_factor':2},reduced_motion='reduce')
  page.set_default_timeout(18000)
  if engine=='chromium' and os.getenv('AXE_PATH'):
   page.add_init_script(script=Path(os.environ['AXE_PATH']).read_text())
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  def go(s):page.goto(url+'#'+s)
  def btn(s):page.get_by_role('button',name=s,exact=True).first.click()
  loc=page.locator
  def check(name):
   for theme in ('light','dark'):
    page.emulate_media(color_scheme=theme)
    page.wait_for_function("dark=>document.documentElement.classList.contains('dark')===dark",arg=theme=='dark')
    for w in (320,393,430):
     page.set_viewport_size({'width':w,'height':852})
     assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(name,w)
    page.set_viewport_size({'width':393,'height':852})
    if engine=='chromium' and os.getenv('AXE_PATH'):
     issues=page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes[0].target,v.nodes[0].failureSummary])""")
     assert not issues,(name,theme,issues)
    if os.getenv('CAPTURE'):
     page.evaluate('scrollTo(0,0)')
     page.wait_for_timeout(500)
     page.screenshot(path=Path(os.environ['CAPTURE'])/(theme+'-'+name+'.png'),caret='initial')
  go('today')
  expect(loc('h1')).to_have_text('Today')
  page.evaluate("""async()=>{
    const {A,program}=await import('./js/ui.js')
    const {session,shift}=await import('./js/core.js')
    const d=program().days[0]
    const loads=[10,12,11,14,16,15,16,18,20,22,21,24]
    for(let i=0;i<96;i++){
      let date=shift('2027-01-04',7*(Math.floor(i/8)+(i>=48?1:0)))
      const s=session(d,A.data,date,false)
      const r=s.exercises[0].sets[0]
      Object.assign(r,{kg:loads[Math.floor(i/8)],reps:10,done:true,completedAt:s.startedAt})
      Object.assign(s,{duration:180,endedAt:s.startedAt+180000,status:'partial'})
      A.data.sessions.push(s)
    }
  }""")
  go('progress')
  first=loc('figure').first
  expect(first.locator('output')).to_contain_text('1,920')
  expect(first.locator('tbody tr')).to_have_count(12)
  expect(loc('figure').nth(1).locator('tbody tr')).to_have_count(80)
  bars=first.locator('rect.bar').evaluate_all("els=>els.map(e=>+e.getAttribute('x'))")
  assert abs((bars[6]-bars[5])/(bars[1]-bars[0])-2)<.01
  check('weekly')
  rng=first.locator('input')
  rng.tap(position={'x':2,'y':65})
  expect(first.locator('output')).to_contain_text('800')
  go('history')
  expect(loc('.historyRow')).to_have_count(20)
  assert loc('.historyRow .record').count()>0
  check('records')
  loc('details summary').first.click()
  loc('main [name=q]').fill('no matches here')
  btn('Apply filters')
  expect(loc('.historyRow')).to_have_count(0)
  assert not errors,errors
  print(engine,'96 logs, weekly volume, missing week, chart limits, PR and search passed',flush=True)
  b.close()
