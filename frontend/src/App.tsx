import { useState, useEffect } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { Home as HomeIcon, Disc3, Video, VideoOff, Library as LibraryIcon, PanelRight } from 'lucide-react';
import { AuthOverlay } from './components/AuthOverlay';
import { Sidebar } from './components/Sidebar';
import { PlayerView } from './components/PlayerView';
import { InfoPanel } from './components/InfoPanel';
import { LogoutModal } from './components/LogoutModal';
import { HomePage } from './components/HomePage';
import { OnboardingModal } from './components/OnboardingModal';
import { RippleLayer } from './components/RippleLayer';
import { CustomCursor } from './components/CustomCursor';
import { ProfileDropdown } from './components/ProfileDropdown';
import { usePlayer } from './hooks/usePlayer';
import { useOnboarding } from './hooks/useOnboarding';
import { CAS_URL, fetchPlaylists, addSong, addDiscoverySong, savePlaylistTrack, removeSong, fetchRecommendations } from './services/api';
import type { Song, Recommendation, DiscoveryTrack } from './types';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;



type View = 'home' | 'player';

function HSeparator() {
  return (
    <Separator className="group flex items-center justify-center w-1.5 mx-0.5 transition-all duration-300">
      <div className="w-1 h-10 rounded-full bg-white/10 group-hover:bg-indigo-400/70 transition-all duration-300" />
    </Separator>
  );
}

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('st-access-token'));
  const [songs, setSongs] = useState<Song[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [view, setView] = useState<View>(() => localStorage.getItem('audiosphere-view') === 'home' ? 'home' : 'player');
  const [addingTrackId, setAddingTrackId] = useState<string | null>(null);
  const [undoNotice, setUndoNotice] = useState<{ message: string; undo: () => Promise<void> } | null>(null);
  const [videoVisible, setVideoVisible] = useState(() => {
    const savedPreference = localStorage.getItem('audiosphere-video-visible');
    return savedPreference === null
      ? !window.matchMedia('(max-width: 767px)').matches
      : savedPreference !== 'false';
  });

  const toggleVideoVisibility = () => {
    const next = !videoVisible;
    localStorage.setItem('audiosphere-video-visible', String(next));
    setVideoVisible(next);
  };

  useEffect(() => {
    localStorage.setItem('audiosphere-view', view);
  }, [view]);

  useEffect(() => {
    if (!undoNotice) return;
    const timer = window.setTimeout(() => setUndoNotice(null), 10000);
    return () => window.clearTimeout(timer);
  }, [undoNotice]);

  const showUndo = (message: string, undo: () => Promise<void>) => {
    setUndoNotice({ message, undo });
  };

  const runUndo = async () => {
    const notice = undoNotice;
    if (!notice) return;
    setUndoNotice(null);
    try {
      await notice.undo();
    } catch (error) {
      console.error('Undo failed:', error);
      window.alert(error instanceof Error ? error.message : 'Could not undo that action.');
    }
  };

  const player = usePlayer(songs);
  const onboarding = useOnboarding(token);

  useEffect(() => {
    if (!token && window.google) {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response: any) => {
          try {
            const res = await fetch(`${CAS_URL}/auth/custom/google`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ idToken: response.credential }),
            });
            const stToken = res.headers.get('st-access-token');
            if (stToken) {
              localStorage.setItem('st-access-token', stToken);
              setToken(stToken);
            }
          } catch (err) {
            console.error("CAS Login failed", err);
          }
        },
      });
      window.google.accounts.id.renderButton(
        document.getElementById('google-btn-container'),
        { theme: 'filled_black', size: 'large', shape: 'pill' }
      );
    }
  }, [token]);

  const loadSongs = async () => {
    try {
      const data = await fetchPlaylists();
      setSongs(data);

      setRecommendationsLoading(true);
      try {
        const results = await fetchRecommendations(12);
        setRecommendations(results);
      } catch (recommendationError) {
        console.error('Failed to load recommendations:', recommendationError);
        setRecommendations([]);
      } finally {
        setRecommendationsLoading(false);
      }
    } catch (error) {
      console.error(error);
      doSignOut();
    }
  };

  const refreshRecommendations = async (preferredGenre?: string) => {
    if (recommendationsLoading) return;

    setRecommendationsLoading(true);
    try {
      const results = await fetchRecommendations(12, preferredGenre);
      setRecommendations(results);
    } catch (error) {
      console.error('Failed to refresh recommendations:', error);
      window.alert('Could not refresh recommendations. Please try again.');
    } finally {
      setRecommendationsLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadSongs();
  }, [token]);

  // Re-rank recommendations whenever metadata for the newly selected track arrives.
  useEffect(() => {
    if (token && player.currentIndex >= 0 && player.enriched?.genre) {
      void refreshRecommendations(player.enriched.genre);
    }
  }, [token, player.currentIndex, player.enriched?.genre]);

  const doSignOut = () => {
    localStorage.removeItem('st-access-token');
    setToken(null);
    setSongs([]);
    setRecommendations([]);
    setRecommendationsLoading(false);
    localStorage.removeItem('audiosphere-home-state-v1');
    localStorage.removeItem('audiosphere-view');
    setView('player');
  };

  const handleSignOutRequest = () => setLogoutOpen(true);

  const handleAdd = async (url: string) => {
    setLoading(true);
    try {
      const added = await addSong(url);
      await loadSongs();
      showUndo(`Added "${added.title}" to your library`, async () => {
        await removeSong(added.url);
        await loadSongs();
      });
    } catch (error) {
      console.error('Failed to add track:', error);
      window.alert(error instanceof Error ? error.message : 'Failed to add track.');
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const handleAddDiscoveryTrack = async (track: DiscoveryTrack) => {
    setAddingTrackId(track.id);
    try {
      const added = await addDiscoverySong(track);
      await loadSongs();
      showUndo(`Added "${added.title}" to your library`, async () => {
        await removeSong(added.url);
        await loadSongs();
      });
    } catch (error) {
      console.error('Failed to add discovery track:', error);
      window.alert(error instanceof Error ? error.message : 'Failed to add track.');
    } finally {
      setAddingTrackId(null);
    }
  };

  const handleRemove = async (url: string) => {
    const removed = songs.find((song) => song.url === url);
    try {
      await removeSong(url);
      await loadSongs();
      if (removed) {
        showUndo(`Removed "${removed.title}" from your library`, async () => {
          await savePlaylistTrack(removed);
          await loadSongs();
        });
      }
    } catch (error) {
      console.error('Failed to remove track:', error);
      window.alert(error instanceof Error ? error.message : 'Failed to remove track.');
    }
  };

  const handlePlayTrack = (url: string) => {
    player.playLibraryTrack(url);
  };

  const showOnboarding = !!token && onboarding.loaded && onboarding.needsOnboarding;

  return (
    <div className="relative h-[100dvh] min-h-[100svh] w-full max-w-[100vw] flex flex-col bg-[#06060f] text-slate-100 overflow-hidden font-sans">

      {/* Deep, colorful ambient gradient background */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 -left-32 h-[65vh] w-[65vh] rounded-full bg-blue-600/25 blur-[130px] animate-aurora" />
        <div className="absolute top-1/4 -right-40 h-[60vh] w-[60vh] rounded-full bg-indigo-600/20 blur-[130px] animate-aurora-slow" />
        <div className="absolute -bottom-40 left-1/4 h-[55vh] w-[55vh] rounded-full bg-cyan-500/20 blur-[130px] animate-aurora" />
        <div className="absolute top-1/2 left-1/2 h-[45vh] w-[45vh] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600/15 blur-[130px] animate-aurora-slow" />
        <div
          className="absolute inset-0 opacity-20 transition-all duration-1000"
          style={{ backgroundImage: `url(${player.meta.artwork})`, backgroundSize: 'cover', backgroundPosition: 'center', filter: 'blur(100px) saturate(1.4)' }}
        />
      </div>

      <RippleLayer />
      <CustomCursor />

      {/* Persistent YouTube host: keep mounted across view changes while playback is active. */}
      {/* Keep the iframe mounted in both visible and hidden modes so audio playback continues. */}
      <div
        className="video-preview fixed bottom-4 right-4 z-[60] w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl transition-opacity duration-200"
        style={{ opacity: videoVisible && !libraryOpen && !drawerOpen ? 1 : 0, pointerEvents: videoVisible && !libraryOpen && !drawerOpen ? 'auto' : 'none' }}
        aria-hidden={!videoVisible || libraryOpen || drawerOpen}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">YouTube Player</span>
          <span className="text-[10px] text-slate-500">AudioSphere playback</span>
        </div>
        <div className="relative aspect-video w-full">
          <div id="yt-audiosphere-player" className="absolute inset-0 h-full w-full bg-black" />
        </div>
      </div>

      <AuthOverlay token={token} />

      {token && (
        <header className="app-toolbar relative z-30 flex w-full shrink-0 items-center gap-2 px-2.5 py-2 sm:px-4 sm:py-3">
          <nav aria-label="Main navigation" className="flex min-w-0 items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.035] p-1 backdrop-blur-xl">
            <button
              type="button"
              onClick={() => { setView('home'); setLibraryOpen(false); }}
              aria-current={view === 'home' ? 'page' : undefined}
              className={`flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-xl px-2.5 sm:px-3 text-xs font-semibold transition-colors ${
                view === 'home'
                  ? 'border border-indigo-300/20 bg-indigo-400/15 text-indigo-100 shadow-inner shadow-indigo-400/5'
                  : 'border border-transparent text-slate-400 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <HomeIcon className="h-4 w-4 shrink-0" />
              <span className="hidden min-[380px]:inline">Home</span>
            </button>
            <button
              type="button"
              onClick={() => { setView('player'); setLibraryOpen(false); }}
              aria-current={view === 'player' ? 'page' : undefined}
              className={`flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-xl px-2.5 sm:px-3 text-xs font-semibold transition-colors ${
                view === 'player'
                  ? 'border border-indigo-300/20 bg-indigo-400/15 text-indigo-100 shadow-inner shadow-indigo-400/5'
                  : 'border border-transparent text-slate-400 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <Disc3 className="h-4 w-4 shrink-0" />
              <span className="hidden min-[380px]:inline">Now Playing</span>
            </button>
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            {view === 'player' && (
              <button
                type="button"
                onClick={() => setLibraryOpen(true)}
                aria-label="Open your library"
                title="Your library"
                className="flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.045] px-2.5 text-xs font-medium text-slate-300 transition hover:border-indigo-300/25 hover:bg-indigo-400/10 hover:text-white xl:hidden"
              >
                <LibraryIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Library</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleVideoVisibility}
              aria-pressed={videoVisible}
              aria-label={videoVisible ? 'Hide video' : 'Show video'}
              title={videoVisible ? 'Hide video' : 'Show video'}
              className="flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.045] px-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              {videoVisible ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
              <span className="hidden sm:inline">{videoVisible ? 'Hide video' : 'Show video'}</span>
            </button>
            <ProfileDropdown displayName={onboarding.displayName} onLogout={handleSignOutRequest} />
          </div>
        </header>
      )}

      {token && (
        <div
          className="flex-1 min-h-0 min-w-0 w-full p-2 sm:p-3 xl:p-4 xl:pt-3"
          style={{ display: view === 'home' ? undefined : 'none' }}
        >
          <div className="h-full min-h-0 min-w-0 w-full bg-white/[0.03] backdrop-blur-xl border border-white/10 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden">
            <HomePage
              active={view === 'home'}
              displayName={onboarding.displayName}
              songs={songs}
              player={player}
              onAddTrack={handleAddDiscoveryTrack}
              addingTrackId={addingTrackId}
            />
          </div>
        </div>
      )}

      {/* Keep the player UI mounted while Home is active so view switches cannot tear it down. */}
      <>
          {/* Desktop resizable layout — player panel must allow disc to protrude (overflow visible) */}
          <div className="hidden xl:flex flex-1 min-h-0 min-w-0 w-full p-3 xl:p-4 xl:pt-3" style={{ display: view === 'player' ? undefined : 'none' }}>
            <Group orientation="horizontal" className="flex w-full h-full gap-2">
              <Panel id="sidebar" defaultSize="22%" minSize="16%" maxSize="32%">
                <Sidebar
                  songs={player.songs}
                  queueMode={player.mode}
                  handleAdd={handleAdd}
                  handleRemove={handleRemove}
                  handlePlay={handlePlayTrack}
                  loading={loading}
                  displayName={onboarding.displayName}
                  currentTrackUrl={player.currentIndex >= 0 ? player.queue[player.currentIndex]?.url ?? null : null}
                  currentTrack={player.currentIndex >= 0 ? player.queue[player.currentIndex] ?? null : null}
                  onPlayCurrent={player.togglePlay}
                  onSaveCurrent={() => { const current = player.currentIndex >= 0 ? player.queue[player.currentIndex] : null; if (current) void handleAdd(current.url); }}
                  isPlaying={player.isPlaying}
                  recommendations={recommendations}
                  recommendationsLoading={recommendationsLoading}
                  onRefreshRecommendations={() => void refreshRecommendations(player.enriched?.genre)}
                  className="h-full"
                />
              </Panel>
              <HSeparator />

              <Panel id="center" minSize="30%" className="min-h-0 overflow-visible">
                <div className="h-full min-h-0 w-full overflow-visible">
                  <PlayerView player={player} onOpenInfo={() => setDrawerOpen(true)} className="h-full" />
                </div>
              </Panel>

              <HSeparator />
              <Panel id="info" defaultSize="24%" minSize="16%" maxSize="36%">
                <InfoPanel player={player} className="h-full" />
              </Panel>
            </Group>
          </div>

          {/* Tablet and mobile: one focused player canvas, with library/details in drawers. */}
          <div
            className="xl:hidden relative flex flex-1 min-h-0 min-w-0 w-full p-2 sm:p-3"
            style={{ display: view === 'player' ? undefined : 'none' }}
          >
            <Sidebar
              songs={player.songs}
              queueMode={player.mode}
              handleAdd={handleAdd}
              handleRemove={handleRemove}
              handlePlay={handlePlayTrack}
              loading={loading}
              displayName={onboarding.displayName}
              currentTrackUrl={player.currentIndex >= 0 ? player.queue[player.currentIndex]?.url ?? null : null}
              currentTrack={player.currentIndex >= 0 ? player.queue[player.currentIndex] ?? null : null}
              onPlayCurrent={player.togglePlay}
              onSaveCurrent={() => { const current = player.currentIndex >= 0 ? player.queue[player.currentIndex] : null; if (current) void handleAdd(current.url); }}
              isPlaying={player.isPlaying}
              recommendations={recommendations}
              recommendationsLoading={recommendationsLoading}
              onRefreshRecommendations={() => void refreshRecommendations(player.enriched?.genre)}
              isOpen={libraryOpen}
              onOpenChange={setLibraryOpen}
              showMobileToggle={false}
            />
            <main className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.018] shadow-2xl">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open track details and lyrics"
                className="absolute right-3 top-3 z-20 inline-flex min-h-9 items-center gap-2 rounded-xl border border-white/10 bg-[#101426]/85 px-3 text-xs font-semibold text-slate-200 shadow-lg backdrop-blur-xl transition hover:border-indigo-300/30 hover:bg-indigo-500/15 hover:text-white"
              >
                <PanelRight className="h-4 w-4" />
                <span className="hidden min-[380px]:inline">Details</span>
              </button>
              <PlayerView player={player} onOpenInfo={() => setDrawerOpen(true)} className="h-full min-h-0 w-full pt-10" />
            </main>
          </div>

          {/* Mobile slide-out drawer for Discover panel */}
          <div
            className={`xl:hidden fixed inset-0 z-50 transition-opacity duration-300 ${drawerOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            style={{ display: view === 'player' ? undefined : 'none' }}
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
            <div className={`absolute top-0 right-0 h-full w-full max-w-md p-3 transition-transform duration-300 ${drawerOpen ? 'translate-x-0' : 'translate-x-full'}`}>
              <InfoPanel player={player} onClose={() => setDrawerOpen(false)} />
            </div>
          </div>
      </>

      {undoNotice && (
        <div role="status" className="fixed bottom-5 left-1/2 z-[90] flex w-[min(92vw,440px)] -translate-x-1/2 items-center gap-3 rounded-2xl border border-white/15 bg-[#111323]/95 px-4 py-3 shadow-2xl backdrop-blur-xl">
          <span className="min-w-0 flex-1 truncate text-xs text-slate-200">{undoNotice.message}</span>
          <button type="button" onClick={() => void runUndo()} className="shrink-0 rounded-lg border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-300/20">Undo</button>
          <button type="button" onClick={() => setUndoNotice(null)} aria-label="Dismiss undo message" className="shrink-0 rounded-lg p-1 text-slate-500 transition hover:bg-white/10 hover:text-white">×</button>
        </div>
      )}

      <LogoutModal
        open={logoutOpen}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          setLogoutOpen(false);
          doSignOut();
        }}
      />

      <OnboardingModal
        open={showOnboarding}
        onComplete={onboarding.completeOnboarding}
        maxNameLength={onboarding.maxNameLength}
      />
    </div>
  );
}
