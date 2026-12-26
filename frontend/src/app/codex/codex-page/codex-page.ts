import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProjectService } from '../../projects/project.service';
import { Project } from '../../projects/project.model';
import { IlluminatedInitial } from '../../shared/illuminated-initial/illuminated-initial';
import { BookCover } from '../book-cover/book-cover';

interface Section {
  title: string;
  count: string;
}

/**
 * The book itself. It starts closed (the cover, with your own image if you add one);
 * clicking it opens the first spread: title and introduction on the left, map on the right.
 * InkLite holds one world, stored as the first project.
 */
@Component({
  selector: 'app-codex-page',
  imports: [ReactiveFormsModule, IlluminatedInitial, BookCover],
  templateUrl: './codex-page.html',
  styleUrl: './codex-page.css',
})
export class CodexPage implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly fb = inject(FormBuilder);

  readonly world = signal<Project | null>(null);
  /** the closed book is on screen (also during the opening animation) */
  readonly showCover = signal(true);
  /** the open pages are on screen (they appear under the cover as it opens) */
  readonly showSpread = signal(false);
  readonly editing = signal(false);
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly error = signal<string | null>(null);

  readonly coverUrl = computed(() => {
    const world = this.world();
    return world ? this.projectService.coverUrl(world) : null;
  });

  /** the introduction split into paragraphs on empty lines */
  readonly paragraphs = computed(() =>
    (this.world()?.description ?? '')
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0),
  );

  readonly firstLetter = computed(() => this.paragraphs()[0]?.charAt(0) ?? '');
  readonly firstRest = computed(() => this.paragraphs()[0]?.slice(1) ?? '');
  readonly otherParagraphs = computed(() => this.paragraphs().slice(1));

  /** counts become real once entities exist */
  readonly sections: Section[] = [
    { title: 'Likovi', count: '—' },
    { title: 'Narodi i vrste', count: '—' },
    { title: 'Mesta', count: '—' },
    { title: 'Redovi i kraljevstva', count: '—' },
    { title: 'Predanja i predmeti', count: '—' },
    { title: 'Veze među njima', count: '—' },
  ];

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', Validators.maxLength(2000)],
  });

  ngOnInit(): void {
    this.projectService.getAll().subscribe({
      next: (projects) => {
        if (projects.length > 0) {
          this.world.set(projects[0]);
        } else {
          this.createWorld();
        }
      },
      error: () => this.error.set('Knjiga ne može da se otvori. Da li backend radi?'),
    });
  }

  close(): void {
    this.editing.set(false);
    this.showSpread.set(false);
    this.showCover.set(true);
  }

  uploadCover(file: File): void {
    const world = this.world();
    if (!world) {
      return;
    }
    this.uploading.set(true);
    this.projectService.uploadCover(world.id, file).subscribe({
      next: (updated) => {
        this.world.set(updated);
        this.uploading.set(false);
        this.error.set(null);
      },
      error: () => {
        this.error.set('Korice nisu sačuvane. Dozvoljeni su JPG, PNG, WEBP i GIF do 20 MB.');
        this.uploading.set(false);
      },
    });
  }

  removeCover(): void {
    const world = this.world();
    if (!world || !confirm('Ukloniti sliku sa korica?')) {
      return;
    }
    this.projectService.deleteCover(world.id).subscribe({
      next: (updated) => this.world.set(updated),
      error: () => this.error.set('Slika nije uklonjena.'),
    });
  }

  startEditing(): void {
    const world = this.world();
    if (!world) {
      return;
    }
    this.form.setValue({ name: world.name, description: world.description ?? '' });
    this.editing.set(true);
  }

  cancel(): void {
    this.editing.set(false);
  }

  save(): void {
    const world = this.world();
    if (!world) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.projectService.update(world.id, this.form.getRawValue()).subscribe({
      next: (updated) => {
        this.world.set(updated);
        this.editing.set(false);
        this.saving.set(false);
        this.error.set(null);
      },
      error: () => {
        this.error.set('Čuvanje nije uspelo.');
        this.saving.set(false);
      },
    });
  }

  private createWorld(): void {
    this.projectService.create({ name: 'Moj svet', description: '' }).subscribe({
      next: (created) => this.world.set(created),
      error: () => this.error.set('Ne mogu da napravim novu knjigu.'),
    });
  }
}
