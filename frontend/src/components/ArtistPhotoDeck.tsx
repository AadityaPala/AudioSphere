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
  fileUrl: string;
  author: string;
  license: string;
  licenseUrl: string;
}

const artists: Artist[] = [
  {
    name: 'Taylor Swift',
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/Taylor_Swift_%2835428396431%29.jpg/768px-Taylor_Swift_%2835428396431%29.jpg',
    position: '50% 24%',
    fileUrl: 'https://commons.wikimedia.org/wiki/File:Taylor_Swift_(35428396431).jpg',
    author: 'nathanmac87',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
  },
  {
    name: 'Justin Bieber',
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/Justin_Bieber_2011.jpg/768px-Justin_Bieber_2011.jpg',
    position: '50% 24%',
    fileUrl: 'https://commons.wikimedia.org/wiki/File:Justin_Bieber_2011.jpg',
    author: 'Adam Sundana',
    license: 'CC BY-SA 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
  },
  {
    name: 'Billie Eilish',
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Billie_Eilish_2019_by_Glenn_Francis.jpg/768px-Billie_Eilish_2019_by_Glenn_Francis.jpg',
    position: '50% 23%',
    fileUrl: 'https://commons.wikimedia.org/wiki/File:Billie_Eilish_2019_by_Glenn_Francis.jpg',
    author: 'Glenn Francis (Toglenn)',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  {
    name: 'The Weeknd',
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/The_Weeknd_Portrait_by_Brian_Ziff.jpg/768px-The_Weeknd_Portrait_by_Brian_Ziff.jpg',
    position: '50% 27%',
    fileUrl: 'https://commons.wikimedia.org/wiki/File:The_Weeknd_Portrait_by_Brian_Ziff.jpg',
    author: 'Brian Ziff',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  {
    name: 'Dua Lipa',
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/Dua_Lipa.jpg/768px-Dua_Lipa.jpg',
    position: '50% 21%',
    fileUrl: 'https://commons.wikimedia.org/wiki/File:Dua_Lipa.jpg',
    author: 'Warner Music New Zealand',
    license: 'CC BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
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
              loading="lazy"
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
              <span>{artist.name} — {artist.author}</span>
              <a href={artist.fileUrl} target="_blank" rel="noreferrer">Source</a>
              <a href={artist.licenseUrl} target="_blank" rel="noreferrer">{artist.license}</a>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
