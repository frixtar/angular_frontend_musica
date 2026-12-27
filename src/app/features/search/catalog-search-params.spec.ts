import { convertToParamMap } from '@angular/router';
import { EMPTY_PIECE_FILTERS } from '../../core/models/piece.model';
import { activeFilterCount, stateFromParams, stateToParams } from './catalog-search-params';

const MAX_YEAR = 2026;

describe('stateFromParams', () => {
  it('lee todos los criterios de la URL', () => {
    const state = stateFromParams(
      convertToParamMap({
        q: '  sonata re menor ',
        status: 'published',
        genre_id: '7',
        composer_id: '12',
        instrument_id: '2',
        tag_id: '9',
        difficulty_level: 'advanced',
        musical_key: 'D minor',
        year_from: '1800',
        year_to: '1850',
        file_type: 'audio',
        page: '3',
      }),
      MAX_YEAR,
    );

    expect(state).toEqual({
      filters: {
        q: 'sonata re menor',
        status: 'published',
        genreId: 7,
        composerId: 12,
        instrumentId: 2,
        tagId: 9,
        difficultyLevel: 'advanced',
        musicalKey: 'D minor',
        yearFrom: 1800,
        yearTo: 1850,
        fileType: 'audio',
      },
      page: 3,
    });
  });

  it('descarta valores manipulados o fuera de rango', () => {
    const state = stateFromParams(
      convertToParamMap({
        q: 'x'.repeat(201),
        status: 'deleted',
        genre_id: '-1',
        composer_id: '1.5',
        instrument_id: 'abc',
        tag_id: '0',
        year_from: '3000',
        year_to: '0',
        file_type: 'exe',
        page: '0',
      }),
      MAX_YEAR,
    );

    expect(state).toEqual({ filters: EMPTY_PIECE_FILTERS, page: 1 });
  });

  it('ignora year_to si es anterior a year_from (la API respondería 422)', () => {
    const { filters } = stateFromParams(
      convertToParamMap({ year_from: '1850', year_to: '1800' }),
      MAX_YEAR,
    );
    expect(filters.yearFrom).toBe(1850);
    expect(filters.yearTo).toBeNull();
  });
});

describe('stateToParams', () => {
  it('quita de la URL los criterios vacíos y la página 1', () => {
    expect(stateToParams({ filters: EMPTY_PIECE_FILTERS, page: 1 })).toEqual({
      q: null,
      status: null,
      genre_id: null,
      composer_id: null,
      instrument_id: null,
      tag_id: null,
      difficulty_level: null,
      musical_key: null,
      year_from: null,
      year_to: null,
      file_type: null,
      page: null,
    });
  });

  it('es la inversa de stateFromParams', () => {
    const original = {
      filters: {
        ...EMPTY_PIECE_FILTERS,
        q: 'réquiem',
        composerId: 12,
        musicalKey: 'D minor',
        yearFrom: 1780,
        fileType: 'score' as const,
      },
      page: 2,
    };
    const params = Object.fromEntries(
      Object.entries(stateToParams(original))
        .filter(([, value]) => value !== null)
        .map(([key, value]) => [key, String(value)]),
    );
    expect(stateFromParams(convertToParamMap(params), MAX_YEAR)).toEqual(original);
  });
});

describe('activeFilterCount', () => {
  it('cuenta los filtros del panel, no el texto libre', () => {
    expect(activeFilterCount({ ...EMPTY_PIECE_FILTERS, q: 'sonata' })).toBe(0);
    expect(
      activeFilterCount({ ...EMPTY_PIECE_FILTERS, genreId: 7, yearFrom: 1800, fileType: 'midi' }),
    ).toBe(3);
  });
});
