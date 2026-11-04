/**
 * Tools Dashboard Hub - Launcher Frontend Logic (Alpine.js)
 */
document.addEventListener('alpine:init', () => {
  Alpine.data('hubApp', () => ({
    modules: [],
    loading: true,
    error: null,

    async init() {
      await this.loadModules();
    },

    async loadModules() {
      this.loading = true;
      this.error = null;
      try {
        const res = await fetch('/api/hub/modules');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        this.modules = data.map(m => ({
          ...m,
          stats: null
        }));
        this.loading = false;

        // Załaduj metryki asynchronicznie
        this.modules.forEach(m => {
          if (m.statusEndpoint) {
            this.loadStats(m);
          }
        });
      } catch (err) {
        console.error('Błąd ładowania modułów Huba:', err);
        this.error = err.message;
        this.loading = false;
      }
    },

    async loadStats(m) {
      try {
        const res = await fetch(m.statusEndpoint);
        if (!res.ok) return;
        const data = await res.json();
        m.stats = data;
      } catch (e) {
        // Cichy fallback
      }
    },

    async refresh() {
      if (window.SharedKit) {
        SharedKit.showToast('Odświeżanie procesów...', 'info', 1200);
      }
      await this.loadModules();
    }
  }));
});
