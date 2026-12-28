"""Test startup failure handling without changing installed data."""
import os,sys
from playwright.sync_api import sync_playwright,expect
url=os.getenv('FITNESS_URL','http://127.0.0.1:3000/fitness-2027/')
assert url.startswith(('http://127.0.0.1:','http://localhost:'))

with sync_playwright() as p:
 for engine in sys.argv[1:] or ['chromium','webkit']:
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROME']} if engine=='chromium' and 'CHROME' in os.environ else {}))
  page=b.new_page(**p.devices['iPhone 13'],service_workers='block')
  page.route('**/js/logger.js',lambda route:route.abort())
  page.goto(url)
  expect(page.locator('main')).to_contain_text('Unable to load Fitness')
  page.unroute('**/js/logger.js')
  page.get_by_role('button', name='Try again').click()
  expect(page.locator('h1')).to_have_text('Today')
  page.add_init_script("""if(!sessionStorage.getItem('blocked')){
      sessionStorage.setItem('blocked','1')
      IDBFactory.prototype.open=()=>{throw new DOMException('Storage disabled','SecurityError')}
  }""")
  page.reload()
  expect(page.locator('main')).to_contain_text('Storage unavailable')
  page.get_by_role('button',name='Try again').click()
  expect(page.locator('h1')).to_have_text('Today')
  print(engine,'missing module and blocked storage recovery passed',flush=True)
  b.close()
