"use strict";
const model = JSON.parse(document.getElementById("data").textContent);
const index = new Map(model.features.map((part, i) => [part, i]));
const $ = id => document.getElementById(id);
const fmt = x => x.toLocaleString("sv-SE", {style:"percent",maximumFractionDigits:1});
const icon = cat => $("symbols").content.querySelector('[data-cat="'+cat+'"] svg').cloneNode(true);
function el(tag, text, cls) {
  const node=document.createElement(tag);
  if(text!==undefined) node.textContent=text;
  if(cls) node.className=cls;
  return node;
}

// Upprepa Pythons TF-IDF och logistiska regression i webbläsaren.
function predict(text) {
  const words=text.normalize("NFC").toLowerCase().match(/[a-zåäöéü]{3,}/g)||[];
  const counts=new Map();
  const byWord=new Map();
  for(const word of words){
    const t=" "+word+" ";
    if(!byWord.has(word)) byWord.set(word,[]);
    for(let n=3;n<=5;n++){
      for(let a=0;a<=t.length-n;a++){
        const key=index.get(t.slice(a,a+n));
        if(key===undefined) continue;
        counts.set(key,(counts.get(key)||0)+1);
        byWord.get(word).push(key);
      }
    }
  }
  if(!counts.size) return null;
  let norm=0;
  counts.forEach((v,i)=>{norm+=(v*model.idf[i])**2});
  norm=Math.sqrt(norm);
  const raw=model.bias.map((b,k)=>{
    counts.forEach((v,i)=>{b+=model.weights[k][i]*model.idf[i]*v/norm});
    return b;
  });
  const max=Math.max(...raw);
  const exponent=raw.map(x=>Math.exp(x-max));
  const sum=exponent.reduce((a,b)=>a+b,0);
  const score=exponent.map(x=>x/sum);
  const ranking=score.map((v,i)=>({name:model.labels[i],score:v,k:i})).sort((a,b)=>b.score-a.score);
  const best=ranking[0];
  const next=ranking[1];
  // Bidrag till skillnaden mellan modellens högsta och näst högsta värde.
  const signals=Array.from(byWord,([word,keys])=>({
    word, value:keys.reduce((s,i)=>s+(model.weights[best.k][i]-model.weights[next.k][i])*model.idf[i]/norm,0)
  })).filter(item=>item.value>0.045).sort((a,b)=>b.value-a.value).slice(0,3).map(item=>item.word);
  return {ranking,score,signals,weak:best.score<0.55 || best.score-next.score<0.15};
}
const descriptions={
  Konto:"Inloggning, registrering och personliga inställningar.",
  Rabatt:"Erbjudanden, rabattkoder och villkor för köp.",
  Ansökan:"Inskickade uppgifter, kompletteringar och granskning.",
  Studentpass:"Ett godkänt kort, dess giltighet, spärr eller förnyelse."
};
const all=model.tests.flatMap(g=>g.rows);
const misses=all.filter(r=>r.label!==r.guess);
const showcase=misses.find(r=>r.label==="Rabatt" && r.guess==="Studentpass")||misses[0];
function review(row){
  const special=!!(row && row.label!==row.guess);
  $("compare").classList.toggle("amber",special);
  if(special){
    $("noteTitle").textContent="Facit är "+row.label+". Modellen valde "+row.guess+".";
    $("noteText").textContent=row===showcase?"Studenten vill veta vilken kod som behövs i kassan. Prova att lägga till ordet ”rabattkod” och sortera igen.":"Vilka ord kan ha lett modellen fel? Prova att omformulera frågan.";
    $("tryMistake").replaceChildren("Visa testresultat",icon("arrow"));
    $("tryMistake").onclick=()=>go("resultat");
  } else if(row){
    $("noteTitle").textContent="Förslaget stämmer med facit";
    $("noteText").textContent="Testfrågan tillhör "+row.label+". Prova att byta ut ett ord och se hur modellens förslag påverkas.";
    $("tryMistake").replaceChildren("Granska fler svar",icon("arrow"));
    $("tryMistake").onclick=()=>go("resultat");
  } else {
    $("noteTitle").textContent="Kan modellen missa en rabattfråga?";
    $("noteText").textContent="Se vad som händer när studenten nämner ett aktivt kort och frågar om kassan.";
    $("tryMistake").replaceChildren("Prova ett misstag",icon("arrow"));
    $("tryMistake").onclick=()=>loadText(showcase.text);
  }
  $("compare").hidden=!showcase && !row;
}
function updateCount(){
  $("counter").textContent=$("entry").value.length+" / 400";
  document.querySelectorAll("[data-example]").forEach(button=>{
    const yes=model.examples[+button.dataset.example]===$("entry").value;
    button.classList.toggle("chosen",yes);
    button.setAttribute("aria-pressed",String(yes));
  });
}
function clearResult(){
  $("error").textContent="";
  $("symbol").replaceChildren(icon("none"));
  $("answer").textContent="Ny fråga";
  $("description").textContent="Välj ett exempel eller skriv en egen fråga. Klicka sedan på Sortera frågan.";
  $("ratings").replaceChildren();
  $("reasons").textContent="Modellen väljer mellan Konto, Ansökan, Studentpass och Rabatt.";
  $("extra").textContent="En människa avgör hur ärendet ska hanteras.";
  $("extra").className="";
  updateCount();
  review(null);
}
function classify(){
  clearResult();
  const text=$("entry").value.trim();
  const pred=predict(text);
  if(!pred){
    $("error").textContent="Skriv en fråga med ord som modellen kan känna igen.";
    $("answer").textContent="Inget förslag";
    $("description").textContent="Modellen saknar tillräckligt med kända textbitar. Be en person läsa frågan.";
    $("entry").focus();
    return;
  }
  const main=pred.ranking[0].name;
  $("symbol").replaceChildren(icon(main));
  $("answer").textContent=main;
  $("description").textContent=descriptions[main];
  for(const [j,item] of pred.ranking.entries()){
    const bar=el("div",undefined,"score"+(j===0?" best":""));
    const track=el("div",undefined,"track");
    const fill=el("div",undefined,"fill");
    fill.style.width=item.score*100+"%";
    track.append(fill); bar.append(el("span",item.name),track,el("strong",fmt(item.score))); $("ratings").append(bar);
  }
  $("reasons").replaceChildren();
  if(pred.signals.length){
    $("reasons").append(el("strong","Det som talar för "+main+" framför "+pred.ranking[1].name),el("br"),el("span","Modellen reagerar på delar av "+pred.signals.map(x=>"”"+x+"”").join(", ")+".","evidence"));
  }else $("reasons").textContent="Inga enskilda ord ger ett tydligt stöd för förslaget.";
  $("extra").className=pred.weak?"warn":"";
  $("extra").textContent=pred.weak?"Svagt stöd. Låt en människa granska frågan.":"Procenten visar modellens stöd för varje kategori. Ett högt värde kan ändå vara fel.";
  review(all.find(r=>r.text===text));
}
function loadText(text){ $("entry").value=text; classify(); }
function showCases(name){
  const rows=name==="miss"?misses:model.tests[+name].rows;
  const total=name==="miss"?all.length:rows.length;
  $("caption").textContent=name==="miss"?"Här ser du de "+rows.length+" felaktiga förslagen från båda testen.":"Jämför facit och förslag för alla "+total+" frågor i gruppen.";
  for(const b of document.querySelectorAll("[data-set]")) b.setAttribute("aria-pressed",String(b.dataset.set===name));
  const header=el("div",undefined,"case th");
  for(const t of ["Studentens fråga","Facit","Förslag",""])header.append(el("span",t));
  $("cases").replaceChildren(header);
  for(const r of rows){
    const row=el("div",undefined,"case");
    const guess=el("strong",r.guess,r.guess===r.label?"":"incorrect");
    const truth=el("strong",r.label);
    truth.dataset.prefix="Facit · ";guess.dataset.prefix="Förslag · ";
    const btn=el("button","Prova");btn.append(icon("arrow"));
    btn.setAttribute("aria-label","Prova frågan "+r.text);
    btn.onclick=()=>{loadText(r.text);go("prova")};
    row.append(el("p",r.text),truth,guess,btn);
    $("cases").append(row);
  }
}
function init(){

  document.querySelectorAll("[data-example]").forEach(b=>b.onclick=()=>loadText(model.examples[+b.dataset.example]));
  document.querySelectorAll("[data-set]").forEach(b=>b.onclick=()=>showCases(b.dataset.set));
  $("entry").addEventListener("input",clearResult);
  $("entry").onkeydown=e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();classify()}};
  $("clear").onclick=()=>{$("entry").value="";clearResult();$("entry").focus()};
  $("classify").onclick=classify;
  for(const [i,g] of model.tests.entries()){
    const card=el("div",undefined,"pane"), total=g.rows.length;
    const good=g.rows.filter(a=>a.guess===a.label).length;
    const base=g.rows.filter(a=>a.label===model.baseline).length;
    const metric=el("div",undefined,"metric");
    metric.append(el("b",good+" av "+total+" rätt"),el("span",fmt(good/total)));
    card.append(el("h2",g.name),metric,el("p",i===0?"Vanliga formuleringar och tydliga ämnesord.":"Omskrivningar, talspråk och flera ämnen i samma fråga."),el("p","Om vi alltid valde "+model.baseline+" skulle vi få "+base+" av "+total+" rätt."));
    $("stats").append(card);
  }
  showCases("miss");
  $("trainingInfo").textContent="Vi använder "+model.training.length+" fiktiva frågor som skapats med AI. Varje fråga har en kategori. Det kallas övervakad inlärning.";
  model.labels.forEach(label=>$("category").append(el("option",label)));
  $("category").onchange=()=>{
    $("examples").replaceChildren();
    for(const r of model.training.filter(x=>x.label===$("category").value)){
      const item=el("div",undefined,"record");
      item.append(el("b",r.label),el("span",r.text));$("examples").append(item);
    }
  };
  $("category").onchange();
  loadText(model.examples[0]);
}
init();
