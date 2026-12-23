import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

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
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideHttpClient(), provideHttpClientTesting()],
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
    TestBed.tick();
    httpMock
      .match(() => true)
      .forEach((request) => request.flush('failed', { status: 500, statusText: 'Server Error' }));
    await settle();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('.container [role="alert"]')).toHaveLength(4);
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
});
