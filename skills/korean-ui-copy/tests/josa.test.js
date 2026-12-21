// Run: node --test skills/korean-ui-copy/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { josa, pick, format, finalSound } from '../scripts/josa.js';

test('Hangul final consonant', () => {
  assert.equal(josa('삽', '을/를'), '삽을');
  assert.equal(josa('호미', '을/를'), '호미를');
  assert.equal(josa('삽', '이/가'), '삽이');
  assert.equal(josa('호미', '이/가'), '호미가');
  assert.equal(josa('검', '은/는'), '검은');
  assert.equal(josa('방패', '은/는'), '방패는');
  assert.equal(josa('사과', '와/과'), '사과와');
  assert.equal(josa('당근', '와/과'), '당근과');
});

test('(으)로 with the ㄹ rule', () => {
  assert.equal(josa('물', '(으)로'), '물로');
  assert.equal(josa('마을', '으로/로'), '마을로');
  assert.equal(josa('집', '으로'), '집으로');
  assert.equal(josa('바다', '로'), '바다로');
  assert.equal(josa('칼', '으로써'), '칼로써');
});

test('any spelling of the pair works', () => {
  for (const p of ['을/를', '를/을', '을(를)', '를(을)', '을', '를']) assert.equal(pick('삽', p), '을');
  assert.equal(pick('나무', '이(가)'), '가');
  assert.equal(pick('친구', '아/야'), '야');
  assert.equal(pick('민준', '아/야'), '아');
  assert.equal(pick('보상', '(이)에요'), '이에요');
  assert.equal(pick('보너스', '(이)에요'), '예요');
});

test('numbers are read in Sino-Korean', () => {
  assert.equal(josa('1', '이/가'), '1이'); // 일
  assert.equal(josa('2', '이/가'), '2가'); // 이
  assert.equal(josa('3', '을/를'), '3을'); // 삼
  assert.equal(josa('7', '(으)로'), '7로'); // 칠 (ㄹ)
  assert.equal(josa('6', '(으)로'), '6으로'); // 육
  assert.equal(josa('10', '을/를'), '10을'); // 십
  assert.equal(josa('100', '을/를'), '100을'); // 백
  assert.equal(josa('1,000', '이/가'), '1,000이'); // 천
  assert.equal(josa('20000', '은/는'), '20000은'); // 만
  assert.equal(josa('1000000000000', '이/가'), '1000000000000가'); // 조
  assert.equal(josa('0', '이/가'), '0이'); // 영
  assert.equal(josa('1.5', '이/가'), '1.5가'); // 오
  assert.equal(josa('레벨 9', '이/가'), '레벨 9가'); // 구
});

test('Latin letters and words', () => {
  assert.equal(josa('HP', '이/가'), 'HP가'); // 피
  assert.equal(josa('NPC', '을/를'), 'NPC를'); // 씨
  assert.equal(josa('URL', '(으)로'), 'URL로'); // 엘 (ㄹ)
  assert.equal(josa('RAM', '이/가'), 'RAM이'); // 엠
  assert.equal(josa('item', '을/를'), 'item을');
  assert.equal(josa('game', '을/를'), 'game을');
  assert.equal(josa('skill', '(으)로'), 'skill로');
  assert.equal(josa('score', '이/가'), 'score가');
  assert.equal(josa('Rock', '이/가'), 'Rock이');
});

test('trailing notes and punctuation are skipped', () => {
  assert.equal(josa('삽(도구)', '을/를'), '삽(도구)을');
  assert.equal(josa('「호미」', '이/가'), '「호미」가');
  assert.equal(finalSound('물!'), 'ㄹ');
});

test('undecidable words keep the combined form', () => {
  assert.equal(pick('★', '을/를'), '을(를)');
  assert.equal(pick('', '이/가'), '이(가)');
  assert.equal(pick('☆', '(으)로'), '(으)로');
});

test('sound override', () => {
  assert.equal(pick('Steam', '이/가', ''), '가'); // force vowel
});

test('format fills placeholders and fixes markers', () => {
  assert.equal(format('{item}을(를) 얻었습니다.', { item: '사과' }), '사과를 얻었습니다.');
  assert.equal(format('{item}을(를) 얻었습니다.', { item: '삽' }), '삽을 얻었습니다.');
  assert.equal(format('{a}와(과) {b}이(가) 합쳐집니다.', { a: '물', b: '불' }), '물과 불이 합쳐집니다.');
  assert.equal(format('{place}(으)로 이동합니다.', { place: '마을' }), '마을로 이동합니다.');
  assert.equal(format('{n}개 남았습니다.', { n: 3 }), '3개 남았습니다.');
  assert.throws(() => format('{x}을(를)', {}), /Missing value/);
});

test('unknown pair throws', () => {
  assert.throws(() => pick('삽', '에게'), /Unknown josa pair/);
});
