(() => {
  // Enhance visible content only; everything remains readable without animation support.
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const runningEntrances = new Map();
  let entranceObserver;
  function finishEntrances() {
    if (entranceObserver) entranceObserver.disconnect();
    runningEntrances.forEach(animation => animation.cancel());
    runningEntrances.clear();
  }
  function initEntrances() {
    if (motionPreference.matches || !('IntersectionObserver' in window) || !('animate' in Element.prototype)) return;
    const selectors = [
      '.hero-copy > *', '.hero-original-media', '.page-hero .wrap > *',
      '.credential', '.section-top', '.original-service', '.approach-summary',
      '.principle', '.about-heading', '.about-body', '.area-strip', '.contact-copy',
      '.estimate-form', '.preview-success-inner > *', '.reading-copy', '.reading-image',
      '.process-step', '.value', '.solutions-list > li', '.proof-status', '.proof-categories > li'
    ].join(', ');
    const candidates = Array.from(document.querySelectorAll(selectors));
    const candidateSet = new Set(candidates);
    const targets = candidates.filter(node => {
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        if (candidateSet.has(parent)) return false;
      }
      return true;
    });
    const tokens = getComputedStyle(document.documentElement);
    const duration = parseFloat(tokens.getPropertyValue('--motion-enter')) || 360;
    const stagger = parseFloat(tokens.getPropertyValue('--motion-stagger')) || 40;
    const distance = tokens.getPropertyValue('--motion-distance').trim() || '16px';
    const easing = tokens.getPropertyValue('--motion-easing').trim() || 'cubic-bezier(0.22, 1, 0.36, 1)';
    entranceObserver = new IntersectionObserver(entries => {
      let order = 0;
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entranceObserver.unobserve(entry.target);
        if (motionPreference.matches || entry.target.contains(document.activeElement)) return;
        const animation = entry.target.animate([
          { opacity: 0, transform: 'translateY(' + distance + ')' },
          { opacity: 1, transform: 'translateY(0)' }
        ], { duration, delay: Math.min(order++, 3) * stagger, easing, fill: 'backwards' });
        runningEntrances.set(entry.target, animation);
        animation.onfinish = animation.oncancel = () => runningEntrances.delete(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    targets.forEach(node => entranceObserver.observe(node));
    document.addEventListener('focusin', event => {
      targets.forEach(node => {
        if (!node.contains(event.target)) return;
        entranceObserver.unobserve(node);
        const animation = runningEntrances.get(node);
        if (animation) animation.cancel();
      });
    });
  }
  initEntrances();
  motionPreference.addEventListener('change', event => { if (event.matches) finishEntrances(); });
  window.addEventListener('beforeprint', finishEntrances);
  window.addEventListener('pagehide', finishEntrances);
  const menuButton = document.querySelector('#menu-toggle');
  const mobileMenu = document.querySelector('#mobile-menu');
  const closeMenu = () => { mobileMenu.hidden = true; menuButton.setAttribute('aria-expanded', 'false'); menuButton.setAttribute('aria-label', 'Open navigation'); };
  menuButton.addEventListener('click', () => {
    const expanded = menuButton.getAttribute('aria-expanded') === 'true';
    mobileMenu.hidden = expanded;
    menuButton.setAttribute('aria-expanded', String(!expanded));
    menuButton.setAttribute('aria-label', expanded ? 'Open navigation' : 'Close navigation');
  });
  mobileMenu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !mobileMenu.hidden) { closeMenu(); menuButton.focus(); } });
  window.matchMedia('(min-width: 1025px)').addEventListener('change', event => { if (event.matches) closeMenu(); });
  const form = document.querySelector('#estimate-form');
  if (!form) return;
  const requestedService = new URLSearchParams(window.location.search).get('service');
  const serviceField = document.querySelector('#service');
  if (requestedService && Array.from(serviceField.options).some(option => option.value === requestedService)) serviceField.value = requestedService;
  // The honeypot is not a real field: keeping it here would leak it into the
  // preview and into currentRequest, and the API rejects unknown keys.
  const fields = Array.from(form.querySelectorAll('input, select, textarea')).filter(field => field.name !== '_gotcha');
  const summary = document.querySelector('#error-summary');
  const result = document.querySelector('#request-result');
  const formFields = document.querySelector('#form-fields');
  const labels = { name: 'Full name', email: 'Work email', company: 'Company / organization', phone: 'Phone number', property: 'Project type', service: 'Service needed', location: 'Project location', details: 'Project details' };
  let currentRequest = null;
  function validate(field) {
    let message = '';
    if (field.required && !field.value.trim()) message = 'Please enter ' + labels[field.id].toLowerCase() + '.';
    if (field.tagName === 'SELECT' && !field.value) message = 'Please choose ' + labels[field.id].toLowerCase() + '.';
    if (field.type === 'email' && field.value && !field.validity.valid) message = 'Enter a complete email address, such as name@company.com.';
    const feedback = document.querySelector('#' + field.id + '-error');
    if (feedback) { feedback.textContent = message; feedback.hidden = !message; }
    field.setAttribute('aria-invalid', String(Boolean(message)));
    return message;
  }
  fields.forEach(field => field.addEventListener('blur', () => validate(field)));
  document.querySelectorAll('[data-service]').forEach(link => link.addEventListener('click', () => {
    if (formFields.hidden) { formFields.hidden = false; result.hidden = true; }
    const select = document.querySelector('#service'); select.value = link.dataset.service;
    if (select.getAttribute('aria-invalid') === 'true') validate(select);
  }));
  function prepareRequest() {
    const errors = fields.map(field => ({field, message: validate(field)})).filter(item => item.message);
    summary.replaceChildren(); summary.hidden = !errors.length;
    if (errors.length) {
      const intro = document.createElement('p'); intro.textContent = 'Please complete the following fields:'; summary.append(intro);
      const list = document.createElement('ul');
      errors.forEach(({field, message}) => {
        const item = document.createElement('li'); const link = document.createElement('a');
        link.href = '#' + field.id; link.textContent = labels[field.id] + ': ' + message;
        link.addEventListener('click', event => { event.preventDefault(); field.focus(); }); item.append(link); list.append(item);
      }); summary.append(list); summary.focus(); return;
    }
    currentRequest = Object.fromEntries(fields.map(field => [field.id, field.value.trim()]));
    document.querySelector('#download-status').hidden = true;
    const details = document.querySelector('#request-details'); details.replaceChildren();
    Object.entries(currentRequest).forEach(([key,value]) => {
      if (!value) return;
      const group = document.createElement('div'); const term = document.createElement('dt'); const description = document.createElement('dd');
      term.textContent = labels[key]; description.textContent = value; group.append(term, description); details.append(group);
    });
    formFields.hidden = true; result.hidden = false; document.querySelector('#result-title').focus();
  }
  document.querySelector('#prepare-request').addEventListener('click', prepareRequest);
  form.addEventListener('submit', event => { event.preventDefault(); prepareRequest(); });
  form.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.tagName === 'INPUT') { event.preventDefault(); prepareRequest(); }
  });
  document.querySelector('#edit-request').addEventListener('click', () => { result.hidden = true; formFields.hidden = false; document.querySelector('#name').focus(); });
  document.querySelector('#download-request').addEventListener('click', () => {
    if (!currentRequest) return;
    const content = 'DUTY CONNECTIONS CORP.\nEstimate inquiry — prepared locally, not submitted\n\n' + Object.entries(currentRequest).filter(([,value]) => value).map(([key,value]) => labels[key] + ': ' + value).join('\n\n');
    const url = URL.createObjectURL(new Blob([content], {type:'text/plain;charset=utf-8'}));
    const link = document.createElement('a'); link.href = url; link.download = 'duty-connections-estimate-request.txt'; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    document.querySelector('#download-status').hidden = false;
  });
  const sendButton = document.querySelector('#send-request');
  const sendStatus = document.querySelector('#send-status');
  const resultTitle = document.querySelector('#result-title');
  const resultIntro = result.querySelector('p');
  if (sendButton) {
    sendButton.addEventListener('click', async () => {
      if (!currentRequest) return;
      sendButton.disabled = true;
      sendButton.textContent = 'Sending…';
      form.setAttribute('aria-busy', 'true');
      sendStatus.hidden = true;
      const payload = { ...currentRequest, _gotcha: document.querySelector('[name="_gotcha"]').value };
      try {
        const response = await fetch('/api/estimate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
        if (response.ok) {
          const data = await response.json();
          if (data && data.ok === true) {
            formFields.hidden = true;
            resultTitle.textContent = 'Your request was sent.';
            resultIntro.innerHTML = 'We will reply to <strong>' + (currentRequest.email || '') + '</strong>. Have a plan set? Reply to that email with your drawings or a link, and we will add them to your estimate.';
            sendButton.hidden = true;
            sendStatus.hidden = true;
            resultTitle.focus();
          } else {
            sendStatus.textContent = 'We could not send your request right now. Please try again, or download a copy and share it with us.';
            sendStatus.hidden = false;
          }
        } else {
          let message = 'We could not send your request right now. Please try again, or download a copy and share it with us.';
          if (response.status === 422) {
            try {
              const data = await response.json();
              if (data && Array.isArray(data.fields) && data.fields.length) {
                result.hidden = true;
                formFields.hidden = false;
                const firstId = data.fields[0];
                const firstField = document.querySelector('#' + firstId);
                const firstError = document.querySelector('#' + firstId + '-error');
                if (firstField && firstError) {
                  firstError.textContent = 'Please check this field before sending.';
                  firstError.hidden = false;
                  firstField.setAttribute('aria-invalid', 'true');
                  firstField.focus();
                }
                message = 'Some information needs to be corrected. Please review the highlighted field' + (data.fields.length > 1 ? 's' : '') + ' and try again.';
              }
            } catch (_) {}
          } else if (response.status === 429) {
            message = 'Too many requests. Please try again in a few minutes.';
          }
          sendStatus.textContent = message;
          sendStatus.hidden = false;
        }
      } catch (error) {
        sendStatus.textContent = 'We could not send your request right now. Please try again, or download a copy and share it with us.';
        sendStatus.hidden = false;
      } finally {
        sendButton.disabled = false;
        sendButton.textContent = 'Send request';
        form.removeAttribute('aria-busy');
      }
    });
  }
})();

/* Client Success: project filters + lightbox */
(() => {
  const gallery = document.querySelector('.work-gallery');
  if (!gallery) return;
  const items = [...gallery.querySelectorAll('.work-item')];
  document.querySelectorAll('.work-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      document.querySelectorAll('.work-filter').forEach(b => {
        const on = b === btn; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on);
      });
      items.forEach(it => { it.hidden = f !== 'all' && it.dataset.category !== f; });
    });
  });
  const box = document.querySelector('.work-lightbox');
  if (!box || typeof box.showModal !== 'function') return;
  const img = box.querySelector('img'), body = box.querySelector('.work-lightbox-body');
  gallery.addEventListener('click', e => {
    const media = e.target.closest('.work-media'); if (!media) return;
    const card = media.closest('.work-item'), src = media.querySelector('img');
    img.src = src.src; img.alt = src.alt;
    body.innerHTML = '';
    card.querySelectorAll('.work-body > :not(.work-num)').forEach(n => body.appendChild(n.cloneNode(true)));
    box.showModal();
  });
  box.querySelector('.work-close').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
})();
