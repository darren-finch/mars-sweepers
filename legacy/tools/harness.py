"""Headless test harness for the current build (Playwright, Python).
Usage: from harness import *  then  b,pg,ev,sh,play = await boot(p)
ev(js) runs code with m = window.marsSweepers; play(size) starts a planet; sh(n) saves a screenshot.
"""
import asyncio,sys,time,os
from pathlib import Path
GAME=Path(__file__).resolve().parent.parent  # current-build folder
# Path to a local copy of three.min.js r160 (npm install three@0.160.0); set THREE_JS to override
THREE=os.environ.get('THREE_JS',str(GAME.parent/'node_modules'/'three'/'build'/'three.min.js'))
from playwright.async_api import async_playwright
JS=open(THREE).read()
async def boot(p,w=900,h=640,pick='small'):
    b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=await b.new_page(viewport={'width':w,'height':h})
    pg.on('console',lambda m:None if 'GL Driver' in m.text or 'deprecated' in m.text or 'ERR_FAILED' in m.text else print('LOG',m.type,m.text[:700])); pg.on('pageerror',lambda e:print('ERR',str(e)[:900],(e.stack or '')[:500]))
    async def r(route):
      u=route.request.url
      if 'three' in u: await route.fulfill(body=JS,content_type='text/javascript')
      elif u.startswith('http://g/'):
        f=u[9:].split('?')[0] or 'index.html'
        try: await route.fulfill(body=open(GAME/f,encoding='utf-8').read(),content_type='text/html' if f.endswith('html') else 'text/javascript')
        except Exception: await route.fulfill(status=404)
      else: await route.abort()
    await pg.route('**/*',r); await pg.goto('http://g/index.html')
    ev=lambda s:pg.evaluate('(()=>{const m=marsSweepers;'+s+'})()')
    async def sh(n): await pg.wait_for_timeout(700);await pg.screenshot(path=str(GAME/'tools'/f's{n}.png'),timeout=90000)
    async def play(k):
      t=time.time();await pg.click('#pl_'+k);await pg.wait_for_selector('#hud:not([hidden])',timeout=120000);return round(time.time()-t,1)
    return b,pg,ev,sh,play
