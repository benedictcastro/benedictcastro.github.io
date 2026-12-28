"""Synthetic v1 fixture and interrupted import. Test browser profile only."""
import os,sys,json
from playwright.sync_api import sync_playwright,expect
url=os.getenv('FITNESS_URL','http://127.0.0.1:3000/fitness-2027/')
assert url.startswith(('http://127.0.0.1:','http://localhost:'))
def run(p,engine):
 b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROME']} if engine=='chromium' and 'CHROME' in os.environ else {}))
 ctx=b.new_context(**p.devices['iPhone 13'])
 page=ctx.new_page();page.set_default_timeout(15000)
 go=lambda s:page.goto(url+'#'+s)
 body=page.locator('body')
 def see(s):expect(body).to_contain_text(s)
 def click(s):page.get_by_role('button',name=s,exact=True).first.click()
 try:
  page.goto(url+'js/core.js')
  page.evaluate("""async()=> {
   const core=await import('../js/core.js')
   const data=core.seedData(await (await fetch('../data/initial-workout-plan.json')).json())
   data.programs[0].title='Keep this edit'
   delete data.meta.reminder
   const dbName='fitness2027:'+new URL('../',location).pathname
   await new Promise((resolve,reject)=>{
    const r=indexedDB.open(dbName,1)
    r.onupgradeneeded=()=>{
     const db=r.result
     db.createObjectStore('control',{keyPath:'id'}).put({id:'state',rev:'fixture',settings:data.settings,meta:data.meta,schema:1})
     for(const k of ['programs','exercises','sessions','routines']){
      const st=db.createObjectStore(k,{keyPath:'id'})
      if(k==='exercises')st.createIndex('name','name')
      if(k==='sessions'){st.createIndex('date','date');st.createIndex('status','status');st.createIndex('exercise','exerciseIds',{multiEntry:true})}
      data[k].forEach(x=>st.put(x))
     }
    }
    r.onsuccess=()=>{r.result.close();resolve()}
    r.onerror=()=>reject(r.error)
   })
  }""")
  go('plan');see('Keep this edit')
  go('backup');click('Full JSON backup')
  with page.expect_download() as ev:click('Download JSON')
  f=json.loads(ev.value.path().read_text())
  assert f['stores']['measurements']==[] and f['stores']['meta']['reminder']==None
  f['stores']['programs'][0]['title']='Rollback probe'
  page.locator('input[type=file]').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(f).encode()})
  see('Replace local data?')
  page.evaluate("""()=>{const real=IDBObjectStore.prototype.put
   IDBObjectStore.prototype.put=function(...args){
    if(this.name==='exercises')throw new DOMException('Injected abort','QuotaExceededError')
    return real.apply(this,args)
   }
  }""")
  page.get_by_label('Replace all data on this device').check()
  click('Replace all records');see('Injected abort')
  page.reload();go('plan');see('Keep this edit')
  go('today/2027-01-04');click('Start workout');see('Active workout')
  for name in ['Leg Press','Machine Chest Press','Machine Shoulder Press','Cable Triceps Pushdown','Dead Bug','Treadmill Walking']:
   prefix=name+' set 1'
   if name not in ['Dead Bug','Treadmill Walking']:
    page.get_by_label(prefix+' kg',exact=True).fill('20')
   page.get_by_label(prefix+(' min' if name=='Treadmill Walking' else ' reps'),exact=True).fill('10')
   click('Complete '+prefix)
  click('Finish');click('Save workout');see('Original plan')
  go('progress');see('1 / 60 sessions')
  print(engine,'upgrade, rollback, complete scheduled adherence passed')
 finally:b.close()
with sync_playwright() as p:
 for e in sys.argv[1:] or ['chromium','webkit']:run(p,e)
