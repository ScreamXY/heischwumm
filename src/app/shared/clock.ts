import { Service } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';

const TICK_INTERVAL_MS = 1000;

/** The current time, for everything that gets old while the page stays open. */
@Service()
export class Clock {
  /** Epoch milliseconds, updated every second. */
  public readonly now = toSignal(interval(TICK_INTERVAL_MS).pipe(map(() => Date.now())), {
    initialValue: Date.now(),
  });
}
