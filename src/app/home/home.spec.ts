import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AARE_URL } from '../services/aare.service';
import { CONNECTIONS_URL, SbbConnectionsResponse } from '../services/sbb.service';
import { FORECAST_URL } from '../services/weather.service';
import { Home } from './home';

function connectionsResponse(to: string): SbbConnectionsResponse {
  return {
    connections: [
      {
        from: {
          station: { name: 'Gümligen' },
          departureTimestamp: 1781088960,
          arrivalTimestamp: null,
          delay: null,
          platform: '1',
        },
        to: {
          station: { name: to },
          departureTimestamp: null,
          arrivalTimestamp: 1781090280,
          delay: null,
          platform: '4',
        },
      },
    ],
  };
}

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 10, 12, 55));
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Home);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  // Lets the resources process their flushed responses (they resolve via
  // microtasks) and renders the result.
  async function settle(): Promise<void> {
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  }

  async function flushAllRequests(): Promise<void> {
    TestBed.tick();
    httpMock
      .expectOne((req) => req.url === AARE_URL)
      .flush({ aare: { timestamp: 1781088000, temperature: 16.1, flow: 146 } });
    httpMock
      .expectOne((req) => req.url === FORECAST_URL)
      .flush({
        current: {
          temperature_2m: 14.27,
          relative_humidity_2m: 78,
          pressure_msl: 1019,
          wind_speed_10m: 2.24,
          weather_code: 61,
          is_day: 1,
        },
        daily: {
          temperature_2m_max: [15.64],
          temperature_2m_min: [13.61],
          sunrise: [1781062538],
          sunset: [1781119430],
        },
      });
    httpMock
      .expectOne((req) => req.url === CONNECTIONS_URL && req.params.get('to') === 'Thun')
      .flush(connectionsResponse('Thun'));
    httpMock
      .expectOne((req) => req.url === CONNECTIONS_URL && req.params.get('to') === 'Muri bei Bern')
      .flush(connectionsResponse('Muri bei Bern'));
    await settle();
  }

  async function failAllRequests(): Promise<void> {
    TestBed.tick();
    const requests = httpMock.match(() => true);
    expect(requests).toHaveLength(4);
    requests.forEach((request) =>
      request.flush('failed', { status: 500, statusText: 'Server Error' }),
    );
    await settle();
  }

  function alerts(): Element[] {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.container [role="alert"]'),
    );
  }

  it('renders the title and the initial reload counter', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1.title')?.textContent).toContain('Heischwumm');
    expect(element.querySelector('button.refresh')?.textContent).toContain('5:00');
  });

  it('shows a spinner in every card while loading', () => {
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();

    const spinners = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'app-progress-spinner',
    );
    expect(spinners).toHaveLength(4);
  });

  it('renders all cards once the data has arrived', async () => {
    fixture.detectChanges();
    await flushAllRequests();
    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent ?? '';

    expect(element.querySelectorAll('app-progress-spinner')).toHaveLength(0);
    expect(text).toContain('Thun');
    expect(text).toContain('Muri');
    expect(text).toContain('Gümligen - Thun');
    expect(text).toContain('Gümligen - Muri bei Bern');
    expect(text).toContain('Luft Bern');
    expect(text).toContain('Leichter Regen');
    expect(text).toContain('14.27°C');
    expect(text).toContain('15.64°C');
    expect(text).toContain('13.61°C');
    expect(text).toContain('1019 hPa');
    expect(text).toContain('78%');
    expect(text).toContain('2.24 km/h');
    expect(text).toContain('Wasser Aare');
    expect(text).toContain('16.1°C');
    expect(text).toContain('146 m3/s');
  });

  it('links to Aare.guru and the BAFU as required by the Aare.guru API terms', () => {
    fixture.detectChanges();
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>(
        '.aare .attribution a',
      ),
    );

    const hrefs = links.map((link) => link.href);
    expect(hrefs).toContain('https://aare.guru/');
    expect(hrefs).toContain('https://www.hydrodaten.admin.ch/');
  });

  it('links to the privacy policy and the imprint from the Aare attribution line', () => {
    fixture.detectChanges();
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>(
        '.aare .attribution a',
      ),
    );
    const byLabel = (label: string): HTMLAnchorElement | null =>
      links.find((link) => link.textContent?.trim() === label) ?? null;
    const privacy = byLabel('Datenschutz');
    const imprint = byLabel('Impressum');

    expect(privacy?.getAttribute('href')).toBe(
      'https://screamxy.github.io/apps/heischwumm/privacy/',
    );
    expect(privacy?.getAttribute('target')).toBeNull();
    expect(imprint?.getAttribute('href')).toBe('https://screamxy.github.io/legal/');
    expect(imprint?.getAttribute('target')).toBeNull();
  });

  it('links to Open-Meteo as required by their CC BY 4.0 license', () => {
    fixture.detectChanges();
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>(
        '.weather .attribution a',
      ),
    );

    expect(links.map((link) => link.href)).toEqual(['https://open-meteo.com/']);
  });

  it('counts down towards the next reload with padded seconds', () => {
    fixture.detectChanges();

    vi.advanceTimersByTime(61_000);
    fixture.detectChanges();

    const refresh = (fixture.nativeElement as HTMLElement).querySelector('button.refresh');
    expect(refresh?.textContent).toContain('3:59');
  });

  it('reloads all data and resets the counter when the refresh header is clicked', async () => {
    fixture.detectChanges();
    await flushAllRequests();

    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('button.refresh')?.textContent).toContain('4:50');

    element.querySelector<HTMLElement>('button.refresh')?.click();
    fixture.detectChanges();
    expect(element.querySelector('button.refresh')?.textContent).toContain('5:00');

    await flushAllRequests();
    expect(element.textContent).toContain('Gümligen - Thun');
  });

  it('reloads automatically once the interval has elapsed', async () => {
    fixture.detectChanges();
    await flushAllRequests();

    vi.advanceTimersByTime(301_000);
    fixture.detectChanges();

    await flushAllRequests();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Gümligen - Thun');
  });

  it('reloads on the next tick when the timers were slowed down in the background', async () => {
    fixture.detectChanges();
    await flushAllRequests();

    vi.setSystemTime(Date.now() + 3_600_000);
    vi.advanceTimersByTime(1_000);
    fixture.detectChanges();

    await flushAllRequests();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('5:00');
  });

  it('restarts the countdown when the system clock is set back', async () => {
    fixture.detectChanges();
    await flushAllRequests();

    vi.setSystemTime(Date.now() - 3_600_000);
    vi.advanceTimersByTime(1_000);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('5:00');

    vi.advanceTimersByTime(300_000);
    fixture.detectChanges();
    await flushAllRequests();
  });

  it('waits with the reload while the page is hidden', async () => {
    fixture.detectChanges();
    await flushAllRequests();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);

    vi.advanceTimersByTime(400_000);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('0:00');
    httpMock.verify();

    hidden.mockRestore();
    vi.advanceTimersByTime(1_000);
    fixture.detectChanges();
    await flushAllRequests();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('5:00');
  });

  it('shows an error in every card when the requests fail and recovers on reload', async () => {
    fixture.detectChanges();
    await failAllRequests();
    const element = fixture.nativeElement as HTMLElement;

    expect(alerts()).toHaveLength(4);
    expect(element.textContent).not.toContain('°C');

    element.querySelector<HTMLElement>('button.refresh')?.click();
    await flushAllRequests();
    expect(element.querySelectorAll('[role="alert"]')).toHaveLength(0);
    expect(element.textContent).toContain('16.1°C');
  });

  it('shows a dash for every missing weather and Aare value', async () => {
    fixture.detectChanges();
    TestBed.tick();
    httpMock.match(() => true).forEach((request) => request.flush({}));
    await settle();
    const values = (selector: string): string[] =>
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll(`${selector} .data-values > div`),
      ).map((value) => value.textContent?.trim() ?? '');

    expect(values('.weather')).toEqual(['–', '–', '–°C', '–°C', '–°C', '– hPa', '–%', '– km/h']);
    expect(values('.aare')).toEqual(['–', '–', '–°C', '– m3/s']);
  });

  it('keeps the cards during a reload and only turns the reload icon', async () => {
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.refresh-icon.reloading')).toBeNull();
    await flushAllRequests();

    vi.advanceTimersByTime(300_000);
    TestBed.tick();
    fixture.detectChanges();

    expect(element.querySelectorAll('app-progress-spinner')).toHaveLength(0);
    expect(element.querySelectorAll('app-connection')).toHaveLength(2);
    expect(element.textContent).toContain('14.27°C');
    expect(element.textContent).toContain('16.1°C');
    expect(element.textContent).not.toContain('Alte Daten');
    expect(element.querySelector('.refresh-icon.reloading')).not.toBeNull();

    await flushAllRequests();
    expect(element.querySelector('.refresh-icon.reloading')).toBeNull();
  });

  it('keeps the old data with its time when a reload fails', async () => {
    fixture.detectChanges();
    await flushAllRequests();

    vi.advanceTimersByTime(300_000);
    await failAllRequests();
    const element = fixture.nativeElement as HTMLElement;

    expect(alerts()).toHaveLength(4);
    for (const alert of alerts()) {
      expect(alert.textContent).toContain('Neuladen fehlgeschlagen.');
      expect(alert.textContent).toContain('12:55 Uhr');
      expect(alert.textContent).toContain('10.06.2026');
    }
    expect(element.querySelectorAll('app-connection')).toHaveLength(2);
    expect(element.textContent).toContain('16.1°C');

    vi.advanceTimersByTime(300_000);
    await flushAllRequests();
    expect(alerts()).toHaveLength(0);
  });

  it('does not announce the same problem again on every reload', async () => {
    fixture.detectChanges();
    await flushAllRequests();
    vi.advanceTimersByTime(300_000);
    await failAllRequests();
    const before = alerts();
    const texts = before.map((alert) => alert.textContent);

    vi.advanceTimersByTime(300_000);
    TestBed.tick();
    fixture.detectChanges();
    expect(alerts()).toEqual(before);

    await failAllRequests();
    expect(alerts().every((alert, index) => alert === before[index])).toBe(true);
    expect(alerts().map((alert) => alert.textContent)).toEqual(texts);
  });

  it('keeps the error during a reload when no data ever arrived', async () => {
    fixture.detectChanges();
    await failAllRequests();
    const before = alerts();

    vi.advanceTimersByTime(300_000);
    TestBed.tick();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('app-progress-spinner')).toHaveLength(0);
    expect(alerts()).toHaveLength(4);
    expect(alerts().every((alert, index) => alert === before[index])).toBe(true);
  });

  it('says that the data is old when a reload takes too long', async () => {
    fixture.detectChanges();
    await flushAllRequests();
    const element = fixture.nativeElement as HTMLElement;

    vi.advanceTimersByTime(360_000);
    fixture.detectChanges();
    expect(element.textContent).not.toContain('Alte Daten');

    vi.advanceTimersByTime(1_000);
    fixture.detectChanges();
    expect(element.querySelectorAll('.notice')).toHaveLength(4);
    expect(element.querySelector('.notice')?.textContent).toContain('12:55 Uhr');
    expect(alerts()).toHaveLength(0);

    await flushAllRequests();
    expect(element.querySelectorAll('.notice')).toHaveLength(0);
  });

  it('loads all data again when the user comes back from another page', async () => {
    fixture.detectChanges();
    await flushAllRequests();
    fixture.destroy();
    vi.advanceTimersByTime(3_600_000);

    fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    await flushAllRequests();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('16.1°C');
    expect(text).not.toContain('Alte Daten');
  });

  it('keeps the old Aare and weather data on another page after a failed reload', async () => {
    fixture.detectChanges();
    await flushAllRequests();
    vi.advanceTimersByTime(300_000);
    await failAllRequests();
    fixture.destroy();

    fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    await failAllRequests();
    const element = fixture.nativeElement as HTMLElement;
    for (const [card, value] of [
      ['.aare', '16.1°C'],
      ['.weather', '14.27°C'],
    ] as const) {
      const text = element.querySelector(card)?.textContent;
      expect(text).toContain(value);
      expect(text).toContain('Neuladen fehlgeschlagen.');
      expect(text).toContain('12:55 Uhr');
    }
  });

  it('links to the connection search', () => {
    fixture.detectChanges();
    const link = (fixture.nativeElement as HTMLElement).querySelector('a.search-link');

    expect(link?.getAttribute('href')).toBe('/sbb');
    expect(link?.textContent).toBe('Andere Verbindung suchen');
  });
});
