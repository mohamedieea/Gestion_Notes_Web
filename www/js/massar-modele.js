// Exporte les notes dans le fichier original de Massar (style, ID et protection conservés)
(function(){
const btn=document.getElementById("btn-notes-export-massar"); if(!btn) return;
const b=document.createElement("button"); b.className="btn-secondary"; b.textContent="📄 Export Massar (fichier original)";
const inp=document.createElement("input"); inp.type="file"; inp.accept=".xlsx"; inp.hidden=true;
btn.after(b,inp); b.onclick=()=>{inp.value="";inp.click();};
inp.onchange=async()=>{ try{
  const file=inp.files[0]; if(!file) return;
  // Récupérer la classe affichée via l'export existant, sans télécharger
  let wb=null; const save=XLSX.writeFile; XLSX.writeFile=w=>{wb=w;};
  try{btn.click();}finally{XLSX.writeFile=save;}
  if(!wb) throw new Error("Aucune note à exporter.");
  const app=wb.Sheets.NotesCC, buf=await file.arrayBuffer();
  const orig=XLSX.read(buf,{type:"array"}).Sheets.NotesCC;
  if(!orig) throw new Error("Feuille NotesCC introuvable.");
  const v=(s,a)=>String(s[a]?.v??"").trim();
  for(const a of ["I9","D11"]) if(v(orig,a)!==v(app,a)) throw new Error(`Classe ou semestre différent : ${v(orig,a)} / ${v(app,a)}`);
  const notes={}; for(let r=18;r<=200;r++) if(v(app,"C"+r)) notes[v(app,"C"+r)]=r;
  const zip=await JSZip.loadAsync(buf), path="xl/worksheets/sheet1.xml";
  const doc=new DOMParser().parseFromString(await zip.file(path).async("string"),"application/xml");
  const ns=doc.documentElement.namespaceURI;
  const col=ref=>ref.replace(/\d/g,""), rank=c=>[...c].reduce((n,x)=>n*26+x.charCodeAt(0)-64,0);
  let count=0;
  for(const row of doc.getElementsByTagNameNS(ns,"row")){
    const r=+row.getAttribute("r"), src=r>=18&&notes[v(orig,"C"+r)]; if(!src) continue; count++;
    for(const L of ["G","I","K","M","O"]){
      const val=app[L+src]?.v; if(val===undefined||val==="") continue; // case vide : valeur Massar gardée
      let c=[...row.children].find(x=>col(x.getAttribute("r"))===L);
      if(!c){c=doc.createElementNS(ns,"c");c.setAttribute("r",L+r);
        row.insertBefore(c,[...row.children].find(x=>rank(col(x.getAttribute("r")))>rank(L))||null);}
      c.removeAttribute("t"); c.textContent="";
      const e=doc.createElementNS(ns,"v"); e.textContent=val; c.appendChild(e);
    }
  }
  if(!count) throw new Error("Aucun élève correspondant.");
  zip.file(path,new XMLSerializer().serializeToString(doc));
  const a=document.createElement("a"); a.href=URL.createObjectURL(await zip.generateAsync({type:"blob"}));
  a.download=file.name; a.click(); alert(count+" élève(s) traités.");
}catch(e){alert(e.message);} };
})();
