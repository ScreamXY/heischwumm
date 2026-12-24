import { DatePipe, DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { interval } from 'rxjs';

import { Connection } from '../sbb/connection/connection';
import { AareService } from '../services/aare.service';
import { SbbService } from '../services/sbb.service';
import { WeatherService } from '../services/weather.service';
import { keepLastLoaded } from '../shared/load-state';
import { LoadStatus } from '../shared/load-status/load-status';
import { RELOAD_INTERVAL_SECONDS } from '../shared/time';

/** Legal pages hosted on the ScreamXY portal; linked from the Aare attribution line. */
const LEGAL_LINKS = {
  privacy: 'https://screamxy.github.io/apps/heischwumm/privacy/',
  imprint: 'https://screamxy.github.io/legal/',
} as const;

const TICK_INTERVAL_MS = 1000;

@Component({
  selector: 'app-home',
  imports: [DatePipe, Connection, LoadStatus, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly document = inject(DOCUMENT);
  private readonly aareService = inject(AareService);
  private readonly weatherService = inject(WeatherService);
  private readonly sbbService = inject(SbbService);

  private readonly thunResource = this.sbbService.connections(() => ({
    from: 'Gümligen',
    to: 'Thun',
  }));
  private readonly muriResource = this.sbbService.connections(() => ({
    from: 'Gümligen',
    to: 'Muri bei Bern',
  }));
  private readonly resources = [
    this.aareService.current,
    this.weatherService.weather,
    this.thunResource,
    this.muriResource,
  ];

  public readonly aare = this.aareService.state;
  public readonly weather = this.weatherService.state;
  public readonly thun = keepLastLoaded(this.thunResource);
  public readonly muri = keepLastLoaded(this.muriResource);
  public readonly isReloading = computed(() =>
    this.resources.some((resource) => resource.status() === 'reloading'),
  );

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
    // The services keep the Aare and weather data while another page is open. It can
    // be old when the user comes back. Does nothing during the first load.
    this.reload();
    interval(TICK_INTERVAL_MS)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.tick());
  }

  public reload(): void {
    this.lastReload = Date.now();
    this.secondsElapsed.set(0);
    this.resources.forEach((resource) => resource.reload());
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
