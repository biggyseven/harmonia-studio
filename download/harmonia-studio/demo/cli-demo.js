// demo/cli-demo.js
// Harmonia Studio — command-line demo of the engine.
//
// Run with `npm run demo` (or `node demo/cli-demo.js`). It builds a realistic
// salon, validates it, prints the report, asks the deterministic provider for
// suggestions, accepts one, and prints the before/after.

import { createRoom } from '../src/domain/room.js';
import { createLayout, addFurniture } from '../src/domain/layout.js';
import { createFurniture } from '../src/domain/furniture.js';
import { getCategory } from '../src/domain/catalog.js';
import { validateLayout, summarize } from '../src/validation/index.js';
import { deterministicProvider, explainFinding } from '../src/ai/index.js';
import { formatLength } from '../src/core/units.js';

function printLayout(label, room, layout) {
  console.log(`\n=== ${label} ===`);
  console.log(`Pièce : ${formatLength(room.width, 'm')} × ${formatLength(room.length, 'm')} | ouvertures : ${room.openings.length}`);
  console.log(`Meubles (${layout.furniture.length}) :`);
  for (const f of layout.furniture) {
    console.log(`  - ${f.name.padEnd(22)} pos=(${f.x.toFixed(2)}, ${f.y.toFixed(2)}) m  size=${f.width.toFixed(2)}×${f.depth.toFixed(2)} m  rot=${(f.rotation * 180 / Math.PI).toFixed(0)}°`);
  }
  const report = validateLayout(room, layout);
  console.log(`Validation : ${summarize(report)}`);
  for (const f of report.findings) {
    console.log(`  [${f.level === 'error' ? 'ERREUR' : 'avert.'}] ${f.message}`);
  }
}

async function main() {
  const room = createRoom({
    width: 5,
    length: 4,
    openings: [
      { kind: 'door', wall: 'south', offset: 0.5, width: 0.9, swing: 'inward', hinge: 'left' },
      { kind: 'window', wall: 'north', offset: 1.7, width: 1.6, height: 1.2, sillHeight: 0.9 },
    ],
  });
  let layout = createLayout({ name: 'Salon familial' });
  layout = addFurniture(layout, createFurniture(getCategory('rug'), { x: 2.5, y: 2 }));
  layout = addFurniture(layout, createFurniture(getCategory('sofa-3seat'), { x: 2.5, y: 3.5 }));
  layout = addFurniture(layout, createFurniture(getCategory('coffee-table'), { x: 2.5, y: 2.4 }));
  layout = addFurniture(layout, createFurniture(getCategory('tv-unit'), { x: 2.5, y: 0.3 }));
  layout = addFurniture(layout, createFurniture(getCategory('plant'), { x: 4.4, y: 3.6 }));
  printLayout('Disposition initiale', room, layout);

  // Suggestions.
  const suggestions = await deterministicProvider.suggest(room, layout);
  console.log(`\nSuggestions déterministes : ${suggestions.length}`);
  for (const s of suggestions) {
    console.log(`  - ${s.title} : ${s.rationale}`);
  }
  if (suggestions.length > 0) {
    const accepted = suggestions[0];
    console.log(`\n>> On accepte : ${accepted.title}`);
    printLayout('Disposition acceptée', room, accepted.layout);
  }

  // Demonstrate the explainer on the original layout's findings.
  const report = validateLayout(room, layout);
  if (report.findings.length > 0) {
    console.log('\n=== Explication des problèmes (démonstration de l\'IA explicative) ===');
    for (const f of report.findings) {
      console.log(`• ${explainFinding(f)}`);
    }
  }

  console.log('\nDÉMO TERMINÉE.');
}

main().catch((e) => {
  console.error('Demo failed:', e);
  process.exit(1);
});
