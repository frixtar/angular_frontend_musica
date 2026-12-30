import { TestBed } from '@angular/core/testing';

import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  let systemDark = false;

  beforeEach(() => {
    systemDark = false;
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: systemDark, addEventListener: vi.fn() })),
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  function create(): ThemeService {
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  }

  it('sin elección guardada sigue la preferencia del sistema', () => {
    systemDark = true;
    const service = create();
    expect(service.theme()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('la elección guardada manda sobre el sistema', () => {
    systemDark = true;
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    expect(create().theme()).toBe('light');
  });

  it('ignora valores guardados no válidos', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'rosa');
    expect(create().theme()).toBe('light');
  });

  it('toggle alterna el tema, lo aplica y lo recuerda', () => {
    const service = create();
    service.toggle();
    TestBed.tick();
    expect(service.theme()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    service.toggle();
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBe('light');
  });
});
