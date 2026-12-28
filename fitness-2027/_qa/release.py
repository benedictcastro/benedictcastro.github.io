"""Serve the approved release followed by this tree, keeping the same storage origin.
Requires a clone with history, or FITNESS_BASE pointing to the unpacked v1 app."""
import os, sys, io, threading, tempfile, subprocess, tarfile, json
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
class Switch(SimpleHTTPRequestHandler):
 new=False
 def __init__(self,*args,**kwargs):
  super().__init__(*args,directory=str(root if self.new else old),**kwargs)
 def end_headers(self):
  self.send_header('Cache-Control','no-store')
  super().end_headers()
 def log_message(self,*args):pass
def run(p,engine):
 Switch.new=False
 server=ThreadingHTTPServer(('127.0.0.1',0),Switch)
 threading.Thread(target=server.serve_forever,daemon=True).start()
 b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROME']} if engine=='chromium' and 'CHROME' in os.environ else {}))
 page=b.new_page(**p.devices['iPhone 13'])
 url=f'http://127.0.0.1:{server.server_port}/'
 def go(s):page.goto(url+'#'+s);page.wait_for_timeout(300)
 def see(s):expect(page.locator('body')).to_contain_text(s,timeout=12000)
 def click(s):page.get_by_role('button',name=s,exact=True).first.click()
 def db():
  return page.evaluate("""async()=>{const {A}=await import('./js/ui.js');return A.data}""")
 try:
  go('more');see('Offline ready')
  go('metrics');click('Add entry')
  page.locator('dialog [name=value]').fill('70.25');click('Save measurement');see('70.25 kg')
  go('today/2027-01-04');click('Start workout');see('Active workout')
  page.get_by_label('Leg Press set 1 kg').fill('25');page.get_by_label('Leg Press set 1 reps').fill('14')
  click('Complete Leg Press set 1');page.wait_for_timeout(500)
  go('more');before=db()
  assert before['sessions'][0]['rest'] and len(before['measurements'])==1
  Switch.new=True
  click('Check for updates');see('Update pending')
  page.reload();see('Update pending')
  assert not page.locator('link[href="./tokens.css"]').count()
  go('active');expect(page.get_by_label('Leg Press set 1 kg')).to_have_value('25')
  click('Finish');click('Save partial workout');page.wait_for_url('**/#session/*')
  go('more');see('Install update')
  before=db()
  click('Install update');click('Reload & update')
  page.wait_for_selector('link[href="./tokens.css"]',state='attached',timeout=15000)
  see('Offline ready')
  after=db()
  def normalize(d):
   return {k:sorted(v,key=lambda x:x['id']) if isinstance(v,list) else v for k,v in d.items()}
  assert normalize(before)==normalize(after)
  assert after['sessions'][0]['status']=='partial'
  assert after['measurements'][0]['value']==70.25
  print(engine,'v1 to v2 approved update preserved all stores, draft protected, measurement and session verified',flush=True)
 finally:b.close();server.shutdown()
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
 if os.getenv('FITNESS_BASE'):old=Path(os.environ['FITNESS_BASE'])
 else:
  old=Path(tmp)/'fitness-2027'
  archive=subprocess.check_output(['git','archive','0ae194363fdde7ca0053fe90442e718e0fe788fa','fitness-2027'],cwd=root.parent)
  with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(tmp,filter='data')
 for engine in sys.argv[1:] or ['chromium','webkit']:run(p,engine)
