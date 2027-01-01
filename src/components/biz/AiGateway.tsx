import type { CSSProperties, ReactNode } from 'react';

/**
 * The shared "AI for Business" photo panel, after Coach One Media's "Learn practical AI" gateway tile:
 * an inset rounded photograph that stays clear at the top, darkens only toward the bottom, text bottom-left.
 */
export default function AiGateway({ photo, w, h, focus, focusSm, eyebrow, heading, level = 'h2', id, line, action, small, eager, alt = '' }: {
  photo: string; w: number; h: number; focus?: string; focusSm?: string; eyebrow?: string; heading: string; level?: 'h1' | 'h2' | 'h3';
  id?: string; line: string; action?: ReactNode; small?: boolean; eager?: boolean; alt?: string;
}) {
  const Heading = level;
  return (
    <div className={`bz-gw bz-on-dark${small ? ' bz-gw-sm' : ''}`}>
      <img className="bz-gw-img" src={photo} alt={alt} width={w} height={h} decoding="async" loading={eager ? 'eager' : 'lazy'}
        style={{ '--focus': focus, '--focus-sm': focusSm } as CSSProperties} />
      {eyebrow && <p className="bz-gw-eyebrow">{eyebrow}</p>}
      <Heading id={id} className="bz-gw-h">{heading}</Heading>
      <p className="bz-gw-line">{line}</p>
      {action}
    </div>
  );
}
