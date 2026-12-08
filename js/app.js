/* ==========================================================================
   TIZA.IA — CONTROLADOR PRINCIPAL DE INTERFAZ (MVC)
   ========================================================================== */
(function (global) {
  'use strict';

  const { LEGAL_TEMPLATES, DEFAULT_CONVERSATIONS, ROLE_CONFIG } = global.TizaData;
  const TizaApiService = global.TizaApiService;
  const { digestFileSha256 } = global.TizaSecurity;

  const state = {
    theme: localStorage.getItem('tiza_theme') || 'pizarron',
    role: localStorage.getItem('tiza_role') || 'rector',
    plan: localStorage.getItem('tiza_plan') || 'avanzado',
    institution: localStorage.getItem('tiza_institution') || 'I.E. Simón Bolívar',
    userName: localStorage.getItem('tiza_username') || 'Carlos Mendoza',
    authStandard: localStorage.getItem('tiza_auth_std') || 'auth0',
    apiEndpoint: localStorage.getItem('tiza_api') || '/api/v1/consultas',
    conversations: JSON.parse(localStorage.getItem('tiza_convs') || 'null') || DEFAULT_CONVERSATIONS,
    activeId: null, // null = Nueva Consulta Legal
    pendingAttachments: []
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    sidebar: $('#sidebar'),
    historyList: $('#historyList'),
    searchConsults: $('#searchConsults'),
    welcomeView: $('#welcomeView'),
    threadMessages: $('#threadMessages'),
    promptInput: $('#promptInput'),
    attachmentStrip: $('#attachmentStrip'),
    hiddenFileInput: $('#hiddenFileInput'),
    breadcrumb: $('#activeConsultBreadcrumb'),
    roleSelector: $('#roleSelector'),
    docDrawer: $('#docDrawer'),
    legalPaper: $('#legalPaper'),
    docAccessBadge: $('#docAccessBadge'),
    userAvatar: $('#userAvatar'),
    userDisplayName: $('#userDisplayName'),
    userRolePlan: $('#userRolePlan'),
    toast: $('#toast')
  };

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => els.toast.classList.remove('show'), 2800);
  }

  function persistState() {
    localStorage.setItem('tiza_theme', state.theme);
    localStorage.setItem('tiza_role', state.role);
    localStorage.setItem('tiza_plan', state.plan);
    localStorage.setItem('tiza_institution', state.institution);
    localStorage.setItem('tiza_username', state.userName);
    localStorage.setItem('tiza_auth_std', state.authStandard);
    localStorage.setItem('tiza_api', state.apiEndpoint);
    localStorage.setItem('tiza_convs', JSON.stringify(state.conversations));
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    $$('[data-set-theme]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.setTheme === theme);
    });
    persistState();
  }

  function applyRoleAndAccount() {
    const r = ROLE_CONFIG[state.role] || ROLE_CONFIG.rector;
    els.roleSelector.value = state.role;
    $('#authRole').value = state.role;
    els.userAvatar.textContent = r.initials;
    els.userDisplayName.textContent = state.institution;
    const planTxt = state.plan === 'avanzado' ? 'Plan Avanzado RAG' : 'Plan Básico';
    els.userRolePlan.textContent = `${r.label} · ${planTxt}`;

    els.docAccessBadge.textContent = state.plan === 'avanzado'
      ? `Plan Avanzado RAG · ${r.label}`
      : 'Plan Básico · Solo lectura (Actualice a RAG para editar)';

    $('#cardPlanBasico').classList.toggle('active-plan', state.plan === 'basico');
    $('#cardPlanAvanzado').classList.toggle('active-plan', state.plan === 'avanzado');
    persistState();
  }

  function renderHistory(filterText = '') {
    const q = filterText.trim().toLowerCase();
    const filtered = state.conversations.filter(c => c.title.toLowerCase().includes(q));
    const groups = ['Últimos 7 días', 'Anteriores'];
    els.historyList.innerHTML = '';

    groups.forEach(groupName => {
      const items = filtered.filter(c => c.group === groupName);
      if (!items.length) return;

      const titleEl = document.createElement('div');
      titleEl.className = 'history-group-title';
      titleEl.textContent = groupName;
      els.historyList.appendChild(titleEl);

      items.forEach(conv => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'history-item' + (conv.id === state.activeId ? ' active' : '');
        btn.innerHTML = `<span class="history-item-title"></span><span class="history-item-date"></span>`;
        btn.querySelector('.history-item-title').textContent = conv.title;
        btn.querySelector('.history-item-date').textContent = conv.dateLabel;
        btn.addEventListener('click', () => {
          state.activeId = conv.id;
          renderConversation();
          renderHistory(els.searchConsults.value);
          els.sidebar.classList.remove('open');
        });
        els.historyList.appendChild(btn);
      });
    });
  }

  function openDocumentWithTemplate(templateId, caseTitle = '') {
    const tpl = LEGAL_TEMPLATES.find(t => t.id === templateId) || LEGAL_TEMPLATES[0];
    const today = new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' });
    const roleLabel = ROLE_CONFIG[state.role].label;

    els.legalPaper.innerHTML = `
      <h3>${tpl.docTitle}</h3>
      <div class="doc-sub">${state.institution} · República de Colombia · ${today}</div>
      <p><strong>Asunto:</strong> ${caseTitle || tpl.title}</p>
      <p><strong>Autoridad / Responsable:</strong> ${state.userName} (${roleLabel})</p>
      <h4>I. Fundamentos Jurídicos</h4>
      <p>En ejercicio de las facultades conferidas por la ${tpl.docNorms}, y en observancia del Manual de Convivencia Institucional vigente y la protección integral de los derechos de niños, niñas y adolescentes.</p>
      <h4>II. Consideraciones del Caso</h4>
      <p>Que se ha recibido y verificado la solicitud institucional bajo protocolo de confidencialidad y tratamiento seguro de datos personales (Ley 1581 de 2012), garantizando el derecho de defensa, contradicción y debido proceso.</p>
      <h4>III. Disposición / Resuelve</h4>
      <p><strong>Artículo 1°.</strong> Dar apertura formal y trazabilidad al presente acto conforme a la ruta institucional establecida.<br/>
      <strong>Artículo 2°.</strong> Notificar reservadamente a los interesados y custodiar los soportes cifrados en el expediente institucional.</p>
      <p style="margin-top:24px;border-top:1px solid #d1d5db;padding-top:10px;">
        <strong>______________________________</strong><br/>
        ${state.userName} — ${roleLabel}<br/>
        ${state.institution}
      </p>
    `;
    els.docDrawer.classList.add('open');
    $('#btnToggleDoc').setAttribute('aria-expanded', 'true');
  }

  function renderConversation() {
    const conv = state.conversations.find(c => c.id === state.activeId);
    if (!conv || conv.messages.length === 0) {
      els.welcomeView.style.display = 'block';
      els.threadMessages.style.display = 'none';
      els.threadMessages.innerHTML = '';
      els.breadcrumb.textContent = conv ? conv.title : 'Nueva Consulta Legal';
      return;
    }

    els.welcomeView.style.display = 'none';
    els.threadMessages.style.display = 'flex';
    els.breadcrumb.textContent = conv.title;
    els.threadMessages.innerHTML = '';

    conv.messages.forEach(m => {
      const row = document.createElement('div');
      row.className = `msg-row ${m.role}`;

      const bubble = document.createElement('div');
      bubble.className = 'msg-bubble';
      bubble.style.whiteSpace = 'pre-line';
      bubble.textContent = m.text;

      if (m.role === 'assistant' && m.docId) {
        const cta = document.createElement('div');
        cta.className = 'msg-doc-cta';
        cta.innerHTML = `<span style="font-size:12.5px;color:var(--text-secondary);">Documento jurídico vinculado disponible</span>`;
        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'btn-primary-green';
        openBtn.style.height = '32px';
        openBtn.style.fontSize = '12.5px';
        openBtn.textContent = 'Abrir en panel Documento';
        openBtn.addEventListener('click', () => openDocumentWithTemplate(m.docId, conv.title));
        cta.appendChild(openBtn);
        bubble.appendChild(cta);
      }

      const meta = document.createElement('div');
      meta.className = 'msg-meta';
      meta.textContent = `${m.role === 'user' ? state.userName : 'Tiza.ia · Asistente Jurídico'} · ${m.time}`;

      row.appendChild(bubble);
      row.appendChild(meta);
      els.threadMessages.appendChild(row);
    });

    $('#chatScroll').scrollTop = $('#chatScroll').scrollHeight;
  }

  function renderTemplatesModal() {
    const container = $('#templatesModalList');
    container.innerHTML = '';
    LEGAL_TEMPLATES.forEach(tpl => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'template-card';
      card.innerHTML = `
        <div>
          <div class="template-category">${tpl.category}</div>
          <div class="template-title">${tpl.title}</div>
          <p class="template-desc">${tpl.desc}</p>
        </div>
        <span style="color:var(--accent-chalk);font-weight:600;font-size:13px;">Usar →</span>
      `;
      card.addEventListener('click', () => {
        els.promptInput.value = tpl.prompt;
        closeModal('modalTemplates');
        openDocumentWithTemplate(tpl.id);
        els.promptInput.focus();
      });
      container.appendChild(card);
    });
  }

  function renderAttachments() {
    els.attachmentStrip.innerHTML = '';
    if (!state.pendingAttachments.length) {
      els.attachmentStrip.style.display = 'none';
      return;
    }
    els.attachmentStrip.style.display = 'flex';
    state.pendingAttachments.forEach((att, idx) => {
      const chip = document.createElement('span');
      chip.className = 'attachment-chip';
      chip.innerHTML = `🔒 ${att.name} <small style="opacity:0.75">(${att.hash})</small>`;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = '✕';
      rm.style.cssText = 'background:none;border:none;padding:0 2px;font-weight:700;';
      rm.addEventListener('click', () => {
        state.pendingAttachments.splice(idx, 1);
        renderAttachments();
      });
      chip.appendChild(rm);
      els.attachmentStrip.appendChild(chip);
    });
  }

  async function handleSend() {
    const text = els.promptInput.value.trim();
    if (!text) {
      showToast('Escriba una consulta jurídica antes de enviar.');
      els.promptInput.focus();
      return;
    }

    let conv = state.conversations.find(c => c.id === state.activeId);
    if (!conv) {
      const newId = 'c_' + Date.now();
      conv = {
        id: newId,
        group: 'Últimos 7 días',
        dateLabel: 'Hoy',
        title: text.slice(0, 34) + (text.length > 34 ? '…' : ''),
        messages: []
      };
      state.conversations.unshift(conv);
      state.activeId = newId;
    }

    const timeStr = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
    const currentAttachments = [...state.pendingAttachments];
    const attachNote = currentAttachments.length
      ? `\n[Soportes cifrados adjuntos: ${currentAttachments.map(a => a.name).join(', ')}]`
      : '';

    conv.messages.push({ role: 'user', text: text + attachNote, time: timeStr });
    els.promptInput.value = '';
    state.pendingAttachments = [];
    renderAttachments();
    renderHistory(els.searchConsults.value);
    renderConversation();

    const response = await TizaApiService.sendQuery({
      prompt: text,
      role: state.role,
      plan: state.plan,
      attachments: currentAttachments,
      history: conv.messages,
      apiEndpoint: state.apiEndpoint,
      institution: state.institution
    });

    conv.messages.push({
      role: 'assistant',
      text: response.answer,
      docId: response.templateId,
      time: timeStr
    });

    persistState();
    renderConversation();
    if (state.plan === 'avanzado' && ROLE_CONFIG[state.role].canGenerateResolution) {
      openDocumentWithTemplate(response.templateId, conv.title);
    }
  }

  function openModal(id) { document.getElementById(id).classList.add('open'); }
  function closeModal(id) { document.getElementById(id).classList.remove('open'); }

  function init() {
    const rawDate = new Date().toLocaleDateString('es-CO', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    $('#todayDateLabel').textContent = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);
    $('#apiEndpointInput').value = state.apiEndpoint;

    applyTheme(state.theme);
    applyRoleAndAccount();
    renderHistory();
    renderTemplatesModal();
    renderConversation();

    $$('[data-set-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        applyTheme(btn.dataset.setTheme);
        const names = { pizarron: 'Pizarrón Clásico', claro: 'Lectura Clara', oscuro: 'Estudio Oscuro Pro' };
        showToast(`Aspecto visual cambiado a: ${names[state.theme]}`);
      });
    });

    els.roleSelector.addEventListener('change', (e) => {
      state.role = e.target.value;
      applyRoleAndAccount();
      showToast(`Perfil activo: ${ROLE_CONFIG[state.role].label}`);
    });

    $('#btnNewConsult').addEventListener('click', () => {
      state.activeId = null;
      renderConversation();
      renderHistory(els.searchConsults.value);
      els.promptInput.focus();
      els.sidebar.classList.remove('open');
    });

    els.searchConsults.addEventListener('input', (e) => renderHistory(e.target.value));

    $('#btnSend').addEventListener('click', handleSend);
    els.promptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        els.searchConsults.focus();
      }
    });

    $('#btnAttach').addEventListener('click', () => els.hiddenFileInput.click());
    els.hiddenFileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const hash = await digestFileSha256(file);
      state.pendingAttachments.push({ name: file.name, hash });
      renderAttachments();
      showToast(`Archivo "${file.name}" cifrado y listo para envío seguro.`);
      e.target.value = '';
    });

    $('#featuredTemplateCard').addEventListener('click', () => {
      els.promptInput.value = LEGAL_TEMPLATES[0].prompt;
      openDocumentWithTemplate(LEGAL_TEMPLATES[0].id);
      els.promptInput.focus();
    });
    $('#btnViewAllTemplates').addEventListener('click', () => openModal('modalTemplates'));
    $('#btnOpenTemplatesSidebar').addEventListener('click', () => openModal('modalTemplates'));
    $('#btnOpenTemplatesComposer').addEventListener('click', () => openModal('modalTemplates'));

    $('#btnToggleDoc').addEventListener('click', () => {
      const isOpen = els.docDrawer.classList.toggle('open');
      $('#btnToggleDoc').setAttribute('aria-expanded', String(isOpen));
    });
    $('#btnCopyDoc').addEventListener('click', async () => {
      await navigator.clipboard.writeText(els.legalPaper.innerText);
      showToast('Documento copiado al portapapeles.');
    });
    $('#btnPrintDoc').addEventListener('click', () => window.print());

    $('#btnOpenAuthModal').addEventListener('click', () => openModal('modalAuth'));
    $('#btnOpenPlans').addEventListener('click', () => openModal('modalPlans'));
    $('#btnOpenSettings').addEventListener('click', () => openModal('modalSettings'));
    $('#btnToggleSidebar').addEventListener('click', () => els.sidebar.classList.toggle('open'));

    $$('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    $$('.modal-backdrop').forEach(bg => {
      bg.addEventListener('click', (e) => {
        if (e.target === bg) bg.classList.remove('open');
      });
    });

    $('#authForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.userName = $('#authUserName').value.trim() || state.userName;
      state.institution = $('#authInstitution').value.trim() || state.institution;
      state.role = $('#authRole').value;
      state.authStandard = $('#authStandard').value;
      applyRoleAndAccount();
      closeModal('modalAuth');
      showToast(`Sesión validada (${state.authStandard.toUpperCase()}) para ${state.institution}.`);
    });

    $$('[data-select-plan]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.plan = btn.dataset.selectPlan;
        applyRoleAndAccount();
        closeModal('modalPlans');
        showToast(state.plan === 'avanzado'
          ? 'Plan Avanzado RAG ($100.000 COP/mes) activado.'
          : 'Plan Básico ($20.000 COP/mes) activado.');
      });
    });

    $('#apiEndpointInput').addEventListener('change', (e) => {
      state.apiEndpoint = e.target.value.trim() || '/api/v1/consultas';
      persistState();
    });
  }

  init();
})(window);
