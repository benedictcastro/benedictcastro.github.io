"""Feature regression with synthetic data for the mobile redesign."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'))
 c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 p=c.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(4000)
 p.goto(os.getenv('APP_URL','http://localhost:3000/'))
 p.wait_for_selector('.cover')
 p.evaluate("""async()=>{
 const db=await import('./db.js'),t=await import('./training.js'),core=await import('./core.js'),food=await import('./nutrition.js')
 const d=core.today()
 const s=t.session(core.weekday(d),'Leg day',['press','curl'],'Gym')
 s.items[0].load=15;s.items[0].sets=3
 await db.save(()=>{
  db.put('profile',{name:'Alex',units:'mL',budget:35000,mode:'Guided'})
  db.put('goals',{effectiveFrom:d,water:2300,steps:6000,sleepHours:8,kcal:2200,protein:140,carbs:280,fat:60})
  t.switchTo(t.revise({...t.blank(),name:'Gym foundations',sessions:[s]}),d)
  let prev=db.put('workouts',{original:s,actual:s,status:'finished',localDate:core.add(d,-2),startAt:core.add(d,-2),duration:360000})
  for(let k=0;k<3;k++)db.put('sets',{workoutId:prev.id,index:0,position:k,exerciseId:'press',value:12-k,load:15,warm:false})
  for(let i=0;i<7;i++){
   db.put('waterLogs',{localDate:core.add(d,-i),amount:1000+50*(i%3)})
   db.put('measurements',{localDate:core.add(d,-i),weight:75+(i%4)*.3})
  }
  for(let i of [0,2,3,7])db.put('foodLogs',{localDate:d,meal:i===3?'Lunch':'Breakfast',food:food.foods()[i],time:'09:00',quantity:i===0?1.5:2,planned:false})
 })
 }""")
 def click(label):
  container=p.locator('dialog') if p.locator('dialog').is_visible() else p
  container.get_by_role('button',name=label,exact=True).first.click()
  p.wait_for_timeout(150)
 def snap(name):
  p.wait_for_timeout(450)
  p.screenshot(path='/tmp/v2'+name+'.png')
 def sizes():
  for width in [320,375,390,393,430,480,844]:
   p.set_viewport_size({'width':width,'height':844 if width<500 else 390})
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   failures=p.evaluate("""[...document.querySelectorAll('button,summary,input:not([type=checkbox]),select')].filter(x=>x.offsetHeight&& (x.getBoundingClientRect().width<43.9||x.offsetHeight<44)).map(x=>[x.outerHTML.slice(0,85),x.offsetWidth,x.offsetHeight])""")
   assert not failures,(width,failures)
  p.set_viewport_size({'width':390,'height':844})
 p.reload()
 p.wait_for_selector('nav button')
 sizes();snap('Today')
 click('Start workout')
 for n in range(5):p.locator(f'[name=q{n}]').select_option('No')
 p.locator('[name=ready]').check()
 click('Start workout')
 sizes();snap('Workout')
 form=p.locator('.setRow').first
 assert form.locator('.prev').inner_text()=='15 × 12'
 form.locator('[name=value]').fill('9')
 click('Complete set 1')
 assert not p.locator('.logged').count()
 form.locator('[name=load]').fill('15')
 click('Complete set 1')
 assert p.locator('.logged').count()==1
 sizes();snap('Done')
 click('Minimize workout');click('Nutrition');sizes();snap('Diary')
 click('Add food to Lunch')
 click('Save Chicken adobo');click('Saved')
 p.locator('#findFood').fill('adobo')
 p.locator('#matches button').first.click()
 assert p.locator('dialog input[name=meal]').input_value()=='Lunch'
 click('Log food')
 assert 'Unknown' in p.locator('.calRing').inner_text()
 click('Resume Leg day');click('Reduce 15 seconds')
 form.locator('summary').click()
 click('Remove set');click('Remove')
 assert not p.locator('.logged').count()
 click('Undo set removal')
 assert p.locator('.logged').count()==1
 click('Finish');click('Confirm finish')
 click('Progress');sizes();snap('Progress')
 click('4 weeks');p.locator('.chartBar').last.click();click('close')
 click('Today')
 p.evaluate('scrollTo(0,480)')
 click('Coach');click('Today')
 assert p.evaluate('scrollY')==480,p.evaluate('scrollY')
 click('Calendar');sizes();click('Back');click('Manage');p.go_back();p.wait_for_selector('[data-page=Today]')
 p.evaluate("""async()=>{let db=await import('./db.js');await db.save(()=>db.put('profile',{id:db.profile().id,symptoms:true}))}""")
 click('Train')
 assert 'Symptoms reported' in p.locator('.feature').inner_text()
 assert not errors,errors
 print('Passed inline validation, matching previous sets, remove/undo, minimize, portion assignment, missing calories, chart drilldown, navigation, viewport widths and target sizes')
 b.close()
