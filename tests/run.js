// npm test: parse every sample in site/samples, apply the rules, and check key facts.
const fs=require('fs'),path=require('path'),assert=require('assert');
const TPE=require('./load.js')(['common.js','parsers/vivado.js','parsers/quartus.js','parsers/cadence.js','parsers/sta.js','rules.js','i18n.js']);
const S=f=>fs.readFileSync(path.join(__dirname,'../site/samples',f),'utf8');
const order=['vivado','tempus','genus','quartus','sta'];
const go=f=>{const t=S(f);const id=order.find(p=>TPE.parsers[p].detect(t));const r=TPE.parsers[id].parse(t);r.paths.forEach(p=>p.hints=TPE.rules.hints(p));r.id=id;return r;};
const keys=p=>p.hints.map(h=>h[0]).join(',');
const checks={
 'vivado-demo.txt':r=>{assert.equal(r.id,'vivado');assert.equal(r.paths.length,5);assert.equal(keys(r.paths[0]),'carry,levels');},
 'quartus-demo.txt':r=>{assert.equal(r.id,'quartus');assert.equal(r.paths.length,6);const c=r.paths.find(p=>p.srcClk==='clk_uart');assert.equal(c.hints[0][0],'cdc');},
 'genus-demo.txt':r=>{assert.equal(r.id,'genus');assert.equal(r.paths[0].slack,-0.212);assert.ok(r.paths[0].hints.some(h=>h[0]==='ripple'));},
 'tempus-demo.txt':r=>{assert.equal(r.id,'tempus');assert.equal(r.paths[0].slack,-0.157);assert.ok(r.paths[0].hints.some(h=>h[0]==='bufs'));assert.equal(r.sum.drv.length,1);},
 'vivado-pass.txt':r=>{assert.equal(r.sum.wns,4.812);assert.ok(r.paths.every(p=>p.slack>=0));},
 'quartus-pass.txt':r=>{assert.equal(r.sum.wns,12.976);assert.ok(r.paths.every(p=>p.slack>=0));},
 'genus-pass.txt':r=>{assert.equal(r.paths[0].slack,3.864);assert.equal(r.paths[0].hints.length,0);},
 'tempus-pass.txt':r=>{assert.equal(r.paths[0].slack,2.676);assert.equal(r.paths[0].hints.length,0);},
 'opensta-pass.txt':r=>{assert.equal(r.paths[0].slack,8.18);},
 'opensta-demo.txt':r=>{assert.equal(r.id,'sta');assert.equal(r.paths[0].slack,-0.71);assert.ok(r.paths[1].srcPort);},
};
for(const [f,c] of Object.entries(checks)){const r=go(f);c(r);
 console.log('ok',f.padEnd(36),r.id.padEnd(8),String(r.paths.length).padStart(4),'paths |',r.paths.slice(0,3).map(p=>`${p.slack}:${keys(p)}`).join('  '));
 for(const p of r.paths)for(const h of p.hints)for(const l of ['vi','en']){const x=TPE.T[l].H[h[0]](...h.slice(1));assert.ok(x&&!/undefined|NaN/.test(x),h[0]+' '+x);assert.ok(TPE.T[l].L[h[0]],'label '+h[0]);}}
// both languages have the same keys
const k=o=>Object.keys(o).sort().join();assert.equal(k(TPE.T.vi),k(TPE.T.en));assert.equal(k(TPE.T.vi.H),k(TPE.T.en.H));assert.equal(k(TPE.T.vi.L),k(TPE.T.en.L));
console.log('all tests passed');
