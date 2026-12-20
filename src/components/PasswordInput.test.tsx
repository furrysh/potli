import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {PasswordInput, TYPED_REVEAL_SECONDS} from './PasswordInput';

describe('PasswordInput', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('hides what was typed until Show is pressed, and hides it again by itself', () => {
    render(<PasswordInput label="Your four-word password" value="lotus kettle rain mango" onChange={() => {}} />);
    const field = screen.getByLabelText('Your four-word password') as HTMLInputElement;
    expect(field.type).toBe('password');
    fireEvent.click(screen.getByRole('button', {name: 'Show Your four-word password'}));
    expect(field.type).toBe('text');
    expect(field.getAttribute('spellcheck')).toBe('false');
    act(() => vi.advanceTimersByTime(TYPED_REVEAL_SECONDS * 1000));
    expect(field.type).toBe('password');
  });

  it('Hide works straight away', () => {
    render(<PasswordInput label="Login password" value="x" onChange={() => {}} />);
    fireEvent.click(screen.getByRole('button', {name: 'Show Login password'}));
    fireEvent.click(screen.getByRole('button', {name: 'Hide Login password'}));
    expect((screen.getByLabelText('Login password') as HTMLInputElement).type).toBe('password');
  });
  it('where the browser can draw dots, hidden text sits in an ordinary text box, never a password box', () => {
    vi.stubGlobal('CSS', {supports: (prop: string, value: string) => prop === '-webkit-text-security' && value === 'disc'});
    try {
      render(<PasswordInput label="Net banking password" value="x" onChange={() => {}} />);
      const field = screen.getByLabelText('Net banking password') as HTMLInputElement;
      expect(field.type).toBe('text');
      expect(field.getAttribute('autocomplete')).toBe('off');
      fireEvent.click(screen.getByRole('button', {name: 'Show Net banking password'}));
      expect(field.type).toBe('text');
      expect(document.querySelector('input[type="password"]')).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('always shown: the words show as typed, with no Show button', () => {
    render(<PasswordInput isAlwaysShown label="Your password" value="lotus kettle rain mango" onChange={() => {}} />);
    expect((screen.getByLabelText('Your password') as HTMLInputElement).type).toBe('text');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
