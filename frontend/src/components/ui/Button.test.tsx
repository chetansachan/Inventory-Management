import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('renders a specific action label and fires on click', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Receive stock</Button>);

    const button = screen.getByRole('button', { name: 'Receive stock' });
    await userEvent.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('exposes a busy state while loading and ignores clicks', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Ship stock
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Ship stock' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();

    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('stays focusable when disabled so the reason can be read', () => {
    render(<Button disabled>Adjust stock</Button>);
    const button = screen.getByRole('button', { name: 'Adjust stock' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  it('renders block layout for forms', () => {
    render(<Button block>Sign in</Button>);
    expect(screen.getByRole('button', { name: 'Sign in' }).className).toContain('w-full');
  });
});
