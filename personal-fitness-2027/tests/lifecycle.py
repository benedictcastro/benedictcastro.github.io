"""Static project-subpath install, upgrade, workout snapshots and concurrent writers."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import tempfile, shutil, functools, os
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as root, sync_playwright() as pw:
    repo = Path(root)/'project'
    shutil.copytree(Path(__file__).parents[1],repo)
    class Handler(SimpleHTTPRequestHandler):
        def log_message(self,*args):pass
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=root))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/project/'
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
    ctx=browser.new_context(viewport={'width':320,'height':640},has_touch=True,is_mobile=True,reduced_motion='reduce')
    p=ctx.new_page()
    p.set_default_timeout(4500)
    unexpected=[]
    p.on('request', lambda req:unexpected.append(req.url) if not req.url.startswith(url) else None)
    p.goto(url)
    assert p.title()=='Personal Fitness 2027'
    p.wait_for_selector('.cover')
    p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    assert p.evaluate('''async()=>{
        const db=await import('./db.js'), t=await import('./training.js'), c=await import('./core.js')
        const d=c.today(), next=c.add(d,1)
        const s=t.session(c.weekday(d),'First day',['squat'])
        await db.save(()=>{
          db.put('profile',{symptoms:false,units:'mL'})
          db.put('goals',{effectiveFrom:d,water:1800,kcal:2100})
          const v=t.revise({...t.blank(),name:'Alpha',sessions:[s]})
          const a=t.switchTo(v,d)
          const b=t.revise({...t.blank(),name:'Beta',sessions:[t.session(c.weekday(next),'Second day',['walk'])]})
          let f=t.switchTo(b,next)
          if(t.active(d).id!==a.id||t.active(next).id!==f.id)throw Error('Switch timing')
          db.put('programActivations',{id:f.id,cancelled:true})
          if(t.active(next).id!==a.id)throw Error('Rollback')
        })
        try{await db.save(()=>{db.put('waterLogs',{localDate:d,amount:100});throw Error('Synthetic failure')})}catch{}
        return !db.D.waterLogs.length
    }'''
    )
    p.reload()
    def click(name):
        surface=p.locator('dialog') if p.locator('dialog').is_visible() else p
        surface.get_by_role('button',name=name,exact=True).first.click()
        p.wait_for_timeout(70)
    click('Start workout')
    for k in range(5):p.locator(f'[name=q{k}]').select_option('No')
    p.locator('[name=ready]').check()
    click('Start workout')
    click('Complete set 1')
    assert not p.locator('[data-timer=rest]').count()
    p.locator('[name=value]').fill('10')
    click('Complete set 1')
    p.wait_for_selector('[data-timer=rest]')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    click('+15 s')
    click('Pause rest')
    p.wait_for_timeout(100)
    frozen=p.locator('[data-timer=rest]').inner_text()
    ctx.set_offline(True)
    p.reload()
    click('Resume First day')
    assert p.locator('[data-timer=rest]').inner_text()==frozen
    click('Resume rest')
    click('Skip')
    click('Pause')
    click('Resume')
    assert p.evaluate('''async()=>{
        const db=await import('./db.js'),t=await import('./training.js'), c=await import('./core.js')
        await db.save(()=>t.switchTo(db.D.programVersions.find(v=>v.plan.name==='Beta'),c.today()))
        return t.running().original.name==='First day'&&t.slot(c.today()).w.id===t.running().id
    }''')
    click('Finish')
    click('Confirm finish')
    assert 'Personal record' in p.locator('body').inner_text()
    ctx.set_offline(False)
    old=ctx.new_page()
    old.goto(url)
    old.wait_for_selector('nav button')
    click('Today')
    click('+ 250 mL')
    old.get_by_role('button',name='+ 500 mL').click()
    old.get_by_text('Data changed elsewhere',exact=False).wait_for(timeout=3000)
    old.close()
    sw=repo/'sw.js'
    sw.write_text(sw.read_text().replace('rc2','test-update'))
    p.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)")
    click('Update ready · reload')
    p.wait_for_selector('nav button')
    p.reload()
    p.wait_for_selector('nav button')
    assert '250 mL' in p.locator('body').inner_text() or p.get_by_text('250 mL',exact=False).is_visible(timeout=3000)
    assert p.evaluate("""async()=>{let db=await import('./db.js');return db.D.workouts.length===1&&db.D.workouts[0].original.name==='First day'&&db.D.sets.length===1}""")
    assert not unexpected,unexpected
    print('Passed subpath installation, switch, cancellation, rollback, active session, timer restore, stale write, offline, update, record survival')
    browser.close()
    server.shutdown()
