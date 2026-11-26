import React from 'react';

const categories = {
  1: ['Ionic', '#876a00'],
  2: ['Cation–π', '#b45b00'],
  3: ['π stacking', '#527e35'],
  4: ['H bond', '#246fa4'],
  5: ['Halogen', '#17775e'],
  6: ['Hydrophobic', '#62686d'],
  7: ['Metal', '#864099'],
  8: ['Weak H bond', '#407993'],
  9: ['Water H bond', '#247ca4'],
  10: ['Backbone H bond', '#286296']
};

const residueLabel = a => `${a.resname} ${a.resno}${a.inscode} ${a.chainname}`.trim();
export const ReviewContactDiagram = ({ graph, depiction, label }) => {
  const columns = [[], []];
  const features = graph.contacts.map(contact => {
    const atoms = contact.ligandAtoms.map(id => depiction.positions[id]);
    return {
      contact,
      x: atoms.reduce((v, atom) => v + atom.x, 0) / atoms.length,
      y: atoms.reduce((v, atom) => v + atom.y, 0) / atoms.length
    };
  });
  features.sort((a, b) => a.x - b.x).forEach((f, i) => columns[Number(i >= Math.ceil(features.length / 2))].push(f));
  const height = Math.max(142, 29 * Math.max(...columns.map(column => column.length)));
  const top = (height - 142) / 2;
  return (
    <svg
      viewBox={`0 0 340 ${height}`}
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid meet"
      style={{ display: 'block' }}
      role="img"
      aria-label={`NGL contacts for ${label}`}
    >
      <image
        href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(depiction.svg)}`}
        x={78}
        y={top}
        width={184}
        height={142}
      />
      {columns.map((column, side) =>
        column
          .sort((a, b) => a.y - b.y)
          .map(({ contact, x, y }, index) => {
            const [category, color] = categories[contact.type];
            const type = contact.type === 4 && contact.partnerAtoms.some(a => a.water) ? 'Water H bond' : category;
            const row = ((index + 0.5) * height) / column.length;
            const residue = [...new Set(contact.partnerAtoms.map(residueLabel))].join(' / ');
            const title = `${residue} · ${type} · ${contact.distance.toFixed(2)} Å (${
              contact.distanceKind
            }). Ligand atom records ${contact.ligandAtoms.map(id => id + 1).join(', ')}. ${contact.partnerAtoms
              .map(a => `${a.atomname}${a.altloc ? ' alt ' + a.altloc : ''} (model ${a.modelIndex + 1})`)
              .join(', ')}`;
            return (
              <g key={`${side}-${index}`}>
                <title>{title}</title>
                <line
                  x1={x + 78}
                  y1={y + top}
                  x2={side ? 264 : 76}
                  y2={row}
                  stroke={color}
                  strokeWidth={1.5}
                  strokeDasharray="3 2"
                />
                <circle cx={x + 78} cy={y + top} r={2.4} fill={color} />
                <text x={side ? 301 : 39} y={row - 2} textAnchor="middle" fontSize="11" fill="currentColor">
                  {residue}
                </text>
                <text x={side ? 301 : 39} y={row + 11} textAnchor="middle" fontSize="10" fill={color}>
                  {type}
                </text>
              </g>
            );
          })
      )}
    </svg>
  );
};
