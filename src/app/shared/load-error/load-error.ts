import { Component } from '@angular/core';

/** Shown in place of the data when a request failed. */
@Component({
  selector: 'app-load-error',
  template: 'Die Daten konnten nicht geladen werden.',
  styles: ':host { display: block; margin-top: 8px; }',
  host: { role: 'alert' },
})
export class LoadError {}
