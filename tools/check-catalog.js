// カタログPDFの文字の重なり・はみ出し・切れを、全カテゴリ（メーカー）・主な検索・並び順の両方で探す。
// 使い方: node tools/check-catalog.js own|sup <期間 m1|h|1|2|3|all> <分担 i/n> <前の版の sheet.js・sheet.css があるフォルダ>
//   例: node tools/check-catalog.js own 3 0/3        （3分割の1つ目。1分半くらい。1/3・2/3 と並べて走らせる）
// 見た目を変えたら、少なくとも own の 1・3・all と sup の 1・3 を見る。前の版のフォルダを渡すと、そちらの sheet.* で動くので、ページ数と sig（商品・個数）を比べられる
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),R=require('path').join(__dirname,'..')+'/',[,,A='own',P='1',SH='0/1',V='']=process.argv,[si,sn]=SH.split('/').map(Number),T={js:'text/javascript',css:'text/css',html:'text/html',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=decodeURIComponent(q.url.split('?')[0]);let b;if(/jpg|png$/.test(f)){r.statusCode=404;return r.end()}try{b=fs.readFileSync(V&&/sheet\.(js|css)$/.test(f)?V+'/'+f.split('/').pop():R+f)}catch{r.statusCode=404;return r.end()}r.setHeader('content-type',(T[f.split('.').pop()]||'text/plain')+';charset=utf-8');r.end(b)}).listen(0);
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1300,height:900}});p.on('pageerror',e=>console.log('ERR',e.message));await p.route(/^https:/,r=>r.abort());await p.goto(`http://localhost:${srv.address().port}/${A==='own'?'ranking':'supplier-ranking'}/index.html`);await p.waitForTimeout(1500);
const res=await p.evaluate(async({A,P,si,sn})=>{window.alert=()=>{};const w=ms=>new Promise(r=>setTimeout(r,ms)),end=Date.now()+88000,out={pages:{},bad:[],n:0,skip:0};
 const q=document.getElementById('qbtn-'+P);if(!q)return {err:'期間なし '+[...document.querySelectorAll('[id^=qbtn]')].map(e=>e.id)};q.click();await w(900);
 const jobs=[];const add=(k,f)=>jobs.push([k,f]);
 if(A==='own'){const C=Object.keys(aggregated),d=C.filter(c=>getCatType(c)==='手帳'),cal=C.filter(c=>getCatType(c)==='カレンダー');
  add('手帳',()=>openCatalog(d));add('カレンダー',()=>openCatalog(cal));for(const m of ['1','4','10'])add(m+'月始まり',()=>openCatalog(d.filter(c=>new RegExp('[^0-9]'+m+'月始').test(c))));
  add('カレンダー新しい3年',()=>openCatalog(cal.sort().reverse().slice(0,3)));for(const c of [...d,...cal])add(c,()=>openCatalog([c]));
  for(const g of MACRO_GROUPS)add('組 '+g.name,()=>openCatalog(g.cats.filter(c=>aggregated[c])));for(const c of C.filter(c=>!getCatType(c)))add(c,()=>openCatalog([c]));}
 else{for(const k of Object.keys(AGG))add('メーカー '+k,()=>openCatalog([k]));add('分類',async()=>{setGroupMode('category');await w(300);return 'x'});for(const g of MACRO_GROUPS)add('組 '+g.name,()=>openCatalog(g.cats.filter(c=>AGG[c])));}
 for(const s of ['medjed','猫','カレンダー','2026','赤','ポーチ','干支','black','1月始まり','ウィークリー','手帳 cat'])add('検索 '+s,async()=>{const i=document.querySelector('#hd-search');i.value=s;i.dispatchEvent(new Event('input',{bubbles:true}));await w(700);const L=window._lastSearch;(L.results||L.rows).length&&openSearchCatalog()});
 const box=document.createRange();
 const check=(k,o)=>{const pg=[...document.querySelectorAll('#catalog-print .sh-page')];out.pages[o+' '+k]=pg.length;(out.sig=out.sig||{})[o+' '+k]=[...document.querySelectorAll('#catalog-print .sh-p')].map(p=>p.querySelector('.sh-n').textContent+'|'+p.querySelector('.sh-q').textContent+'|'+[...p.querySelectorAll('.sh-cd,.sh-v')].map(e=>e.textContent).join('|')).sort().join('\n').split('').reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)|0,7)+':'+document.querySelectorAll('#catalog-print .sh-p').length;out.n++;
  const t10=(why,a,e)=>{if(out.bad.length<400)out.bad.push([k,o,why,(a||'').slice(0,46),e.className||e.tagName])};
  pg.forEach((g,pi)=>{const B=g.getBoundingClientRect(),its=[];const body=g.querySelector('.sh-body');if(body.scrollHeight>body.clientHeight+1)t10('下にはみ出し p'+(pi+1),'',body);
   const tw=document.createTreeWalker(g,NodeFilter.SHOW_TEXT);let n;while(n=tw.nextNode()){if(!n.data.trim())continue;box.selectNodeContents(n);const e=n.parentElement;for(const r of box.getClientRects()){if(r.width<1)continue;if(e.closest('.wr .sh-tn')&&r.bottom>e.getBoundingClientRect().bottom+2)continue;its.push([r.left,r.top+r.height*.18,r.right,r.bottom-r.height*.18,n.data,e]);if((r.right>B.right-28||r.left<B.left+28)&&!e.closest('.sh-tn')&&!/　/.test(n.data))t10('紙の外 p'+(pi+1),n.data,e)}}
   for(const e of g.querySelectorAll('.sh-ch,.sh-sh,.sh-tn,.sh-tc,.sh-ix span,.sh-t5 b,.sh-tr,.sh-idx div')){if((e.scrollWidth>e.clientWidth+1||e.closest('.wr')&&e.scrollHeight>e.clientHeight+2)&&e.clientWidth)t10(getComputedStyle(e).textOverflow==='ellipsis'?'…で省略':'横に切れ',e.textContent,e)}
   for(const e of g.querySelectorAll('.sh-ch'))if(e.offsetHeight>22)t10('見出し2段',e.textContent,e);for(const e of g.querySelectorAll('.sh-ch b,.sh-sh b')){const p=e.parentElement.getBoundingClientRect(),r=e.getBoundingClientRect();if(r.right>p.right+.5)t10('見出しが切れ',e.textContent,e)}
   // 文字どうしの重なり
   its.sort((a,b)=>a[1]-b[1]);for(let i=0;i<its.length;i++)for(let j=i+1;j<its.length&&its[j][1]<its[i][3];j++){const a=its[i],c=its[j],ox=Math.min(a[2],c[2])-Math.max(a[0],c[0]),oy=Math.min(a[3],c[3])-Math.max(a[1],c[1]);if(ox>1.2&&oy>1&&a[5]!==c[5]&&!(a[5].closest('.sh-ch,.sh-sh')&&0)){const hid=x=>{const h=x[5].closest('.sh-tn');if(!h)return false;const r=h.getBoundingClientRect();return Math.max(a[0],c[0])>=r.right-1};if(!hid(a)&&!hid(c))t10('重なり p'+(pi+1),a[4]+' × '+c[4],a[5])}}
  })};
 let i=0;for(const[k,f]of jobs){const mine=k==='分類'||(i++%sn)===si;if(!mine)continue;if(Date.now()>end){out.skip++;continue}
  if(k==='分類'){await f();continue}
  for(const o of ['code','rank']){for(const g of ['list','search'])localStorage.setItem('ec_sheet_order_v3_'+g,o);const x=document.querySelector('#catalog-print');if(x)x.innerHTML='';try{await f()}catch(e){out.bad.push([k,o,'エラー '+e.message.slice(0,80),'',''])}await w(45);check(k,o)}}
 return out},{A,P,si,sn});
if(res.err)console.log(res.err);else{console.log(`カタログ ${res.n}、ページ ${Object.values(res.pages).reduce((a,b)=>a+b,0)}、時間切れ ${res.skip}、問題 ${res.bad.length}`);res.bad.forEach(b=>console.log(' ',b.join(' | ')));fs.writeFileSync(require('os').tmpdir()+`/catalog-${A}-${P}-${si}${V?'-old':''}.json`,JSON.stringify({pages:res.pages,sig:res.sig}));}await b.close();srv.close()})()
