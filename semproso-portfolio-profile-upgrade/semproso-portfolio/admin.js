const cfg = window.SEMPROSO_CONFIG || {};
const configured = cfg.supabaseUrl && !cfg.supabaseUrl.includes('YOUR_') && cfg.supabaseAnonKey && !cfg.supabaseAnonKey.includes('YOUR_');
const setupNotice = document.getElementById('setupNotice');
const authCard = document.getElementById('authCard');
const dashboard = document.getElementById('dashboard');
const logoutBtn = document.getElementById('logoutBtn');
const loginForm = document.getElementById('loginForm');
const loginMessage = document.getElementById('loginMessage');
const createAdminBtn = document.getElementById('createAdminBtn');
const ADMIN_EMAIL = 'semprosonaves@gmail.com';
const projectForm = document.getElementById('projectForm');
const formMessage = document.getElementById('formMessage');
const saveBtn = document.getElementById('saveBtn');
const projectList = document.getElementById('projectList');
const projectCount = document.getElementById('projectCount');
const mediaInput = document.getElementById('mediaFile');
const mediaPreview = document.getElementById('mediaPreview');
let client = null;
let currentProjects = [];
let currentMediaUrl = '';

function message(el, text='', type='') { el.textContent = text; el.className = `form-message ${type}`.trim(); }
function esc(v='') { return String(v).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
function filePathFromPublicUrl(url='') { const marker='/storage/v1/object/public/portfolio-media/'; const i=url.indexOf(marker); return i>=0 ? decodeURIComponent(url.slice(i+marker.length)) : null; }

if (!configured) {
  setupNotice.classList.remove('hidden');
  authCard.classList.add('hidden');
} else {
  setupNotice.classList.add('hidden');
  client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  boot();
}

async function boot() {
  const { data: { session } } = await client.auth.getSession();
  setAuthState(session);
  client.auth.onAuthStateChange((_event, session) => setAuthState(session));
}

async function setAuthState(session) {
  if (session && (session.user?.email || '').toLowerCase() !== ADMIN_EMAIL) {
    await client.auth.signOut();
    message(loginMessage, 'This account is not authorized as the portfolio admin.', 'error');
    return;
  }
  const signedIn = !!session;
  authCard.classList.toggle('hidden', signedIn);
  dashboard.classList.toggle('hidden', !signedIn);
  logoutBtn.classList.toggle('hidden', !signedIn);
  if (signedIn) await loadProjects();
}

createAdminBtn?.addEventListener('click', async () => {
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value;
  if (email !== ADMIN_EMAIL) { message(loginMessage, `Use ${ADMIN_EMAIL} for the admin account.`, 'error'); return; }
  if (password.length < 8) { message(loginMessage, 'Use a password with at least 8 characters.', 'error'); return; }
  createAdminBtn.disabled = true;
  message(loginMessage, 'Creating admin account…');
  const { data, error } = await client.auth.signUp({ email, password });
  createAdminBtn.disabled = false;
  if (error) { message(loginMessage, error.message, 'error'); return; }
  if (data.session) message(loginMessage, 'Admin account created and signed in.', 'success');
  else message(loginMessage, 'Account created. Check your Gmail for the Supabase confirmation email, confirm it, then return here and sign in.', 'success');
});

loginForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  message(loginMessage, 'Signing in…');
  const { error } = await client.auth.signInWithPassword({ email: document.getElementById('loginEmail').value.trim(), password: document.getElementById('loginPassword').value });
  if (error) message(loginMessage, error.message, 'error');
  else message(loginMessage, 'Signed in.', 'success');
});

logoutBtn?.addEventListener('click', async () => { await client.auth.signOut(); });

mediaInput?.addEventListener('change', () => {
  const file = mediaInput.files?.[0];
  if (!file) return renderPreview(currentMediaUrl, currentProjects.find(p=>p.id===document.getElementById('projectId').value)?.media_type || 'image');
  const url = URL.createObjectURL(file);
  renderPreview(url, 'image');
});

function renderPreview(url, type='image') {
  if (!url) { mediaPreview.innerHTML='<span>No media selected</span>'; return; }
  mediaPreview.innerHTML = type === 'video' ? `<video src="${esc(url)}" controls muted></video>` : `<img src="${esc(url)}" alt="Preview">`;
}

async function uploadMedia(file) {
  const ext = (file.name.split('.').pop() || 'file').toLowerCase().replace(/[^a-z0-9]/g,'');
  const path = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const { error } = await client.storage.from('portfolio-media').upload(path, file, { cacheControl:'3600', upsert:false, contentType:file.type || undefined });
  if (error) throw error;
  const { data } = client.storage.from('portfolio-media').getPublicUrl(path);
  return { url:data.publicUrl, path };
}

projectForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  saveBtn.disabled=true;
  message(formMessage,'Saving project…');
  let newUploadPath=null;
  try {
    const id=document.getElementById('projectId').value;
    const existing=currentProjects.find(p=>p.id===id);
    const file=mediaInput.files?.[0];
    let mediaUrl=existing?.media_url || '';
    let mediaType=existing?.media_type || 'image';
    if (file) {
      if (!file.type.startsWith('image/')) throw new Error('Upload an image here. For video projects, use the Video link field.');
      if (file.size > 10 * 1024 * 1024) throw new Error('Image must be 10 MB or smaller.');
      const uploaded=await uploadMedia(file);
      mediaUrl=uploaded.url; newUploadPath=uploaded.path;
      mediaType='image';
    }
    const videoUrl=document.getElementById('videoUrl').value.trim();
    if (videoUrl) { mediaUrl=videoUrl; mediaType='video'; }
    const payload={ title:document.getElementById('title').value.trim(), category:document.getElementById('category').value.trim(), tools:document.getElementById('tools').value.trim(), description:document.getElementById('description').value.trim(), sort_order:Number(document.getElementById('sortOrder').value||0), featured:document.getElementById('featured').checked, media_url:mediaUrl, media_type:mediaType, updated_at:new Date().toISOString() };
    let error;
    if(id) ({error}=await client.from('projects').update(payload).eq('id',id));
    else ({error}=await client.from('projects').insert(payload));
    if(error) throw error;
    if((file || document.getElementById('videoUrl').value.trim()) && existing?.media_url) { const oldPath=filePathFromPublicUrl(existing.media_url); if(oldPath) await client.storage.from('portfolio-media').remove([oldPath]); }
    message(formMessage,id?'Project updated. Viewer now reads the new version.':'Project published. Viewer now reads the new version.','success');
    resetForm();
    await loadProjects();
  } catch(err) {
    if(newUploadPath) await client.storage.from('portfolio-media').remove([newUploadPath]);
    message(formMessage,err.message || 'Unable to save project.','error');
  } finally { saveBtn.disabled=false; }
});

document.getElementById('resetBtn')?.addEventListener('click', resetForm);
function resetForm(){ projectForm.reset(); document.getElementById('projectId').value=''; document.getElementById('sortOrder').value='0'; document.getElementById('formTitle').textContent='Add project'; saveBtn.textContent='Publish project'; currentMediaUrl=''; document.getElementById('videoUrl').value=''; renderPreview(''); message(formMessage,''); }

async function loadProjects(){
  projectList.innerHTML='<div class="empty-state">Loading projects…</div>';
  const {data,error}=await client.from('projects').select('*').order('sort_order',{ascending:true}).order('created_at',{ascending:false});
  if(error){projectList.innerHTML=`<div class="empty-state">${esc(error.message)}</div>`;return}
  currentProjects=data||[]; projectCount.textContent=currentProjects.length;
  if(!currentProjects.length){projectList.innerHTML='<div class="empty-state">No projects yet. Add your first project on the left.</div>';return}
  projectList.innerHTML=currentProjects.map(p=>`<article class="admin-project" data-id="${p.id}">
    <div class="admin-project-media">${p.media_url ? (p.media_type==='video'?`<video src="${esc(p.media_url)}" muted preload="metadata"></video>`:`<img src="${esc(p.media_url)}" alt="">`) : 'NO MEDIA'}</div>
    <div><h3>${esc(p.title)}</h3><p>${esc(p.category||'Uncategorized')} ${p.tools?'• '+esc(p.tools):''}</p><p>Order ${p.sort_order}${p.featured?' • Featured':''}</p></div>
    <div class="item-actions"><button class="small-btn" data-edit="${p.id}">Edit</button><button class="small-btn danger" data-delete="${p.id}">Delete</button></div>
  </article>`).join('');
}

projectList?.addEventListener('click', async (e)=>{
  const edit=e.target.closest('[data-edit]'); const del=e.target.closest('[data-delete]');
  if(edit){
    const p=currentProjects.find(x=>x.id===edit.dataset.edit); if(!p)return;
    document.getElementById('projectId').value=p.id; document.getElementById('title').value=p.title||''; document.getElementById('category').value=p.category||''; document.getElementById('tools').value=p.tools||''; document.getElementById('description').value=p.description||''; document.getElementById('sortOrder').value=p.sort_order||0; document.getElementById('featured').checked=!!p.featured; document.getElementById('videoUrl').value=p.media_type==='video'?(p.media_url||''):''; currentMediaUrl=p.media_url||''; renderPreview(p.media_url,p.media_type); document.getElementById('formTitle').textContent='Edit project'; saveBtn.textContent='Update project'; window.scrollTo({top:0,behavior:'smooth'});
  }
  if(del){
    const p=currentProjects.find(x=>x.id===del.dataset.delete); if(!p)return;
    if(!confirm(`Delete “${p.title}”? This cannot be undone.`))return;
    del.disabled=true;
    const {error}=await client.from('projects').delete().eq('id',p.id);
    if(error){alert(error.message);del.disabled=false;return}
    const path=filePathFromPublicUrl(p.media_url); if(path) await client.storage.from('portfolio-media').remove([path]);
    if(document.getElementById('projectId').value===p.id) resetForm();
    await loadProjects();
  }
});

const profileImageFile=document.getElementById('profileImageFile');
const saveProfileBtn=document.getElementById('saveProfileBtn');
const profileAdminPreview=document.getElementById('profileAdminPreview');
const profileMessage=document.getElementById('profileMessage');
let currentProfileUrl='';
function renderProfileAdmin(url=''){profileAdminPreview.innerHTML=url?`<img src="${esc(url)}" alt="Profile preview">`:'<span>NO PHOTO</span>'}
async function loadProfileSetting(){if(!client)return;const {data}=await client.from('site_settings').select('profile_image_url').eq('id','main').maybeSingle();currentProfileUrl=data?.profile_image_url||'';renderProfileAdmin(currentProfileUrl)}
profileImageFile?.addEventListener('change',()=>{const f=profileImageFile.files?.[0];if(f)renderProfileAdmin(URL.createObjectURL(f))});
saveProfileBtn?.addEventListener('click',async()=>{const file=profileImageFile.files?.[0];if(!file){message(profileMessage,'Choose a profile photo first.','error');return}if(!file.type.startsWith('image/')){message(profileMessage,'Please choose an image.','error');return}if(file.size>10*1024*1024){message(profileMessage,'Profile image must be 10 MB or smaller.','error');return}saveProfileBtn.disabled=true;message(profileMessage,'Uploading profile photo…');let uploadedPath=null;try{const uploaded=await uploadMedia(file);uploadedPath=uploaded.path;const {error}=await client.from('site_settings').update({profile_image_url:uploaded.url,updated_at:new Date().toISOString()}).eq('id','main');if(error)throw error;const old=filePathFromPublicUrl(currentProfileUrl);if(old)await client.storage.from('portfolio-media').remove([old]);currentProfileUrl=uploaded.url;renderProfileAdmin(currentProfileUrl);profileImageFile.value='';message(profileMessage,'Profile updated. Hero and About Me are now synced.','success')}catch(err){if(uploadedPath)await client.storage.from('portfolio-media').remove([uploadedPath]);message(profileMessage,err.message||'Unable to update profile.','error')}finally{saveProfileBtn.disabled=false}});
const originalSetAuthState=setAuthState;
setAuthState=async function(session){await originalSetAuthState(session);if(session)await loadProfileSetting()};
