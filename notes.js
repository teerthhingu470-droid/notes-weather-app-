/* Notes page behavior
   - LocalStorage-backed notes (id, title, content, tags[], createdAt, updatedAt)
   - Search by title/content, filter by tag
   - Create / edit modal
   - Simple Open-Meteo weather widget (no API key)
*/

(() => {
  const STORAGE_KEY = 'notes-weather:notes_v1';
  const notesGrid = document.getElementById('notesGrid');
  const addBtn = document.getElementById('addBtn');
  const modal = document.getElementById('noteModal');
  const modalTitleEl = document.getElementById('modalTitle');
  const closeModal = document.getElementById('closeModal');
  const cancelBtn = document.getElementById('cancelBtn');
  const deleteBtn = document.getElementById('deleteBtn');
  const noteForm = document.getElementById('noteForm');
  const titleInput = document.getElementById('noteTitle');
  const tagsInput = document.getElementById('noteTags');
  const contentInput = document.getElementById('noteContent');
  const searchInput = document.getElementById('searchInput');
  const tagFilterEl = document.getElementById('tagFilter');
  const themeToggle = document.getElementById('themeToggle');
  const weatherWidget = document.getElementById('weatherWidget');
  const noteTemplate = document.getElementById('noteCardTemplate');

  let notes = [];
  let editingId = null;
  let activeTag = null;

  // ---------------- Storage ----------------
  function loadNotes(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      notes = raw ? JSON.parse(raw) : [];
    }catch(e){
      console.error('Failed to parse notes', e);
      notes = [];
    }
  }
  function saveNotes(){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  }

  // ---------------- Utilities ----------------
  function uid(){
    return Date.now().toString(36) + Math.random().toString(36).slice(2,8);
  }
  function timeAgo(ts){
    const d = new Date(ts);
    return d.toLocaleString();
  }
  function toTags(str){
    return str.split(',').map(s=>s.trim()).filter(Boolean).slice(0,6);
  }

  // ---------------- Render ----------------
  function collectTags(){
    const tagSet = new Set();
    notes.forEach(n => (n.tags || []).forEach(t => tagSet.add(t)));
    return Array.from(tagSet).sort();
  }
  function renderTagFilter(){
    tagFilterEl.innerHTML = '';
    const tags = collectTags();
    const allChip = document.createElement('button');
    allChip.className = 'chip' + (!activeTag ? ' active' : '');
    allChip.textContent = 'All';
    allChip.onclick = () => { activeTag = null; render(); };
    tagFilterEl.appendChild(allChip);
    tags.forEach(tag => {
      const b = document.createElement('button');
      b.className = 'chip' + (activeTag===tag ? ' active' : '');
      b.textContent = tag;
      b.onclick = () => {
        activeTag = activeTag===tag ? null : tag;
        render();
      };
      tagFilterEl.appendChild(b);
    });
  }

  function render() {
    const q = (searchInput.value || '').toLowerCase().trim();
    notesGrid.innerHTML = '';
    const filtered = notes.filter(n => {
      if (activeTag && !(n.tags||[]).includes(activeTag)) return false;
      if (!q) return true;
      return (n.title||'').toLowerCase().includes(q)
        || (n.content||'').toLowerCase().includes(q)
        || (n.tags||[]).join(' ').toLowerCase().includes(q);
    }).sort((a,b)=>b.updatedAt - a.updatedAt);

    for (const note of filtered) {
      const el = noteTemplate.content.cloneNode(true);
      const article = el.querySelector('.note-card');
      article.dataset.id = note.id;
      el.querySelector('.note-title').textContent = note.title || 'Untitled';
      const tagsWrap = el.querySelector('.note-tags');
      (note.tags || []).slice(0,4).forEach(t=>{
        const chip = document.createElement('span');
        chip.className = 'chip';
        chip.textContent = t;
        tagsWrap.appendChild(chip);
      });
      el.querySelector('.note-excerpt').textContent = (note.content || '').slice(0,180);
      el.querySelector('.note-time').textContent = timeAgo(note.updatedAt || note.createdAt);
      const editBtn = el.querySelector('.edit');
      editBtn.onclick = ()=> openEditor(note.id);
      const shareBtn = el.querySelector('[data-action="share"]');
      shareBtn.onclick = async ()=>{
        const url = location.href.split('#')[0] + '#note-' + note.id;
        if (navigator.share){
          try { await navigator.share({title: note.title, text: note.content, url}); }
          catch(e){ console.warn(e); }
        } else {
          await navigator.clipboard.writeText(url);
          alert('Link copied to clipboard');
        }
      };
      notesGrid.appendChild(el);
    }

    renderTagFilter();
  }

  // ---------------- Modal / CRUD ----------------
  function openModalForCreate(){
    editingId = null;
    modalTitleEl.textContent = 'New note';
    deleteBtn.hidden = true;
    titleInput.value = '';
    tagsInput.value = '';
    contentInput.value = '';
    openModalUI();
  }

  function openEditor(id){
    const n = notes.find(x=>x.id===id);
    if (!n) return;
    editingId = id;
    modalTitleEl.textContent = 'Edit note';
    deleteBtn.hidden = false;
    titleInput.value = n.title || '';
    tagsInput.value = (n.tags || []).join(', ');
    contentInput.value = n.content || '';
    openModalUI();
  }

  function openModalUI(){
    modal.setAttribute('aria-hidden','false');
    // focus first form control
    setTimeout(()=>titleInput.focus(),80);
  }
  function closeModalUI(){
    modal.setAttribute('aria-hidden','true');
    editingId = null;
  }

  function createNoteFromForm(){
    const title = titleInput.value.trim();
    const tags = toTags(tagsInput.value);
    const content = contentInput.value.trim();
    const now = Date.now();
    return {
      id: uid(),
      title,
      tags,
      content,
      createdAt: now,
      updatedAt: now
    };
  }

  noteForm.addEventListener('submit', (ev)=>{
    ev.preventDefault();
    if (editingId){
      const n = notes.find(x=>x.id===editingId);
      if (!n) return;
      n.title = titleInput.value.trim();
      n.tags = toTags(tagsInput.value);
      n.content = contentInput.value.trim();
      n.updatedAt = Date.now();
    } else {
      const newNote = createNoteFromForm();
      notes.push(newNote);
    }
    saveNotes();
    render();
    closeModalUI();
  });

  deleteBtn.addEventListener('click', ()=>{
    if (!editingId) return;
    if (!confirm('Delete this note?')) return;
    notes = notes.filter(n=>n.id!==editingId);
    saveNotes();
    render();
    closeModalUI();
  });

  addBtn.addEventListener('click', openModalForCreate);
  closeModal.addEventListener('click', closeModalUI);
  cancelBtn.addEventListener('click', closeModalUI);

  // Close modal with Escape
  window.addEventListener('keydown',(e)=>{
    if (e.key === 'Escape' && modal.getAttribute('aria-hidden') === 'false') {
      closeModalUI();
    }
  });

  // Live search
  searchInput.addEventListener('input', () => render());

  // Theme/dark toggle
  function setDark(d){
    document.documentElement.classList.toggle('dark', d);
    themeToggle.setAttribute('aria-pressed', String(!!d));
    themeToggle.textContent = d ? '☀️' : '🌙';
    localStorage.setItem('notes-weather:dark', JSON.stringify(!!d));
  }
  themeToggle.addEventListener('click', ()=>{
    setDark(!document.documentElement.classList.contains('dark'));
  });
  // initial theme
  const savedDark = JSON.parse(localStorage.getItem('notes-weather:dark') || 'false');
  setDark(savedDark);

  // ---------------- Weather (Open-Meteo) ----------------
  async function fetchWeather(lat, lon){
    try{
      // Open-Meteo does not require an API key
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
      const r = await fetch(url);
      const json = await r.json();
      if (json && json.current_weather){
        const c = json.current_weather;
        // c.temperature (°C), c.weathercode numeric
        const tmp = Math.round(c.temperature) + '°C';
        const desc = weatherCodeToText(c.weathercode);
        weatherWidget.querySelector('.temp').textContent = tmp;
        weatherWidget.querySelector('.desc').textContent = desc;
      } else {
        weatherWidget.querySelector('.desc').textContent = 'Weather unavailable';
      }
    }catch(e){
      console.warn('Weather error', e);
      weatherWidget.querySelector('.desc').textContent = 'Weather error';
    }
  }
  function weatherCodeToText(code){
    // Simplified mapping for common codes
    if (code === 0) return 'Clear';
    if (code >= 1 && code <= 3) return 'Partly cloudy';
    if (code >= 45 && code <= 48) return 'Fog';
    if (code >= 51 && code <= 67) return 'Rain';
    if (code >= 71 && code <= 77) return 'Snow';
    if (code >= 80 && code <= 82) return 'Rain showers';
    if (code >= 95 && code <= 99) return 'Thunderstorm';
    return 'Cloudy';
  }
  function initWeather(){
    // Try to use Geolocation; fallback to a default location
    if (navigator.geolocation){
      navigator.geolocation.getCurrentPosition(pos=>{
        fetchWeather(pos.coords.latitude, pos.coords.longitude);
      }, err=>{
        // fallback: New York coords
        fetchWeather(40.7128, -74.0060);
      }, {timeout:8000});
    } else {
      fetchWeather(40.7128, -74.0060);
    }
  }

  // ---------------- Initialization ----------------
  function bootstrap(){
    loadNotes();
    // If empty, prefill with a sample note
    if (!notes.length) {
      notes.push({
        id: uid(),
        title: 'Welcome — Notes & Weather',
        tags: ['welcome','tips'],
        content: 'This is your notes page. Create new notes using the New button. The weather displayed uses Open-Meteo (no API key required).',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      saveNotes();
    }
    render();
    initWeather();
    // support hash navigation for single-note linking (basic)
    if (location.hash.startsWith('#note-')){
      const id = location.hash.replace('#note-','');
      setTimeout(()=>openEditor(id), 600);
    }
  }

  bootstrap();
})();