import {afterEach, describe, expect, it} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {useState} from 'react';
import {LookProvider, type LookMode} from '../app/look';
import {LockFrame} from './LockFrame';

function Page({hasLookSwitch}: {hasLookSwitch?: boolean}) {
  const [mode, setMode] = useState<LookMode>('light');
  return (
    <LookProvider mode={mode} setMode={setMode}>
      <LockFrame hasLookSwitch={hasLookSwitch}>{mode}</LockFrame>
    </LookProvider>
  );
}

describe('light and dark switch before Potli is open', () => {
  afterEach(cleanup);

  it('is on the first page and the lock screen, and switches the look', () => {
    render(<Page hasLookSwitch />);
    fireEvent.click(screen.getByRole('button', {name: 'Switch to dark look'}));
    expect(screen.getByText('dark')).toBeTruthy();
    expect(screen.getByRole('button', {name: 'Switch to light look'})).toBeTruthy();
  });

  it('is left off the other calm screens', () => {
    render(<Page />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
