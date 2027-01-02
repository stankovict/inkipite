import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { TPipe } from '../../i18n/i18n';
import { RelationService } from '../relation.service';
import { WebPin, WebPinService } from '../web-pin.service';
import { WorldEntityService } from '../world-entity.service';
import {
  LABEL_GAP,
  Person,
  Point,
  SHEET,
  Tie,
  Web,
  buildWeb,
  clearOfName,
  labelFrom,
  labelWidth,
  moreThan,
  ringLayout,
  springLayout,
} from './web-graph';

interface Line {
  key: string;
  tie: Tie;
  from: Point;
  to: Point;
  /** straight, or bowed around the character in the middle */
  d: string;
  /** the label, when it is shown, and from whose side it is read */
  label: string | null;
  /** font size of the label */
  size: number;
  state: 'hot' | 'near' | 'dim' | '';
}

interface Mark {
  person: Person;
  at: Point;
  r: number;
  more: number;
}

const MAX_ZOOM = 3;

/**
 * The characters of a book and the links between them, on a sheet over the dimmed book.
 * Opened from an entry it shows that character and those directly linked to it; opened from
 * "Veze među njima" it shows the whole book. Names of links show where you look: around the
 * character in the middle and around the one under the pointer. A double click opens the character's page.
 */
@Component({
  selector: 'app-relation-web',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './relation-web.html',
  styleUrl: './relation-web.css',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class RelationWeb {
  readonly bookId = input.required<string>();
  /** the character to start from; without it the whole book */
  readonly start = input<string | null>(null);
  readonly closed = output<void>();

  private readonly relations = inject(RelationService);
  private readonly entries = inject(WorldEntityService);
  private readonly pins = inject(WebPinService);
  private readonly router = inject(Router);

  protected readonly sheet = SHEET;
  protected readonly web = signal<Web | null>(null);
  protected readonly focus = signal<string | null>(null);
  private readonly trail = signal<(string | null)[]>([]);
  protected readonly canGoBack = computed(() => this.trail().length > 0);
  protected readonly hover = signal<string | null>(null);
  /** where the reader dragged characters in the whole book; kept in the book, between visits */
  private readonly pinned = signal(new Map<string, Point>());
  protected readonly saveFailed = signal(false);
  /** in the view around one character, dragging only moves things until it changes */
  private readonly moved = signal(new Map<string, Point>());

  protected readonly zoom = signal(1);
  protected readonly shift = signal({ x: 0, y: 0 });
  protected readonly transform = computed(() => `translate(${this.shift().x}px, ${this.shift().y}px) scale(${this.zoom()})`);

  private readonly layout = computed(() => {
    const web = this.web();
    if (!web) {
      return new Map<string, Point>();
    }
    const f = this.focus();
    const base = f ? ringLayout(web, f) : springLayout(web, this.pinned());
    for (const [id, p] of this.moved()) {
      if (base.has(id)) {
        base.set(id, p);
      }
    }
    return base;
  });

  /**
   * Where the sheet's window onto the drawing starts. Set when the web opens or another character
   * comes to the middle, so the drawing sits centred even after characters were dragged aside;
   * not while dragging, or the whole drawing would slide under the pointer.
   */
  protected readonly view = signal<Point>({ x: 0, y: 0 });
  private readonly centre = effect(() => {
    this.web();
    this.focus();
    untracked(() => this.view.set(centredView(this.layout())));
  });

  protected readonly focusName = computed(() => {
    const f = this.focus();
    return f ? (this.web()?.people.get(f)?.name ?? '') : '';
  });

  protected readonly count = computed(() => this.layout().size);

  protected readonly marks = computed<Mark[]>(() => {
    const web = this.web();
    const at = this.layout();
    if (!web) {
      return [];
    }
    const shown = new Set(at.keys());
    const f = this.focus();
    return [...at].map(([id, p]) => ({
      person: web.people.get(id)!,
      at: p,
      r: id === f ? 46 : 27,
      more: f && id !== f ? moreThan(web, id, shown) : 0,
    }));
  });

  protected readonly lines = computed<Line[]>(() => {
    const web = this.web();
    const at = this.layout();
    if (!web) {
      return [];
    }
    const f = this.focus();
    const h = this.hover();
    const middle = f ? at.get(f)! : null;
    // a line starts past the medallion and past the name written under it
    const start = (id: string, p: Point, toward: Point) =>
      clearOfName({ x: toward.x - p.x, y: toward.y - p.y }, id === f ? 46 : 27, web.people.get(id)!.name, id === f ? 17 : 13);
    return web.ties
      .filter((t) => at.has(t.a) && at.has(t.b))
      .map((t) => {
        const hot = h !== null && (t.a === h || t.b === h);
        const near = f !== null && (t.a === f || t.b === f);
        // the label names the other one, seen from the character you are looking at
        const seenFrom = hot ? h : near ? f : null;
        let [ia, ib] = [t.a, t.b];
        // text always runs left to right
        if (at.get(ia)!.x > at.get(ib)!.x) {
          [ia, ib] = [ib, ia];
        }
        const pa = at.get(ia)!;
        const pb = at.get(ib)!;
        // two characters around the one in the middle: the line between them bows outward
        // instead of running straight through the middle medallion and its name
        const bend = middle && !near ? bow(pa, pb, middle) : null;
        const from = toward(pa, bend ?? pb, start(ia, pa, bend ?? pb));
        const to = toward(pb, bend ?? pa, start(ib, pb, bend ?? pa));
        const label = seenFrom ? labelFrom(t, seenFrom) : null;
        const length = Math.hypot(to.x - from.x, to.y - from.y);
        return {
          key: t.a + t.b,
          tie: t,
          from,
          to,
          d: bend ? `M${from.x} ${from.y} Q${bend.x} ${bend.y} ${to.x} ${to.y}` : `M${from.x} ${from.y} L${to.x} ${to.y}`,
          label,
          // a label a little too long for its line is set a size smaller rather than cut
          size: label && labelWidth(label) > length - 2 * LABEL_GAP ? 13 : 15,
          state: hot ? 'hot' : h !== null ? 'dim' : near ? 'near' : '',
        } satisfies Line;
      });
  });

  private drag: { id: string | null; x: number; y: number; moved: boolean; dx: number; dy: number } | null = null;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // the pages stack in layers of their own; in <body> the sheet lies over the whole window
    afterNextRender(() => {
      document.body.appendChild(host);
      this.focus.set(this.start());
      this.loadPinned();
      forkJoin([this.relations.forBook(this.bookId()), this.entries.list(this.bookId())]).subscribe(([rels, list]) =>
        this.web.set(buildWeb(rels, list)),
      );
    });
    inject(DestroyRef).onDestroy(() => host.remove());
  }

  /** the layout from the book; one still kept in this browser from before is moved into the book */
  private loadPinned(): void {
    const bookId = this.bookId();
    this.pins.forBook(bookId).subscribe({
      next: (list) => {
        const old = list.length ? null : readOldPinned(bookId);
        if (old?.size) {
          this.pinned.set(old);
          // the server leaves out characters deleted since; what comes back is what the book now holds
          this.pins.replace(bookId, this.pinList()).subscribe({
            next: (kept) => {
              localStorage.removeItem(oldKey(bookId));
              this.pinned.set(toMap(kept));
            },
            error: () => this.saveFailed.set(true),
          });
        } else {
          this.pinned.set(toMap(list));
        }
      },
      // without it the web is laid out afresh, as for a new book
      error: () => undefined,
    });
  }

  private savePinned(): void {
    // a failed save is said in place of the hint; silent, the next drag would look saved when it isn't
    this.pins.replace(this.bookId(), this.pinList()).subscribe({
      next: () => this.saveFailed.set(false),
      error: () => this.saveFailed.set(true),
    });
  }

  private pinList(): WebPin[] {
    return [...this.pinned()].map(([entityId, p]) => ({ entityId, x: p.x, y: p.y }));
  }

  protected portrait(p: Person): string {
    return `/api/v1/entities/${p.id}/portrait?v=${encodeURIComponent(p.updatedAt)}`;
  }

  /** one click puts a character in the middle; a double click opens its page */
  protected center(id: string): void {
    if (this.drag?.moved || id === this.focus()) {
      return;
    }
    this.trail.update((t) => [...t, this.focus()]);
    this.moved.set(new Map());
    this.focus.set(id);
    this.resetView();
  }

  protected whole(): void {
    this.trail.update((t) => [...t, this.focus()]);
    this.moved.set(new Map());
    this.focus.set(null);
    this.resetView();
  }

  protected back(): void {
    const t = this.trail();
    if (!t.length) {
      return;
    }
    this.trail.set(t.slice(0, -1));
    this.moved.set(new Map());
    this.focus.set(t[t.length - 1]);
    this.resetView();
  }

  protected open(id: string): void {
    this.closed.emit();
    this.router.navigate(['/unos', id]);
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      this.closed.emit();
    } else if (e.key === 'Backspace' && this.canGoBack()) {
      e.preventDefault();
      this.back();
    }
  }

  protected onWheel(e: WheelEvent, frame: HTMLElement): void {
    e.preventDefault();
    const z = this.zoom();
    const next = Math.min(MAX_ZOOM, Math.max(1, z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    const box = frame.getBoundingClientRect();
    const px = e.clientX - box.left - box.width / 2;
    const py = e.clientY - box.top - box.height / 2;
    const s = this.shift();
    const k = next / z;
    this.zoom.set(next);
    this.shift.set(next === 1 ? { x: 0, y: 0 } : { x: px - (px - s.x) * k, y: py - (py - s.y) * k });
  }

  protected down(e: PointerEvent, id: string | null, board: Element): void {
    const at = id ? this.layout().get(id) : null;
    const p = sheetPoint(e, board, this.view());
    // where on the medallion it was taken, so it does not jump to sit centred under the pointer
    this.drag = { id, x: e.clientX, y: e.clientY, moved: false, dx: at ? at.x - p.x : 0, dy: at ? at.y - p.y : 0 };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    e.stopPropagation();
  }

  protected move(e: PointerEvent, board: Element): void {
    const d = this.drag;
    if (!d) {
      return;
    }
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) {
      return;
    }
    d.moved = true;
    if (d.id === null) {
      if (this.zoom() > 1) {
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        this.shift.update((s) => ({ x: s.x + dx, y: s.y + dy }));
      }
      d.x = e.clientX;
      d.y = e.clientY;
      return;
    }
    // the pointer read in the sheet's own units, through every scale and zoom on the way
    const v = this.view();
    const p = sheetPoint(e, board, v);
    const next = { x: clampTo(p.x + d.dx, v.x + 30, v.x + SHEET.w - 30), y: clampTo(p.y + d.dy, v.y + 30, v.y + SHEET.h - 40) };
    if (this.focus()) {
      this.moved.update((m) => new Map(m).set(d.id!, next));
    } else {
      this.pinned.update((m) => new Map(m).set(d.id!, next));
    }
  }

  protected up(): void {
    if (this.drag?.moved && this.drag.id && !this.focus()) {
      this.savePinned();
    }
    // the click that follows a drag must not put the character in the middle
    setTimeout(() => (this.drag = null));
  }

  private resetView(): void {
    this.zoom.set(1);
    this.shift.set({ x: 0, y: 0 });
    this.hover.set(null);
  }
}

/**
 * A pointer position in the units of the sheet, whatever size the sheet is drawn at: the box on
 * screen already carries the zoom, and the drawing sits centred in it when the window is wider.
 */
function sheetPoint(e: PointerEvent, board: Element, view: Point): Point {
  const box = board.getBoundingClientRect();
  const scale = Math.min(box.width / SHEET.w, box.height / SHEET.h) || 1;
  const left = box.left + (box.width - SHEET.w * scale) / 2;
  const top = box.top + (box.height - SHEET.h * scale) / 2;
  return { x: view.x + (e.clientX - left) / scale, y: view.y + (e.clientY - top) / scale };
}

/** the sheet's window placed so the drawing, names under the medallions included, is in its middle */
function centredView(at: Map<string, Point>): Point {
  if (!at.size) {
    return { x: 0, y: 0 };
  }
  const xs = [...at.values()].map((p) => p.x);
  const ys = [...at.values()].map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) - 50 + Math.max(...ys) + 60) / 2;
  return { x: Math.round(cx - SHEET.w / 2), y: Math.round(cy - SHEET.h / 2) };
}

function clampTo(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** the bend of a line that would pass too close to `middle`; null when a straight line is clear */
function bow(a: Point, b: Point, middle: Point): Point | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  // distance from the middle to the straight line
  const off = ((middle.x - a.x) * dy - (middle.y - a.y) * dx) / len;
  if (Math.abs(off) > 90) {
    return null;
  }
  // push away from the middle, on the side the line already leans to
  const side = off === 0 ? 1 : -Math.sign(off);
  const push = 140 - Math.abs(off);
  return { x: (a.x + b.x) / 2 + (dy / len) * side * push * 2, y: (a.y + b.y) / 2 - (dx / len) * side * push * 2 };
}

function toward(a: Point, b: Point, r: number): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: a.x + (dx / d) * r, y: a.y + (dy / d) * r };
}

/** where the layout was kept before it moved into the book: read once, then handed to the book */
const oldKey = (bookId: string) => `inkipite.web.${bookId}`;

function toMap(list: WebPin[]): Map<string, Point> {
  return new Map(list.map((p) => [p.entityId, { x: p.x, y: p.y }]));
}

function readOldPinned(bookId: string): Map<string, Point> | null {
  try {
    const text = localStorage.getItem(oldKey(bookId));
    return text ? new Map(Object.entries(JSON.parse(text))) : null;
  } catch {
    return null;
  }
}

