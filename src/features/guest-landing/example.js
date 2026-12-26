// Art-directed world coordinates; no item or account references.
export const example = [
  { id: 'question', type: 'thought', knowledgeKind: 'question',
    title: 'Як втримати увагу?', x: 295, y: 233 },
  { id: 'hypothesis', type: 'thought', knowledgeKind: 'hypothesis',
    title: 'Результат на старті втримає увагу', x: 715, y: 248 },
  { id: 'requirement', type: 'requirement',
    title: 'Показати результат за 3 секунди', x: 297, y: 563 },
  { id: 'action', type: 'action',
    title: 'Записати перше відео', x: 751, y: 563 },
];

export const connections = [
  ['question', 'hypothesis'],
  ['hypothesis', 'requirement'],
  ['requirement', 'action'],
];

// The edge deliberately runs off the right of the page, unlike a board's auto-fitted regions.
export const island = {
  bounds: { minX: 0, minY: 0, maxX: 1270, maxY: 840 },
  pathData: 'M 118 176 C 185 40 315 100 527 32 S 874 11 1065 102 S 1370 621 1160 704 S 967 696 766 773 S 260 869 110 695 C -28 535 49 316 118 176 Z',
};
