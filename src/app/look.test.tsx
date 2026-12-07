import {describe, expect, it} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {useState} from 'react';
import {LookProvider, useLook, type LookMode} from './look';

function Probe() {
  const {mode, isDark, setMode} = useLook();
  return <button onClick={() => setMode(isDark ? 'light' : 'dark')}>{`${mode}:${isDark ? 'dark' : 'light'}`}</button>;
}
function Harness() {
  const [mode, setMode] = useState<LookMode>('system');
  return <LookProvider mode={mode} setMode={setMode}><Probe /></LookProvider>;
}

describe('look', () => {
  it('follows the phone, then a tap switches to the other look', () => {
    render(<Harness />);
    expect(screen.getByRole('button').textContent).toBe('system:light');
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').textContent).toBe('dark:dark');
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').textContent).toBe('light:light');
  });
});
