import {
  useState,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

interface Artist {
  name: string;
  image: string;
  position: string;
  source: string;
}

const artists: Artist[] = [
  {
    name: 'Taylor Swift',
    image: 'https://images.universal-music.de/img/assets/621/621712/991/720/pressebild-the-life-of-a-showgirl-2025.jpg',
    position: '50% 24%',
    source: 'https://www.universal-music.de/taylorswift/fotos',
  },
  {
    name: 'Justin Bieber',
    image: 'https://images.universal-music.de/img/assets/616/616959/991/720/pressefoto-swag-2025.jpg',
    position: '50% 24%',
    source: 'https://www.universal-music.de/justinbieber/fotos',
  },
  {
    name: 'Billie Eilish',
    image: 'https://images.universal-music.de/img/assets/592/592006/991/720/billie-eilish-2024.jpg',
    position: '50% 23%',
    source: 'https://www.universal-music.de/billie-eilish/fotos',
  },
  {
    name: 'The Weeknd',
    image: 'https://www.republicrecords.com/cdn/shop/files/TheWeeknd-Edit.jpg?v=1746649811&width=2752',
    position: '50% 27%',
    source: 'https://www.republicrecords.com/artists/the-weeknd',
  },
  {
    name: 'Dua Lipa',
    image: 'https://press.warnerrecords.com/sites/g/files/g2000014901/files/styles/artist_detail/public/2024-03/RO_DL_DSP_RGB_ntxt_0.jpg?itok=l0cbtfGa',
    position: '50% 21%',
    source: 'https://press.warnerrecords.com/dualipa',
  },
];

interface ArtistPhotoDeckProps {
  children: ReactNode;
}

export function ArtistPhotoDeck({ children }: ArtistPhotoDeckProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const handleLoginCardEnter = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse') setIsExpanded(true);
  };

  const handleStageLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') setIsExpanded(false);
  };

  const handleFocusLeave = (event: ReactFocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsExpanded(false);
    }
  };

  const handleLoginCardPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    const target = event.target;
    const clickedGoogleControl = target instanceof Element
      && target.closest('#google-btn-container');

    if (
      (event.pointerType === 'touch' || event.pointerType === 'pen')
      && !clickedGoogleControl
    ) {
      setIsExpanded((expanded) => !expanded);
    }
  };

  return (
    <section className="artist-photo-deck" aria-label="AudioSphere sign in and featured artists">
      <div
        id="artist-photo-stage"
        className={'artist-photo-deck__stage' + (isExpanded ? ' is-expanded' : '')}
        onPointerLeave={handleStageLeave}
        onBlur={handleFocusLeave}
      >
        <div
          className="artist-photo-login-card"
          aria-label="Sign in to AudioSphere"
          tabIndex={0}
          onPointerEnter={handleLoginCardEnter}
          onPointerDown={handleLoginCardPointerDown}
          onFocus={() => setIsExpanded(true)}
        >
          {children}
        </div>

        {artists.map((artist, index) => (
          <article
            key={artist.name}
            className="artist-photo-satellite"
            data-slot={index}
            aria-label={artist.name}
            aria-hidden={!isExpanded}
            style={{ '--artist-focus': artist.position } as CSSProperties}
          >
            <img
              src={artist.image}
              alt={artist.name}
              loading="eager"
              fetchPriority="low"
              decoding="async"
              draggable={false}
            />
            <span className="artist-photo-satellite__shade" aria-hidden="true" />
            <span className="artist-photo-satellite__name">{artist.name}</span>
            <span className="artist-photo-satellite__index" aria-hidden="true">
              0{index + 1}
            </span>
          </article>
        ))}
      </div>

      <details className="artist-photo-deck__credits" id="artist-photo-credits">
        <summary>Photo credits</summary>
        <ul>
          {artists.map((artist) => (
            <li key={artist.name}>
              <span>{artist.name} — official label artwork</span>
              <a href={artist.source} target="_blank" rel="noreferrer">Official source</a>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
