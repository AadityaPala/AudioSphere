import React, { useRef, useState } from 'react';
import { Plus, Trash2, Menu, X, Music, Library } from 'lucide-react';
import type { Song, Recommendation } from '../types';
import { TrackThumbnail } from './TrackThumbnail';
import { UserAvatar } from './UserAvatar';
import { RgbBorder } from './RgbBorder';
import { useScrollRestore } from '../hooks/useScrollRestore';

interface SidebarProps {
  songs: Song[];
  queueMode?: 'sequential' | 'shuffle';
  handleAdd: (url: string) => Promise<void>;
  handleRemove: (url: string) => void;
  handlePlay: (url: string) => void;
  loading: boolean;
  displayName?: string | null;
  currentTrackUrl?: string | null;
  currentTrack?: Song | null;
  onPlayCurrent?: () => void;
  onSaveCurrent?: () => void;
  isPlaying?: boolean;
  className?: string;
  recommendations?: Recommendation[];
  recommendationsLoading?: boolean;
  onRefreshRecommendations?: () => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  showMobileToggle?: boolean;
}

export function Sidebar({ songs, handleAdd, handleRemove, handlePlay, loading, displayName = null, currentTrackUrl = null, currentTrack = null, onPlayCurrent, onSaveCurrent, isPlaying = false, className = '', recommendations = [], recommendationsLoading = false, onRefreshRecommendations, isOpen: controlledIsOpen, onOpenChange, showMobileToggle = true }: SidebarProps) {
  const [inputUrl, setInputUrl] = useState('');
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen ?? internalIsOpen;
  const setIsOpen = onOpenChange ?? setInternalIsOpen;
  const [activeTab, setActiveTab] = useState<'library' | 'recommendations'>('library');
  const previewRef = useRef<HTMLAudioElement | null>(null);
  const scrollRef = useScrollRestore('library', songs.length >= 0);
  const unsavedCurrentTrack = currentTrack && !songs.some((song) => song.url === currentTrack.url) ? currentTrack : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl) return;
    await handleAdd(inputUrl);
    setInputUrl('');
  };

  return (
    <>
      {showMobileToggle && (
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="xl:hidden fixed bottom-5 left-4 z-50 grid h-11 w-11 place-items-center rounded-2xl border border-white/15 bg-[#101426]/90 text-white shadow-2xl backdrop-blur-xl transition hover:bg-indigo-500/20 active:scale-95"
          aria-label={isOpen ? "Close library" : "Open library"}
          aria-expanded={isOpen}
        >
          {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 h-[100dvh] w-[min(22rem,calc(100vw-2rem))] shrink-0 flex flex-col bg-[#0b0e1a]/95 backdrop-blur-2xl border-r border-white/[0.1] p-4 shadow-2xl transition-transform duration-300 ease-out xl:relative xl:inset-auto xl:z-auto xl:h-full xl:w-full xl:rounded-3xl xl:border xl:bg-white/[0.03] ${
          isOpen ? 'translate-x-0' : '-translate-x-full xl:translate-x-0'
        } ${className}`}
      >
        {/* Brand + Avatar */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <div className="grid place-items-center w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-cyan-400 shadow-lg shadow-indigo-500/30 shrink-0">
              <Music className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-semibold tracking-tight truncate whitespace-nowrap">
              Audio<span className="text-indigo-300">Sphere</span>
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-2 px-1.5 py-1 rounded-full bg-white/[0.06] border border-white/10">
              <UserAvatar name={displayName} size={24} />
            </div>
            {onOpenChange && (
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Close library" className="xl:hidden grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 mb-3 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/20 p-1 shrink-0">
          <button type="button" onClick={() => setActiveTab('library')} className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[10px] font-semibold uppercase tracking-wide transition-all ${activeTab === 'library' ? 'bg-indigo-500/20 text-indigo-100 border border-indigo-400/30' : 'text-slate-400 hover:text-white'}`}><Library className="w-3.5 h-3.5" /> Your Library</button>
          <button type="button" onClick={() => setActiveTab('recommendations')} className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[10px] font-semibold uppercase tracking-wide transition-all ${activeTab === 'recommendations' ? 'bg-indigo-500/20 text-indigo-100 border border-indigo-400/30' : 'text-slate-400 hover:text-white'}`}><Music className="w-3.5 h-3.5" /> Recommendations</button>
        </div>
        {activeTab === 'library' ? (
          <>
        {/* Add song form */}
        <form onSubmit={submit} className="flex gap-2 mb-3 shrink-0">
          <input
            type="text"
            placeholder="Paste YouTube link..."
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            className="flex-1 min-w-0 bg-black/30 border border-white/10 rounded-xl px-3.5 py-2 text-xs placeholder-slate-500 focus:outline-none focus:border-indigo-400/60 focus:bg-black/40 transition-all duration-300"
          />
          <button
            type="submit"
            disabled={loading}
            className="grid place-items-center w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-cyan-400 text-white shadow-lg shadow-indigo-500/30 active:scale-90 transition-all duration-300 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>

        {/* Song list */}
        <ul
          ref={scrollRef as React.RefObject<HTMLUListElement>}
          className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar"
        >
          {songs.length === 0 && !unsavedCurrentTrack && (
            <li className="text-[11px] text-slate-500 text-center py-8">No songs yet. Add a YouTube link above.</li>
          )}
          {unsavedCurrentTrack && (
            <li className="list-none rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.07] p-2.5">
              <div className="flex items-center gap-2">
                <button type="button" onClick={onPlayCurrent} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Open now playing: ${unsavedCurrentTrack.title}`}>
                  <TrackThumbnail title={unsavedCurrentTrack.title} className="h-10 w-10 rounded-xl shadow-md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-white">{unsavedCurrentTrack.title}</span>
                    <span className="block truncate text-[9px] uppercase tracking-wider text-cyan-200/80">Now playing · Not saved</span>
                  </span>
                </button>
                <button type="button" disabled={loading || !onSaveCurrent} onClick={onSaveCurrent} title="Add this track to your library" aria-label="Save currently playing track" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-cyan-300/20 bg-cyan-300/10 text-cyan-100 hover:bg-cyan-300/20 disabled:opacity-50">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </li>
          )}
          {songs.map((song, i) => {
            const isCurrent = currentTrackUrl === song.url;
            const content = (
              <>
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={`Play ${song.title}`}
                  onClick={() => { handlePlay(song.url); setIsOpen(false); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handlePlay(song.url); setIsOpen(false); } }}
                  className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-lg"
                >
                  <span className="text-[11px] font-mono text-slate-500 w-4 shrink-0 whitespace-nowrap">{i + 1}</span>
                  <TrackThumbnail title={song.title} className="w-10 h-10 rounded-xl shadow-md" />
                  <span className="text-xs font-medium text-slate-200 truncate whitespace-nowrap min-w-0">{song.title}</span>
                </div>
                <button
                  onClick={() => handleRemove(song.url)}
                  className="shrink-0 p-1.5 text-slate-500 hover:text-red-300 hover:bg-white/5 rounded-lg transition-all duration-300 opacity-100 xl:opacity-0 group-hover:opacity-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            );
            return (
              <li
                key={song.url}
                className="group list-none"
              >
                {isCurrent ? (
                  <RgbBorder trackId={song.url} isPlaying={isPlaying} isBuffering={false} className="rounded-2xl">
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl border border-transparent bg-white/10 transition-all duration-300">
                      {content}
                    </div>
                  </RgbBorder>
                ) : (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl border border-white/5 bg-white/[0.04] hover:bg-white/10 hover:border-white/15 transition-all duration-300">
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
          </>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
              <span className="text-[10px] uppercase tracking-wider text-slate-400">{recommendations.length} picks for you</span>
              <button type="button" onClick={onRefreshRecommendations} disabled={recommendationsLoading || !onRefreshRecommendations} className="text-[10px] rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-slate-300 hover:bg-indigo-500/20 disabled:opacity-50">{recommendationsLoading ? 'Refreshing…' : 'Refresh'}</button>
            </div>
            <audio ref={previewRef} className="hidden" />
            <ul className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {recommendationsLoading && <li className="py-8 text-center text-xs text-slate-400">Finding music for you…</li>}
              {!recommendationsLoading && recommendations.length === 0 && <li className="py-8 text-center text-xs text-slate-500">Add tracks to your library to discover music.</li>}
              {recommendations.map((rec) => <li key={rec.id} className="flex items-center gap-2 rounded-2xl border border-white/5 bg-white/[0.04] p-2.5">
                {rec.artwork ? <img src={rec.artwork} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" /> : <div className="h-10 w-10 shrink-0 rounded-xl bg-white/10" />}
                <div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-slate-100">{rec.title}</p><p className="truncate text-[10px] text-slate-400">{rec.artist}</p><p className="truncate text-[9px] text-indigo-300/80">{rec.reason}</p></div>
                {rec.previewUrl && <button type="button" title="Play preview" aria-label={`Play preview of ${rec.title}`} onClick={() => { const audio = previewRef.current; if (audio) { audio.pause(); audio.src = rec.previewUrl!; void audio.play().catch((error) => console.warn('Preview playback failed:', error)); } }} className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-indigo-500/20 text-indigo-200 hover:bg-indigo-500 hover:text-white"><Music className="h-3.5 w-3.5" /></button>}
              </li>)}
            </ul>
          </div>
        )}
      </aside>

      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm xl:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
