import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SEED_SLUGS = [
  'audifonos-inalambricos',
  'reloj-inteligente',
  'camara-instantanea',
  'parlante-bluetooth',
  'teclado-mecanico',
  'mochila-urbana',
  'lampara-de-escritorio',
  'termo-de-acero',
  'gafas-de-sol',
  'cuaderno-de-cuero',
  'cargador-portatil',
  'mouse-inalambrico',
  'botella-deportiva',
  'audifonos-de-diadema',
  'base-para-portatil',
  'prensa-francesa',
  'billetera-de-cuero',
  'set-de-boligrafos',
  'tableta-de-dibujo',
  'organizador-de-escritorio',
];

const DIR = join(__dirname, '..', 'public', 'images', 'products');
const MAX_BYTES = 200 * 1024;

const FILES = SEED_SLUGS.flatMap((slug) => [`${slug}.webp`, `${slug}@2x.webp`]);

function isWebp(buffer: Buffer): boolean {
  return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
}

describe('product images', () => {
  it('has the 1x and 2x file for each of the 20 seed products', () => {
    expect(SEED_SLUGS).toHaveLength(20);
    const present = readdirSync(DIR).filter((name) => name.endsWith('.webp'));
    expect(present.sort()).toEqual([...FILES].sort());
  });

  it.each(FILES)('%s is a WebP under 200 KB', (file) => {
    const path = join(DIR, file);
    expect(statSync(path).size).toBeLessThan(MAX_BYTES);
    expect(isWebp(readFileSync(path))).toBe(true);
  });
});
