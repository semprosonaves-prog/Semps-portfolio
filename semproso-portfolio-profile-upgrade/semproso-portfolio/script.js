const navbar = document.querySelector('.navbar');
const glow = document.querySelector('.cursor-glow');
const navLinks = [...document.querySelectorAll('.nav-links a')];
const sections = [...document.querySelectorAll('main section[id]')];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

window.addEventListener('scroll', () => {
  navbar?.classList.toggle('scrolled', window.scrollY > 20);
  let current = '';
  sections.forEach((section) => {
    const top = section.offsetTop - 180;
    if (window.scrollY >= top) current = section.id;
  });
  navLinks.forEach((link) => link.classList.toggle('active', link.getAttribute('href') === `#${current}`));
}, { passive: true });

window.addEventListener('pointermove', (e) => {
  if (!glow) return;
  glow.animate({ left: `${e.clientX}px`, top: `${e.clientY}px` }, { duration: 500, fill: 'forwards', easing: 'ease-out' });
}, { passive: true });

function initRevealAnimations(root = document) {
  const reveals = root.querySelectorAll('.reveal:not([data-reveal-ready])');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.13, rootMargin: '0px 0px -4% 0px' });
    reveals.forEach((el) => { el.dataset.revealReady = '1'; observer.observe(el); });
  } else {
    reveals.forEach((el) => { el.dataset.revealReady = '1'; el.classList.add('visible'); });
  }
}

function initProjectInteractions(root = document) {
  root.querySelectorAll('.project-card:not([data-card-ready])').forEach((card) => {
    card.dataset.cardReady = '1';
    card.addEventListener('pointermove', (e) => {
      if (reduceMotion || window.matchMedia('(hover:none)').matches) return;
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      card.style.setProperty('--spot-x', `${(x / r.width) * 100}%`);
      card.style.setProperty('--spot-y', `${(y / r.height) * 100}%`);
      card.style.setProperty('--rotate-x', `${((y / r.height) - .5) * -3.2}deg`);
      card.style.setProperty('--rotate-y', `${((x / r.width) - .5) * 3.2}deg`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rotate-x', '0deg');
      card.style.setProperty('--rotate-y', '0deg');
    });
  });
}

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const target = document.querySelector(link.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  });
});

document.querySelectorAll('.service-card').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--spot-x', `${((e.clientX-r.left)/r.width)*100}%`);
    card.style.setProperty('--spot-y', `${((e.clientY-r.top)/r.height)*100}%`);
  });
});

document.querySelectorAll('.button').forEach((button) => {
  button.addEventListener('pointermove', (e) => {
    if (reduceMotion || window.matchMedia('(hover:none)').matches) return;
    const r = button.getBoundingClientRect();
    button.style.setProperty('--mx', `${(e.clientX-r.left-r.width/2)*.10}px`);
    button.style.setProperty('--my', `${(e.clientY-r.top-r.height/2)*.12}px`);
  });
  button.addEventListener('pointerleave', () => { button.style.setProperty('--mx','0px'); button.style.setProperty('--my','0px'); });
});

const orbOne = document.querySelector('.orb-one');
const orbTwo = document.querySelector('.orb-two');
window.addEventListener('scroll', () => {
  if (reduceMotion) return;
  if (orbOne) orbOne.style.marginTop = `${window.scrollY * .035}px`;
  if (orbTwo) orbTwo.style.marginBottom = `${window.scrollY * -.02}px`;
}, { passive: true });

function escapeHtml(value='') {
  return String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
}

function projectMarkup(project, index) {
  const media = project.media_url
    ? project.media_type === 'video'
      ? `<video src="${escapeHtml(project.media_url)}" muted loop playsinline preload="metadata" onmouseenter="this.play()" onmouseleave="this.pause();this.currentTime=0"></video>`
      : `<img src="${escapeHtml(project.media_url)}" alt="${escapeHtml(project.title)}" loading="lazy">`
    : '';
  const sizeClass = project.featured ? 'project-large' : (index % 5 === 4 ? 'project-wide' : '');
  const delayClass = index % 3 === 1 ? 'delay-1' : index % 3 === 2 ? 'delay-2' : '';
  return `<article class="project-card ${sizeClass} reveal ${delayClass}">
    <div class="project-media ${media ? 'has-media' : 'gradient-a'}">
      ${media}
      <div class="media-label">${escapeHtml(project.category || (project.media_type === 'video' ? 'VIDEO' : 'PROJECT'))}</div>
    </div>
    <div class="project-info">
      <div>
        <h3>${escapeHtml(project.title)}</h3>
        <p>${escapeHtml(project.tools || project.category || '')}</p>
        ${project.description ? `<div class="project-description">${escapeHtml(project.description)}</div>` : ''}
      </div>
      <span class="project-arrow">↗</span>
    </div>
  </article>`;
}

async function loadProjects() {
  const grid = document.getElementById('projectGrid');
  if (!grid) return;
  const cfg = window.SEMPROSO_CONFIG || {};
  if (!cfg.supabaseUrl || cfg.supabaseUrl.includes('YOUR_') || !cfg.supabaseAnonKey || cfg.supabaseAnonKey.includes('YOUR_')) {
    grid.innerHTML = '<div class="projects-empty reveal visible">Portfolio database is ready to connect. Add your Supabase URL and anon key in <strong>config.js</strong>, then manage projects from <strong>admin.html</strong>.</div>';
    return;
  }
  try {
    const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    window.semprosoSupabase = client;
    const { data, error } = await client.from('projects').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false });
    if (error) throw error;
    if (!data?.length) {
      grid.innerHTML = '<div class="projects-empty reveal visible">No projects published yet. Add your first project from the admin dashboard.</div>';
      return;
    }
    grid.innerHTML = data.map(projectMarkup).join('');
    initRevealAnimations(grid);
    initProjectInteractions(grid);
    if (!window.semprosoRealtimeReady) {
      window.semprosoRealtimeReady = true;
      client.channel('portfolio-live-projects')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () => loadProjects())
        .subscribe();
    }
  } catch (error) {
    console.error(error);
    grid.innerHTML = '<div class="projects-error reveal visible">Unable to load projects right now. Please check the Supabase configuration.</div>';
  }
}

initRevealAnimations();
initProjectInteractions();
loadProjects();

async function loadProfileImage(){
  const client=window.semprosoSupabase;
  if(!client)return;
  const {data,error}=await client.from('site_settings').select('profile_image_url').eq('id','main').maybeSingle();
  if(error){console.warn('Profile image:',error.message);return}
  document.querySelectorAll('.profile-image-target').forEach(img=>{
    const fallback=img.parentElement?.querySelector('.profile-fallback');
    if(data?.profile_image_url){img.src=data.profile_image_url;img.hidden=false;if(fallback)fallback.style.display='none'}
    else{img.hidden=true;if(fallback)fallback.style.display='grid'}
  });
  if(!window.semprosoProfileRealtimeReady){window.semprosoProfileRealtimeReady=true;client.channel('portfolio-live-profile').on('postgres_changes',{event:'*',schema:'public',table:'site_settings'},loadProfileImage).subscribe()}
}
const profileWait=setInterval(()=>{if(window.semprosoSupabase){clearInterval(profileWait);loadProfileImage()}},100);
setTimeout(()=>clearInterval(profileWait),10000);
