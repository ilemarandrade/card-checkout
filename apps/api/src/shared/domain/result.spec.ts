import { andThen, andThenAsync, combine, err, map, mapErr, match, ok } from './result';

describe('Result', () => {
  it('andThen no llama a fn con err', () => {
    const fn = jest.fn();
    expect(andThen(err('e'), fn)).toEqual(err('e'));
    expect(fn).not.toHaveBeenCalled();
  });

  it('andThen encadena ok', () => {
    expect(andThen(ok(1), (v) => ok(v + 1))).toEqual(ok(2));
  });

  it('andThenAsync encadena ok y respeta err', async () => {
    expect(await andThenAsync(Promise.resolve(ok(1)), (v) => ok(v + 1))).toEqual(ok(2));
    expect(await andThenAsync(ok(1), (v) => Promise.resolve(ok(v + 1)))).toEqual(ok(2));
    const fn = jest.fn();
    expect(await andThenAsync(Promise.resolve(err('e')), fn)).toEqual(err('e'));
    expect(fn).not.toHaveBeenCalled();
  });

  it('map y mapErr cubren las dos ramas', () => {
    expect(map(ok(1), (v) => v * 2)).toEqual(ok(2));
    expect(map(err('e'), (v: number) => v * 2)).toEqual(err('e'));
    expect(mapErr(err('e'), (e) => `${e}!`)).toEqual(err('e!'));
    expect(mapErr(ok(1), (e: string) => `${e}!`)).toEqual(ok(1));
  });

  it('match cubre las dos ramas', () => {
    const h = { ok: (v: number) => `ok ${v}`, err: (e: string) => `err ${e}` };
    expect(match(ok(1), h)).toBe('ok 1');
    expect(match(err('x'), h)).toBe('err x');
  });

  it('combine: primer err gana', () => {
    expect(combine([ok(1), err('x'), err('y')])).toEqual(err('x'));
    expect(combine([ok(1), ok(2)])).toEqual(ok([1, 2]));
    expect(combine([])).toEqual(ok([]));
  });
});
