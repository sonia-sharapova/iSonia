// Contact modal on every page: any link to index.html?contact=1 (the mini-footer's [message], About's Message)
// opens the message form right where you are instead of going to the home page. index.html has its own copy
// of this modal, so this does nothing there. Loaded by nav-menu.js. Posts to /send_email.php like index.html.
(() => {
    if (document.getElementById('contactModal')) return;

    const CSS = `
#contactModal { position: fixed; inset: 0; z-index: 2000; display: none; justify-content: center; align-items: center;
  background: rgba(245,245,245,0.55); opacity: 0; transition: opacity 0.2s ease; }
#contactModal.active { display: flex; }
#contactModal.shown { opacity: 1; }
#contactModal .modal-close { position: absolute; font-size: 24px; cursor: pointer; background: none; border: none; padding: 5px; }
` + `#contactModal .nt-wrap {
  position: relative;
  pointer-events: auto;
  width: 92%;
  max-width: 560px;
}

#contactModal .nt-box {
  background: #f5f5f5;
  border: 1px solid #ddd;
  border-radius: 3px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.12);
  overflow: hidden;
  font-family: 'Optima', arial, sans-serif;
  font-size: 15px;
}

#contactModal .nt-intro {
  margin: 0;
  padding: 18px 48px 16px 18px;
  border-bottom: 1px solid #e4e4e4;
  color: #666;
  font-size: 16px;
  line-height: 1.5;
}

#contactModal .nt-table {
  width: 100%;
  /* Without this, the table sizes to its inputs' intrinsic width (browsers give a bare
     <input> a default ~20-character size) instead of its 92%-wide container, overflowing the
     modal off narrow screens. */
  table-layout: fixed;
  border-collapse: collapse;
}

#contactModal .nt-table tr + tr td { border-top: 1px solid #ececec; }

#contactModal .nt-label {
  width: 90px;
  padding: 10px 12px 10px 18px;
  color: #666;
  font-size: 13px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  vertical-align: middle;
  white-space: nowrap;
}

#contactModal .nt-field {
  padding: 8px 16px 8px 6px;
}

#contactModal .nt-subject-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

#contactModal input[type="text"],
#contactModal input[type="email"],
#contactModal textarea {
  flex: 1;
  width: 100%;
  box-sizing: border-box;
  padding: 7px 9px;
  background: #fff;
  border: 1px solid #d5d5d5;
  border-radius: 2px;
  color: #333;
  font-family: 'Optima', arial, sans-serif;
  font-size: 15px;
  transition: border-color 0.2s ease;
}

#contactModal textarea { min-height: 130px; resize: vertical; }

#contactModal input:focus,
#contactModal textarea:focus {
  outline: none;
  border-color: #45a049;
}

#contactModal .nt-post-btn {
  flex: 0 0 auto;
  padding: 7px 20px;
  background: #fff;
  color: #444;
  border: 1px solid #999;
  border-radius: 2px;
  font-family: 'Optima', arial, sans-serif;
  font-size: 14px;
  letter-spacing: 0.06em;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

#contactModal .nt-post-btn:hover { background: #45a049; color: #fff; border-color: #45a049; }
#contactModal .nt-post-btn:disabled { opacity: 0.6; cursor: default; }

#contactModal .modal-close {
  top: 12px;
  right: 14px;
  color: #999 !important;
  z-index: 1;
  pointer-events: auto;
}

#contactModal .modal-close:hover { color: #45a049 !important; }

#contactModal #mobile-form-message {
  padding: 0 16px 14px;
  font-size: 14px;
  text-align: center;
}

@media (max-width: 560px) {
  #contactModal .nt-label { width: 74px; font-size: 13px; padding: 8px 8px; }
  #contactModal .nt-subject-row { flex-wrap: wrap; }
  #contactModal .nt-post-btn { flex: 1 1 100%; }
}`;

    const HTML = `
<div class="modal" id="contactModal" role="dialog" aria-modal="true" aria-label="Message me">
  <div class="cm-wrap nt-wrap">
    <button class="modal-close" id="closeContactModal" aria-label="Close">✕</button>
    <div class="nt-box">
      <p class="nt-intro">Leave me a message and I will respond as soon as I can!</p>
      <form id="mobile-contact-form">
        <table class="nt-table">
          <tr><td class="nt-label"><label for="mobile-name">Name</label></td>
              <td class="nt-field"><input type="text" id="mobile-name" name="name" required autocomplete="name"></td></tr>
          <tr><td class="nt-label"><label for="mobile-email">Email</label></td>
              <td class="nt-field"><input type="email" id="mobile-email" name="email" required autocomplete="email"></td></tr>
          <tr><td class="nt-label"><label for="mobile-subject">Subject</label></td>
              <td class="nt-field nt-subject-row"><input type="text" id="mobile-subject" name="subject" required>
                <button type="submit" class="nt-post-btn">Post</button></td></tr>
          <tr><td class="nt-label"><label for="mobile-message">Comment</label></td>
              <td class="nt-field"><textarea id="mobile-message" name="message" rows="6" required></textarea></td></tr>
        </table>
        <div id="mobile-form-message" style="display: none;"></div>
      </form>
    </div>
  </div>
</div>`;

    let modal;
    function build() {
        if (modal) return modal;
        const style = document.createElement('style');
        style.textContent = CSS;
        document.head.appendChild(style);
        document.body.insertAdjacentHTML('beforeend', HTML);
        modal = document.getElementById('contactModal');
        document.getElementById('closeContactModal').addEventListener('click', close);
        modal.addEventListener('click', e => { if (e.target === modal) close(); });
        document.getElementById('mobile-contact-form').addEventListener('submit', submit);
        return modal;
    }
    function open() {
        build().classList.add('active');
        requestAnimationFrame(() => modal.classList.add('shown'));
        document.body.style.overflow = 'hidden';
        setTimeout(() => document.getElementById('mobile-name').focus(), 50);
    }
    function close() {
        if (!modal) return;
        modal.classList.remove('active', 'shown');
        document.body.style.overflow = '';
    }
    function submit(e) {
        e.preventDefault();
        const form = e.target, msg = document.getElementById('mobile-form-message'), btn = form.querySelector('button[type="submit"]');
        const show = (text, ok) => { msg.style.display = 'block'; msg.style.color = ok ? '#45a049' : '#c0392b'; msg.textContent = text; };
        btn.disabled = true; btn.textContent = 'Posting...';
        fetch('/send_email.php', { method: 'POST', body: new FormData(form) })
            .then(r => r.json())
            .then(d => { show(d.message, d.success); if (d.success) form.reset(); setTimeout(() => { msg.style.display = 'none'; }, 5000); })
            .catch(() => show('An error occurred. Please try again.', false))
            .finally(() => { btn.disabled = false; btn.textContent = 'Post'; });
    }

    window.openContactModal = open;
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && modal && modal.classList.contains('active')) close(); });
    document.addEventListener('click', e => {
        const a = e.target.closest('a[href*="contact=1"]');
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        open();
    });
})();
