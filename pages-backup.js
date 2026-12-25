(() => {
  const panel = document.createElement('dialog');
  panel.id = 'ps-backup';
  panel.innerHTML = `<style>
  #ps-backup{background:#24243e;color:#fff;border:1px solid #79689e;border-radius:16px;width:min(420px,80vw);max-height:80dvh;overflow:auto;font:16px system-ui}
  #ps-backup::backdrop{background:#050616b8}
  #ps-backup h2{margin:0;font-size:21px}
  #ps-backup button,#ps-backup select{padding:10px;border:1px solid #84739e;border-radius:9px;background:#423556;color:#fff;font:inherit;max-width:100%}
  #ps-backup select{width:100%;margin-bottom:12px}
  #ps-backup button:first-of-type{float:right}
  #ps-backup button[data-save]{background:#ffd47d;color:#191629}
  #ps-backup p{font-size:14px;color:#ded9f3}
  </style><button type="button" aria-label="Zavřít zálohy">×</button><h2>Záloha levelu</h2>
  <p>Nejdřív v editoru ulož poslední změny. Vyber uložený level a stáhni ho do souboru.</p>
  <select aria-label="Uložený level"></select>
  <button type="button" data-save>Stáhnout</button> <button type="button" data-load>Obnovit ze souboru</button>
  <input hidden type="file" accept=".json,application/json">
  <p role="status"></p>`;
  document.body.append(panel);
  const select=panel.querySelector('select'), file=panel.querySelector('input');
  const status=panel.querySelector('[role=status]'), save=panel.querySelector('[data-save]');
  panel.querySelector('button').onclick=()=>panel.close();
  async function list(){
    const r=await fetch('/api/levels');
    if(!r.ok) throw Error();
    const rows=await r.json();
    select.replaceChildren(...rows.map(row=>new Option(row.name+' · '+new Date(row.updated_at).toLocaleString('cs'),row.id)));
    select.disabled=save.disabled=!rows.length;
    if(!rows.length) status.textContent='Zatím nemáš uložený level. Můžeš obnovit vlastní zálohu.';
  }
  for(const button of document.querySelectorAll('[data-ps-backup]'))button.onclick=async e=>{
    e.preventDefault();
    status.textContent='';
    select.replaceChildren();
    save.disabled=true;
    panel.showModal();
    try{await list()}catch{status.textContent='Nelze načíst úložiště prohlížeče.'}
  };
  save.onclick=async()=>{
    try{
      const response=await fetch('/api/levels?id='+encodeURIComponent(select.value));
      if(!response.ok)throw Error();
      const {name,level}=await response.json();
      const link=document.createElement('a');
      link.download='Panacek-'+name.replace(/[^\p{L}\p{N} -]/gu,'_')+'.json';
      link.href=URL.createObjectURL(new Blob([JSON.stringify({format:'ps-test-v1',name,level})],{type:'application/json'}));
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      status.textContent='Zkontroluj stažený soubor v zařízení.';
    }catch{status.textContent='Zálohu se nepodařilo vytvořit.'}
  };
  panel.querySelector('[data-load]').onclick=()=>file.click();
  file.onchange=async()=>{
    const source=file.files[0];file.value='';
    if(!source)return;
    try{
      if(source.size>5000000)throw Error();
      const {format,name,level}=JSON.parse(await source.text(),(key,val)=>{
        if(['__proto__','constructor','prototype'].includes(key))throw Error();
        return val;
      });
      if(format!=='ps-test-v1'||typeof name!=='string'||!name.trim()||
        !Array.isArray(level.blocks)||!Array.isArray(level.objects)||
        !Number.isFinite(level.width)||!Number.isFinite(level.height)||
        level.width<=0||level.height<=0||level.width>100000||level.height>100000||
        [...level.blocks,...level.objects].some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error();
      const body=JSON.stringify({id:crypto.randomUUID(),name:name.slice(0,86)+' (obnoveno)',revision:0,level:{...level,category:'test'}});
      const result=await fetch('/api/levels',{method:'PUT',body});
      if(!result.ok){status.textContent='Kopii nelze uložit. Zkontroluj místo v prohlížeči.';return}
      status.textContent='Kopii najdeš v nabídce Levely → Testovací levely.';
      await list();
    }catch{status.textContent='Vyber vlastní platnou zálohu testovacího levelu do 5 MB.'}
  };
})();
