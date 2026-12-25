import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {SecretReveal, spaced} from './SecretReveal';

describe('spaced', () => {
  it('spaces PIN digits for reading aloud-free checking', () => {
    expect(spaced('4921')).toBe('4 9 2 1');
  });
});

describe('SecretReveal', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('hides the PIN until tapped, then hides it again after 30 seconds', () => {
    render(<SecretReveal secret={{label: 'ATM PIN', value: '4921', kind: 'pin'}} />);
    expect(screen.queryByText('4 9 2 1')).toBeNull();
    fireEvent.click(screen.getByRole('button', {name: 'Show ATM PIN'}));
    expect(screen.getByText('4 9 2 1')).toBeTruthy();
    act(() => vi.advanceTimersByTime(29_000));
    expect(screen.getByText('4 9 2 1')).toBeTruthy();
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.queryByText('4 9 2 1')).toBeNull();
  });

  it('offers no Copy button for a PIN (review F8)', () => {
    render(<SecretReveal secret={{label: 'UPI PIN', value: '482916', kind: 'pin'}} />);
    fireEvent.click(screen.getByRole('button', {name: 'Show UPI PIN'}));
    expect(screen.queryByRole('button', {name: /copy/i})).toBeNull();
  });

  it('offers Copy for a long website password', () => {
    render(<SecretReveal secret={{label: 'Password', value: 'tiger-mango-river-77', kind: 'password'}} />);
    fireEvent.click(screen.getByRole('button', {name: 'Show Password'}));
    expect(screen.getByRole('button', {name: /copy/i})).toBeTruthy();
  });

  it('in a row of several, the Show button still names what it shows', () => {
    render(<SecretReveal secret={{label: 'Transaction password', value: 'Mango-Bridge-Tiger-17', kind: 'password'}} isCompact hasWarning={false} />);
    expect(screen.queryByText('Mango-Bridge-Tiger-17')).toBeNull();
    fireEvent.click(screen.getByRole('button', {name: 'Show Transaction password'}));
    expect(screen.getByText('Mango-Bridge-Tiger-17')).toBeTruthy();
  });

  it('shows a user ID as it is, with nothing to tap (Kshitij, 25 Dec)', () => {
    render(<SecretReveal secret={{label: 'Net banking user ID', value: 'practice-user-01', kind: 'text'}} />);
    expect(screen.getByText('practice-user-01')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says what each password is for', () => {
    render(<SecretReveal secret={{label: 'Transaction password', value: 'Mango-Bridge-Tiger-17', kind: 'password'}} isCompact hasWarning={false} />);
    expect(screen.getByText('Password · To send money or add a payee')).toBeTruthy();
  });
});
