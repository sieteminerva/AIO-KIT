import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SvgProcessor } from '../src/modules/SvgProcessor.js';

test('SvgProcessor emits the optimized svg and links it from css', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'aio-kit-svg-'));
  const filePath = join(dir, 'sample-icon.svg');
  const iconDir = join(dir, 'icon');

  try {
    await writeFile(filePath, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4h16v16H4z" fill="#000"/></svg>', 'utf8');

    const processor = new SvgProcessor();
    const rule = await processor.collectFile(filePath, {
      outputDir: iconDir,
      href: 'icon',
      cssStyle: 'color: currentColor;',
    });

    const svg = await readFile(join(iconDir, 'sample-icon.svg'), 'utf8');

    assert.match(svg, /<svg/);
    assert.match(svg, /currentColor/);
    assert.match(rule, /i\.icon\.sample\.icon/);
    assert.match(rule, /mask-image: url\('icon\/sample-icon\.svg'\)/);
    assert.doesNotMatch(rule, /data:image/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('SvgProcessor still inlines a data URI by default', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'aio-kit-svg-'));
  const filePath = join(dir, 'inline-icon.svg');

  try {
    await writeFile(filePath, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4h16v16H4z" fill="#000"/></svg>', 'utf8');

    const rule = await new SvgProcessor().collect(filePath);

    assert.match(rule, /mask-image: url\('data:image\/svg\+xml/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

