// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useConfirmation } from './confirmation';
function Example({ saved, danger = false }: { saved: () => void; danger?: boolean }) {
  const { confirm, confirmationDialog } = useConfirmation();
  return (
    <>
      {confirmationDialog}
      <button
        onClick={async () => {
          if (
            await confirm({
              title: 'Place your order?',
              message: 'Confirmed orders cannot be edited or deleted.',
              confirmLabel: 'Confirm order',
              danger,
            })
          )
            saved();
        }}
      >
        Open confirmation
      </button>
    </>
  );
}
afterEach(cleanup);
it('runs the action only after explicit confirmation', async () => {
  const saved = vi.fn();
  render(<Example saved={saved} />);
  fireEvent.click(screen.getByText('Open confirmation'));
  const dialog = screen.getByRole('dialog', { name: 'Place your order?' });
  expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
  expect(saved).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm order' }));
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  expect(screen.queryByRole('dialog')).toBeNull();
});
it.each(['Cancel', 'Close confirmation', 'Escape'])(
  'dismisses with %s without performing the action',
  async (method) => {
    const saved = vi.fn();
    render(<Example saved={saved} />);
    fireEvent.click(screen.getByText('Open confirmation'));
    if (method === 'Escape')
      fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    else fireEvent.click(screen.getByRole('button', { name: method }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(saved).not.toHaveBeenCalled();
  },
);
it('uses danger styling only for destructive confirmations', () => {
  render(<Example saved={vi.fn()} danger />);
  fireEvent.click(screen.getByText('Open confirmation'));
  expect(screen.getByRole('button', { name: 'Confirm order' }).className).toBe('danger');
});
