import { test } from 'node:test';
import assert from 'node:assert/strict';
import { humanize, isBrandQuery, langOf, pageName, pathOf, sectionOf } from '../lib/names.mjs';

test('pathOf merges hosts and decodes', () => {
  assert.equal(pathOf('https://www.example.com/a/b'), '/a/b');
  assert.equal(pathOf('https://example.com/'), '/');
  assert.equal(pathOf('https://example.com/caf%C3%A9'), '/café');
  assert.equal(pathOf('/already/a/path'), '/already/a/path');
});

test('langOf and sectionOf read the first folders', () => {
  assert.equal(langOf('/es/blog/x'), 'es');
  assert.equal(langOf('/pt-br/x'), 'pt');
  assert.equal(langOf('/blog/x'), null);
  assert.equal(langOf('/ru/x'), null); // not in the list of languages we name
  assert.equal(sectionOf('/es/blog/x'), 'blog');
  assert.equal(sectionOf('/blog/x'), 'blog');
  assert.equal(sectionOf('/pricing'), '');
});

test('humanize makes slugs readable, drops trailing ids, cuts long names at a word', () => {
  assert.equal(humanize('epub-translation'), 'EPUB translation');
  assert.equal(humanize('executive-officer-sustainability-qx87'), 'Executive officer…');
  assert.equal(humanize('best-mcp-rag'), 'Best MCP RAG');
  assert.equal(humanize('guide.html'), 'Guide');
  assert.ok(humanize('a-very-long-slug-that-goes-on-and-on-forever').length <= 27);
});

test('pageName names homepages, languages, and id-only paths', () => {
  assert.equal(pageName('/').name, 'Your homepage');
  assert.equal(pageName('/fr').name, 'Homepage,\nin French');
  assert.equal(pageName('/es/file-formats/epub-translation').name, 'EPUB translation,\nin Spanish');
  assert.equal(pageName('/p/123').name, '/p/123');
  assert.equal(pageName('/r/some-thing').name, 'Some thing');
});

test('isBrandQuery recognises the site name in any order, not generic searches', () => {
  assert.equal(isBrandQuery('lane paper', 'paper-lane.com'), true);
  assert.equal(isBrandQuery('paper lane', 'paper-lane.com'), true);
  assert.equal(isBrandQuery('snap io', 'snapio.app'), true);
  assert.equal(isBrandQuery('blue fox.com', 'blue-fox.com'), true);
  assert.equal(isBrandQuery('paper planner', 'paper-lane.com'), false);
  assert.equal(isBrandQuery('lane', 'paper-lane.com'), false);
});

test('country-like folders are not languages unless they carry a region', () => {
  assert.equal(langOf('/ca/store/x'), null);
  assert.equal(sectionOf('/ca/store/x'), 'ca');
  assert.equal(langOf('/ca-es/x'), 'ca');
  assert.equal(langOf('/uk/shop'), null);
  assert.equal(langOf('/uk-ua/x'), 'uk');
});

test('a repeated word is not the site name', () => {
  assert.equal(isBrandQuery('paper paper', 'paper-lane.com'), false);
});

test('mixed-case record ids are skipped, CamelCase names are kept', () => {
  assert.equal(pageName('/blog-article/dreaming-about-selling-your-house/r/recFuRMoWVJvYxCVE').name, 'Dreaming about selling…');
  assert.equal(pageName('/watch/dQw4w9WgXcQ').name, 'Watch');
  assert.equal(pageName('/guides/HowToMakeBread').name, 'HowToMakeBread');
  assert.equal(pageName('/learn/JavaScriptTips').name, 'JavaScriptTips');
});
