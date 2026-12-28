"""Extra viewport, keyboard and input checks."""
from playwright.sync_api import sync_playwright,expect
import os
url=os.getenv('FITNESS_URL','http://127.0.0.1:3000/fitness-2027/')
assert url.startswith(('http://127.0.0.1:','http://localhost:'))
with sync_playwright() as p:
 for engine in ['chromium','webkit']:
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROME']} if engine=='chromium' and 'CHROME' in os.environ else {}))
  page=b.new_page(**{**p.devices['iPhone 13'],'viewport':{'width':320,'height':690}},color_scheme='dark',reduced_motion='reduce')
  page.set_default_timeout(15000)
  page.goto(url+'#today/2027-01-04')
  page.get_by_role('button',name='Start workout').click()
  expect(page.locator('html')).to_have_class('dark')
  page.get_by_role('button',name='Readiness & notes').click()
  modal=page.locator('dialog')
  expect(modal).to_be_visible()
  page.keyboard.press('Tab')
  assert page.evaluate("document.activeElement.closest('dialog')!==null")
  page.keyboard.press('Escape')
  expect(modal).not_to_be_visible()
  page.get_by_role('button',name='Readiness & notes').click()
  modal.locator('[name=title]').fill('UnbrokenLongName'*16+'<img src=x>')
  modal.get_by_role('button',name='Save details').click()
  expect(modal).not_to_be_visible()
  assert page.locator('main img').count()==0
  def fits():
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  fits()
  kg=page.get_by_label('Leg Press set 1 kg');reps=page.get_by_label('Leg Press set 1 reps')
  kg.fill('21.25');page.keyboard.press('Tab');expect(reps).to_be_focused()
  assert reps.evaluate("el=>parseFloat(getComputedStyle(el).fontSize)>=16")
  assert kg.get_attribute('inputmode')=='decimal' and reps.get_attribute('inputmode')=='numeric'
  reps.fill('1.5')
  page.get_by_role('button',name='Complete Leg Press set 1').click()
  expect(page.locator('[data-rest]')).to_have_count(0)
  reps.fill('11')
  page.get_by_role('button',name='Complete Leg Press set 1').click()
  expect(page.locator('[data-rest]')).to_have_count(1)
  fits()
  page.goto(url+'#plan');expect(page.locator('.resume')).to_be_visible()
  fits()
  assert page.locator('.resume').bounding_box()['height']<70
  page.set_viewport_size({'width':844,'height':390});fits()
  print(engine,'system dark, keyboard, invalid reps, long title, narrow and landscape checks passed')
  b.close()
