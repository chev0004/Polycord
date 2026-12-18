'use client';

import Image from 'next/image';
import { type CSSProperties, useState } from 'react';
import { repairAvatar } from './repairAvatar';

const sizeMap = {
  sm: 32,
  md: 56,
  lg: 96,
  xl: 112,
};

type AvatarProps = {
  avatarUrl?: string;
  profileId?: string;
  size: keyof typeof sizeMap;
  alt?: string;
};

export const Avatar = (props: AvatarProps) => (
  <AvatarImage key={props.avatarUrl} {...props} />
);

const AvatarImage = ({ avatarUrl, profileId, size, alt = '' }: AvatarProps) => {
  const [src, setSrc] = useState(avatarUrl);
  const [attempted, setAttempted] = useState(false);
  const onError = () => {
    setSrc(undefined);
    if (attempted || !profileId || !avatarUrl) return;
    setAttempted(true);
    void repairAvatar(profileId, avatarUrl).then(setSrc);
  };
  const pixelSize = sizeMap[size];
  const style: CSSProperties = {
    width: `${pixelSize}px`,
    height: `${pixelSize}px`,
  };
  const fontSizeClass =
    pixelSize >= 96
      ? 'text-[34px]'
      : pixelSize >= 56
        ? 'text-xl'
        : 'text-[13px]';

  return (
    <>
      {src ? (
        <Image
          src={src}
          onError={onError}
          alt={alt}
          className="flex-shrink-0 rounded-full object-cover"
          style={style}
          width={pixelSize}
          height={pixelSize}
          unoptimized
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
        />
      ) : (
        <div
          className="flex flex-shrink-0 select-none items-center justify-center rounded-full bg-primary-dark"
          style={style}
        >
          <span className={`text-muted ${fontSizeClass}`}>?</span>
        </div>
      )}
    </>
  );
};
