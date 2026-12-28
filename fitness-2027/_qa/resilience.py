"""A private loopback server simulates a lost origin and an upgrade."""
import os,sys,threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
base=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 offline=False
 build=1
 requests=0
 def log_message(self,*args):pass
 def do_GET(self):
  if Handler.offline:
   Handler.requests+=1
   self.send_error(503)
   return
  if self.path=='/fitness-2027/sw.js':
   content=(base/'sw.js').read_bytes().replace(b'const BUILD = \'',f"const BUILD = '{Handler.build}-".encode())
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers();self.wfile.write(content)
   return
  return super().do_GET()
def run(p,engine):
 os.chdir(base.parent)
 server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
 url=f'http://127.0.0.1:{server.server_port}/fitness-2027/'
 threading.Thread(target=server.serve_forever,daemon=True).start()
 b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROME']} if engine=='chromium' and 'CHROME' in os.environ else {}))
 ctx=b.new_context(**p.devices['iPhone 13'])
 page=ctx.new_page()
 page.set_default_timeout(15000)
 def see(s):expect(page.locator('body')).to_contain_text(s)
 def click(s):page.get_by_role('button',name=s,exact=True).first.click()
 def go(s):page.goto(url+'#'+s);page.wait_for_timeout(250)
 try:
  Handler.offline=False;Handler.build=1;Handler.requests=0
  go('more');see('Offline ready')
  print(engine,'controlled',page.evaluate('!!navigator.serviceWorker.controller'),flush=True)
  go('today/2027-01-04');click('Start workout');see('Active workout')
  Handler.offline=True
  page.reload();see('Active workout')
  page.get_by_label('Leg Press set 1 kg').fill('20')
  page.get_by_label('Leg Press set 1 reps').fill('12')
  click('Complete Leg Press set 1')
  go('plan');see('Week 1 of 12')
  go('more');see('Offline ready')
  print(engine,'origin outage passed',flush=True)
  Handler.offline=False;Handler.build=2
  click('Check for updates');see('Update pending')
  page.reload();see('Update pending')
  go('active');see('Active workout')
  click('Finish');see('Save partial workout')
  page.locator('dialog button[type=submit]').evaluate('(e)=>{e.click();e.click()}')
  see('Original plan')
  go('more');see('Install update')
  click('Install update');click('Reload & update');page.wait_for_timeout(1300)
  see('Offline ready')
  go('history');expect(page.locator('main a[href^="#session/"]')).to_have_count(1)
  print(engine,'safe update and double finish passed',flush=True)
  go('today/2027-01-08');click('Start workout');see('Active workout')
  page.evaluate("""()=>{window.realPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException("Quota exceeded","QuotaExceededError")}}""")
  page.get_by_label('Leg Press set 1 kg').fill('30');see('Changes may be unsaved')
  page.evaluate('()=>{IDBObjectStore.prototype.put=window.realPut}')
  click('Retry save');see('Saved on this device')
  page.reload();expect(page.get_by_label('Leg Press set 1 kg')).to_have_value('30')
  other=ctx.new_page();other.goto(url+'#active');expect(other.locator('body')).to_contain_text('Active workout')
  page.get_by_label('Leg Press set 1 reps').fill('9')
  expect(other.locator('#warning')).to_contain_text('Another tab')
  other.get_by_label('Leg Press set 1 reps').fill('12')
  expect(other.locator('#warning')).to_contain_text('Another tab saved')
  page.reload();expect(page.get_by_label('Leg Press set 1 reps')).to_have_value('9')
  print(engine,'write failure retry and stale tab rejection passed',flush=True)
 except Exception:
  print(page.url,page.locator('body').inner_text()[:480])
  raise
 finally:
  Handler.offline=False;b.close();server.shutdown()
with sync_playwright() as p:
 for e in sys.argv[1:] or ['chromium','webkit']:run(p,e)
