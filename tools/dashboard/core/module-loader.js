const fs = require('fs');
const path = require('path');

class ModuleLoader {
  constructor(modulesDir) {
    this.modulesDir = modulesDir;
    this.modules = [];
  }

  async loadModules(router, context) {
    this.modules = [];
    if (!fs.existsSync(this.modulesDir)) {
      console.warn(`[WARN] Katalog modułów nie istnieje: ${this.modulesDir}`);
      return this.modules;
    }

    const entries = fs.readdirSync(this.modulesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const modDir = path.join(this.modulesDir, entry.name);
      const manifestPath = path.join(modDir, 'manifest.json');
      const routesPath = path.join(modDir, 'routes.js');

      if (!fs.existsSync(manifestPath)) {
        console.warn(`[WARN] Pominięto folder bez manifest.json: ${entry.name}`);
        continue;
      }

      try {
        const manifestRaw = fs.readFileSync(manifestPath, 'utf8');
        const manifest = JSON.parse(manifestRaw);

        if (!manifest.id || !manifest.name || !manifest.route) {
          console.warn(`[WARN] Nieprawidłowy manifest w module ${entry.name} - brak wymaganych pól.`);
          continue;
        }

        // Ścieżka do statycznych plików modułu
        manifest.publicDir = path.join(modDir, 'public');

        // Rejestracja tras API modułu
        if (fs.existsSync(routesPath)) {
          const registerRoutes = require(routesPath);
          if (typeof registerRoutes === 'function') {
            await registerRoutes(router, context);
            console.log(`[MODULE] Zarejestrowano trasy API modułu: ${manifest.name} (${manifest.id})`);
          }
        }

        this.modules.push(manifest);
      } catch (err) {
        console.error(`[ERROR] Błąd podczas ładowania modułu ${entry.name}:`, err.message);
      }
    }

    console.log(`[HUB] Załadowano pomyślnie ${this.modules.length} modułów operatorskich.`);
    return this.modules;
  }

  getModules() {
    return this.modules;
  }
}

module.exports = ModuleLoader;

