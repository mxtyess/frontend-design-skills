const fs=require('node:fs'),path=require('node:path');const {pathToFileURL}=require('node:url');
const projectRequire=require('node:module').createRequire(path.resolve(process.argv[2]||process.cwd(),'package.json'));
const {chromium,firefox,webkit}=projectRequire('playwright');
const dir=__dirname;fs.mkdirSync(path.join(dir,'screenshots'),{recursive:true});fs.mkdirSync(path.join(dir,'measurements'),{recursive:true});
const result={testedAt:new Date().toISOString(),runs:[],unavailable:[]};
const url=pathToFileURL(path.join(dir,'demo/index.html')).href;
async function sample(page,name,report){
  report.measurements=await page.locator('.glass button').evaluateAll(es=>es.map(el=>{const r=el.getBoundingClientRect();return {rect:{x:r.x+10,y:r.y+10,width:r.width-20,height:r.height-20},color:getComputedStyle(el).color}}));
  await page.addStyleTag({content:'.glass button{color:transparent!important}'}).then(async style=>{await page.screenshot({path:path.join(dir,'measurements',name+'.png')});await style.evaluate(e=>e.remove())});
  report.measurementFile=name+'.png';
}
(async()=>{
for(const [engine,type,launch] of [['chromium',chromium,{channel:'chrome'}],['firefox',firefox,{}],['webkit',webkit,{}]]){
 let browser;try{browser=await type.launch({headless:true,...launch})}catch(e){result.unavailable.push({engine,error:e.message.split('\n')[0]});continue}
 try{for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:width===1440?900:844},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.evaluate(()=>document.fonts.ready);
 for(const level of ['0','1','2'])for(const background of ['white','black','stripes','text','color']){
  await page.selectOption('#level',level);await page.selectOption('#background',background);await page.waitForTimeout(60);
  const run={engine,version:browser.version(),width,level,background,errors,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)};
  await sample(page,`${engine}-${width}-${level}-${background}`,run);result.runs.push(run);
  if((level==='2'&&background==='stripes')||(level==='1'&&background==='color')||(level==='0'&&background==='black'))await page.screenshot({path:path.join(dir,'screenshots',`${engine}-${width}-L${level}-${background}.png`)});
 }
 await page.locator('.tabs button').nth(2).click();await page.waitForTimeout(320);if(await page.locator('.tabs button[aria-current]').textContent()!=='记录')throw new Error('Navigation failed');
 await page.locator('#reset').click();await page.locator('.tabs button').nth(1).click();await page.locator('.tabs button').nth(2).click();await page.waitForTimeout(320);if(await page.locator('.tabs button[aria-current]').textContent()!=='记录')throw new Error('Interrupted selection failed');
 if(engine==='chromium'&&width===390){
   await page.selectOption('#level','1');await page.selectOption('#background','color');
   await page.evaluate(()=>{lab.select(0,false);lab.select(2);lab.animation().pause()});
   for(const time of [0,140,280]){await page.evaluate(t=>lab.animation().currentTime=t,time);await page.screenshot({path:path.join(dir,'screenshots',`animation-${time}.png`)})}
   await page.evaluate(()=>lab.animation().cancel());
 }
 for(const [pref,options]of [['motion',{reducedMotion:'reduce'}],['contrast',{contrast:'more'}],['forced',{forcedColors:'active'}]]){
  await page.emulateMedia({...options});await page.selectOption('#level','1');await page.selectOption('#background','stripes');await page.evaluate(()=>lab.select(1));
  const state=await page.evaluate(()=>({motion:matchMedia('(prefers-reduced-motion:reduce)').matches,contrast:matchMedia('(prefers-contrast:more)').matches,forced:matchMedia('(forced-colors:active)').matches,filter:getComputedStyle(document.querySelector('.lens')).backdropFilter,animation:!!lab.animation()&&lab.animation().playState==='running'}));
  result.runs.push({engine,width,pref,state});
  if(width===390)await page.screenshot({path:path.join(dir,'screenshots',`${engine}-${pref}.png`)});
  await page.emulateMedia({reducedMotion:'no-preference',contrast:'no-preference',forcedColors:'none'});
 }
 if(engine==='chromium'){
  const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});
  result.runs.push({engine,width,pref:'transparency',state:await page.evaluate(()=>({matches:matchMedia('(prefers-reduced-transparency:reduce)').matches,filter:getComputedStyle(document.querySelector('.lens')).backdropFilter}))});
  await cdp.send('Emulation.setEmulatedMedia',{features:[]});
 }
 await page.selectOption('#background','text');await page.evaluate(()=>document.querySelector('.scene').scrollTop=200);if(await page.locator('.scene').evaluate(e=>e.scrollTop)===0)throw new Error('Scroll background failed');
 await page.locator('#tone').click();
 for(const level of ['0','1','2']){await page.selectOption('#level',level);const darkRun={engine,width,level,background:'text',tone:'dark'};await sample(page,`${engine}-${width}-${level}-dark`,darkRun);result.runs.push(darkRun)}
 await page.locator('#solid').check();if(await page.locator('.stage').getAttribute('data-solid')!=='true')throw new Error('Solid fallback failed');
 await page.locator('#tone').focus();await page.keyboard.press('Enter');
 await page.close();console.log(engine,width,'done');
 }}finally{await browser.close()}
}
fs.writeFileSync(path.join(dir,'verification.json'),JSON.stringify(result,null,2));console.log('runs',result.runs.length,'unavailable',result.unavailable);
})().catch(e=>{fs.writeFileSync(path.join(dir,'verification.json'),JSON.stringify({...result,fatal:e.message},null,2));console.error(e);process.exitCode=1});
