import { describe, expect, it } from 'vitest';
import { labelAll, labelTable } from '../lib/stackTables';

function table(html: string): HTMLTableElement {
  document.body.innerHTML = html;
  return document.querySelector('table')!;
}

describe('stackTables', () => {
  it('copies the column name onto each cell except the first', () => {
    const t = table(`<table class="data-table"><thead><tr><th>Organization</th><th>Main contact</th><th> Category </th></tr></thead>
      <tbody><tr><td>Acme</td><td>Jo</td><td>Lead</td></tr></tbody></table>`);
    labelTable(t);
    const cells = t.querySelectorAll('td');
    expect(cells[0]!.hasAttribute('data-label')).toBe(false);
    expect(cells[1]!.getAttribute('data-label')).toBe('Main contact');
    expect(cells[2]!.getAttribute('data-label')).toBe('Category');
  });

  it('follows colspan and leaves buttons-only headers unlabelled', () => {
    const t = table(`<table class="data-table"><thead><tr><th>Name</th><th colspan="2">Dates</th><th></th></tr></thead>
      <tbody><tr><td>A</td><td>1</td><td>2</td><td><button>Edit</button></td></tr></tbody></table>`);
    labelTable(t);
    const c = t.querySelectorAll('td');
    expect(c[1]!.getAttribute('data-label')).toBe('Dates');
    expect(c[2]!.getAttribute('data-label')).toBe('Dates');
    expect(c[3]!.hasAttribute('data-label')).toBe(false);
  });

  it('keeps a label a page set itself and skips tables without a header', () => {
    document.body.innerHTML = `<table class="data-table"><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>x</td><td data-label="Mine">y</td></tr></tbody></table>
      <table class="data-table"><tbody><tr><td>x</td><td>y</td></tr></tbody></table>`;
    labelAll();
    const tds = document.querySelectorAll('td');
    expect(tds[1]!.getAttribute('data-label')).toBe('Mine');
    expect(tds[3]!.hasAttribute('data-label')).toBe(false);
  });
});
