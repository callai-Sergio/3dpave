/* ---------- relatório: um HTML só, para abrir no navegador e imprimir em PDF ----------
   Junta o que a tela mostra do CP calculado: a vista 3D como está, a mistura usada no cálculo (runForm, não o formulário
   atual, que pode ter mudado depois), a curva de vazios da compactação e as fichas de composição, compactação e vazios,
   com os gráficos em SVG. As cores são as do tema claro, para a impressão. */
const REL_CSS=`:root{--bg:#fff;--card:#f8f7f4;--fg:#1f1e1c;--muted:#6c6862;--line:#dcd8d1;--soft:#e6e3dd;--accent:#b3611b;--ok:#2f7d4a;--bad:#b8362a;--okbg:#e3efe6;--badbg:#f6e2df;--band:#5b8dc4}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 "IBM Plex Sans","Segoe UI",system-ui,sans-serif;padding:24px 16px}
main{max-width:960px;margin:0 auto}h1{font:800 28px/1.1 "Archivo","Helvetica Neue",Arial,sans-serif;margin:0}h1 span{color:var(--accent)}
h2{font:700 13px/1.2 "Archivo",Arial,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin:0 0 10px}
.sub{font:12px/1.5 "IBM Plex Mono",Consolas,monospace;color:var(--muted);margin:4px 0 18px}.sub b{color:var(--fg)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;margin-top:14px}
section{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:14px;break-inside:avoid}
img{display:block;max-width:100%;max-height:560px;margin:0 auto;object-fit:contain;border-radius:6px;border:1px solid var(--line);background:#111}
table{border-collapse:collapse;width:100%;font-size:13px}td,th{border-bottom:1px solid var(--line);padding:4px 6px;text-align:left;vertical-align:top}
td.n,th.n{text-align:right;font-family:"IBM Plex Mono",Consolas,monospace}
dl.kv{display:grid;grid-template-columns:1fr auto;gap:4px 12px;margin:0;font-size:13px}dl.kv dt{color:var(--muted)}dl.kv dd{margin:0;text-align:right;font-family:"IBM Plex Mono",Consolas,monospace}
dl.kv dt[style*="grid-column"]{color:var(--fg)}.note{color:var(--muted);font-size:12px}.warn{color:var(--bad);font-size:12px}
.pill{display:inline-block;padding:0 6px;border-radius:9px;background:var(--badbg);color:var(--bad)}.pill.ok{background:var(--okbg);color:var(--ok)}
.chart svg{display:block;width:100%;height:auto}footer{margin-top:18px;color:var(--muted);font-size:11px}
@media print{body{padding:0}section{border-color:#ccc}}`;
function esc(t){return String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
// campos do formulário como estavam no cálculo, com o rótulo da tela; só os do protocolo usado
function relEntradas(f){
  const proto=f.vals['f-proto'],out=[];
  for(const id of FORM_IDS){
    const el=$(id);if(!el||!(id in f.vals))continue;
    const box=el.closest('[data-proto]');if(box&&!box.dataset.proto.split(/\s+/).includes(proto))continue;
    const lab=document.querySelector(`label[for="${id}"]`);let v=f.vals[id];
    if(el.tagName==='SELECT'){const o=[...el.options].find(o=>o.value===v);if(o)v=o.textContent;}
    out.push([lab?lab.textContent.trim():id,v]);
  }
  return out;
}
function relCartao(id){
  const s=$(id).closest('section').cloneNode(true);
  s.querySelectorAll('[hidden]').forEach(e=>e.remove());s.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
  return s.outerHTML;
}
function relatorioHTML(){
  const r=result,f=runForm,st=r.st,agora=new Date(),foto=fotoCena();
  const o=ORIGEM||{novo:true},origem=o.arquivo?`resultado aberto do arquivo ${o.arquivo}`:o.exemplo!=null?`exemplo pronto: ${(EXEMPLOS[o.exemplo]||{}).nome||''}`:'calculado nesta sessão';
  const curva=$('f-curve')?[...$('f-curve').options].find(x=>x.value===f.preset||x.value===f.curve):null;
  const linhas=relEntradas(f).map(([a,b])=>`<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('');
  // a tabela guarda o que foi digitado: número ou texto com vírgula
  const num=v=>typeof v==='number'?v:parseFloat(String(v).replace(',','.'));
  const peneiras=(f.rows||[]).map(x=>`<tr><td class="n">${esc(String(x.s).replace('.',','))}</td><td class="n">${esc(fmt(num(x.p),1))}</td></tr>`).join('');
  let avc='';
  if(aCurve){const d=document.createElement('div');drawAvcCurve(r.mar.anim.nf-1,d);avc=`<section><h2>${l10n('Curva de vazios na compactação')}</h2><div class="chart">${d.innerHTML}</div></section>`;}
  const motor=st.comp&&st.comp.motor;
  return `<!doctype html><html lang="${LANG==='en'?'en':'pt-BR'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(f.vals['f-nome']||'mistura')} · 3dpave</title><style>${REL_CSS}</style></head><body><main>
<h1>3dpave <span>– Virtual Marshall</span></h1>
<div class="sub"><b>${esc(f.vals['f-nome'])}</b> · ${esc($('h-spec').textContent)}<br>${esc(l10n('Relatório de'))} ${esc(agora.toLocaleString(LANG==='en'?'en-GB':'pt-BR'))} · ${esc(l10n(origem))}${motor?` · ${esc(motor.nome==='C'?`C compilado, ${motor.threads} núcleos`:'JavaScript')}`:''} · AVC ${esc(fmt(st.AVC,2))}%</div>
${foto?`<img src="${foto}" alt="Vista 3D do corpo de prova">`:''}
<div class="grid">
<section><h2>${esc(l10n('Mistura usada no cálculo'))}</h2><table>${linhas}</table></section>
<section><h2>${esc(l10n('Curva granulométrica'))}</h2><p class="note" style="margin:0 0 6px">${esc(curva?curva.textContent:f.curve)}</p>
<table><tr><th class="n">${esc(l10n('Peneira (mm)'))}</th><th class="n">${esc(l10n('% passante'))}</th></tr>${peneiras}</table></section>
${relCartao('comp')}${relCartao('ccomp')}${avc}${relCartao('voids')}
</div>
<footer>${esc(l10n('Gerado pelo 3dpave. Os valores são de simulação (DEM) e não substituem o ensaio.'))}</footer>
</main></body></html>`;
}
async function salvarRelatorio(){
  const note=$('exp-note'),nm=(runForm.vals['f-nome']||'mistura').replace(/[^\w-]+/g,'_')+'_relatorio.html';
  note.textContent=l10n('Montando o relatório…');await new Promise(r=>setTimeout(r,30));
  const blob=new Blob([relatorioHTML()],{type:'text/html'});
  if(window.pywebview&&window.pywebview.api&&window.pywebview.api.save_file){
    const b64=await new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(String(fr.result).split(',')[1]);fr.readAsDataURL(blob);});
    const path=await window.pywebview.api.save_file(nm,b64);note.textContent=path?`Relatório salvo em ${path}. Abra no navegador e imprima em PDF, se quiser.`:'Salvamento cancelado.';return;}
  if(downloadsNS){
    try{await downloadsNS.save({filename:nm,data:blob});note.textContent=`Relatório ${nm} salvo.`;}
    catch(e){note.textContent=e&&e.code==='declined'?'Download cancelado.':'Não foi possível baixar aqui.';}
    return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nm;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);note.textContent=`Relatório ${nm} baixado. Abra no navegador e imprima em PDF, se quiser.`;
}
$('b-rel').addEventListener('click',()=>{if(result&&runForm)salvarRelatorio().catch(e=>{$('exp-note').textContent='Não consegui montar o relatório: '+(e&&e.message||e);});});
