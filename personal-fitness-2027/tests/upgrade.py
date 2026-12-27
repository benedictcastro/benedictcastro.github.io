"""Point OLD_APP to the extracted original release to exercise an in-place update."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import tempfile, shutil, functools, os
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as root, sync_playwright() as pw:
    repo=Path(root)/'project'
    shutil.copytree(os.environ['OLD_APP'],repo)
    class Handler(SimpleHTTPRequestHandler):
        def log_message(self,*args):pass
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=root))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/project/'
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'))
    ctx=browser.new_context(viewport={'width':375,'height':812},has_touch=True,is_mobile=True,reduced_motion='reduce')
    p=ctx.new_page()
    p.set_default_timeout(12000)
    p.goto(url)
    p.wait_for_selector('.cover')
    p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    p.evaluate("""async()=>{
    const db=await import('./db.js'),t=await import('./training.js'),core=await import('./core.js')
    const d=core.today()
    const s=t.session(core.weekday(d),'Original session',['chair'])
    await db.save(()=>{
      db.put('profile',{name:'Test',units:'mL',symptoms:false})
      db.put('goals',{effectiveFrom:d,kcal:2000,water:2500,steps:4000,sleepHours:8})
      db.put('waterLogs',{localDate:d,amount:500})
      db.put('settings',{id:'prefs',theme:'Dark'})
      const version=t.revise({...t.blank(),name:'Original plan',sessions:[s]})
      const a=t.switchTo(version,d)
      const w=db.put('workouts',{original:s,actual:s,activationId:a.id,versionId:version.id,programId:a.programId,localDate:d,startAt:db.now(),status:'active',skips:[],pausedMs:0})
      db.put('sets',{workoutId:w.id,index:0,exerciseId:'chair',warm:false,value:11,load:0,rest:90,rir:4})
      db.put('timerState',{id:'rest',workoutId:w.id,deadline:Date.now()+90000,remaining:45000})
    })
    }""")
    p.reload()
    p.wait_for_selector('nav button')
    shutil.copytree(Path(__file__).parents[1],repo,dirs_exist_ok=True)
    p.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)")
    p.get_by_text('Update ready · reload').click()
    p.wait_for_selector('.sessionBanner')
    ctx.set_offline(True)
    p.reload()
    p.locator('.sessionBanner').click()
    p.wait_for_selector('.setRow')
    assert p.locator('.logged [name=value]').input_value()=='11'
    assert p.locator('[data-timer=rest]').inner_text()=='0:45'
    assert p.locator('html').get_attribute('class')=='dark'
    assert p.evaluate("""async()=>{const db=await import('./db.js')
      return db.D.programVersions.length===1&&db.D.waterLogs[0].amount===500&&db.D.workouts.length===1
    }""")
    print('Passed in-place upgrade, preserved original plan, workout, set, water, appearance, timer and offline cache.')
    browser.close()
    server.shutdown()
