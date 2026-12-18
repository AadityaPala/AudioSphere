import { useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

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

export function ArtistPhotoDeck() {
  const [activeIndex, setActiveIndex] = useState(0);

  const handlePointerEnter = (event: ReactPointerEvent<HTMLButtonElement>, index: number) => {
    if (event.pointerType === 'mouse') setActiveIndex(index);
  };

  return (
    <section className="artist-photo-deck" aria-label="Featured artists">
      <div className="artist-photo-deck__heading">
        <span className="artist-photo-deck__eyebrow">FEATURED ARTISTS</span>
        <span className="artist-photo-deck__hint">Hover or tap to expand</span>
      </div>

      <div className="artist-photo-deck__cards" role="group" aria-label="Choose an artist to spotlight">
        {artists.map((artist, index) => (
          <button
            key={artist.name}
            type="button"
            className={`artist-photo-card${activeIndex === index ? ' is-active' : ''}`}
            onPointerEnter={(event) => handlePointerEnter(event, index)}
            onFocus={() => setActiveIndex(index)}
            onClick={() => setActiveIndex(index)}
            aria-label={`Show ${artist.name}`}
            aria-pressed={activeIndex === index}
            style={{
              '--artist-index': index,
              '--artist-enter-x': `${(index - 2) * 19}px`,
              '--artist-enter-rotation': `${(index - 2) * 5}deg`,
              '--artist-focus': artist.position,
            } as CSSProperties}
          >
            <img
              className="artist-photo-card__image"
              src={artist.image}
              alt={artist.name}
              loading={index < 3 ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
            />
            <span className="artist-photo-card__shade" aria-hidden="true" />
            <span className="artist-photo-card__number" aria-hidden="true">
              0{index + 1}
            </span>
            <span className="artist-photo-card__caption">
              <span className="artist-photo-card__name">{artist.name}</span>
              <span className="artist-photo-card__role">ON REPEAT</span>
            </span>
            <span className="artist-photo-card__active-mark" aria-hidden="true" />
          </button>
        ))}
      </div>

      <details className="artist-photo-deck__credits">
        <summary>Photo credits</summary>
        <ul>
          {artists.map((artist) => (
            <li key={artist.name}>
              <span>{artist.name} — {artist.author}</span>
              <a href={artist.fileUrl} target="_blank" rel="noreferrer">
                Source
              </a>
              <a href={artist.licenseUrl} target="_blank" rel="noreferrer">
                {artist.license}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
