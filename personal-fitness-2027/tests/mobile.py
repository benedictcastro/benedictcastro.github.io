"""Run against a clean localhost app. All inputs are fictional."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce')
page=ctx.new_page()
page.set_default_timeout(2400)
errors=[]
page.on("pageerror",lambda e:errors.append(str(e)))
page.on('console',lambda m:print(m.text) if m.type=='error' else None)
page.goto(os.getenv('APP_URL','http://localhost:3000/'))
def snap(name):page.screenshot(path='/tmp/'+name+'.png')
def click(t):
    target=page.locator('dialog') if page.locator('dialog').is_visible() else page
    target.get_by_role('button',name=t,exact=True).first.click()
    page.wait_for_timeout(40)
def fill(**fields):
    for k,v in fields.items():
        field=page.locator(f'[name="{k}"]:visible').last
        if type(v)==bool:field.set_checked(v)
        elif field.evaluate('e=>e.tagName')=='SELECT':field.select_option(label=str(v))
        else:field.fill(str(v))
def body():return page.locator('body').inner_text()
def widths():
    for w in [320,375,390,393,430,480]:
        page.set_viewport_size({'width':w,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,body())
    page.set_viewport_size({'width':390,'height':844})
def run():
    page.wait_for_selector('.cover')
    widths();snap('welcome')
    click('Get started');fill(name='Test',age=39,height=180,weight=82);click('Continue')
    fill(budget=300);click('Continue');click('Continue');click('Continue')
    page.get_by_text('Home foundations',exact=False).first.click()
    page.wait_for_selector('nav button');page.wait_for_timeout(340)
    widths();snap('today')
    for t in ['Train','Nutrition','Progress','Coach','Today']:
        click(t);widths();snap(t)
    click('Train');click('Quick workout')
    page.locator('dialog .link').first.click();click('Save prescription')
    fill(q0='No',q1='No',q2='No',q3='No',q4='No',ready=True)
    click('Start workout');fill(value=900);page.locator('.setDetails summary').first.click()
    fill(formOK=True,rir=4);click('Complete set 1');snap('inline')
    page.reload();click('Train')
    click('Resume Free workout')
    assert page.locator('[name=value]').input_value()=='900'
    click('Finish');click('Confirm finish')
    assert 'Personal record' in body()
    click('Nutrition');click('Add food to Breakfast')
    page.locator('dialog .link').first.click();fill(amount=1.5);click('Log food')
    assert '307.5' in body(),body()
    click('+ 250 mL');click('Today');assert '250 mL' in body()
    click('Check in');fill(energy=5,fatigue=1,soreness=1,steps=4321);click('Save check-in')
    click('Log sleep');fill(bed='18:00',wake='02:00',quality=5);click('Save sleep')
    def link(t):
        page.locator('button').filter(has_text=t).first.click()
        page.wait_for_timeout(80)
    click('Train');click('+ New plan')
    link('New plan');fill(name='Fictional plan');click('Save')
    click('+ Training day');fill(name='Legs');click('Save')
    click('+ Exercise');link('Chair sit');fill(sets=2);click('Save prescription')
    click('Review and save');click('Save version');link('My plans');link('Fictional plan')
    click('Activate this version');fill(ready=True);click('Review switch');click('Confirm switch')
    click('Edit');link('Fictional plan');fill(name='Second version');click('Save')
    click('Review and save');link('New version')
    click('Train');link('History');assert 'Free workout' in body()
    click('Train');link('My plans');click('Import plan')
    sample=json.loads((Path(__file__).parent/'fictional-plan.json').read_text())
    sample['plan']['sessions'][0]['items'][0]['exerciseId']='push'
    sample['plan']['sessions'][0]['items'][0].update(min=6,max=10,mode='Reps')
    fill(json=json.dumps(sample));click('Validate');assert 'Locked draft' in body()
    click('Save new draft')
    click('Nutrition');click('Plan meal');page.locator('dialog .link').first.click()
    fill(amount=2,cost=15);click('Save meal');link('Groceries');click('Generate grocery list')
    fill(name='Test list');click('Save')
    page.locator('summary').filter(has_text='Test list').click()
    assert '₱30.00' in body()
    click('Edit / buy');fill(actual=28,checked=True);click('Save')
    click('Nutrition');link('Overnight');click('Interval settings');fill(fast=True);click('Save')
    click('Start interval');click('Stop')
    click('Today');click('Manage');click('+ Add habit');fill(name='Read');click('Save')
    link('Read');fill(status='Done');click('Save')
    click('Progress');link('Measurements');click('+ Measurement');fill(weight=83);click('Save')
    click('Progress');link('Weekly review');click('Save assessment')
    click('Progress');link('Monthly report');click('Save assessment')
    click('Coach');link('ChatGPT review');click('Preview prompt')
    assert 'Test' not in page.locator('#report').input_value()
    click('close');click('Progress');link('Photos');click('Upload')
    page.locator('#photo').set_input_files(Path(__file__).parents[1]/'icons'/'192.png')
    click('Save photo');page.wait_for_selector('figure')
    click('Coach');click('Settings');link('Appearance');fill(theme='Dark');click('Save')
    click('Today');snap('dark')
    click('Coach');link('Movement safety');link('Push-up')
    fill(decision='Clinician approved',limits='Test only')
    click('Review');click('I have this clearance')
    click('Train');link('Experiments');click('New experiment')
    fill(name='Trial');click('Save')
    click('Train');link('Exercises');click('+ Custom exercise')
    fill(name='Unclassified sample',group='Other');click('Save movement')
    click('Coach');link('Profile');link('About you');fill(goal='Cardio');click('Save')
    link('Daily targets');fill(protein=100);click('Apply from today')
    click('Nutrition');link('Foods and recipes');click('+ Food')
    fill(name='Fixture',source='Test',unit='piece',cost=10,kcal=250);click('Save food')
    click('+ Recipe');click('Add ingredient');page.locator('dialog .link').first.click()
    click('Save');click('Save recipe');fill(name='Test recipe');click('Save')
    click('Train');click('Quick workout');page.locator('dialog .link').first.click();click('Save prescription')
    fill(q0='Yes');click('Start workout');assert 'Pause training' in body()
    click('close')
    click('Settings')
    click('Export JSON backup')
    fill(photos=True)
    with page.expect_download() as event:click('Download')
    path=event.value.path()
    print('Backup',json.loads(path.read_text())['counts'])
    click('close');click('Restore backup')
    for bad in ['duplicate','version','foreign','unsafe','number','photo']:
        data=json.loads(path.read_text())
        rows=data['records']
        if bad=='duplicate':
            rows['waterLogs']*=2
            data['counts']['waterLogs']*=2
        elif bad=='version':data['schemaVersion']=99
        elif bad=='foreign':rows['sets'][0]['workoutId']='unknown'
        elif bad=='unsafe':rows['profile'][0]['name']='<img onerror=alert(1)>'
        elif bad=='photo':rows['photos'][0]['image']='data:text/html;base64,AA=='
        else:rows['sets'][0]['value']=-100
        page.locator('#backup').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
        click('Validate backup')
        page.wait_for_selector('dialog .error:not(:empty)')
    page.locator('#backup').set_input_files({'name':'file.json','mimeType':'application/json','buffer':path.read_bytes()})
    click('Validate backup');click('Confirm replacement')
    page.wait_for_selector('nav button')
    ctx.set_offline(True);page.reload();click('Today');click('+ 500 mL')
    page.reload();page.wait_for_selector('nav button')
    assert '750 mL' in body(),body()
    click('Progress');link('Photos');page.wait_for_selector('figure')
    click('Coach');link('Movement safety')
    assert 'Restricted' in page.locator('button').filter(has_text='Push-up').inner_text()
    ctx.set_offline(False)
    assert not errors,errors
    print('Passed')
try:run()
except:
    print(body()[-1300:],errors);snap('fail');raise
finally:browser.close();pw.stop()
