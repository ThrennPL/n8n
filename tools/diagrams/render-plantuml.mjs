import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const defaultJar = process.env.PLANTUML_JAR || 'd:\\grzegorz\\programowanie\\plantuml.jar';
const optionalMode = process.argv.includes('--if-available');

if (!fs.existsSync(defaultJar)) {
  if (optionalMode) {
    console.log(`[PLANTUML] Pominieto renderowanie SVG (brak pliku: ${defaultJar}).`);
    process.exit(0);
  }
  console.error(`[BLAD] Nie znaleziono PlantUML JAR pod sciezka: ${defaultJar}`);
  console.error('Ustaw zmienna srodowiskowa PLANTUML_JAR lub umiesc plantuml.jar w domyslnej lokalizacji.');
  process.exit(1);
}

function collectMarkdownFiles() {
  const results = [];
  const rootReadme = path.join(repoRoot, 'README.md');
  if (fs.existsSync(rootReadme)) results.push(rootReadme);

  const processesDir = path.join(repoRoot, 'processes');
  if (fs.existsSync(processesDir)) {
    walk(processesDir, results);
  }
  return results;
}

function walk(dir, results) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'raw' || entry.name === 'node_modules' || entry.name === 'diagrams') continue;
      walk(fullPath, results);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(fullPath);
    }
  }
}

function renderSvg(pumlSource, label) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'puml-'));
  const pumlPath = path.join(tmpDir, 'diagram.puml');
  const svgPath = path.join(tmpDir, 'diagram.svg');
  try {
    fs.writeFileSync(pumlPath, pumlSource, 'utf8');
    try {
      execFileSync(
        'java',
        ['-Djava.awt.headless=true', '-jar', defaultJar, '-charset', 'UTF-8', '-tsvg', pumlPath],
        { stdio: 'pipe' }
      );
    } catch (err) {
      const stderr = err.stderr ? err.stderr.toString('utf8') : err.message;
      throw new Error(`Blad PlantUML w ${label}:\n${stderr}`);
    }
    return fs.readFileSync(svgPath, 'utf8');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const files = collectMarkdownFiles();
let renderedCount = 0;
let updatedMdCount = 0;

// Dopasowuje albo juz owiniety blok (![...](...) + <details>...```plantuml...```...</details>),
// albo czysty blok ```plantuml ... ```
const blockRegex = /(?:!\[[^\]]*\]\([^)]+\)\r?\n\r?\n<details>\r?\n<summary>[^<]*<\/summary>\r?\n\r?\n)?```plantuml\r?\n([\s\S]*?)```(?:\r?\n\r?\n<\/details>)?/g;

for (const mdPath of files) {
  const original = fs.readFileSync(mdPath, 'utf8');
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  const stem = path.basename(mdPath, '.md');
  const docDir = path.dirname(mdPath);
  const diagramsDir = path.join(docDir, 'diagrams');

  let index = 0;
  let hasChanges = false;

  const updated = original.replace(blockRegex, (fullMatch, code) => {
    index += 1;
    const svgName = `${stem}-${index}.svg`;
    const svgRel = `diagrams/${svgName}`;
    const svgAbs = path.join(diagramsDir, svgName);

    fs.mkdirSync(diagramsDir, { recursive: true });
    const svgContent = renderSvg(code.trimEnd() + '\n', `${path.relative(repoRoot, mdPath)}#${index}`);
    if (!fs.existsSync(svgAbs) || fs.readFileSync(svgAbs, 'utf8') !== svgContent) {
      fs.writeFileSync(svgAbs, svgContent, 'utf8');
    }
    renderedCount += 1;

    const cleanCode = code.trim();
    const desiredBlock = [
      `![Diagram ${index}](${svgRel})`,
      '',
      '<details>',
      '<summary>Źródło diagramu (PlantUML)</summary>',
      '',
      '```plantuml',
      cleanCode,
      '```',
      '',
      '</details>'
    ].join(eol);

    if (fullMatch !== desiredBlock) {
      hasChanges = true;
    }
    return desiredBlock;
  });

  if (hasChanges) {
    fs.writeFileSync(mdPath, updated, 'utf8');
    updatedMdCount += 1;
  }
}

console.log(`[PLANTUML] Wyrenderowano ${renderedCount} diagramow SVG, zaktualizowano ${updatedMdCount} plikow Markdown.`);
