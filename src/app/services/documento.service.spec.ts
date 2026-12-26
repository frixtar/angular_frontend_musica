import { TestBed } from '@angular/core/testing';
import { DocumentoService } from './documento.service';

describe('DocumentoService', () => {
  let service: DocumentoService;
  const sinFiltros = { texto: '', tipo: '' as const, anioDesde: null, anioHasta: null };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(DocumentoService);
  });

  it('busca por texto ignorando mayúsculas y acentos', () => {
    const resultados = service.buscar({ ...sinFiltros, texto: 'musica' });
    expect(resultados.map((d) => d.titulo)).toEqual(['El ruido eterno']);
  });

  it('filtra por tipo y rango de años', () => {
    expect(service.buscar({ ...sinFiltros, tipo: 'Grabación' }).length).toBe(1);
    expect(service.buscar({ ...sinFiltros, anioDesde: 1900, anioHasta: 2000 }).length).toBe(1);
  });

  it('agrega y elimina documentos', () => {
    const doc = service.agregar({
      titulo: 'Réquiem',
      autor: 'W. A. Mozart',
      tipo: 'Partitura',
      anio: 1791,
      genero: 'Clásico',
      descripcion: '',
    });
    expect(service.total()).toBe(4);
    expect(service.buscar({ ...sinFiltros, texto: 'requiem' })[0].id).toBe(doc.id);

    service.eliminar(doc.id);
    expect(service.total()).toBe(3);
  });

  describe('carga desde localStorage', () => {
    const valido = {
      id: 'a',
      titulo: 'Bolero',
      autor: 'Maurice Ravel',
      tipo: 'Partitura',
      anio: 1928,
      genero: 'Clásico',
      descripcion: '',
      fechaRegistro: '2026-02-01T00:00:00.000Z',
    };

    function crearConGuardado(guardado: string): DocumentoService {
      localStorage.setItem('biblioteca.documentos', guardado);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      return TestBed.inject(DocumentoService);
    }

    it('carga los documentos guardados válidos', () => {
      const s = crearConGuardado(JSON.stringify([valido]));
      expect(s.documentos()).toEqual([valido]);
    });

    it('conserva una biblioteca vacía guardada', () => {
      expect(crearConGuardado('[]').total()).toBe(0);
    });

    it.each(['{no es json', '{"a":1}', 'null', '42', '"texto"'])(
      'usa los documentos iniciales si el contenido no es un array (%s)',
      (guardado) => {
        const s = crearConGuardado(guardado);
        expect(s.total()).toBe(3);
        expect(() => s.buscar({ ...sinFiltros, texto: 'x' })).not.toThrow();
      },
    );

    it('descarta elementos inválidos y conserva los válidos', () => {
      const s = crearConGuardado(
        JSON.stringify([
          valido,
          null,
          'texto',
          { ...valido, id: 'b', titulo: undefined },
          { ...valido, id: 'c', tipo: 'Vinilo' },
          { ...valido, id: 'd', anio: '1928' },
          { ...valido, id: 'e', fechaRegistro: 'ayer' },
          { ...valido, id: '' },
        ]),
      );
      expect(s.documentos().map((d) => d.id)).toEqual(['a']);
      expect(() => s.buscar({ ...sinFiltros, texto: 'ravel' })).not.toThrow();
    });

    it('descarta id repetidos y propiedades desconocidas', () => {
      const s = crearConGuardado(
        JSON.stringify([
          { ...valido, extra: '<script>' },
          { ...valido, titulo: 'Duplicado' },
        ]),
      );
      expect(s.documentos()).toEqual([valido]);
    });
  });
});
