import { parsePieceId } from './piece.model';

describe('parsePieceId', () => {
  it('acepta enteros positivos', () => {
    expect(parsePieceId('1')).toBe(1);
    expect(parsePieceId('42')).toBe(42);
  });

  it.each(['0', '-1', '1.5', 'abc', '', '01', '1e3', '99999999999999999999'])(
    'rechaza "%s"',
    (value) => {
      expect(parsePieceId(value)).toBeNull();
    },
  );
});
