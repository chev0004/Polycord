'use client';

import { MdArrowBack } from 'react-icons/md';
import { useRouteProgressRouter } from './RouteProgress';

export const backLinkClass =
  'mb-5 inline-flex items-center gap-1.5 py-2 text-muted text-sm hover:text-foreground focus-visible:text-foreground';

export const BackButton = ({
  href,
  label,
}: {
  href: string;
  label: string;
}) => {
  const router = useRouteProgressRouter();

  return (
    <button
      type="button"
      onClick={() => router.push(href)}
      className={backLinkClass}
    >
      <MdArrowBack size={18} />
      {label}
    </button>
  );
};
