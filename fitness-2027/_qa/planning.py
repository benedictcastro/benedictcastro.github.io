"""Mobile editing, scheduling, custom movement, measurements and completion."""
import sys,os,json
from playwright.sync_api import sync_playwright,expect
url=os.getenv('FITNESS_URL','http://127.0.0.1:3000/fitness-2027/')
assert url.startswith(('http://127.0.0.1:','http://localhost:'))
def run(p,engine):
 b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROME']} if engine=='chromium' and 'CHROME' in os.environ else {}))
 ctx=b.new_context(**p.devices['iPhone 13'])
 page=ctx.new_page();page.set_default_timeout(14000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def go(route):page.goto(url+'#'+route);page.wait_for_timeout(300)
 def root():return page.locator('dialog') if page.locator('dialog[open]').count() else page.locator('main')
 def click(s):root().get_by_role('button',name=s,exact=True).first.click()
 def fill(k,v):root().locator('[name="'+k+'"]').first.fill(str(v))
 def link(s):root().get_by_role('link',name=s,exact=True).first.click()
 def see(s):expect(page.locator('main,dialog[open]').last).to_contain_text(s)
 def choose(s):root().locator('#choices button').filter(has_text=s).first.click()
 try:
  go('day/ap2027-day-01');see('Anterior Foundation');link('Edit day')
  fill('title','Push <example>');click('Targets');fill('count',2);click('Save target')
  click('Save changes');click('Save selected dates');see('Push <example>');see('2 × 12–15')
  click('Save as routine');fill('title','Routine test');click('Save routine');page.wait_for_url('**/#programs');see('Routine test')
  click('Schedule');fill('from','2027-04-01');fill('to','2027-04-08');root().get_by_label('Thu').check()
  click('Preview dates');see('2 dates');click('Apply changes');see('Week 1 of 14')
  go('plan/2027-01-04');click('Repeat week');click('Preview');see('7 dates');click('Apply changes');see('Week 1 of 15')
  go('day/ap2027-day-01');click('Move or swap');fill('date','2027-01-02');click('Preview');click('Apply changes')
  page.wait_for_url('**/#plan/2027-01-02');page.reload();see('Jan 2, 2027')
  go('programs');click('Create blank program');fill('name','New plan');fill('weeks',1);click('Preview');click('Apply changes');page.wait_for_url('**/#plan/*');see('New plan')
  go('programs');click('Activate');click('Confirm');page.wait_for_url('**/#plan');see('Progressive Anterior')
  print(engine,'plan, templates, repeat, move, programs passed',flush=True)
  go('metrics');click('Add entry');fill('value','68.5');click('Save measurement');see('68.5 kg')
  go('library');click('New exercise');fill('name','Practice lift');fill('equipment','Dumbbells');fill('primary','Back');click('Save exercise');page.wait_for_url('**/#exercise/*');see('Practice lift')
  go('today');click('Start empty workout');see('Active workout')
  click('Add exercise');choose('Practice lift');fill('min',8);fill('max',12);click('Add exercise');see('kg per hand')
  click('Practice lift menu');click('Replace');click('Choose exercise');choose('Leg Press');click('Save target');see('Leg Press')
  click('Add set');click('Leg Press set 2 options');click('Remove set');click('Remove')
  page.get_by_label('Leg Press set 1 kg').fill('30');page.get_by_label('Leg Press set 1 reps').fill('10')
  click('Complete Leg Press set 1');click('Finish');click('Save workout');page.wait_for_url('**/#session/*');see('Original plan')
  go('day/ap2027-day-02');click('Start workout');see('Active workout')
  bike=page.locator('.log').filter(has_text='Stationary Bike')
  bike.get_by_text('Start timer').click();page.wait_for_timeout(1200);bike.get_by_role('button',name='Pause',exact=True).click()
  page.reload();see('Finish timer');bike.get_by_role('button',name='Resume',exact=True).click();bike.get_by_text('Finish timer').click()
  page.get_by_label('Stationary Bike set 1 min').fill('4.5');click('Complete Stationary Bike set 1')
  click('Finish');click('Save partial workout');page.wait_for_url('**/#session/*');see('Original plan');see('4.5')
  go('backup');click('Full JSON backup')
  with page.expect_download() as ev:click('Download JSON')
  file=ev.value.path().read_bytes()
  model=json.loads(file)['stores']
  assert sorted(s['status'] for s in model['sessions'])==['completed','partial']
  assert len(model['measurements'])==1 and len(model['programs'])==2 and len(model['routines'])==1
  page.locator('input[type=file]').set_input_files({'name':'test.json','mimeType':'application/json','buffer':file})
  see('Replace local data?')
  assert not errors,errors
  print(engine,'library, swap, measurements, timer, completion, validation passed',flush=True)
 except Exception:
  print(page.url,errors,page.locator('body').inner_text()[-900:])
  raise
 finally:b.close()
with sync_playwright() as p:
 for e in sys.argv[1:] or ['chromium','webkit']:run(p,e)
