import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';

import { SbbConnection, SbbConnectionsResponse } from '../../services/sbb.service';
import { Clock } from '../../shared/clock';
import { epochSecondsToMilliseconds } from '../../shared/time';

const MILLISECONDS_PER_MINUTE = 60_000;

interface ConnectionView {
  fromStation: string | null;
  toStation: string | null;
  /** Epoch milliseconds. */
  departure: number | null;
  departureDelay: string;
  /** Departure with the delay, epoch milliseconds. */
  expectedDeparture: number | null;
  departurePlatform: string | null;
  /** Epoch milliseconds. */
  arrival: number | null;
  arrivalDelay: string;
  arrivalPlatform: string | null;
}

@Component({
  selector: 'app-connection',
  imports: [DatePipe],
  templateUrl: './connection.html',
  styleUrl: './connection.scss',
})
export class Connection {
  private readonly clock = inject(Clock);

  public readonly connectionData = input.required<SbbConnectionsResponse>();

  public readonly connections = computed<ConnectionView[]>(() =>
    (this.connectionData().connections ?? []).map(toConnectionView),
  );

  public hasDeparted(connection: ConnectionView): boolean {
    return (
      connection.expectedDeparture !== null && connection.expectedDeparture <= this.clock.now()
    );
  }
}

function toConnectionView(connection: SbbConnection): ConnectionView {
  const departure = epochSecondsToMilliseconds(connection.from.departureTimestamp);
  return {
    fromStation: connection.from.station.name,
    toStation: connection.to.station.name,
    departure,
    departureDelay: delayString(connection.from.delay),
    expectedDeparture:
      departure === null
        ? null
        : departure + (connection.from.delay ?? 0) * MILLISECONDS_PER_MINUTE,
    departurePlatform: connection.from.platform,
    arrival: epochSecondsToMilliseconds(connection.to.arrivalTimestamp),
    arrivalDelay: delayString(connection.to.delay),
    arrivalPlatform: connection.to.platform,
  };
}

function delayString(delay: number | null): string {
  return delay ? `(+${delay})` : '';
}
