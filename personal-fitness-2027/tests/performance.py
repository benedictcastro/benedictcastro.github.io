"""Isolated mobile emulation with a synthetic high-volume journal."""
from playwright.sync_api import sync_playwright
import os,time
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
    ctx=browser.new_context(viewport={'width':375,'height':812},is_mobile=True,has_touch=True,reduced_motion='reduce')
    p=ctx.new_page()
    p.set_default_timeout(20000)
    p.goto(os.getenv('APP_URL','http://localhost:3000/'))
    p.wait_for_selector('.cover')
    p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    p.evaluate('''async()=>{
      const db=await import('./db.js'),core=await import('./core.js'),t=await import('./training.js')
      const rows=db.empty(),d=core.today(),food=(await import('./nutrition.js')).foods()[0]
      const row=x=>({id:db.uid(),createdAt:db.now(),updatedAt:db.now(),...x})
      rows.profile.push(row({mode:'Guided',symptoms:false,goal:'General'}))
      rows.goals.push(row({effectiveFrom:d,kcal:1800,water:1800,steps:3000}))
      const original=t.session(0,'Test',['chair'])
      for(let j=0;j<1000;j++){
        let localDate=core.add(d,-j)
        let w=row({original,actual:original,localDate,status:'finished',startAt:localDate,duration:600000})
        rows.workouts.push(w)
        for(let k=0;k<10;k++){
          rows.sets.push(row({workoutId:w.id,exerciseId:'chair',load:0,value:8,index:0}))
          rows.foodLogs.push(row({localDate,meal:'Breakfast',food,quantity:1,planned:false}))
        }
      }
      await db.save(null,rows)
    }''')
    ctx.set_offline(True)
    start=time.monotonic()
    p.reload()
    p.wait_for_selector('nav button')
    print('Warm Chromium offline launch ms',round((time.monotonic()-start)*1000))
    for tab in ['Train','Nutrition','Progress','Monthly report','Coach','Today']:
        ms=p.evaluate('''tab=>{
           const b=[...document.querySelectorAll('button')].find(x=>x.textContent===tab)
           const t=performance.now()
           b.click()
           return performance.now()-t
        }''',tab)
        print(tab,'synchronous route ms',round(ms,1))
        p.wait_for_timeout(100)
        assert p.locator('h1').first.inner_text()==tab or tab=='Today'
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    print('Heap sample MB',p.evaluate('Math.round(performance.memory.usedJSHeapSize/1e6)'))
    browser.close()
