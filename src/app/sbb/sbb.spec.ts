import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { CONNECTIONS_URL } from '../services/sbb.service';
import { Sbb } from './sbb';

describe('Sbb', () => {
  let fixture: ComponentFixture<Sbb>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [Sbb],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Sbb);
  });

  afterEach(() => {
    vi.useRealTimers();
    httpMock.verify();
  });

  function findInput(label: string): HTMLInputElement | null {
    const labels = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('label'));
    const match = labels.find((element) => element.textContent?.trim() === label);
    return match?.querySelector('input') ?? null;
  }

  function type(label: string, value: string): void {
    const input = findInput(label);
    if (!input) {
      throw new Error(`No input with label ${label}`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('renders the two search inputs and no result initially', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(findInput('Von')).not.toBeNull();
    expect(findInput('Nach')).not.toBeNull();
    expect(element.querySelector('h2')).toBeNull();
    expect(element.querySelector('app-progress-spinner')).toBeNull();

    TestBed.tick();
    httpMock.expectNone((req) => req.url === CONNECTIONS_URL);
  });

  it('links back to the dashboard', () => {
    fixture.detectChanges();
    const link = (fixture.nativeElement as HTMLElement).querySelector('a.back');

    expect(link?.getAttribute('href')).toBe('/');
    expect(link?.textContent).toBe('Zurück zur Übersicht');
  });

  it('searches connections after the debounce time and shows the result', async () => {
    fixture.detectChanges();
    type('Von', 'Bern');
    type('Nach', 'Thun');
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('h2')?.textContent).toContain(
      'Bern - Thun',
    );

    TestBed.tick();
    httpMock.expectNone((req) => req.url === CONNECTIONS_URL);

    vi.advanceTimersByTime(500);
    TestBed.tick();

    const request = httpMock.expectOne((req) => req.url === CONNECTIONS_URL);
    expect(request.request.params.get('from')).toBe('Bern');
    expect(request.request.params.get('to')).toBe('Thun');

    request.flush({
      connections: [
        {
          from: {
            station: { name: 'Bern' },
            departureTimestamp: 1781088960,
            arrivalTimestamp: null,
            delay: null,
            platform: '7',
          },
          to: {
            station: { name: 'Thun' },
            departureTimestamp: null,
            arrivalTimestamp: 1781090280,
            delay: null,
            platform: '4',
          },
        },
      ],
    });
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Bern - Thun');
    expect(text).toContain('Abfahrt');
  });

  it('does not search while one of the inputs is empty', () => {
    fixture.detectChanges();
    type('Von', 'Bern');
    fixture.detectChanges();

    vi.advanceTimersByTime(500);
    TestBed.tick();

    httpMock.expectNone((req) => req.url === CONNECTIONS_URL);
    expect((fixture.nativeElement as HTMLElement).querySelector('h2')).toBeNull();
  });

  it('shows an error when the search fails', async () => {
    fixture.detectChanges();
    type('Von', 'Bern');
    type('Nach', 'Thun');
    fixture.detectChanges();
    vi.advanceTimersByTime(500);
    TestBed.tick();

    httpMock
      .expectOne((req) => req.url === CONNECTIONS_URL)
      .flush('failed', { status: 500, statusText: 'Server Error' });
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();

    const alert = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Die Daten konnten nicht geladen werden.');
  });
});
