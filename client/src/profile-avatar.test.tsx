// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProfileAvatar } from './ProfileAvatar';
afterEach(cleanup);
it('generates a deterministic local Cameo avatar in sepia', () => {
  const { rerender } = render(<ProfileAvatar seed="member-1" />);
  const src = screen.getByRole('img').getAttribute('src')!;
  expect(src.startsWith('data:image/svg+xml')).toBe(true);
  expect(decodeURIComponent(src)).toContain('a67c52');
  rerender(<ProfileAvatar seed="member-1" />);
  expect(screen.getByRole('img').getAttribute('src')).toBe(src);
  rerender(<ProfileAvatar seed="member-2" />);
  expect(screen.getByRole('img').getAttribute('src')).not.toBe(src);
});
it('keeps uploaded photos and falls back locally if one fails', () => {
  const { rerender } = render(<ProfileAvatar seed="member-1" url="/uploaded.webp" />);
  expect(screen.getByRole('img').getAttribute('src')).toBe('/uploaded.webp');
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByRole('img').getAttribute('src')?.startsWith('data:')).toBe(true);
  rerender(<ProfileAvatar seed="member-1" url="blob:preview" preview />);
  expect(screen.getByRole('img', { name: 'Profile photo preview' }).getAttribute('src')).toBe(
    'blob:preview',
  );
});
