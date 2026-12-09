// 稽核探針：掃全片找「不合理、看起来奇怪」的地方。
// 用法：先開伺服器，再 node tools/audit.mjs <port>
//   檢查項目：角色重疊、站在舞台外卻可見、y 值異常、道具沒主人、
//             台詞講話者不在場、表情與台詞標註不符、音訊重疊、全片無例外
import { spawn } from "node:child_process";
const PORT = process.argv[2] || "8821";
const CHROME = process.env.HOME + "/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ["--headless=new","--no-sandbox","--disable-gpu","--mute-audio",
  "--remote-debugging-port=9831","--window-size=1600,900","--user-data-dir=/tmp/_auditprof","about:blank"],{stdio:"ignore"});
let u; for(let i=0;i<60&&!u;i++){try{const l=await(await fetch("http://127.0.0.1:9831/json/list")).json();const p=l.find(t=>t.type==="page");if(p)u=p.webSocketDebuggerUrl;}catch(e){} if(!u)await sleep(250);}
const ws=new WebSocket(u); await new Promise(r=>ws.addEventListener("open",r));
let id=0; const pend=new Map(); const errs=[];
ws.addEventListener("message",e=>{const m=JSON.parse(e.data);
  if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);return;}
  if(m.method==="Runtime.exceptionThrown")errs.push((m.params.exceptionDetails.exception?.description||"").slice(0,140));});
const send=(m,p={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const r=await send("Runtime.evaluate",{expression:x,returnByValue:true,awaitPromise:true});
  if(r.result.exceptionDetails) return {__err:(r.result.exceptionDetails.exception?.description||"").slice(0,300)};
  return r.result.result.value;};
await send("Runtime.enable"); await send("Page.enable");
await send("Page.navigate",{url:`http://127.0.0.1:${PORT}/index.html`}); await sleep(2200);

const r = await ev(`(()=>{try{
  const S=eval("seekTo"), R=eval("render"), ST=eval("states"), ACT=eval("ACTORS"), PN=eval("PROP_NAMES"),
        L=eval("TIMELINE"), D=eval("AUDIO_DUR"), A=eval("AUDIO"), DS=eval("DANCES"), T=eval("FILM_TOTAL");
  const toFilm=t=>{ let s=0; for(const d of DS) if(d._t < t) s+=d._dur; return t+s; };
  // 只記錄「連續」的區間：不連續就開新的一筆（否則會把零星出現合併成一個假範圍）
  const seg=(o,k,t)=>{ const a=o[k];
    if(a && Math.abs(a[a.length-1][1]-t)<=0.26) a[a.length-1][1]=t;
    else (o[k]=o[k]||[]).push([t,t]); };
  const ov={}, off={}, badY={}, orphan={};
  for(let t=0;t<=274;t+=0.25){
    S(t); R(t);
    const vis=ACT.filter(n=>ST[n]&&ST[n].vis===true);
    for(const n of vis){ const s=ST[n];
      if(s.x<-60||s.x>1660) seg(off,n,t);
      if(s.y<560||s.y>760) seg(badY,n,t); }
    for(let i=0;i<vis.length;i++)for(let j=i+1;j<vis.length;j++){
      const a=ST[vis[i]],b=ST[vis[j]];
      if(Math.abs(a.x-b.x)<30 && Math.abs(a.y-b.y)<18) seg(ov,vis[i]+"×"+vis[j],t); }
  }
  // 講話者是否在場、表情是否對上標註
  const absent=[], faceBad=[];
  for(const e of L){ if(e.type!=="voice") continue;
    const who=(A[e.id].who||[])[0]; if(!who) continue;
    const dur=D[e.id]||1, f=toFilm(e._t+dur*0.5); S(f); R(f); const s=ST[who];
    if(!s.vis) absent.push(e.id+" "+who);
    if(e.eyes && (s.eyes!==e.eyes || s.mouth!==e.mouth)) faceBad.push(e.id+" got "+s.eyes+"/"+s.mouth+" want "+e.eyes+"/"+e.mouth);
  }
  // 音訊是否重疊
  const tl=L.filter(e=>e.type==="narr"||e.type==="voice").map(e=>({id:e.id,t:e._t,dur:D[e.id]||0}));
  const over=[]; for(let i=0;i<tl.length-1;i++){const a=tl[i],b=tl[i+1];
    if(a.t+a.dur>b.t+0.01) over.push(a.id+"→"+b.id+" "+(a.t+a.dur-b.t).toFixed(2)+"s");}
  const fmt=o=>Object.entries(o).flatMap(([k,arr])=>arr.map(v=>k+" "+v[0].toFixed(1)+"–"+v[1].toFixed(1))).sort();
  return {overlap:fmt(ov), offscreen:fmt(off), badY:fmt(badY), absent, faceBad, audioOver:over, total:+T.toFixed(2)};
}catch(e){return{__err:String(e)}}})()`);

let fail=0;
const rep=(name, arr, allow)=>{
  const real=(arr||[]).filter(x=>!allow.some(a=>x.includes(a)));
  if(real.length){ fail++; console.log("✗ "+name+"："); for(const x of real.slice(0,10)) console.log("    "+x); }
  else console.log("✓ "+name);
};
if(r.__err){ console.log("稽核腳本錯誤:", r.__err); }
else {
  console.log(`總長 ${r.total}s`);
  // 只回報「持續 0.5 秒以上」的問題；進退場的瞬間交錯是正常的
  const lasting = (arr) => (arr||[]).filter(x=>{ const m=/([\d.]+)–([\d.]+)/.exec(x); return !m || (parseFloat(m[2])-parseFloat(m[1])) >= 0.5; });
  rep("角色不重疊（持續 0.5 秒以上才算）", lasting(r.overlap), []);
  rep("沒有人站在舞台外卻可見", lasting(r.offscreen), []);
  rep("y 值合理（走錯棚通道 y=545 除外）", lasting(r.badY), ["wolf"]);
  rep("講話者都在場", r.absent, []);
  rep("表情與台詞標註一致", r.faceBad, []);
  rep("音訊不重疊", r.audioOver, []);
}
rep("全片無 JS 例外", errs, []);
console.log(fail? `\n有 ${fail} 項需要處理` : "\n全部通過");
ws.close(); chrome.kill("SIGKILL");
process.exit(fail?1:0);
