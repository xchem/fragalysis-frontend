export const mouseControlsByViewer = {
  // Moorhen's WebGL eventHandlers, DefaultShortcuts and MoorhenKeyboardPress.
  moorhen: {
    name: 'Moorhen',
    instructions: 'Keep the pointer over the viewer when using shortcuts. Key bindings shown are the defaults.',
    rows: [
      ['Left drag', 'Rotate the view'],
      ['Shift + left drag', 'Rotate in the plane of the screen'],
      ['Middle drag or Alt + Shift + left drag', 'Pan the view'],
      ['Scroll or Alt + left drag up or down', 'Zoom in or out'],
      ['Middle-click or Alt + left-click', 'Center on the atom or structure under the pointer'],
      ['Hover over the model', 'Highlight the structure under the pointer when atom hovering is enabled'],
      ['Right-click', 'Open the context menu'],
      [
        'Shift + left-click',
        'Select a residue. Click a second residue in the same chain with Shift to select the range.'
      ],
      ['L + left-click an atom', 'Show or hide its label'],
      ['M + left-click successive atoms', 'Measure distances and angles between atoms'],
      ['A + left-click successive points', 'Measure distances and angles in the plane of the screen'],
      ['C', 'Clear labels and measurements'],
      ['R', 'Reset the rotation and zoom, and clear labels'],
      ['H', 'Show or hide the current keyboard shortcuts']
    ]
  },
  // NGL's default MouseActionPresets and KeyActionPresets.
  ngl: {
    name: 'NGL',
    instructions: 'Click the viewer to focus it before using keyboard shortcuts.',
    rows: [
      ['Left drag', 'Rotate the view'],
      ['Ctrl + right drag', 'Rotate in the plane of the screen'],
      ['Right drag or Ctrl + left drag', 'Pan the view'],
      ['Scroll or Shift + left drag', 'Zoom in or out'],
      ['Shift + scroll', 'Adjust clipping and fog'],
      ['Middle drag or Ctrl + Shift + scroll', 'Zoom and adjust clipping and fog together'],
      ['Ctrl + scroll', 'Change the isolevel of surfaces with scroll adjustment enabled'],
      ['Ctrl + Shift + left drag', 'Rotate the component under the pointer'],
      ['Ctrl + Shift + right drag', 'Pan the component under the pointer'],
      ['Left-click or middle-click', 'Center on the picked element'],
      ['Right-click or Ctrl + left-click', 'Pick atoms for measurement. Click empty space the same way to clear.'],
      ['Hover over an element', 'Show its tooltip'],
      ['I', 'Start or stop spinning'],
      ['K', 'Start or stop rocking'],
      ['P', 'Pause or resume animations'],
      ['A', 'Toggle antialiasing'],
      ['R', 'Fit the scene in the viewer']
    ]
  }
};
