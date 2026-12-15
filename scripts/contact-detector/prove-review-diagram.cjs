// Run from the frontend root. Pass the same RDKit JS and WASM used by the app and an output HTML path.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const esbuild = require('esbuild');

async function main() {
  const [js, wasm, out] = process.argv.slice(2);
  if (!out) throw new Error('Expected RDKit JavaScript, RDKit WASM and output HTML paths.');
  const dir = 'js/viewer/contacts/fixtures/';
  const pdb = fs.readFileSync(dir + 'complex-protein.pdb', 'utf8');
  const fixtures = ['complex-ligand.sdf', 'complex-ligand-v3000.sdf'].map(file => fs.readFileSync(dir + file, 'utf8'));
  const workerSource = fs.readFileSync('js/viewer/contacts/vendor/detector.mjs', 'utf8');
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  try {
    const page = await browser.newPage();
    await page.route('http://proof.local/**', route => {
      const file = new URL(route.request().url()).pathname;
      if (file === '/rdkit.js') return route.fulfill({ path: js, contentType: 'application/javascript' });
      if (file === '/rdkit.wasm') return route.fulfill({ path: wasm, contentType: 'application/wasm' });
      return route.fulfill({
        contentType: 'text/html',
        body:
          '<!doctype html><meta charset="utf-8"><title>Review contact reference</title><article style="box-sizing:border-box;width:360px;height:540px;border:1px solid #ccc;padding:8px;font:14px sans-serif"><h3>NGL reference fixture</h3><div id="root" style="height:141px;overflow:auto"></div></article>'
      });
    });
    await page.goto('http://proof.local/');
    await page.addScriptTag({ url: 'http://proof.local/rdkit.js' });
    const code = await esbuild.build({
      stdin: {
        contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {flushSync} from 'react-dom';
      import {createLigandDepiction} from './js/viewer/contacts/ligandDepiction';
      import {ReviewContactDiagram} from './js/components/preview/review/ReviewContactDiagram';
      window.proof = { createLigandDepiction, mount(graph,depiction) {
        const root = createRoot(document.querySelector('#root'));
        flushSync(()=>root.render(React.createElement(ReviewContactDiagram,{graph,depiction,label:'reference ligand'})));
        return ()=>root.unmount();
      }};
    `,
        resolveDir: process.cwd()
      },
      bundle: true,
      loader: { '.js': 'jsx' },
      define: { 'process.env.NODE_ENV': '"production"' },
      write: false
    });
    await page.addScriptTag({ content: code.outputFiles[0].text });
    const results = await page.evaluate(
      async ({ fixtures, pdb, workerSource }) => {
        const kit = await window.initRDKitModule({ locateFile: () => '/rdkit.wasm' });
        const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
        const { detectContacts } = await import(url);
        URL.revokeObjectURL(url);
        const summaries = [];
        const viewport = document.querySelector('#root');
        const assertDiagramFits = () => {
          const bounds = viewport.getBoundingClientRect();
          const fits = Array.from(viewport.querySelectorAll('image, text, line, circle')).every(node => {
            const rect = node.getBoundingClientRect();
            return (
              rect.left >= bounds.left &&
              rect.right <= bounds.right &&
              rect.top >= bounds.top &&
              rect.bottom <= bounds.bottom
            );
          });
          if (!fits || viewport.scrollHeight > viewport.clientHeight || viewport.scrollWidth > viewport.clientWidth)
            throw Error('The entire contact diagram must fit in the viewport without scrolling');
        };
        for (const sdf of fixtures) {
          const { graph } = await detectContacts({ pdb, sdf, diagram: true });
          const depiction = window.proof.createLigandDepiction(kit, sdf, graph);
          const unmount = window.proof.mount(graph, depiction);
          const rect = document.querySelector('#root > svg').getBoundingClientRect();
          const labels = [...document.querySelectorAll('svg g title')].map(node => node.textContent);
          const html =
            '<!doctype html>' + document.documentElement.outerHTML.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
          assertDiagramFits();
          unmount();
          if (summaries.length === 0) {
            // Repeat fixture edges solely to exercise two tall columns of labels.
            const dense = {
              ...graph,
              contacts: Array(6)
                .fill(graph.contacts)
                .flat()
            };
            const unmountDense = window.proof.mount(dense, depiction);
            assertDiagramFits();
            viewport.style.width = '160px';
            assertDiagramFits();
            viewport.style.removeProperty('width');
            unmountDense();
          }
          summaries.push({
            rdkit: kit.version(),
            width: rect.width,
            height: rect.height,
            labels,
            html,
            remaining: document.querySelectorAll('#root svg').length
          });
        }
        // Generate a chiral CTAB with explicit H, then require agreement of retained source atoms and stereo.
        const chiral = kit.get_mol('N[C@@](F)(Cl)Br');
        const originalStereo = chiral.get_smiles();
        let expanded;
        try {
          expanded = kit.get_mol(chiral.add_hs(), JSON.stringify({ removeHs: false }));
        } finally {
          chiral.delete();
        }
        try {
          expanded.set_new_coords();
          const sdf = expanded.get_v3Kmolblock();
          const json = JSON.parse(expanded.get_json());
          const data = json.molecules[0];
          const elements = { 1: 'H', 6: 'C', 7: 'N', 9: 'F', 17: 'Cl', 35: 'Br' };
          const atoms = data.atoms.map((a, i) => ({
            element: elements[a.z || 6],
            coords: [...data.conformers[0].coords[i].slice(0, 2), 0]
          }));
          let drawnStereo;
          const inspectDraw = {
            get_mol(input, options) {
              const copy = kit.get_mol(input, options);
              const draw = copy.get_svg_with_highlights.bind(copy);
              copy.get_svg_with_highlights = settings => {
                drawnStereo = copy.get_smiles();
                return draw(settings);
              };
              return copy;
            }
          };
          const depiction = window.proof.createLigandDepiction(inspectDraw, sdf, {
            ligandAtoms: atoms,
            contacts: [{ ligandAtoms: [4] }]
          });
          if (
            !depiction.positions[4] ||
            Object.keys(depiction.positions).length !== 5 ||
            !depiction.svg.includes('bond-')
          )
            throw Error('Chiral H removal proof failed');
          if (drawnStereo !== originalStereo) throw Error('Drawn ligand changed stereochemistry');
          const hydrogen = atoms.findIndex(a => a.element === 'H');
          const withHs = window.proof.createLigandDepiction(kit, sdf, {
            ligandAtoms: atoms,
            contacts: [{ ligandAtoms: [hydrogen] }]
          });
          if (!withHs.positions[hydrogen] || Object.keys(withHs.positions).length !== atoms.length)
            throw Error('Explicit hydrogen endpoint lost');
          if (!expanded.get_smiles().includes('@') || expanded.get_v3Kmolblock() !== sdf)
            throw Error('Source stereo or conformer changed');
        } finally {
          expanded.delete();
        }
        return summaries;
      },
      { fixtures, pdb, workerSource }
    );
    for (const r of results) {
      assert.equal(r.remaining, 0);
      assert.equal(r.width, 342);
      assert.equal(r.labels.length, 3);
      assert.match(r.labels.join(' '), /ASP 2 A · Ionic/);
      assert.match(r.labels.join(' '), /PHE 5 A · π stacking/);
      assert.match(r.labels.join(' '), /ASN 8 A · Halogen/);
    }
    assert.deepEqual(results[0].labels, results[1].labels);
    fs.writeFileSync(path.resolve(out), results[0].html);
    console.log(
      'PASS V2000/V3000, chirality, explicit H, remount, SVG bounds',
      results[0].rdkit,
      results[0].width,
      results[0].height,
      results[0].labels
    );
  } finally {
    await browser.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
