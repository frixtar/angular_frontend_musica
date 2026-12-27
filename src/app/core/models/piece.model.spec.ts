import { PIECE_UUID, apiPieceFixture } from '../../../testing/piece-fixtures';
import {
  PieceInput,
  fileExtension,
  formatFileSize,
  isAllowedFileExtension,
  metadataEditText,
  parseMetadataValue,
  parsePieceUuid,
  toApiPieceInput,
  toPiece,
} from './piece.model';

describe('parsePieceUuid', () => {
  it('acepta UUID y los normaliza a minúsculas', () => {
    expect(parsePieceUuid(PIECE_UUID)).toBe(PIECE_UUID);
    expect(parsePieceUuid(PIECE_UUID.toUpperCase())).toBe(PIECE_UUID);
  });

  it.each(['', '7', 'abc', `${PIECE_UUID}x`, '0193f5a2-8c1e-7b3a-9f4d', '../admin'])(
    'rechaza "%s"',
    (value) => {
      expect(parsePieceUuid(value)).toBeNull();
    },
  );
});

describe('toPiece', () => {
  it('adapta el detalle de la API al modelo del cliente', () => {
    const piece = toPiece(apiPieceFixture());

    expect(piece.id).toBe(PIECE_UUID);
    expect(piece.catalogNumber).toBe('H-U 12');
    expect(piece.durationSeconds).toBe(1260);
    expect(piece.genre?.parent?.name).toBe('Música de cámara');
    expect(piece.composers.map((composer) => composer.contributionRole)).toEqual([
      'composer',
      'lyricist',
    ]);
    expect(piece.instruments[0]).toMatchObject({ name: 'Violín', quantity: 1, isSolo: true });
    expect(piece.files[1]).toMatchObject({ id: 32, fileType: 'audio', isPublic: false });
    expect(piece.filesCount).toBe(2);
    expect(piece.abilities).toEqual({
      update: true,
      delete: true,
      uploadFiles: true,
      approve: false,
    });
  });

  it('tolera el formato del listado (sin files, con files_count) y metadata vacía', () => {
    const piece = toPiece(
      apiPieceFixture({ files: undefined, files_count: 4, metadata: [], abilities: null }),
    );
    expect(piece.files).toEqual([]);
    expect(piece.filesCount).toBe(4);
    expect(piece.metadata).toEqual({});
    expect(piece.abilities.update).toBe(false);
  });
});

describe('toApiPieceInput', () => {
  const input: PieceInput = {
    title: '  Sonata  ',
    subtitle: ' ',
    catalogNumber: 'H-U 12',
    compositionYear: 1823,
    musicalKey: '',
    durationSeconds: 1260,
    difficultyLevel: 'advanced',
    status: 'draft',
    genreId: 7,
    composers: [
      { composerId: 12, contributionRole: 'composer' },
      { composerId: 15, contributionRole: '  ' },
    ],
    instruments: [{ instrumentId: 2, quantity: 1, isSolo: true }],
    tagIds: [9, 11],
  };

  it('genera el cuerpo snake_case del contrato y convierte vacíos en null', () => {
    expect(toApiPieceInput(input)).toEqual({
      title: 'Sonata',
      subtitle: null,
      catalog_number: 'H-U 12',
      composition_year: 1823,
      musical_key: null,
      duration_seconds: 1260,
      difficulty_level: 'advanced',
      status: 'draft',
      genre_id: 7,
      composers: [
        { id: 12, contribution_role: 'composer' },
        { id: 15, contribution_role: 'composer' },
      ],
      instruments: [{ id: 2, quantity: 1, is_solo: true }],
      tags: [9, 11],
    });
  });

  it('solo incluye metadata si se indica', () => {
    expect('metadata' in toApiPieceInput(input)).toBe(false);
    expect(toApiPieceInput({ ...input, metadata: { movements: 3 } }).metadata).toEqual({
      movements: 3,
    });
  });
});

describe('metadatos', () => {
  it('interpreta números, booleanos y JSON; el resto queda como texto', () => {
    expect(parseMetadataValue('3')).toBe(3);
    expect(parseMetadataValue('true')).toBe(true);
    expect(parseMetadataValue('{"a":1}')).toEqual({ a: 1 });
    expect(parseMetadataValue('Urtext')).toBe('Urtext');
  });

  it.each(['Urtext', '3', 'true', '"citado"', 3, false, null, { a: [1, 2] }])(
    'conserva %j al editarlo y volver a guardarlo',
    (value) => {
      expect(parseMetadataValue(metadataEditText(value))).toEqual(value);
    },
  );
});

describe('archivos', () => {
  it('comprueba la extensión según el tipo, sin distinguir mayúsculas', () => {
    expect(fileExtension('Sonata.Final.PDF')).toBe('pdf');
    expect(fileExtension('.env')).toBe('');
    expect(isAllowedFileExtension('ensayo.MP3', 'audio')).toBe(true);
    expect(isAllowedFileExtension('ensayo.mp3', 'score')).toBe(false);
    expect(isAllowedFileExtension('partitura.mxl', 'musicxml')).toBe(true);
  });

  it('formatea tamaños', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(482_133)).toBe('471 KB');
    expect(formatFileSize(3_145_728)).toBe('3 MB');
  });
});
