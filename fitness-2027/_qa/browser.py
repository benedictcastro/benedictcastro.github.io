"""Run against a loopback server serving the repository root. Only test contexts are modified."""
import os,json,sys,re,tempfile
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
URL=os.getenv('FITNESS_URL','http://127.0.0.1:3000/fitness-2027/')
assert URL.startswith(('http://127.0.0.1:','http://localhost:'))
def run(p,engine):
 b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROME']} if engine=='chromium' and 'CHROME' in os.environ else {}))
 ctx=b.new_context(**{**p.devices['iPhone 13'],'device_scale_factor':1},accept_downloads=True)
 page=ctx.new_page()
 errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda req:external.append(req.url) if not req.url.startswith((URL,'blob:')) else None)
 page.set_default_timeout(15000)
 loc=page.locator
 def goto(route):
  page.goto(URL+'#'+route)
  page.wait_for_timeout(270)
 def button(name):
  return page.get_by_role('button',name=name,exact=True).first
 def click(name): button(name).click()
 def fill(name,v): page.get_by_label(name,exact=True).first.fill(str(v))
 def see(text): expect(loc('body')).to_contain_text(text,timeout=6000)
 def screenshot(name):
  if os.getenv('CAPTURE'):page.screenshot(path=os.environ['CAPTURE']+'/'+engine+name+'.png')
 def sizes(routes):
  for route in routes:
   goto(route)
   for w in [320,375,390,393,402,414,430,440]:
    page.set_viewport_size({'width':w,'height':844})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(route,w)
   page.set_viewport_size({'width':390,'height':844})
 def download():
  goto('backup');click('Full JSON backup')
  with page.expect_download() as event:click('Download JSON')
  return json.loads(event.value.path().read_text())
 def upload(data):
  loc('input[type=file]').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
 try:
  goto('more');see('Offline ready')
  data=download()
  assert not data['stores']['sessions'] and len(data['stores']['programs'][0]['days'])==84
  goto('settings');loc('select[name=theme]').select_option('dark')
  page.get_by_label('Reduce motion').check();click('Save settings')
  expect(loc('html')).to_have_class('dark reduce')
  goto('today/2027-01-04');see('Anterior Foundation');screenshot('dark')
  goto('settings');loc('select[name=theme]').select_option('light');click('Save settings')
  goto('plan');click('Shift start');fill('New start','2027-01-18');click('Preview');see('2027-04-11')
  click('Apply changes');see('Jan 18, 2027')
  page.reload();see('Jan 18, 2027')
  sizes(['today','plan','day/ap2027-day-01','settings','history','progress','library','more'])
  print(engine,'startup, shift, responsive, dark passed',flush=True)
  goto('today/2027-01-18');screenshot('today');click('Start workout')
  see('Active workout');screenshot('active')
  assert loc('.prev').count()==0
  click('Complete Leg Press set 1');see('Enter the actual reps')
  fill('Leg Press set 1 kg',20);fill('Leg Press set 1 reps',10);click('Complete Leg Press set 1')
  expect(loc('[data-rest]')).to_be_visible()
  click('Pause');click('+15');click('-15');click('Resume')
  page.wait_for_timeout(350)
  if engine=='chromium':ctx.set_offline(True)
  page.reload();see('Active workout');expect(loc('[data-rest]')).to_be_visible()
  expect(page.get_by_label('Leg Press set 1 kg')).to_have_value('20')
  click('Undo Leg Press set 1')
  expect(loc('[data-rest]')).to_have_count(0)
  click('Complete Leg Press set 1')
  for _ in range(8):click('-15')
  see('Rest complete');click('Skip')
  click('Add set');fill('Leg Press set 2 kg',20);fill('Leg Press set 2 reps',12);click('Complete Leg Press set 2')
  click('Skip')
  fill('Treadmill Walking set 1 min',5);click('Complete Treadmill Walking set 1')
  click('Finish');see('440');click('Save partial workout');see('Original plan')
  sizes(['history','progress','active','backup'])
  goto('progress');see('440');see('Cardio · min');screenshot('progress')
  page.reload();see('440')
  goto('today/2027-01-22');click('Start workout');see('Active workout')
  page.locator('.prev').first.click()
  expect(page.get_by_label('Leg Press set 1 kg')).to_have_value('20')
  expect(button('Complete Leg Press set 1')).to_be_visible()
  sizes(['active'])
  file=download()
  sessions=file['stores']['sessions']
  assert len(sessions)==2 and sum(s['status']=='partial' for s in sessions)==1
  print(engine,'offline draft, expiry, partial, volume, previous passed',flush=True)
  ctx.set_offline(False)
  upload({'x':1});see('Restore stopped')
  bad={**file,'schemaVersion':99};upload(bad);see('Unsupported backup')
  click('Reset app to starter plan');fill('Type DELETE to confirm','DELETE');click('Permanently erase')
  see('Reset complete');goto('backup');upload(file);see('Replace local data?')
  page.get_by_label('Replace all data on this device').check();click('Replace all records');see('Backup restored')
  page.reload();goto('active');see('Active workout')
  restored=download()
  for k,v in file['stores'].items():
   order=lambda a:sorted(a,key=lambda t:t['id']) if isinstance(a,list) else a
   assert order(v)==order(restored['stores'][k]),k
  goto('active');click('Session options');click('Discard workout');click('Discard')
  goto('history');page.locator('main a[href^="#session/"]').first.click()
  page.get_by_role('link',name='Edit',exact=True).click();click('Undo Leg Press set 1')
  fill('Leg Press set 1 kg',25);click('Complete Leg Press set 1');click('Save');click('Confirm history changes')
  see('490');click('Delete workout');loc('dialog').get_by_role('button',name='Delete workout').click()
  see('Your first saved workout')
  assert not external,external
  assert not errors,errors
  print(engine,'restore equivalence, history edit/delete, network passed',flush=True)
 except Exception:
  print(page.url,errors,loc('body').inner_text()[:750],flush=True)
  screenshot('failed')
  raise
 finally:b.close()
with sync_playwright() as p:
 for name in sys.argv[1:] or ['chromium','webkit']:run(p,name)
