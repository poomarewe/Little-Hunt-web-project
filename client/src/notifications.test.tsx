// @vitest-environment jsdom
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Notice, NotificationProvider } from './notifications';
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe('notification pills', () => {
  it('counts down and automatically dismisses after five seconds', () => {
    vi.useFakeTimers();
    render(
      <NotificationProvider>
        <Notice success="Saved." />
      </NotificationProvider>,
    );
    expect(screen.getByRole('status').textContent).toContain('Saved.');
    expect(screen.queryByText('5s')).toBeNull();
    expect(document.querySelector('.toast-progress')).toBeTruthy();
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.queryByText('3s')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Saved.');
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.queryByRole('status')).toBeNull();
  });
  it('shows three identical action messages and expires each one on its own timer', () => {
    vi.useFakeTimers();
    const ui = (count: number) => (
      <StrictMode>
        <NotificationProvider>
          {Array.from({ length: count }, (_, index) => (
            <Notice key={index} success="Added to cart." notificationId={`cart-action-${index}`} />
          ))}
        </NotificationProvider>
      </StrictMode>
    );
    const view = render(ui(1));
    act(() => vi.advanceTimersByTime(200));
    view.rerender(ui(2));
    act(() => vi.advanceTimersByTime(200));
    view.rerender(ui(3));
    expect(screen.getAllByRole('status')).toHaveLength(3);
    act(() => vi.advanceTimersByTime(4600));
    expect(screen.getAllByRole('status')).toHaveLength(2);
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getAllByRole('status')).toHaveLength(1);
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole('status')).toBeNull();
  });
  it('moves an expired pill behind the stack and removes it after its exit animation', () => {
    vi.useFakeTimers();
    const ui = (second = false) => (
      <NotificationProvider>
        <Notice success="First message" />
        {second && <Notice error="New message" />}
      </NotificationProvider>
    );
    const view = render(ui());
    act(() => vi.advanceTimersByTime(2000));
    view.rerender(ui(true));
    const first = screen.getByRole('status');
    expect(first.parentElement?.style.getPropertyValue('--toast-depth')).toBe('1');
    expect(screen.getByRole('alert').parentElement?.style.getPropertyValue('--toast-depth')).toBe(
      '0',
    );
    act(() => vi.advanceTimersByTime(3000));
    expect(first.classList.contains('is-exiting')).toBe(true);
    expect(first.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
    act(() => vi.advanceTimersByTime(650));
    expect(first.isConnected).toBe(false);
    expect(screen.getByRole('alert')).toBeTruthy();
  });
  it('deduplicates repeated errors and stays dismissed until the message changes', () => {
    const ui = (error: string) => (
      <StrictMode>
        <NotificationProvider>
          <Notice error={error} />
          <Notice error={error} />
        </NotificationProvider>
      </StrictMode>
    );
    const view = render(ui('Unable to connect. Please try again.'));
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close notification' }));
    expect(screen.queryByRole('alert')).toBeNull();
    view.rerender(ui('Unable to connect. Please try again.'));
    expect(screen.queryByRole('alert')).toBeNull();
    view.rerender(ui('A new error occurred.'));
    expect(screen.getByRole('alert').textContent).toContain('A new error occurred.');
  });
  it('stacks different messages and dismisses only the selected pill', () => {
    render(
      <NotificationProvider>
        <Notice error="Error" success="Success" />
      </NotificationProvider>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('status')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Close notification' })[0]);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status')).toBeTruthy();
  });
});
