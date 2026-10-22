import { useMemo, useState } from 'react';
import { Avatar, Style } from '@dicebear/core';
import cameo from '@dicebear/styles/cameo.json';
const style = new Style(cameo);
export function ProfileAvatar({
  seed,
  url,
  preview = false,
}: {
  seed: string;
  url?: string | null;
  preview?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const fallback = useMemo(
    () =>
      new Avatar(style, {
        seed,
        bodyColor: ['a67c52'],
        backgroundColor: ['f2e7d6'],
      }).toDataUri(),
    [seed],
  );
  const src = url && url !== failed ? url : fallback;
  return (
    <img
      className="avatar"
      src={src}
      alt={preview ? 'Profile photo preview' : 'Profile photo'}
      onError={() => {
        if (url && src !== fallback) setFailed(url);
      }}
    />
  );
}
