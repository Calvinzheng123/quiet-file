import {chessCom,speeds} from './api'
import {storage,get,put,log} from './store'
let React,useState,useEffect
const path=document.body?.dataset.path||location.pathname
const steps=['Finding your profile','Retrieving recent games','Analyzing your openings','Building your playing profile','Finding historical matches','Generating recommendations']
const json=async url=>{const r=await fetch('/'+url+'.json');if(!r.ok)throw Error('Archive unavailable');return r.json()}
const count=(a,k)=>Object.entries(a.reduce((m,g)=>{let x=g[k];if(x!=null)m[x]=(m[x]||0)+1;return m},Object.create(null))).sort((a,b)=>b[1]-a[1])
const results=a=>['W','D','L'].map(k=>a.filter(f=>f.result===k).length+' '+k).join(' · ')
const average=(a,k)=>a.reduce((s,g)=>s+g[k],0)/a.length
function Select({label,items,value,set}){return <label>{label}<select value={value} onChange={e=>set(e.target.value)}>{items.map(x=><option key={x} value={x}>{x||'All'}</option>)}</select></label>}
function download(data,name){let a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function Join({profile,setProfile,catalog}){
let [name,N]=useState(profile?.name||''),[limit,L]=useState(profile?.limit||100),[speed,S]=useState(profile?.speed||''),[rated,R]=useState(profile?.rated||false),[file,F]=useState(null),[progress,P]=useState(''),[err,E]=useState(''),[controller,C]=useState(null)
async function run(e){
e.preventDefault();E('')
const c=new AbortController(),signal=c.signal;C(c)
let worker
try{
let opts={name:name.trim(),limit,speed,rated}
if(!opts.name)throw Error('Enter your username or PGN player name.')
P(file?'Reading PGN':steps[0])
if(file?.size>12000000)throw Error('Split your PGN into files below 12 MB.')
let {rows,ratings,cache}=file?{rows:[],ratings:{},cache:{}}:await chessCom(opts,signal,P,profile?.name.toLowerCase()===opts.name.toLowerCase()?profile.cache:{})
if(!file&&!rows.length)throw Error('No completed standard games match these filters.')
const pgn=await file?.text()
signal.throwIfAborted()
let {games,error,skipped}=await new Promise<any>((resolve,reject)=>{
worker=new Worker('/worker.js');worker.onmessage=({data})=>data.progress?P(data.progress):resolve(data)
worker.onerror=()=>reject(Error('Unable to analyze this file.'))
signal.addEventListener('abort',()=>reject(signal.reason))
worker.postMessage({rows,name:opts.name,pgn,limit})
})
if(!games.length)throw Error(error||'No valid games in this file.')
P(steps[3])
let p={...opts,ratings,games,cache,skipped,source:file?'PGN':'Chess.com',synced:new Date().toISOString(),openings:count(games,'opening')}
await new Promise(r=>setTimeout(r,0))
signal.throwIfAborted()
P(steps[4]);let library=catalog||await json('catalog')
let matches=twins(games,library)
P(steps[5]);await new Promise(r=>setTimeout(r,0))
rank(games,library,{},matches)
signal.throwIfAborted()
try{await storage('save',p)}catch{E('Storage unavailable. Profile is temporary for this page.')}
put('off',false);log('account_imported');setProfile(p);F(null);e.target.reset()
}catch(ex){E(signal.aborted?'Import cancelled.':ex.message)}finally{worker?.terminate();C(null);P('')}
}
return <section className="join" id="connect"><small>Personal archive · optional</small><h2>Discover chess history through your own games.</h2>
<p>Enter your Chess.com username to find historical games, players and tactical ideas that match how you play.</p>
<form style={{display:'block'}} onSubmit={run}><div className="flex"><label>{file?'Player name in PGN':'Chess.com username'}<input required value={name} onChange={e=>N(e.target.value)} placeholder="Username"/></label><Select label="Games" items={[25,50,100,250,500]} value={limit} set={x=>L(+x)}/>
{!file&&<><Select label="Time control" items={['',...speeds]} value={speed} set={S}/><label><input type="checkbox" checked={rated} onChange={e=>R(e.target.checked)}/>Rated only</label></>}
<button className="primary" disabled={!!controller}>{profile&&profile.name===name&&!file?'Refresh games':'Analyze my games'}</button></div>
<details><summary>Import PGN</summary><p>Choose completed standard games and enter your name as it appears in the file. Selecting a file replaces the API request.</p><input aria-label="PGN file" type="file" accept=".pgn,.txt" onChange={e=>F(e.target.files[0])}/></details></form>
{controller&&<div role="status" className="flex">{progress}<button onClick={()=>controller.abort()}>Cancel</button></div>}
{err&&<p role="alert" className="alert">{err}</p>}
<p className="muted">We request public profile, ratings and monthly game archives directly from Chess.com. Only completed standard games are analyzed. Files and profiles stay in this browser. A public name does not verify ownership. Quiet File is independent and is not affiliated with or endorsed by Chess.com.</p>
<a href="/games/">Continue without connecting →</a></section>
}
function Profile({a,p}){
return <><small>{p.source} · synced {new Date(p.synced).toLocaleString()}</small><h1>{p.name}</h1>
<p>{a.length} of {p.games.length} games · {Object.entries(p.ratings).map(([k,v])=>k+' '+v).join(' · ')||'Ratings unavailable'}{p.skipped?' · '+p.skipped+' invalid or unmatched games skipped':''}</p>
{a.length<20&&<p className="alert">Small sample. Results may change substantially with more games.</p>}
{!!a.length&&<div className="columns"><section><small>Wins · draws · losses</small><h3>{results(a)}</h3>
{['w','b'].map(c=><p key={c}>{c==='w'?'White':'Black'} · {results(a.filter(g=>g.color===c))}</p>)}
<h3>Playing tendencies</h3>
<p>{average(a,'length').toFixed(1)} moves per game · {average(a,'checks').toFixed(1)} checks and {average(a,'captures').toFixed(1)} captures by you per game.</p>
{[['endgame','Reached four or fewer non-pawn pieces besides kings'],['queenEarly','Moved your queen by move ten'],['double','Delivered a double check'],['opposite','Castled on opposite wings']].map(([k,label])=><Meter key={k} label={label} n={a.filter(g=>g[k]).length} total={a.length}/>)}
<p>Castling · {count(a,'direction').map(([k,v])=>k+' × '+v).join(' · ')}</p></section>
<section><small>Repertoire · {count(a,'opening').length} families</small><p>Longest matching opening line. Expand to see results by color. Score counts draws as half and adds one win and one loss for stability after five games.</p>
{count(a,'opening').slice(0,12).map(([k,n])=>{let b=a.filter(g=>g.opening===k);return <details key={k}><summary>{k} · {n}</summary>{['w','b'].map(c=><p key={c}>{c==='w'?'White':'Black'} · {results(b.filter(g=>g.color===c))}</p>)}{n>=5?'Smoothed score '+Math.round(100*(1+b.reduce((s,g)=>s+({W:1,D:.5,L:0}[g.result]),0))/(n+2))+'%':'Too few games for a score'}</details>})}</section></div>}</>
}
function Meter({label,n,total}){return <div>{label} · {n}/{total}<div className="bar"><div style={{width:n/total*100+'%'}}/></div></div>}
function App(){
const [p,set]=useState(null),[loaded,ready]=useState(false),[off,O]=useState(get('off',false)),[catalog,B]=useState(null),[err,E]=useState(''),[speed,S]=useState(''),[color,C]=useState(''),[from,F]=useState(''),[to,T]=useState('')
useEffect(()=>{storage('read').then(set).catch(()=>E('Local storage unavailable.')).finally(()=>ready(true))},[])
useEffect(()=>{if((p&&!off)||!['/','/profile/'].includes(path))json('catalog').then(B).catch(e=>E(e.message))},[p,off])
let a=p?.games.filter(g=>(!speed||speed===g.speed)&&(!color||g.color===color[0].toLowerCase())&&(!from||g.date>=from)&&(!to||g.date<=to))||[]
async function clear(all){try{await storage('delete');if(all){for(let k of Object.keys(localStorage))if(k.startsWith('study:')||k.startsWith('qf:'))localStorage.removeItem(k)}location.reload()}catch{E('Could not clear storage. Clear site data in browser settings.')}}
const active=p&&!off,profile=path==='/profile/',home=path==='/'
if(!loaded)return null
return <div className="study"><div role="status" id="warning">{err}</div>
{active&&profile&&<><div className="flex"><Select label="Time control" items={['',...new Set(p.games.map(g=>g.speed))]} value={speed} set={S}/><Select label="Color" items={['','White','Black']} value={color} set={C}/><label>From<input type="date" onChange={e=>F(e.target.value)}/></label><label>Through<input type="date" onChange={e=>T(e.target.value)}/></label></div><Profile a={a} p={p}/></>}
{active&&<div className="flex"><a href="/profile/">My profile</a><a href="/chess-dna/">Find Your Historical Twin</a><a href="/positions/">Compare positions →</a></div>}
{catalog&&(!active||a.length>0)&&<Discover a={active?a:[]} catalog={catalog}/>}
{(profile||home&&!active)&&<Join key={p?.synced} profile={p} setProfile={x=>{set(x);O(false);window.scrollTo(0,0)}} catalog={catalog}/>}
{profile&&<section><h3>Local data</h3><p>Import another name to replace the current profile. Disconnect removes games and cached archives. Delete also clears bookmarks, progress and preferences.</p><div className="flex">
{p&&<><button onClick={()=>download(new Blob([JSON.stringify({...p,cache:undefined},null,2)]),'quiet-profile.json')}>Export my profile</button><button onClick={()=>clear(false)}>Disconnect</button></>}
<button onClick={()=>{put('off',!off);O(!off)}}>{off?'Enable':'Disable'} personalization</button>
<button onClick={()=>{put('feedback',{});put('events',[]);location.reload()}}>Reset recommendations</button>
<button onClick={()=>confirm('Erase all Quiet File data in this browser?')&&clear(true)}>Delete my data</button></div></section>}
</div>}
window.addEventListener('quietfile',({detail})=>log(detail.event,detail.game))
window.mountStudy=()=>{
const main=document.querySelector('main')
if(!main||document.getElementById('study'))return
const nav=document.querySelector('nav')
for(const [title,url] of [['Home','/'],['For You','/for-you/'],['My Profile','/profile/']]){
const a=document.createElement('a');a.href=url;a.textContent=title;title==='Home'?nav.prepend(a):nav.append(a)}
if(path.startsWith('/players/'))log('player_viewed',path.split('/')[2])
if(!document.body.dataset.study&&!['/','/games/','/collections/','/about/'].includes(path))return
const el=document.createElement('div');el.id='study'
if(document.body.dataset.study)main.replaceChildren(el)
else if(path==='/')main.querySelector('.hero').after(el)
else main.querySelector('h1')?.after(el)
React=window.QF.React;({useState,useEffect}=React)
window.QF.root(el).render(<App/>)
}
function twins(){return []}
function rank(){return []}
function Discover(){return null}
