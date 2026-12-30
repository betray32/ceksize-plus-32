// A list that only creates the rows on screen, so a hundred thousand rows cost the same as thirty.
export const ROW = 28;
export class VList {
  constructor(box, render) {
    this.box = box; this.render = render; this.items = [];
    box.classList.add('vl');
    this.inner = document.createElement('div');
    box.append(this.inner);
    let queued = false;
    box.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; this.paint(); }); } });
    this.watch = new ResizeObserver(() => this.paint());
    this.watch.observe(box);
  }
  set(items) { this.items = items; this.inner.style.height = items.length * ROW + 'px'; this.paint(); }
  paint() {
    const from = Math.max(0, Math.floor(this.box.scrollTop / ROW) - 4), to = Math.min(this.items.length, Math.ceil((this.box.scrollTop + this.box.clientHeight) / ROW) + 4);
    const f = document.createDocumentFragment();
    for (let i = from; i < to; i++) { const el = this.render(this.items[i], i); el.style.top = i * ROW + 'px'; el.dataset.i = i; f.append(el); }
    this.inner.replaceChildren(f);
  }
  // Restyle the rows on screen without rebuilding them, so a double click lands on the same element.
  mark(classes) { for (const r of this.inner.children) { const c = classes(this.items[r.dataset.i]); for (const k in c) r.classList.toggle(k, c[k]); if ('sel' in c) r.setAttribute('aria-selected', String(c.sel)); } }
  reveal(i) {
    const y = i * ROW, b = this.box;
    if (y < b.scrollTop) b.scrollTop = y; else if (y + ROW > b.scrollTop + b.clientHeight) b.scrollTop = y + ROW - b.clientHeight;
  }
}
