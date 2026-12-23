import { DatePipe, DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

import { Connection } from '../sbb/connection/connection';
import { AareService } from '../services/aare.service';
import { SbbService } from '../services/sbb.service';
import { WeatherService } from '../services/weather.service';
import { LoadError } from '../shared/load-error/load-error';
import { ProgressSpinner } from '../shared/progress-spinner/progress-spinner';

/** Legal pages hosted on the ScreamXY portal; linked from the Aare attribution line. */
const LEGAL_LINKS = {
  privacy: 'https://screamxy.github.io/apps/heischwumm/privacy/',
  imprint: 'https://screamxy.github.io/legal/',
} as const;

const RELOAD_INTERVAL_SECONDS = 300;
const TICK_INTERVAL_MS = 1000;

@Component({
  selector: 'app-home',
  imports: [DatePipe, Connection, LoadError, ProgressSpinner],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly document = inject(DOCUMENT);
  private readonly aareService = inject(AareService);
  private readonly weatherService = inject(WeatherService);
  private readonly sbbService = inject(SbbService);

  public readonly aare = this.aareService.current;
  public readonly weather = this.weatherService.weather;
  public readonly thun = this.sbbService.connections(() => ({ from: 'Gümligen', to: 'Thun' }));
  public readonly muri = this.sbbService.connections(() => ({
    from: 'Gümligen',
    to: 'Muri bei Bern',
  }));

  public readonly legalLinks = LEGAL_LINKS;

  /** Epoch milliseconds. */
  private lastReload = Date.now();
  private readonly secondsElapsed = signal(0);

  public readonly timeCounter = computed(() => {
    const remaining = RELOAD_INTERVAL_SECONDS - this.secondsElapsed();
    const minutes = Math.floor(remaining / 60);
    const seconds = `${remaining % 60}`.padStart(2, '0');
    return `${minutes}:${seconds}`;
  });

  constructor() {
    interval(TICK_INTERVAL_MS)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.tick());
  }

  public reload(): void {
    this.lastReload = Date.now();
    this.secondsElapsed.set(0);
    this.aare.reload();
    this.weather.reload();
    this.thun.reload();
    this.muri.reload();
  }

  // Browsers slow down timers in hidden tabs, so the elapsed time comes from the
  // clock and not from the number of ticks. A hidden tab reloads once it is visible.
  private tick(): void {
    const now = Date.now();
    // Starts again from now if the system clock was set back.
    this.lastReload = Math.min(this.lastReload, now);
    const elapsed = Math.round((now - this.lastReload) / 1000);
    if (elapsed >= RELOAD_INTERVAL_SECONDS && !this.document.hidden) {
      this.reload();
    } else {
      this.secondsElapsed.set(Math.min(elapsed, RELOAD_INTERVAL_SECONDS));
    }
  }
}
