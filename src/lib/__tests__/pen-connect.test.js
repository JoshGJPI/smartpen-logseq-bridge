/**
 * The pen chip's connect failure reasons (v4.0.0, V4-15): lib/pen-connect.js.
 */
import { describe, it, expect } from 'vitest';
import { connectFailure } from '$lib/pen-connect.js';

describe('connectFailure', () => {
  it('says nothing when the user cancelled the picker', () => {
    expect(connectFailure(new Error('User cancelled the requestDevice() chooser.'))).toBeNull();
    expect(connectFailure(Object.assign(new Error('No device chosen'), { name: 'NotFoundError' }))).toBeNull();
  });
  it('names a timeout as a sleeping pen', () => {
    expect(connectFailure(new Error('Connection timeout - pen did not respond'))).toMatchObject({ kind: 'timeout', text: 'Couldn’t connect · pen asleep?' });
  });
  it('names a dropped handshake, Bluetooth off and a stuck attempt', () => {
    expect(connectFailure(new Error('Pen disconnected during connection attempt')).kind).toBe('dropped');
    expect(connectFailure(new Error('Bluetooth adapter not available.')).kind).toBe('bluetooth');
    expect(connectFailure(new Error('Already connected or connecting')).kind).toBe('busy');
  });
  it('falls back to the message', () => {
    expect(connectFailure(new Error('GATT error 5'))).toEqual({ kind: 'other', text: 'Couldn’t connect', hint: 'GATT error 5' });
    expect(connectFailure(null)).toMatchObject({ kind: 'other' });
  });
});
