// Avances de la comunidad (lo usan index.html y estudiantes.html)
(()=>{const au=firebase.auth(),db=firebase.firestore(),muro=db.collection('muro');
const el=(t,x,c)=>{const e=document.createElement(t);if(x)e.textContent=x;if(c)e.className=c;return e};
const esProfe=()=>au.currentUser?.email===PROFESOR;
const est=el('style');est.textContent=`#abrir-muro{display:block;width:min(100%,430px);margin:18px auto;min-height:60px;border-radius:99px;font-size:19px}
#muro-pag{position:fixed;inset:0;z-index:70;overflow:auto;background:var(--bg);padding:calc(env(safe-area-inset-top,0px) + 14px) 16px 40px}
#muro-pag>*{max-width:600px;margin-left:auto;margin-right:auto}
#muro-pag img,#muro-pag video{display:block;width:100%;max-height:70vh;object-fit:contain;border-radius:14px;margin-top:8px}
body.sinpago #abrir-muro,body.abierto #abrir-muro,body:has(#v form) #abrir-muro,body:has(#perfil form) #abrir-muro{display:none}`;
document.head.append(est);
const boton=el('button','🎶 Avances de la comunidad','p');boton.type='button';boton.id='abrir-muro';boton.hidden=true;
(document.getElementById('home')||document.querySelector('main')).append(boton);
let paradas=[];
const cerrar=()=>{paradas.forEach(p=>p());paradas=[];document.getElementById('muro-pag')?.remove()};
au.onAuthStateChanged(u=>{cerrar();boton.hidden=!(u&&u.emailVerified)});
setInterval(()=>{if(!esProfe()&&document.body.classList.contains('sinpago'))cerrar()},5000);

const MAX_VISTAS=900,MAX_PUBLICACIONES=40;
const mes=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Bogota'}).slice(0,7);
const vistos=new Set(),nodos=new Map();
// suma 1 al contador del mes; devuelve false si ya se llegó al límite
const contarVista=()=>{const r=db.collection('contador').doc(mes());return db.runTransaction(async t=>{const n=(await t.get(r)).data()?.n||0;if(n>=MAX_VISTAS)return false;t.set(r,{n:n+1});return true})};
// deja solo las publicaciones aprobadas más recientes
async function limpiar(){const q=await muro.where('ok','==',true).get();const viejas=q.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>b.fecha-a.fecha).slice(MAX_PUBLICACIONES);
for(const x of viejas){await firebase.storage().ref(x.ruta).delete().catch(e=>{if(e.code!=='storage/object-not-found')throw e});await muro.doc(x.id).delete()}}

async function miNombre(u){const c=u.email.toLowerCase();if(esProfe())return'Profesor Johan';
const d=(await db.collection('portal').doc(c).get()).data()||{};return d.nombre||'Estudiante'}

boton.onclick=()=>{cerrar();const u=au.currentUser,profe=esProfe();
const pag=el('div'),volver=el('button','Volver'),aviso=el('p'),lista=el('div');pag.id='muro-pag';volver.type='button';volver.onclick=cerrar;aviso.setAttribute('role','status');
const form=el('div'),txt=el('input'),arch=el('input'),subir=el('button','Subir mi avance','p');
txt.placeholder='¿Qué aprendiste?';txt.maxLength=140;txt.setAttribute('aria-label','Descripción');arch.type='file';arch.accept='image/*,video/*';arch.setAttribute('aria-label','Foto o video');subir.type='button';
form.append(arch,txt,subir);pag.append(volver,el('h2','Avances musicales'),form,aviso,lista);document.body.append(pag);

subir.onclick=async()=>{const f=arch.files[0];if(!f)return aviso.textContent='Primero elige una foto o un video.';
const tipo=f.type.startsWith('video/')?'video':f.type.startsWith('image/')?'foto':'';
if(!tipo)return aviso.textContent='Solo se pueden subir fotos o videos.';
if(f.size>(tipo==='video'?100:10)*1048576)return aviso.textContent=tipo==='video'?'El video pesa más de 100 MB. Graba uno más corto.':'La foto pesa más de 10 MB.';
subir.disabled=true;let ref;try{const ruta='muro/'+u.uid+'/'+Date.now();ref=firebase.storage().ref(ruta);
const tarea=ref.put(f,{contentType:f.type});tarea.on('state_changed',s=>aviso.textContent='Subiendo… '+Math.round(s.bytesTransferred/s.totalBytes*100)+'%',()=>{});await tarea;
await muro.add({uid:u.uid,correo:u.email.toLowerCase(),nombre:await miNombre(u),texto:txt.value.trim(),tipo,ruta,url:await ref.getDownloadURL(),fecha:Date.now(),ok:profe});
if(profe)await limpiar().catch(()=>{});
aviso.textContent=profe?'Publicado.':'¡Enviado! Los demás lo verán cuando el profesor lo apruebe.';arch.value='';txt.value=''}
catch(e){ref?.delete().catch(()=>{});aviso.textContent='No se pudo subir: '+(e.code||e.message)}subir.disabled=false};

nodos.clear();const grupos={};
const pintar=()=>{const todos=new Map();Object.values(grupos).flat().forEach(x=>todos.set(x.id,x));
const r=[...todos.values()].sort((a,b)=>b.fecha-a.fecha);
lista.replaceChildren(...r.map(x=>{const a=el('article');a.append(el('h2',x.nombre),el('div',new Date(x.fecha).toLocaleDateString('es-CO')+(x.ok?'':' · ⏳ Esperando aprobación')));
if(x.texto)a.append(el('p',x.texto));if(x.tipo!=='video'){const m=el('img');m.src=x.url;m.alt='Avance de '+x.nombre;a.append(m)}
else{let m=nodos.get(x.id);if(!m){m=el('div');const ver=el('button','▶ Ver video','p');ver.type='button';
const mostrar=()=>{const v=el('video');v.src=x.url;v.controls=true;v.playsInline=true;m.replaceChildren(v);v.play().catch(()=>{})};
ver.onclick=async()=>{if(vistos.has(x.id))return mostrar();ver.disabled=true;try{if(await contarVista()){vistos.add(x.id);mostrar()}
else m.replaceChildren(el('p','⚠️ Se alcanzó el límite de reproducciones de este mes. Podrás ver los videos otra vez el próximo mes.','mal'))}catch(e){ver.disabled=false;aviso.textContent='No se pudo abrir el video: '+(e.code||e.message)}};
m.append(ver);nodos.set(x.id,m)}a.append(m)}
const fila=el('div','','row');
if(profe&&!x.ok){const b=el('button','Aprobar','p');b.onclick=()=>muro.doc(x.id).update({ok:true}).then(limpiar).catch(e=>aviso.textContent='No se pudo aprobar: '+e.code);fila.append(b)}
if(profe||x.uid===u.uid){const b=el('button','Eliminar');let seguro=false;b.onclick=async()=>{if(!seguro){seguro=true;b.textContent='¿Seguro? Toca otra vez';return}
try{await firebase.storage().ref(x.ruta).delete().catch(e=>{if(e.code!=='storage/object-not-found')throw e});await muro.doc(x.id).delete()}catch(e){aviso.textContent='No se pudo eliminar: '+e.code}};fila.append(b)}
a.append(fila);return a}));
if(!r.length)lista.append(el('p','Todavía no hay avances. ¡Sé el primero!'))};
const oir=(n,q)=>paradas.push(q.onSnapshot(s=>{grupos[n]=s.docs.map(d=>({...d.data(),id:d.id}));pintar()},e=>aviso.textContent='No pude cargar los avances: '+e.code));
if(profe)oir('todos',muro);else{oir('aprobados',muro.where('ok','==',true));oir('mios',muro.where('uid','==',u.uid))}};
})();
