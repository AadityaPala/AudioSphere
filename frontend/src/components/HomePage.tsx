import { useEffect, useMemo, useState, type FormEvent, type RefObject } from 'react';
import { Check, Disc3, Loader2, Music2, Play, Plus, Radio, RefreshCw, Search, Sparkles, Users } from 'lucide-react';
import type { DiscoveryArtist, DiscoveryTrack, Song } from '../types';
import { fetchArtistTracks, fetchDiscoveryCharts, fetchPopularArtists, resolveDiscoveryTrack, searchDiscovery } from '../services/api';
import { useScrollRestore } from '../hooks/useScrollRestore';

interface HomePageProps {
  displayName: string | null;
  songs: Song[];
  player: any;
  active: boolean;
  onAddTrack: (track: DiscoveryTrack) => Promise<void>;
  addingTrackId: string | null;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatCount(value?: string) {
  if (!value) return '';
  const number = Number(value);
  if (!Number.isFinite(number)) return value;
  return number.toLocaleString();
}

const HOME_STATE_KEY = 'audiosphere-home-state-v1';

interface PersistedHomeState {
  searchQuery?: string;
  submittedQuery?: string;
  selectedArtist?: DiscoveryArtist | null;
}

function readPersistedHomeState(): PersistedHomeState {
  try {
    const raw = localStorage.getItem(HOME_STATE_KEY);
    return raw ? JSON.parse(raw) as PersistedHomeState : {};
  } catch {
    return {};
  }
}


export function HomePage({ displayName, songs, player, active, onAddTrack, addingTrackId }: HomePageProps) {
  const greeting = getGreeting();
  const name = displayName?.trim();
  const heading = name ? `${greeting}, ${name}.` : `${greeting}.`;
  const scrollRef = useScrollRestore('home', active) as RefObject<HTMLDivElement>;
  const [artists, setArtists] = useState<DiscoveryArtist[]>([]);
  const [charts, setCharts] = useState<DiscoveryTrack[]>([]);
  const [selectedArtist, setSelectedArtist] = useState<DiscoveryArtist | null>(() => readPersistedHomeState().selectedArtist || null);
  const [artistTracks, setArtistTracks] = useState<DiscoveryTrack[]>([]);
  const [loadingHome, setLoadingHome] = useState(true);
  const [loadingArtist, setLoadingArtist] = useState(false);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [artistError, setArtistError] = useState('');
  const [searchQuery, setSearchQuery] = useState(() => readPersistedHomeState().searchQuery || '');
  const [submittedQuery, setSubmittedQuery] = useState(() => readPersistedHomeState().submittedQuery || '');
  const [searchResults, setSearchResults] = useState<{ artists: DiscoveryArtist[]; tracks: DiscoveryTrack[] }>({ artists: [], tracks: [] });
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const loadDiscovery = async () => {
    setLoadingHome(true);
    setError('');
    const [artistResult, chartResult] = await Promise.allSettled([
      fetchPopularArtists(12),
      fetchDiscoveryCharts(12),
    ]);
    if (artistResult.status === 'fulfilled') setArtists(artistResult.value);
    else setArtists([]);
    if (chartResult.status === 'fulfilled') setCharts(chartResult.value);
    else setCharts([]);
    if (artistResult.status === 'rejected' && chartResult.status === 'rejected') {
      setError(artistResult.reason instanceof Error ? artistResult.reason.message : 'Could not load music discovery.');
    } else if (artistResult.status === 'rejected') {
      setError('Popular artists could not be loaded. The charts are still available.');
    } else if (chartResult.status === 'rejected') {
      setError('The chart could not be loaded. Popular artists are still available.');
    }
    setLoadingHome(false);
  };

  useEffect(() => { void loadDiscovery(); }, []);

  useEffect(() => {
    try {
      localStorage.setItem(HOME_STATE_KEY, JSON.stringify({ searchQuery, submittedQuery, selectedArtist }));
    } catch {
      // Ignore browser storage quota or privacy-mode errors.
    }
  }, [searchQuery, submittedQuery, selectedArtist]);

  useEffect(() => {
    if (submittedQuery.trim().length >= 2) void performSearch(submittedQuery);
    // Restore the last submitted search once after reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const artist = selectedArtist;
    if (!artist) {
      setArtistTracks([]);
      setArtistError('');
      return;
    }

    let cancelled = false;
    setArtistTracks([]);
    setArtistError('');
    setLoadingArtist(true);
    fetchArtistTracks(artist.id || artist.name, 12)
      .then((tracks) => { if (!cancelled) setArtistTracks(tracks); })
      .catch((cause) => {
        if (!cancelled) setArtistError(cause instanceof Error ? cause.message : 'Could not load this artist.');
      })
      .finally(() => { if (!cancelled) setLoadingArtist(false); });

    return () => { cancelled = true; };
  }, [selectedArtist?.id]);

  const performSearch = async (query: string) => {
    setSearching(true);
    setSearchError('');
    try {
      setSearchResults(await searchDiscovery(query));
    } catch (cause) {
      setSearchError(cause instanceof Error ? cause.message : 'Search failed.');
    } finally {
      setSearching(false);
    }
  };

  const runSearch = async (event: FormEvent) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (query.length < 2) return;
    setSubmittedQuery(query);
    await performSearch(query);
  };

  const openArtist = (artist: DiscoveryArtist) => {
    setSelectedArtist(artist);
  };

  const playDiscovery = async (track: DiscoveryTrack, queue: DiscoveryTrack[]) => {
    setPlayingTrackId(track.id);
    try {
      const selectedQueueIndex = queue.findIndex((item) => item.id === track.id);
      const selectedTrack = selectedQueueIndex >= 0 ? queue[selectedQueueIndex] : track;
      const playable: Song[] = [];
      let selectedIndex = -1;

      // Reuse resolved videos and resolve only the selected Audius result on demand.
      queue.forEach((item, index) => {
        if (!item.videoId) return;
        if (index === selectedQueueIndex) selectedIndex = playable.length;
        playable.push({
          url: `https://www.youtube.com/watch?v=${item.videoId}`,
          title: item.title,
        });
      });

      if (selectedIndex < 0) {
        const videoId = selectedTrack.videoId ||
          await resolveDiscoveryTrack(selectedTrack.artist, selectedTrack.title);
        const insertAt = queue
          .slice(0, selectedQueueIndex >= 0 ? selectedQueueIndex : queue.length)
          .filter((item) => Boolean(item.videoId)).length;
        playable.splice(insertAt, 0, {
          url: `https://www.youtube.com/watch?v=${videoId}`,
          title: selectedTrack.title,
        });
        selectedIndex = insertAt;
      }

      if (!playable.length) throw new Error('No playable YouTube videos were found for these tracks.');
      player.playDiscoveryTracks(playable, selectedIndex);
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'Unable to play this track.');
    } finally {
      setPlayingTrackId(null);
    }
  };

  const libraryUrls = useMemo(() => new Set(songs.map((song) => song.url)), [songs]);

  const renderTrack = (track: DiscoveryTrack, queue: DiscoveryTrack[], index: number) => {
    const normalizedTitle = track.title.trim().toLowerCase();
    const normalizedArtist = track.artist.trim().toLowerCase();
    const isSaved = songs.some((song) =>
      song.title.trim().toLowerCase() === normalizedTitle &&
      (!song.artist || song.artist.trim().toLowerCase() === normalizedArtist)
    );
    const isCurrent = player.queue?.[player.currentIndex]?.title === track.title &&
      player.queue?.[player.currentIndex]?.url?.includes('youtube.com/watch');
    return (
      <div key={track.id} className={`group flex items-center gap-3 rounded-2xl border p-3 transition-all ${isCurrent && player.isPlaying ? 'border-cyan-400/30 bg-cyan-400/[0.07]' : 'border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.06] hover:border-indigo-400/20'}`}>
        <span className="w-5 shrink-0 text-center text-[11px] font-mono text-slate-500">{index + 1}</span>
        <div className="relative h-10 w-10 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
          <img src={track.artwork} alt="" loading="lazy" className="h-full w-full object-cover" />
          <div className="absolute inset-0 grid place-items-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
            <Play className="h-4 w-4 fill-current text-white" />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-100">{track.title}</p>
          <p className="truncate text-xs text-slate-400">{track.artist}{track.album ? ` · ${track.album}` : ''}</p>
          {libraryUrls.has(track.url || '') && <span className="text-[10px] text-slate-500">In your library</span>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {track.duration && <span className="hidden text-[11px] font-mono text-slate-500 sm:inline">{track.duration}</span>}
          <button
            type="button"
            onClick={() => void playDiscovery(track, queue)}
            disabled={playingTrackId !== null}
            aria-label={`Play ${track.title}`}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-indigo-400/20 bg-indigo-500/15 text-indigo-100 transition hover:bg-indigo-500/30 disabled:cursor-wait disabled:opacity-60"
          >
            {playingTrackId === track.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
          </button>
          <button
            type="button"
            onClick={() => void onAddTrack(track)}
            disabled={isSaved || addingTrackId === track.id}
            title={isSaved ? 'Already in your library' : 'Add to your library'}
            aria-label={isSaved ? `${track.title} is in your library` : `Add ${track.title} to your library`}
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border transition disabled:cursor-default disabled:opacity-70 ${isSaved ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-200" : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-300/30 hover:bg-cyan-400/10 hover:text-cyan-100"}`}
          >
            {addingTrackId === track.id ? <Loader2 className="h-4 w-4 animate-spin" /> : isSaved ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div ref={scrollRef} className="home-page flex h-full min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain custom-scrollbar">
      <section className="relative px-4 sm:px-6 lg:px-8 pb-6 pt-8 sm:px-6 lg:px-8">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-3xl">
          <div className="absolute -top-20 left-1/4 h-48 w-72 rounded-full bg-blue-500/20 blur-[90px]" />
          <div className="absolute -top-10 right-1/4 h-40 w-64 rounded-full bg-indigo-500/20 blur-[90px]" />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan-300/80"><Sparkles className="h-3.5 w-3.5" /> Your daily soundtrack</p>
            <h1 className="bg-gradient-to-r from-white via-blue-100 to-indigo-200 bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-3xl lg:text-4xl">{heading}</h1>
            <p className="mt-1.5 text-sm text-slate-400">Discover artists and tracks, then see what the AudioSphere community is saving.</p>
          </div>
          <button type="button" onClick={() => void loadDiscovery()} disabled={loadingHome} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-300 transition hover:bg-white/10 disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${loadingHome ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
        {error && <p role="status" className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-xs text-amber-200">{error}</p>}
      </section>

      <section className="px-4 sm:px-6 lg:px-8 pb-6 sm:px-6 lg:px-8">
        <form onSubmit={runSearch} className="flex max-w-2xl gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search artists or songs..." className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-3 pl-10 pr-3 text-sm outline-none focus:border-indigo-400/50" />
          </div>
          <button type="submit" disabled={searching || searchQuery.trim().length < 2} className="rounded-xl border border-indigo-400/20 bg-indigo-500/15 px-4 text-sm text-indigo-100 disabled:opacity-50">{searching ? 'Searching…' : 'Search'}</button>
        </form>
        {searchError && <p role="alert" className="mt-2 text-xs text-rose-300">{searchError}</p>}
        {(searchResults.artists.length > 0 || searchResults.tracks.length > 0) && (
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.025] p-4">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-indigo-300">Search results</div>
            <div className="mb-2 flex flex-wrap gap-2">{searchResults.artists.map((artist) => <button key={artist.id} type="button" onClick={() => void openArtist(artist)} className="rounded-lg bg-white/5 px-3 py-2 text-xs hover:bg-white/10">{artist.name} · Artist</button>)}</div>
            <div className="grid gap-2 sm:grid-cols-2">{searchResults.tracks.map((track, index) => renderTrack(track, searchResults.tracks, index))}</div>
          </div>
        )}
      </section>

      <section className="px-4 sm:px-6 lg:px-8 pb-7 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center gap-2">
          <Users className="h-4 w-4 text-indigo-300" />
          <h2 className="text-lg font-semibold tracking-tight">Popular Artists</h2>
          <span className="text-[10px] text-slate-500">Audius creator catalogue</span>
        </div>
        {loadingHome && artists.length === 0 ? (
          <div className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-3 sm:gap-4 pb-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="aspect-square w-full animate-pulse rounded-2xl bg-white/[0.04]" />)}</div>
        ) : artists.length ? (
          <div className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-3 sm:gap-4 pb-3">
            {artists.map((artist) => (
              <button key={artist.id} type="button" onClick={() => void openArtist(artist)} className={`group min-w-0 rounded-2xl border p-2 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 ${selectedArtist?.id === artist.id ? 'border-indigo-400/50 bg-indigo-500/10' : 'border-white/[0.06] bg-white/[0.025] hover:border-indigo-400/30 hover:bg-white/[0.06]'}`}>
                <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-white/5">
                  <img src={artist.image} alt={artist.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-60" />
                  <span className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-indigo-500 text-white opacity-0 shadow-lg transition group-hover:opacity-100"><Play className="ml-0.5 h-3.5 w-3.5 fill-current" /></span>
                </div>
                <p className="mt-2 truncate text-xs font-semibold text-slate-100">{artist.name}</p>
                <p className="mt-0.5 truncate text-[10px] text-slate-500">{formatCount(artist.listeners) || 'Popular artist'}</p>
              </button>
            ))}
          </div>
        ) : !loadingHome ? <p className="py-5 text-xs text-slate-500">No artists returned by the discovery service.</p> : null}
      </section>

      {selectedArtist && (
        <section className="mx-4 sm:mx-6 lg:mx-8 mb-7 rounded-3xl border border-indigo-400/20 bg-indigo-500/[0.045] p-4 sm:mx-8 sm:p-5">
          <div className="mb-4 flex items-center gap-3">
            <img src={selectedArtist.image} alt="" className="h-14 w-14 rounded-2xl object-cover" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo-300">Artist spotlight</p>
              <h3 className="truncate text-lg font-semibold">{selectedArtist.name}</h3>
              <p className="text-[11px] text-slate-400">{formatCount(selectedArtist.listeners) || 'Audius creator'}</p>
            </div>
            <button type="button" onClick={() => setSelectedArtist(null)} className="rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-white/5 hover:text-white">Close</button>
          </div>
          <div className="mb-3 flex items-center gap-2"><Music2 className="h-4 w-4 text-cyan-300" /><h4 className="text-sm font-semibold">Popular tracks</h4></div>
          {loadingArtist ? <div className="flex items-center gap-2 py-6 text-xs text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Loading artist tracks…</div>
            : artistError ? <p role="alert" className="py-4 text-xs text-rose-300">{artistError}</p>
            : artistTracks.length ? <div className="grid gap-2 lg:grid-cols-2">{artistTracks.map((track, i) => renderTrack(track, artistTracks, i))}</div>
            : <p className="py-4 text-xs text-slate-500">No popular tracks were found for this artist.</p>}
        </section>
      )}

      <section className="px-4 sm:px-6 lg:px-8 pb-8 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center gap-2">
          <Radio className="h-4 w-4 text-cyan-300" />
          <h2 className="text-lg font-semibold tracking-tight">Most Added on AudioSphere</h2>
          <span className="text-[10px] text-slate-500">Across community libraries</span>
        </div>
        {loadingHome && charts.length === 0 ? <div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-white/[0.04]" />)}</div>
          : charts.length ? <div className="grid gap-3 sm:grid-cols-2">{charts.map((track, i) => renderTrack(track, charts, i))}</div>
          : <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] px-4 py-8 text-center text-xs text-slate-500"><Disc3 className="mx-auto mb-2 h-6 w-6 opacity-50" />No tracks have been added to shared AudioSphere libraries yet.</div>}
      </section>
      <footer className="px-4 sm:px-6 lg:px-8 pb-6 text-center text-[10px] text-slate-600 sm:px-6 lg:px-8">Search powered by Audius and YouTube. AudioSphere rankings are based on saved tracks across user libraries.</footer>
    </div>
  );
}
