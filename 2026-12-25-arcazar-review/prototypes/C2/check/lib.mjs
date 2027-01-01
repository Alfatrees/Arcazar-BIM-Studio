import{createRequire}from'node:module';import path from'node:path';import{fileURLToPath,pathToFileURL}from'node:url';
export const here=path.dirname(fileURLToPath(import.meta.url));
const{chromium}=createRequire(path.resolve(here,'../../../../Arcazar_BIM_App/apps/web/package.json'))('@playwright/test');
export const SIZES={desk:[1440,900],small:[1280,800],least:[1024,768],tablet:[820,1180,1],phone:[390,844,1]};
export async function open(name='desk',theme='light',o={}){const[w,h,t]=SIZES[name],b=await chromium.launch(),c=await b.newContext({viewport:{width:w,height:h},hasTouch:!!t,isMobile:!!t,reducedMotion:'reduce',...o}),p=await c.newPage();p.errs=[];p.reqs=[];p.on('pageerror',e=>p.errs.push(String(e.stack||e).slice(0,400)));p.on('console',m=>m.type()==='error'&&p.errs.push(m.text()));p.on('request',r=>/^https?:/.test(r.url())&&p.reqs.push(r.url()));
 await p.addInitScript(()=>{window.FAST=1;});await p.goto(pathToFileURL(path.resolve(here,'../index.html')).href);await p.waitForTimeout(250);if(theme==='dark')await p.evaluate(()=>{S.theme='dark';draw();});await p.addScriptTag({path:here+'/states.js'});return{b,p};}
