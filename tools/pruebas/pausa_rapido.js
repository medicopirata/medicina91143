// Prueba sin navegador de ⏸ Pausar / Continuar y de «Las que faltan» y «Las falladas» del 80/20 (06-12-2026).
const {JSDOM}=require("jsdom"),fs=require("fs"),path=require("path");const raiz="/Users/santi/trabajo-claude/med91";const pag="plataforma_medint.html";
let html=fs.readFileSync(raiz+"/"+pag,"utf8").replace(/<script[^>]*src="(acceso|sync)\.js[^"]*"[^>]*><\/script>/g,"").replace(/<script[^>]*src="https:[^"]*"[^>]*><\/script>/g,"").replace(/<script src="(entrenador|entrenador_ia|plan_examen|estudio)\.js[^"]*"><\/script>/g,(m,n)=>"<script>"+fs.readFileSync(raiz+"/"+n+".js","utf8").replace(/<\/script>/g,"<\\/script>")+"</script>");const err=[];const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://medicopirata.github.io/medicina91143/"+pag,pretendToBeVisual:true,beforeParse(w){w.MPSync={usar(){}};w.alert=m=>err.push("alert "+m);w.scrollTo=()=>{};w.Element.prototype.scrollIntoView=()=>{};w.fetch=u=>{const f=path.join(raiz,String(u).split("?")[0]);return Promise.resolve(fs.existsSync(f)?{ok:true,json:()=>Promise.resolve(JSON.parse(fs.readFileSync(f,"utf8")))}:{ok:false,status:404});};w.console.error=(...a)=>err.push(a.join(" "));}});
const w=dom.window,d=w.document;const ok=(c,m)=>{console.log((c?"✓ ":"✗ ")+m);if(!c)process.exitCode=1};const t=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{await t(2500);
d.querySelector('[data-est="rapido"]').click();await t(150);
d.querySelector('#estudio-screen [data-acc="rq"][data-n="all"]').click();await t(200);
let s=w.eval("State.session");const N=s.questions.length;
// la primera bien, la segunda mal, y se pasa a la tercera
w.eval("(function(){var q=State.session.questions[0];App.answer(q.correct);App.nextQ();var q2=State.session.questions[1];App.answer((q2.correct+1)%q2.options.length);App.nextQ();})()");await t(150);
const p=d.getElementById("est-pausa");ok(p&&p.closest(".quiz-actions"),"botón ⏸ Pausar en la barra del test");
p.click();await t(200);
ok(d.getElementById("quiz-screen").classList.contains("hidden")&&!d.getElementById("home-screen").classList.contains("hidden"),"Pausar vuelve a la portada");
const rc=d.getElementById("btn-resume");ok(rc&&!rc.classList.contains("hidden")&&/2 de /.test(rc.textContent),"tarjeta Continuar: "+(rc?rc.textContent.replace(/\s+/g," ").trim().slice(0,90):""));
w.eval("App.resumeSession()");await t(200);s=w.eval("State.session");
ok(s&&s.questions.length===N&&s.currentIdx===2&&Object.keys(s.answers).length===2,"Continuar retoma en la 3.ª con 2 respondidas de "+N);
w.eval('App.showScreen("home")');await t(100);d.querySelector('[data-est="rapido"]').click();await t(150);
const bs=[...d.querySelectorAll('#estudio-screen .est-botones')][0].textContent;
ok(/Las que faltan del 80\/20 \(\d+\)/.test(bs)&&/Las falladas del 80\/20 \(1\)/.test(bs),"botones de la portada del 80/20: "+bs.replace(/\s+/g," ").slice(0,160));
const fb=[...d.querySelectorAll('#estudio-screen [data-acc="rq"][data-ids]')].find(b=>/falladas del 80/.test(b.textContent));fb.click();await t(200);
s=w.eval("State.session");ok(s&&s.questions.length===1,"«Las falladas» lanza 1 pregunta");
ok(!err.length,"sin errores "+err.join(" | "));process.exit()})();