import type { DecorationKind } from '@shared/constants.ts'

/** Small line-art versions of the tree's decorations, for the picker and the success screen. */
export function DecorationIcon({ kind, className = '' }: { kind: DecorationKind | 'surprise'; className?: string }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      {kind === 'ball' && (
        <g {...common}>
          <rect x="13.5" y="4" width="5" height="3.5" rx="1" />
          <circle cx="16" cy="18" r="10" />
          <path d="M7 16.5c3 2 15 2 18 0M8.5 22c3 1.6 12 1.6 15 0" opacity=".6" />
        </g>
      )}
      {kind === 'gift' && (
        <g {...common}>
          <rect x="5" y="13" width="22" height="14" rx="1.5" />
          <rect x="4" y="9" width="24" height="5" rx="1" />
          <path d="M16 9v18M16 9c-2-5-8-5-7-1 .5 1.5 4 1 7 1zM16 9c2-5 8-5 7-1-.5 1.5-4 1-7 1z" />
        </g>
      )}
      {kind === 'star' && (
        <path {...common} d="M16 3.5l3.7 7.6 8.3 1.2-6 5.9 1.4 8.3L16 22.6l-7.4 3.9L10 18.2 4 12.3l8.3-1.2z" />
      )}
      {kind === 'snowflake' && (
        <g {...common}>
          <path d="M16 3v26M4.7 9.5l22.6 13M4.7 22.5l22.6-13" />
          <path d="M13 5.5l3 2.5 3-2.5M13 26.5l3-2.5 3 2.5M6 13l3.8-.6L8.5 9M26 19l-3.8.6 1.3 3.4M6 19l3.8.6L8.5 23M26 13l-3.8-.6L23.5 9" opacity=".75" />
        </g>
      )}
      {kind === 'bell' && (
        <g {...common}>
          <path d="M16 4.5v2.5M9 22c0-8 1.5-14 7-14s7 6 7 14M6.5 22.5h19" />
          <path d="M13.5 25.5a2.5 2.5 0 005 0" />
        </g>
      )}
      {kind === 'ornament' && (
        <g {...common}>
          <rect x="13.5" y="3.5" width="5" height="3" rx="1" />
          <path d="M16 6.5c-6 4-8.5 9-8.5 12.5a8.5 8.5 0 0017 0c0-3.5-2.5-8.5-8.5-12.5z" />
          <path d="M16 13c-2 2.4-3 4.6-3 6.5M19.5 17.5l1 1" opacity=".6" />
        </g>
      )}
      {kind === 'surprise' && (
        <g {...common}>
          <path d="M16 4l2.2 6.3L24.5 12l-6.3 2.2L16 20.5l-2.2-6.3L7.5 12l6.3-1.7z" />
          <path d="M25 19l1 2.6 2.5 1-2.5 1-1 2.4-1-2.4-2.5-1 2.5-1zM7 21l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" opacity=".75" />
        </g>
      )}
    </svg>
  )
}
