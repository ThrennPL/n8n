/**
 * Tools Dashboard Hub - Shared UI Micro-Kit (Vanilla JS)
 * Standaryzowane komponenty: Toasty, Modale, Badże statusów, Paginacja.
 */
window.SharedKit = (function() {
  // 1. Inicjalizacja kontenera Toastów
  function ensureToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  }

  // 2. Wyświetlanie toasta powiadomienia
  function showToast(message, type = 'info', duration = 3500) {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = 'toast-item flex items-center space-x-3 px-4 py-3 rounded-xl border shadow-xl text-sm font-medium';
    
    let icon = 'ℹ️';
    let classes = 'bg-slate-800 text-slate-100 border-slate-700';

    if (type === 'success') {
      icon = '✅';
      classes = 'bg-slate-900 text-emerald-300 border-emerald-500/50 shadow-emerald-500/10';
    } else if (type === 'error') {
      icon = '❌';
      classes = 'bg-slate-900 text-rose-300 border-rose-500/50 shadow-rose-500/10';
    } else if (type === 'warning') {
      icon = '⚠️';
      classes = 'bg-slate-900 text-amber-300 border-amber-500/50 shadow-amber-500/10';
    } else if (type === 'info') {
      icon = '⚡';
      classes = 'bg-slate-900 text-blue-300 border-blue-500/50 shadow-blue-500/10';
    }

    toast.className += ` ${classes}`;
    toast.innerHTML = `<span>${icon}</span><span class="flex-1">${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = 'all 0.3s ease-out';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(0.5rem)';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  // 3. Obsługa Modala inspekcji JSON
  function ensureModal() {
    let modal = document.getElementById('shared-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'shared-modal';
      modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm hidden';
      modal.innerHTML = `
        <div class="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-800/50">
            <h3 id="shared-modal-title" class="text-base font-semibold text-white">Podgląd</h3>
            <button onclick="SharedKit.closeModal()" class="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition">✕</button>
          </div>
          <div id="shared-modal-content" class="p-6 overflow-y-auto font-mono text-xs text-slate-300 space-y-4"></div>
          <div class="px-6 py-3 border-t border-slate-800 bg-slate-800/30 flex justify-end">
            <button onclick="SharedKit.closeModal()" class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition">Zamknij</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }
    return modal;
  }

  function openModal(title, content, isJson = false) {
    const modal = ensureModal();
    document.getElementById('shared-modal-title').textContent = title;
    const body = document.getElementById('shared-modal-content');
    
    if (isJson) {
      const formatted = typeof content === 'string' ? content : JSON.stringify(content, null, 2);
      body.innerHTML = `<pre class="bg-slate-950 p-4 rounded-xl border border-slate-800 text-emerald-400 overflow-x-auto whitespace-pre-wrap">${formatted}</pre>`;
    } else if (typeof content === 'string') {
      body.innerHTML = content;
    } else {
      body.appendChild(content);
    }
    modal.classList.remove('hidden');
  }

  function closeModal() {
    const modal = document.getElementById('shared-modal');
    if (modal) modal.classList.add('hidden');
  }

  // 4. Semantyczne renderowanie badży statusów
  function renderBadge(status, customLabel = null) {
    const s = String(status || '').toUpperCase();
    const label = customLabel || status || 'UNKNOWN';

    let colorClasses = 'bg-slate-700/50 text-slate-300 border-slate-600/50';
    if (['NEW', 'PENDING', 'WAITING'].includes(s)) {
      colorClasses = 'bg-amber-500/10 text-amber-300 border-amber-500/30';
    } else if (['EVALUATED', 'SUCCESS', 'ACTIVE', 'DONE', 'READY'].includes(s)) {
      colorClasses = 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
    } else if (['NOTIFIED', 'ALERT', 'URGENT', 'PRICE_ERROR'].includes(s)) {
      colorClasses = 'bg-purple-500/10 text-purple-300 border-purple-500/30';
    } else if (['ERROR', 'FAIL', 'FAILED', 'EVAL_ERROR'].includes(s)) {
      colorClasses = 'bg-rose-500/10 text-rose-300 border-rose-500/30';
    } else if (['IGNORED', 'ARCHIVED', 'INACTIVE'].includes(s)) {
      colorClasses = 'bg-slate-800 text-slate-400 border-slate-700';
    }

    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${colorClasses}">${label}</span>`;
  }

  function formatDate(isoStr) {
    if (!isoStr) return '-';
    try {
      const d = new Date(isoStr);
      return d.toLocaleString('pl-PL', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return isoStr;
    }
  }

  // 5. Bezpieczne kopiowanie do schowka (z fallbackiem dla HTTP / IP lokalnego w LAN)
  async function copyToClipboard(text) {
    if (!text) return false;
    // Sprawdź czy nowoczesne Clipboard API jest dostępne (HTTPS lub localhost)
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (err) {
        console.warn('Clipboard API failed, falling back to execCommand:', err);
      }
    }
    // Fallback dla połączeń nieszyfrowanych w sieci LAN (np. http://192.168.x.x:8080)
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const successful = document.execCommand('copy');
      textArea.remove();
      return successful;
    } catch (err) {
      console.error('Fallback copy failed:', err);
      return false;
    }
  }

  return {
    showToast,
    openModal,
    closeModal,
    renderBadge,
    formatDate,
    copyToClipboard
  };
})();

