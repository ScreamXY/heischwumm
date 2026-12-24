import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';

import { Clock } from '../clock';
import { LoadError } from '../load-error/load-error';
import { LoadState } from '../load-state';
import { ProgressSpinner } from '../progress-spinner/progress-spinner';
import { RELOAD_INTERVAL_SECONDS } from '../time';

// One more minute, so a normal reload has enough time to finish.
const OLD_AFTER_MS = (RELOAD_INTERVAL_SECONDS + 60) * 1000;

/**
 * Says what is wrong with the data of a card: still missing, failed or old.
 * Shows nothing while the data is current. The texts do not change during a
 * reload, so screen readers announce a problem once and not on every reload.
 */
@Component({
  selector: 'app-load-status',
  imports: [DatePipe, LoadError, ProgressSpinner],
  templateUrl: './load-status.html',
  styleUrl: './load-status.scss',
})
export class LoadStatus {
  private readonly clock = inject(Clock);

  public readonly state = input.required<LoadState<unknown>>();

  /** True when a reload takes too long, or right after the tab was in the background. */
  public readonly isOld = computed(() => {
    const loaded = this.state().loaded;
    return loaded !== null && this.clock.now() - loaded.loadedAt > OLD_AFTER_MS;
  });
}
