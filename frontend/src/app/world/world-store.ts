import { Injectable, inject, signal } from '@angular/core';
import { ProjectService } from '../projects/project.service';
import { Project } from '../projects/project.model';

/**
 * The one world InkLite holds (the first project), shared by every page,
 * plus whether the book has been opened in this session.
 */
@Injectable({ providedIn: 'root' })
export class WorldStore {
  private readonly projectService = inject(ProjectService);
  private loading = false;

  readonly world = signal<Project | null>(null);
  readonly error = signal<string | null>(null);
  readonly bookOpen = signal(false);

  load(): void {
    if (this.world() || this.loading) {
      return;
    }
    this.loading = true;
    this.projectService.getAll().subscribe({
      next: (projects) => {
        if (projects.length > 0) {
          this.world.set(projects[0]);
          this.loading = false;
        } else {
          this.projectService.create({ name: 'Moj svet', description: '' }).subscribe({
            next: (created) => {
              this.world.set(created);
              this.loading = false;
            },
            error: () => this.fail('Ne mogu da napravim novu knjigu.'),
          });
        }
      },
      error: () => this.fail('Knjiga ne može da se otvori. Da li backend radi?'),
    });
  }

  private fail(message: string): void {
    this.error.set(message);
    this.loading = false;
  }
}
