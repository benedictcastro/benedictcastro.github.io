"""Real UI actions, isolated browser records. CAPTURE optionally saves a chart screenshot."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright,expect
url=os.getenv('FITNESS_URL','http://127.0.0.1:3000/fitness-2027/')
assert url.startswith(('http://127.0.0.1:','http://localhost:'))

def run(p,engine):
 b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROME']} if engine=='chromium' and 'CHROME' in os.environ else {}))
 page=b.new_page(**{**p.devices['iPhone 13'],'viewport':{'width':393,'height':852},'device_scale_factor':2},color_scheme='light')
 page.set_default_timeout(15000)
 errors=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 def go(route):page.goto(url+'#'+route)
 def btn(s):page.get_by_role('button',name=s,exact=True).first.click()
 def tab(s):page.get_by_role('navigation').get_by_role('link',name=s,exact=True).click()
 def wait(s):expect(page.locator('main')).to_contain_text(s)
 loc=page.locator
 try:
  go('today/2027-01-04')
  loc('.week button').nth(1).click()
  wait('Stationary Bike')
  expect(loc('.week button').nth(1)).to_have_attribute('aria-pressed','true')
  loc('.dateButton').click()
  loc('dialog [name=date]').fill('2027-01-04')
  btn('View day');wait('Leg Press')
  page.evaluate('scrollTo(0,300)');page.wait_for_timeout(350)
  tab('Plan');btn('Overview');wait('Week 12')
  tab('Today');wait('Leg Press')
  page.wait_for_timeout(320)
  assert abs(page.evaluate('scrollY')-300)<4
  tab('Plan');wait('Week 12')
  tab('Progress');btn('Custom')
  loc('[name=from]').fill('2027-01-04');loc('[name=to]').fill('2027-01-10')
  btn('Apply dates');wait('0 / 5 sessions')
  go('metrics');btn('Add entry')
  loc('dialog [name=value]').fill('42')
  page.keyboard.press('Escape')
  btn('Keep editing');expect(loc('dialog [name=value]')).to_have_value('42')
  page.keyboard.press('Escape');btn('Discard')
  wait('No entries yet')
  for i,n in enumerate([76.5,76.1,75.5,75.8,75.1,74.9]):
   btn('Add entry')
   loc('dialog [name=date]').fill(f'2027-01-{i+1:02d}')
   loc('dialog [name=value]').fill(str(n))
   btn('Save measurement')
   expect(loc('figure output')).to_contain_text(str(n))
  slider=loc('.plot input')
  slider.focus()
  page.keyboard.press('ArrowLeft')
  expect(loc('figure output')).to_contain_text('75.1')
  slider.tap(position={'x':3,'y':66})
  expect(loc('figure output')).to_contain_text('76.5')
  slider.focus()
  page.keyboard.press('End')
  expect(loc('figure output')).to_contain_text('74.9')
  loc('figure summary').click()
  expect(loc('figure tbody tr')).to_have_count(6)
  loc('figure summary').click()
  page.reload()
  expect(loc('figure output')).to_contain_text('74.9')
  for theme in ['light','dark']:
   page.emulate_media(color_scheme=theme)
   page.wait_for_function("dark=>document.documentElement.classList.contains('dark')===dark",arg=theme=='dark')
   page.evaluate('window.scrollTo(0,0)')
   if os.getenv('CAPTURE'):
    page.wait_for_timeout(850)
    page.screenshot(path=Path(os.environ['CAPTURE'])/(theme+'-chart.png'),caret='initial')
  go('settings');loc('input[name=opaque]').check()
  btn('Save settings');wait('Display')
  expect(loc('html')).to_have_class('dark opaque')
  page.reload();expect(loc('html')).to_have_class('dark opaque')
  assert page.evaluate("getComputedStyle(document.querySelector('nav')).backdropFilter==='none'||getComputedStyle(document.querySelector('nav')).webkitBackdropFilter==='none'")
  assert not errors,errors
  print(engine,'calendar, tab state, custom interval, discard guard, interactive chart, accessibility preferences passed',flush=True)
 finally:b.close()
with sync_playwright() as p:
 for engine in sys.argv[1:] or ['chromium','webkit']:run(p,engine)
