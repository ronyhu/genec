import { expect, test } from 'vitest';
import { canUseQuick, getPace, isLimited } from './jobs';

const now = new Date('2026-12-17T15:00:00Z');
const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);
const pace = (status: 'queued' | 'running', tries: number, seconds: number) => getPace({ status, tries, updatedAt: ago(seconds) }, now);

test('the first try is normal, and late when nobody takes it', () => {
  expect(pace('queued', 0, 1)).toBe('normal');
  expect(pace('queued', 0, 60)).toBe('late');
  expect(pace('running', 1, 240)).toBe('normal'); // the better model can take minutes
});

test('after a failed try it stays slow: between tries, during them and when one is late', () => {
  expect(pace('queued', 1, 0)).toBe('slow');
  expect(pace('running', 2, 0)).toBe('slow');
  expect(pace('queued', 5, 290)).toBe('slow'); // waits 5 minutes
  expect(pace('queued', 5, 400)).toBe('slow');
});

test('it is paused only when nobody worked on it for longer than any stage takes', () => {
  expect(pace('queued', 5, 14 * 60)).toBe('slow'); // the wait itself doesn't count
  expect(pace('queued', 5, 16 * 60)).toBe('paused');
  expect(pace('queued', 0, 11 * 60)).toBe('paused');
  expect(pace('running', 1, 11 * 60)).toBe('paused');
});

test('the daily limit ends at the reset', () => {
  expect(isLimited({ problem: 'daily_limit', updatedAt: ago(60) }, now)).toBe(true);
  expect(isLimited({ problem: 'daily_limit', updatedAt: ago(24 * 3600) }, now)).toBe(false);
  expect(isLimited({ problem: 'unavailable', updatedAt: ago(60) }, now)).toBe(false);
});

test('the simpler model is offered only when writing with the better one failed', () => {
  expect(canUseQuick({ stage: 'writing', quick: false, problem: 'daily_limit' })).toBe(true);
  expect(canUseQuick({ stage: 'checking', quick: false, problem: 'daily_limit' })).toBe(false);
  expect(canUseQuick({ stage: 'writing', quick: true, problem: 'unavailable' })).toBe(false);
  expect(canUseQuick({ stage: 'writing', quick: false, problem: 'not_allowed' })).toBe(false);
});
