// Phones: a staff data table becomes a stack of cards (see ui/lists.css). The cards need each cell's column name, so
// this copies the header text onto every cell as data-label. The first cell of a row is the row's title and gets no label.
// It runs for tables on the page now and for tables that appear later (lists load after the page opens).

/** Put each header's text on the cells below it. Safe to run again. */
export function labelTable(table: HTMLTableElement): void {
  const head = table.tHead?.rows[table.tHead.rows.length - 1];
  if (!head) return;
  const names: string[] = [];
  for (const th of Array.from(head.cells)) {
    const label = (th.getAttribute('data-label') ?? th.textContent ?? '').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < th.colSpan; i++) names.push(label);
  }
  for (const body of Array.from(table.tBodies)) {
    for (const row of Array.from(body.rows)) {
      let col = 0;
      for (const cell of Array.from(row.cells)) {
        const label = names[col] ?? '';
        if (cell.tagName === 'TD' && col > 0 && label && !cell.hasAttribute('data-label')) cell.setAttribute('data-label', label);
        col += cell.colSpan;
      }
    }
  }
}

export function labelAll(root: ParentNode = document): void {
  root.querySelectorAll<HTMLTableElement>('table.data-table').forEach(labelTable);
}

/** Label every data table now and whenever rows or tables are added. Returns a function that stops watching. */
export function watchTables(root: HTMLElement = document.body): () => void {
  labelAll(root);
  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      labelAll(root);
    });
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}
