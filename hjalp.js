"use strict";
// Navigeringen innehåller aldrig fritext. Endast sidans namn och valt ämne hamnar i adressen.
const topics = {Konto:"Mitt konto",Ansökan:"Ansökan",Studentpass:"Studentpass",Rabatt:"Rabatter"};
const routes = ["hem","fragor","prova","resultat","metod"];
const articles = model.articles;
const favIds = ["saknad-kod","folj-ansokan","sparrat-pass","glomt-losenord","ansok"];
let previousSearch = "";
function focusHere(target, scroll=true) {
  target.focus({preventScroll:true});
  if (scroll) target.scrollIntoView({block:"start"});
}
function renderArticles(target,items,expanded=false) {
  const box=$(target);
  box.replaceChildren();
  items.forEach((article,i)=>{
    const detail=el("details",undefined,"article");
    const summary=el("summary");
    const title=el("span",article.q);
    const indicator=el("span",undefined,"indicator");
    indicator.append(icon("plus"),icon("minus"));
    summary.append(title,indicator);
    detail.append(summary,el("p",article.answer));
    detail.open=expanded && i===0;
    box.append(detail);
  });
}
function displayPage(id,cat,focus=true) {
  const lab=routes.slice(2).includes(id);
  $("hem").hidden=id!=="hem";
  $("fragor").hidden=id!=="fragor";
  $("lab").hidden=!lab;
  for(const name of routes.slice(2))$(name).hidden=name!==id;
  for(const b of document.querySelectorAll("nav [data-go]")){
    const active=b.closest(".site-links") ? b.dataset.go===(lab?"prova":id) : b.dataset.go===id;
    if(active) b.setAttribute("aria-current","page");
    else b.removeAttribute("aria-current");
  }
  $("footNav").dataset.go=id==="prova"?"resultat":"prova";
  $("footNav").replaceChildren(id==="prova"?"Se testresultaten":"Testa modellen",icon("arrow"));
  if(id==="fragor"){
    const label=topics[cat];
    $("listHead").textContent=label||"Vanliga frågor";
    for(const f of document.querySelectorAll("[data-filter]")){
      f.setAttribute("aria-pressed",String(f.dataset.filter===(cat||"Alla")));
    }
    renderArticles("allArticles",articles.filter(a=>!label||a.cat===cat));
  }
  const heading=$(id).querySelector("h1");
  document.title=(id==="hem"?"Hjälpcenter":id==="prova"?"Supportlabbet":heading.textContent)+" · KAMPUS";
  if(focus){
    heading.tabIndex=-1;
    focusHere(heading,false);
    window.scrollTo(0,0);
  }
}
function go(id,cat=""){
  const next="#"+id+(cat?"/"+encodeURIComponent(cat):"");
  if(location.hash!==next) history.pushState(null,"",next);
  displayPage(id,cat);
}
function restore(focus=true){
  const [id,part]=location.hash.slice(1).split("/");
  const cat=Object.keys(topics).find(s=>encodeURIComponent(s)===part)||"";
  displayPage(routes.includes(id)?id:"hem",cat,focus);
}

// Modellen ger ämnesförslag. En separat sökning jämför orden med artiklarnas
// rubriker och synonymer. De två metoderna kan därför föreslå olika saker.
const fillers=new Set("och att för kan jag får har hur mig från med min mitt mina det den var finns vad varför man inte som vid men hjälp behöver utan till undrar skulle vill ser när ska gör ett där här hittar kolla också hej tack vet efter vilken vilket någon kunde dig fick alla bra".split(" "));
function normal(text){
  return text.normalize("NFC").toLowerCase().replace(/[^a-zåäöüé0-9]/g," ").replace(/\s+/g," ").trim();
}
function terms(text){
  return [...new Set(normal(text).split(" ").filter(t=>t.length>=3&&!fillers.has(t)))];
}
const prepared=articles.map(a=>({
  article:a, question:normal(a.q), keywords:a.keywords.map(normal),
  tokens:terms([a.q,...a.keywords].join(" ")), body:terms(a.answer)
}));
function rankedArticles(text,pred){
  const phrase=normal(text), tokens=terms(text);
  const rarity=new Map(tokens.map(word=>[word,Math.log((1+prepared.length)/(1+prepared.filter(d=>d.tokens.includes(word)).length))]));
  const hits=prepared.map(doc=>{
    let weight=doc.question===phrase?40:0;
    for(const word of tokens){
      if(doc.tokens.includes(word)) weight+=3+rarity.get(word);
      else if(word.length>=4 && doc.tokens.some(t=>t.length>=4 && (t.startsWith(word)||word.startsWith(t)))) weight+=2.5;
      else if(doc.body.includes(word))weight+=0.7;
    }
    for(const k of doc.keywords){
      if(k.includes(" ")&&(" "+phrase+" ").includes(" "+k+" "))weight+=4;
    }
    const p=pred?.ranking.find(x=>x.name===doc.article.cat)?.score||0;
    return {article:doc.article,weight,total:weight+3*p};
  }).filter(item=>item.weight>=2).sort((a,b)=>b.total-a.total);
  return hits.filter(x=>x.total>=hits[0].total*.27).slice(0,4).map(x=>x.article);
}
function resetSearch(focus=false){
  $("query").value="";
  $("erase").hidden=true;
  $("hits").hidden=true;
  $("searchArticles").replaceChildren();
  $("searchMsg").textContent="";
  $("faq").hidden=false;
  previousSearch="";
  if(focus)$("query").focus();
}
function search(){
  const text=$("query").value.trim();
  if(!text){
    resetSearch(true);
    $("searchMsg").textContent="Skriv din fråga eller välj ett ämne längre ner.";
    return;
  }
  previousSearch=text;
  $("erase").hidden=false;
  $("searchMsg").textContent="";
  const result=predict(text);
  const matches=rankedArticles(text,result);
  const guess=result?.ranking[0].name;
  $("hits").hidden=false;
  $("faq").hidden=true;
  $("found").textContent=matches.length?"Förslag på svar":"Vi hittade inget svar";
  $("hintline").replaceChildren();
  if(!matches.length){
    $("hintline").append(el("p","Prova att skriva till exempel ”glömt lösenord” eller välj ett ämne nedan."));
  } else if(guess){
    const why=result.weak?"Modellen är osäker. Kontrollera gärna ämnet.":"";
    const hint=el("span","Automatiskt ämnesförslag");
    const chosen=el("button",topics[guess],"topic-link");
    chosen.onclick=()=>go("fragor",guess);
    $("hintline").append(hint,chosen);
    if(why)$("hintline").append(el("span",why,"uncertain"));
  }
  $("why").hidden=!result;
  renderArticles("searchArticles",matches,true);
  focusHere($("found"),false);
  const first=$("searchArticles").querySelector("details")||$("hintline");
  if(first.getBoundingClientRect().bottom>innerHeight-30){
    $("searchBox").scrollIntoView({block:"start"});
  }
}
function startHelp(){
  const compact = matchMedia("(max-width: 930px)");
  const placeholder=()=>{$("query").placeholder=compact.matches?"Sök efter svar":"Sök på till exempel rabattkod eller studentpass"};
  compact.addEventListener("change",placeholder);
  placeholder();
  renderArticles("popular",favIds.map(id=>articles.find(item=>item.id===id)).filter(Boolean));
  document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{
    if(b.dataset.go==="hem")resetSearch();
    go(b.dataset.go);
    if(b.id==="returnSearch") $("query").focus();
  });
  document.querySelectorAll("[data-topic]").forEach(b=>b.onclick=()=>go("fragor",b.dataset.topic));
  document.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>{
    go("fragor",b.dataset.filter==="Alla"?"":b.dataset.filter);
    b.focus({preventScroll:true});
  });
  $("searchBox").onsubmit=e=>{e.preventDefault();search();};
  $("query").oninput=()=>{
    $("erase").hidden=!$("query").value;
    $("searchMsg").textContent="";
    if(previousSearch!==$("query").value.trim()){
      $("hits").hidden=true;
      $("faq").hidden=false;
    }
  };
  $("query").onkeydown=e=>{if(e.key==="Escape")resetSearch(true)};
  $("erase").onclick=()=>resetSearch(true);
  $("allAgain").onclick=()=>{resetSearch(true);window.scrollTo(0,0)};
  $("why").onclick=()=>{loadText(previousSearch);go("prova")};
  $("privacy").onclick=()=>$("privacyInfo").showModal();
  $("closeInfo").onclick=()=>$("privacyInfo").close();
  $("toTop").onclick=()=>{window.scrollTo(0,0);document.querySelector(".wordmark").focus()};
  window.addEventListener("popstate",()=>restore());
  restore(false);
}
startHelp();
