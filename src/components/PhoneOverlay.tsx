import {
  ArrowLeft,
  BatteryFull,
  Camera,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Film,
  Flame,
  Heart,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Music,
  Phone,
  PhoneCall,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  Video,
  Wifi,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  CameraFilter,
  CapturedPhoto,
  CapturedVideo,
  CharacterId,
  HudSnapshot,
  PhoneAppId,
  SocialAppId,
  SocialPost,
} from '../game/types';
import { SocialVideoPlayer } from './SocialVideoPlayer';

interface PhoneOverlayProps {
  hud: HudSnapshot;
  isPhone?: boolean;
  photos: CapturedPhoto[];
  videos: CapturedVideo[];
  posts: SocialPost[];
  onClose: () => void;
  onCapturePhoto: (filter: CameraFilter, caption?: string) => CapturedPhoto | null;
  onStartVideoRecord: (filter: CameraFilter) => boolean;
  onStopVideoRecord: (caption?: string) => Promise<CapturedVideo | null>;
  onDeletePhoto: (id: string) => void;
  onDeleteVideo: (id: string) => void;
  onPublishPost: (
    app: SocialAppId,
    caption: string,
    media?: { photo?: CapturedPhoto; video?: CapturedVideo },
  ) => void;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onReport911: () => void;
  onCallCrew: (id: CharacterId) => void;
}

const CAMERA_FILTERS: { id: CameraFilter; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'coastal', label: 'Coastal' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'noir', label: 'Noir' },
  { id: 'vivid', label: 'Vivid' },
];

export function PhoneOverlay({
  hud,
  isPhone = false,
  photos,
  videos,
  posts,
  onClose,
  onCapturePhoto,
  onStartVideoRecord,
  onStopVideoRecord,
  onDeletePhoto,
  onDeleteVideo,
  onPublishPost,
  onToggleLike,
  onAddComment,
  onReport911,
  onCallCrew,
}: PhoneOverlayProps) {
  const [activeApp, setActiveApp] = useState<PhoneAppId>('home');
  const [cameraMode, setCameraMode] = useState<'photo' | 'video'>('photo');
  const [cameraFilter, setCameraFilter] = useState<CameraFilter>('coastal');
  const [cameraCaption, setCameraCaption] = useState('');
  const [shutterFlash, setShutterFlash] = useState(false);
  const [lastSnap, setLastSnap] = useState<CapturedPhoto | null>(null);
  const [lastVideo, setLastVideo] = useState<CapturedVideo | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recorderError, setRecorderError] = useState<string | null>(null);

  const [selectedMedia, setSelectedMedia] = useState<{
    kind: 'photo' | 'video';
    id: string;
  } | null>(null);

  // Social post composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerText, setComposerText] = useState('');
  const [composerAttachment, setComposerAttachment] = useState<{
    kind: 'photo' | 'video';
    id: string;
  } | null>(null);
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // PalmaTok spotlight index
  const [tokIndex, setTokIndex] = useState(0);

  const stopRecRef = useRef<() => void>(() => {});

  const activeCharProfile =
    hud.characters.find((c) => c.id === hud.activeCharacter) ?? hud.characters[0];

  const handleStopRecording = async () => {
    if (!isRecording) return;
    setIsRecording(false);
    const created = await onStopVideoRecord(cameraCaption.trim());
    if (created) {
      setLastVideo(created);
      setLastSnap(null);
      setCameraCaption('');
    }
  };
  stopRecRef.current = () => {
    void handleStopRecording();
  };

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return undefined;
    }
    const id = window.setInterval(() => {
      setRecordSeconds((prev) => {
        if (prev + 1 >= 12) {
          stopRecRef.current();
          return 12;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const handleToggleRecord = () => {
    setRecorderError(null);
    if (isRecording) {
      void handleStopRecording();
      return;
    }
    const ok = onStartVideoRecord(cameraFilter);
    if (ok) {
      setIsRecording(true);
      setRecordSeconds(0);
    } else {
      setRecorderError('Video recording is unavailable in this browser.');
    }
  };

  const handleSnap = () => {
    setRecorderError(null);
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 140);
    const created = onCapturePhoto(cameraFilter, cameraCaption.trim());
    if (created) {
      setLastSnap(created);
      setLastVideo(null);
      setCameraCaption('');
    }
  };

  const handleSharePhoto = (app: SocialAppId, photo: CapturedPhoto) => {
    const defaultCap = photo?.caption
      ? photo.caption
      : photo?.isRobberyEvidence
        ? `Caught a live store robbery unfolding in ${photo.district}! #SanPalmaBay #Breaking`
        : `Captured live in ${photo.district} (${photo.filter} lens) #SanPalmaBay`;
    onPublishPost(app, defaultCap, { photo });
    setActiveApp(app);
    if (app === 'palmatok') setTokIndex(0);
  };

  const handleShareVideo = (app: SocialAppId, video: CapturedVideo) => {
    const defaultCap = video?.caption
      ? video.caption
      : video?.isRobberyEvidence
        ? `Recorded a live store robbery in ${video.district}! #SanPalmaBay #Evidence`
        : `Recorded live in ${video.district} (${video.durationSec}s clip) #SanPalmaBay`;
    onPublishPost(app, defaultCap, { video });
    setActiveApp(app);
    if (app === 'palmatok') setTokIndex(0);
  };

  const handlePublishFromComposer = (app: SocialAppId) => {
    const trimmed = composerText.trim();
    const chosenPhoto =
      composerAttachment?.kind === 'photo'
        ? photos.find((p) => p.id === composerAttachment.id)
        : undefined;
    const chosenVideo =
      composerAttachment?.kind === 'video'
        ? videos.find((v) => v.id === composerAttachment.id)
        : undefined;
    if (!trimmed && !chosenPhoto && !chosenVideo) return;
    onPublishPost(
      app,
      trimmed ||
        (chosenVideo
          ? `Live video clip from ${hud.district} #SanPalmaBay`
          : `Live snapshot from ${hud.district} #SanPalmaBay`),
      { photo: chosenPhoto, video: chosenVideo },
    );
    setComposerText('');
    setComposerAttachment(null);
    setComposerOpen(false);
    if (app === 'palmatok') setTokIndex(0);
  };

  const handleSubmitComment = (postId: string) => {
    const text = (commentDrafts[postId] ?? '').trim();
    if (!text) return;
    onAddComment(postId, text);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  const totalMediaCount = photos.length + videos.length;

  // CAMERA VIEWFINDER MODE (Transparent center so user aims directly at the 3D scene!)
  if (activeApp === 'camera') {
    return (
      <div
        className={`pointer-events-none fixed inset-0 z-30 flex flex-col justify-between ${
          isPhone ? 'p-2' : 'p-4 sm:p-6'
        }`}
      >
        {shutterFlash && (
          <div className="pointer-events-none fixed inset-0 z-40 bg-white/70" />
        )}

        {/* Top Camera Viewfinder Bar */}
        <div
          className={`pointer-events-auto mx-auto flex w-full max-w-2xl items-center justify-between gap-2 rounded-2xl border border-white/15 shadow-2xl ${
            isPhone ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'
          }`}
          style={{ backgroundColor: 'rgba(9, 13, 22, 0.88)' }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setActiveApp('home')}
              className={`flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 font-semibold text-slate-200 hover:bg-white/15 disabled:opacity-40 ${
                isPhone ? 'h-7 px-2 text-[11px]' : 'h-8 px-2.5 text-xs'
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Phone</span>
            </button>
            <div className={`flex items-center gap-1.5 font-semibold text-white ${isPhone ? 'text-[11px]' : 'text-xs'}`}>
              {cameraMode === 'video' ? (
                <Video className="h-4 w-4 text-rose-400" />
              ) : (
                <Camera className="h-4 w-4 text-sky-400" />
              )}
              <span>{isPhone ? 'PalmaCam' : 'PalmaCam Pro'}</span>
            </div>
            {isRecording && (
              <span className="flex items-center gap-1.5 rounded bg-rose-600 px-2 py-0.5 text-[11px] font-extrabold text-white tabular-nums">
                <span className="h-2 w-2 rounded-full bg-white" />
                REC 00:{recordSeconds.toString().padStart(2, '0')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-[11px] text-slate-300">
              <MapPin className="h-3 w-3 text-emerald-400" />
              {hud.district}
            </span>
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setActiveApp('gallery')}
              className={`flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 font-semibold text-slate-200 hover:bg-white/15 disabled:opacity-40 ${
                isPhone ? 'h-7 px-2 text-[11px]' : 'h-8 px-2.5 text-xs'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5 text-amber-300" />
              <span>{isPhone ? totalMediaCount : `Gallery (${totalMediaCount})`}</span>
            </button>
            <button
              type="button"
              disabled={isRecording}
              onClick={onClose}
              aria-label="Close phone"
              className={`flex items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-red-500/25 hover:text-red-200 disabled:opacity-40 ${
                isPhone ? 'h-7 w-7' : 'h-8 w-8'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Center Viewfinder Brackets (Completely non-blocking!) */}
        <div
          className={`pointer-events-none relative mx-auto flex w-full items-center justify-center ${
            isPhone ? 'h-28 max-w-xs' : 'h-56 max-w-xl'
          }`}
        >
          <div className="absolute top-0 left-0 h-7 w-7 border-t-2 border-l-2 border-white/75 rounded-tl" />
          <div className="absolute top-0 right-0 h-7 w-7 border-t-2 border-r-2 border-white/75 rounded-tr" />
          <div className="absolute bottom-0 left-0 h-7 w-7 border-b-2 border-l-2 border-white/75 rounded-bl" />
          <div className="absolute bottom-0 right-0 h-7 w-7 border-b-2 border-r-2 border-white/75 rounded-br" />
          <div className="h-8 w-8 rounded-full border border-white/45" />

          {hud.nearbyRobberyActive && (
            <div
              className="absolute -top-9 rounded-lg border border-amber-400/70 px-3 py-1 text-[11px] font-bold tracking-wide text-amber-300 shadow-lg"
              style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
            >
              ROBBERY EVIDENCE IN RANGE · CAPTURE FOR +$150 BONUS
            </div>
          )}
        </div>

        {/* Bottom Camera Controls Dock */}
        <div
          className={`pointer-events-auto mx-auto flex w-full max-w-2xl flex-col rounded-2xl border border-white/15 shadow-2xl ${
            isPhone ? 'gap-1.5 p-2.5' : 'gap-2.5 p-3.5'
          }`}
          style={{ backgroundColor: 'rgba(9, 13, 22, 0.9)' }}
        >
          {/* Mode Toggle + Filter Strip + Quick Caption */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-white/5 p-0.5">
              <button
                type="button"
                disabled={isRecording}
                onClick={() => setCameraMode('photo')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  cameraMode === 'photo'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Camera className="h-3 w-3" />
                <span>Photo</span>
              </button>
              <button
                type="button"
                disabled={isRecording}
                onClick={() => setCameraMode('video')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  cameraMode === 'video'
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Video className="h-3 w-3" />
                <span>Video</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {CAMERA_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  disabled={isRecording}
                  onClick={() => setCameraFilter(f.id)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                    cameraFilter === f.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={cameraCaption}
              onChange={(e) => setCameraCaption(e.target.value)}
              placeholder={cameraMode === 'video' ? 'Video caption...' : 'Photo caption...'}
              maxLength={80}
              className="w-full sm:w-44 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-xs text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
            />
          </div>

          {recorderError && (
            <div className="text-[11px] font-semibold text-rose-300">
              {recorderError}
            </div>
          )}

          {/* Shutter / Record Row & Instant Share */}
          <div className="flex items-center justify-between gap-3">
            {lastVideo ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-rose-400/50">
                  <img
                    src={lastVideo.posterDataUrl}
                    alt="Recorded clip"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute bottom-0.5 right-0.5 rounded bg-black/75 px-1 text-[9px] font-bold text-white">
                    {lastVideo.durationSec}s
                  </span>
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="truncate text-[11px] font-semibold text-emerald-300">
                    Video saved! Share clip:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => handleShareVideo('baygram', lastVideo)}
                      className="rounded bg-pink-500/25 px-2 py-0.5 text-[10px] font-bold text-pink-200 hover:bg-pink-500/40"
                    >
                      BayGram
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareVideo('chirpbay', lastVideo)}
                      className="rounded bg-sky-500/25 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/40"
                    >
                      ChirpBay
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareVideo('palmatok', lastVideo)}
                      className="rounded bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/40"
                    >
                      PalmaTok
                    </button>
                  </div>
                </div>
              </div>
            ) : lastSnap ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={lastSnap.dataUrl}
                  alt="Latest capture"
                  className="h-12 w-20 rounded-lg border border-white/20 object-cover shrink-0"
                />
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="truncate text-[11px] font-semibold text-emerald-300">
                    Photo saved! Share:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => handleSharePhoto('baygram', lastSnap)}
                      className="rounded bg-pink-500/25 px-2 py-0.5 text-[10px] font-bold text-pink-200 hover:bg-pink-500/40"
                    >
                      BayGram
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSharePhoto('chirpbay', lastSnap)}
                      className="rounded bg-sky-500/25 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/40"
                    >
                      ChirpBay
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSharePhoto('palmatok', lastSnap)}
                      className="rounded bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/40"
                    >
                      PalmaTok
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400">
                {cameraMode === 'video'
                  ? 'Press REC to capture live 3D video up to 12s (drag scene to pan)'
                  : 'Drag canvas to aim · Click Shutter to capture 3D view'}
              </div>
            )}

            {cameraMode === 'video' ? (
              <button
                type="button"
                onClick={handleToggleRecord}
                aria-label={isRecording ? 'Stop Recording' : 'Record Video'}
                className={`flex h-12 shrink-0 items-center gap-2 rounded-xl px-5 text-xs font-extrabold tracking-wide shadow-lg transition-transform active:scale-95 ${
                  isRecording
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : 'bg-white text-slate-950 hover:bg-rose-400 hover:text-white'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-white" />
                    <span>STOP ({recordSeconds}s)</span>
                  </>
                ) : (
                  <>
                    <Video className="h-4 w-4 text-rose-500" />
                    <span>REC</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSnap}
                aria-label="Take Photo"
                className="flex h-12 shrink-0 items-center gap-2 rounded-xl bg-white px-5 text-xs font-extrabold tracking-wide text-slate-950 shadow-lg transition-transform active:scale-95 hover:bg-amber-300"
              >
                <Camera className="h-4 w-4" />
                <span>SHUTTER</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // SMARTPHONE BEZEL SHELL (Home, Gallery, BayGram, ChirpBay, PalmaTok, Contacts)
  const appTitles: Record<PhoneAppId, string> = {
    home: 'PalmaOS',
    camera: 'Camera',
    gallery: 'Photos & Videos',
    baygram: 'BayGram',
    chirpbay: 'ChirpBay',
    palmatok: 'PalmaTok',
    contacts: 'Phone & 911',
  };

  const baygramPosts = posts.filter((p) => p.app === 'baygram');
  const chirpbayPosts = posts.filter((p) => p.app === 'chirpbay');
  const palmatokPosts = posts.filter((p) => p.app === 'palmatok');

  const selectedPhoto =
    selectedMedia?.kind === 'photo'
      ? photos.find((p) => p.id === selectedMedia.id) ?? null
      : null;
  const selectedVideo =
    selectedMedia?.kind === 'video'
      ? videos.find((v) => v.id === selectedMedia.id) ?? null
      : null;

  const renderAttachmentPicker = (accentBorder: string) => {
    if (photos.length === 0 && videos.length === 0) {
      return (
        <button
          type="button"
          onClick={() => setActiveApp('camera')}
          className="rounded-lg border border-dashed border-white/20 py-2 text-[11px] font-semibold text-slate-300 hover:bg-white/5"
        >
          + Record a 3D video or snap a photo first
        </button>
      );
    }
    return (
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {videos.map((v) => {
          const active =
            composerAttachment?.kind === 'video' &&
            composerAttachment.id === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() =>
                setComposerAttachment(active ? null : { kind: 'video', id: v.id })
              }
              className={`relative shrink-0 overflow-hidden rounded-lg border-2 ${
                active
                  ? accentBorder
                  : 'border-transparent opacity-70 hover:opacity-100'
              }`}
            >
              <img src={v.posterDataUrl} alt="Video" className="h-12 w-16 object-cover" />
              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/80 px-1 text-[8px] font-bold text-rose-300">
                {v.durationSec}s
              </span>
            </button>
          );
        })}
        {photos.map((ph) => {
          const active =
            composerAttachment?.kind === 'photo' &&
            composerAttachment.id === ph.id;
          return (
            <button
              key={ph.id}
              type="button"
              onClick={() =>
                setComposerAttachment(active ? null : { kind: 'photo', id: ph.id })
              }
              className={`shrink-0 overflow-hidden rounded-lg border-2 ${
                active
                  ? accentBorder
                  : 'border-transparent opacity-70 hover:opacity-100'
              }`}
            >
              <img src={ph.dataUrl} alt="Photo" className="h-12 w-16 object-cover" />
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className={`pointer-events-auto fixed z-30 flex flex-col overflow-hidden border-2 border-slate-700 bg-slate-950 shadow-2xl ${
        isPhone
          ? 'bottom-2 right-2 h-[min(440px,calc(100dvh-4rem))] w-[min(278px,calc(100vw-1rem))] rounded-[22px]'
          : 'bottom-3 right-3 sm:bottom-5 sm:right-5 h-[585px] max-h-[calc(100vh-5rem)] w-[348px] max-w-[calc(100vw-1.5rem)] rounded-[28px]'
      }`}
    >
      {/* Top Status Bar */}
      <div
        className={`flex items-center justify-between border-b border-white/10 bg-slate-900 font-semibold text-slate-200 ${
          isPhone ? 'px-3 py-1.5 text-[10px]' : 'px-4 py-2 text-[11px]'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="tabular-nums">{hud.timeString}</span>
          <span className="text-slate-500">·</span>
          <span className="truncate max-w-[105px] text-sky-300">{hud.district}</span>
        </div>
        <div className="flex items-center gap-2 text-slate-300">
          <Wifi className="h-3.5 w-3.5 text-emerald-400" />
          <BatteryFull className="h-4 w-4 text-emerald-400" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Phone (P)"
            className="ml-1 flex h-5 w-5 items-center justify-center rounded bg-white/10 text-slate-300 hover:bg-red-500/30 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* App Header Bar */}
      {activeApp !== 'home' && (
        <div
          className={`flex items-center justify-between border-b border-white/10 bg-slate-900/80 ${
            isPhone ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setSelectedMedia(null);
              setComposerOpen(false);
              setActiveApp('home');
            }}
            className="flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-white/15"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </button>
          <span className="font-display text-sm font-bold text-white">
            {appTitles[activeApp]}
          </span>
          {(activeApp === 'baygram' || activeApp === 'chirpbay' || activeApp === 'palmatok') ? (
            <button
              type="button"
              onClick={() => setComposerOpen((v) => !v)}
              className="flex items-center gap-1 rounded-lg bg-sky-500/25 px-2.5 py-1 text-xs font-bold text-sky-200 hover:bg-sky-500/40"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Post</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveApp('camera')}
              className="flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-xs font-semibold text-amber-300 hover:bg-white/15"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Main Screen Content */}
      <div className="flex-1 overflow-y-auto bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
        {/* HOME SCREEN */}
        {activeApp === 'home' && (
          <div className={`flex h-full flex-col justify-between ${isPhone ? 'p-2.5 gap-2' : 'p-4'}`}>
            <div className={`flex flex-col ${isPhone ? 'gap-2' : 'gap-3'}`}>
              {/* Owner / Cash Card */}
              <div
                className={`flex items-center justify-between rounded-2xl border border-white/10 bg-slate-900/90 ${
                  isPhone ? 'p-2' : 'p-3'
                }`}
              >
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Signed in as
                  </div>
                  <div className={`font-display font-extrabold text-white ${isPhone ? 'text-sm' : 'text-base'}`}>
                    {activeCharProfile?.name ?? hud.activeCharacterName}
                  </div>
                  <div
                    className={`font-semibold ${isPhone ? 'text-[10px]' : 'text-[11px]'}`}
                    style={{ color: activeCharProfile?.accentColor ?? '#38bdf8' }}
                  >
                    {activeCharProfile?.title}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    BayPay
                  </div>
                  <div
                    className={`font-display font-extrabold text-emerald-400 tabular-nums ${
                      isPhone ? 'text-base' : 'text-lg'
                    }`}
                  >
                    ${hud.cash.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Active Robbery Alert Banner */}
              {hud.activeRobberyStore && (
                <div className="flex flex-col gap-2 rounded-2xl border border-amber-400/50 bg-amber-950/50 p-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>HOLDUP IN PROGRESS: {hud.activeRobberyStore}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={onReport911}
                      className="flex-1 rounded-lg bg-amber-400 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-amber-300"
                    >
                      Call 911 (+$100)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCameraMode('video');
                        setActiveApp('camera');
                      }}
                      className="flex-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/20"
                    >
                      Film Evidence
                    </button>
                  </div>
                </div>
              )}

              {/* App Grid (2x3) */}
              <div className={`grid grid-cols-3 pt-1 ${isPhone ? 'gap-2' : 'gap-3'}`}>
                <button
                  type="button"
                  onClick={() => setActiveApp('camera')}
                  className={`flex flex-col items-center rounded-2xl border border-white/10 bg-slate-900/80 transition-colors hover:border-sky-400/60 hover:bg-slate-800 ${
                    isPhone ? 'gap-1 p-2' : 'gap-1.5 p-3'
                  }`}
                >
                  <div
                    className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow ${
                      isPhone ? 'h-9 w-9' : 'h-11 w-11'
                    }`}
                  >
                    <Camera className={isPhone ? 'h-4 w-4' : 'h-5 w-5'} />
                  </div>
                  <span className={`font-semibold text-slate-100 ${isPhone ? 'text-[10px]' : 'text-[11px]'}`}>
                    Camera
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveApp('gallery')}
                  className={`relative flex flex-col items-center rounded-2xl border border-white/10 bg-slate-900/80 transition-colors hover:border-amber-400/60 hover:bg-slate-800 ${
                    isPhone ? 'gap-1 p-2' : 'gap-1.5 p-3'
                  }`}
                >
                  <div
                    className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow ${
                      isPhone ? 'h-9 w-9' : 'h-11 w-11'
                    }`}
                  >
                    <Film className={isPhone ? 'h-4 w-4' : 'h-5 w-5'} />
                  </div>
                  <span className={`font-semibold text-slate-100 ${isPhone ? 'text-[10px]' : 'text-[11px]'}`}>
                    Media ({totalMediaCount})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveApp('baygram')}
                  className={`flex flex-col items-center rounded-2xl border border-white/10 bg-slate-900/80 transition-colors hover:border-pink-400/60 hover:bg-slate-800 ${
                    isPhone ? 'gap-1 p-2' : 'gap-1.5 p-3'
                  }`}
                >
                  <div
                    className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 via-rose-500 to-amber-400 text-white shadow ${
                      isPhone ? 'h-9 w-9' : 'h-11 w-11'
                    }`}
                  >
                    <Sparkles className={isPhone ? 'h-4 w-4' : 'h-5 w-5'} />
                  </div>
                  <span className={`font-semibold text-slate-100 ${isPhone ? 'text-[10px]' : 'text-[11px]'}`}>
                    BayGram
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveApp('chirpbay')}
                  className={`flex flex-col items-center rounded-2xl border border-white/10 bg-slate-900/80 transition-colors hover:border-cyan-400/60 hover:bg-slate-800 ${
                    isPhone ? 'gap-1 p-2' : 'gap-1.5 p-3'
                  }`}
                >
                  <div
                    className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-sky-600 text-white shadow ${
                      isPhone ? 'h-9 w-9' : 'h-11 w-11'
                    }`}
                  >
                    <MessageCircle className={isPhone ? 'h-4 w-4' : 'h-5 w-5'} />
                  </div>
                  <span className={`font-semibold text-slate-100 ${isPhone ? 'text-[10px]' : 'text-[11px]'}`}>
                    ChirpBay
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTokIndex(0);
                    setActiveApp('palmatok');
                  }}
                  className={`flex flex-col items-center rounded-2xl border border-white/10 bg-slate-900/80 transition-colors hover:border-emerald-400/60 hover:bg-slate-800 ${
                    isPhone ? 'gap-1 p-2' : 'gap-1.5 p-3'
                  }`}
                >
                  <div
                    className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow ${
                      isPhone ? 'h-9 w-9' : 'h-11 w-11'
                    }`}
                  >
                    <Clapperboard className={isPhone ? 'h-4 w-4' : 'h-5 w-5'} />
                  </div>
                  <span className={`font-semibold text-slate-100 ${isPhone ? 'text-[10px]' : 'text-[11px]'}`}>
                    PalmaTok
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveApp('contacts')}
                  className={`flex flex-col items-center rounded-2xl border border-white/10 bg-slate-900/80 transition-colors hover:border-red-400/60 hover:bg-slate-800 ${
                    isPhone ? 'gap-1 p-2' : 'gap-1.5 p-3'
                  }`}
                >
                  <div
                    className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 text-white shadow ${
                      isPhone ? 'h-9 w-9' : 'h-11 w-11'
                    }`}
                  >
                    <Phone className={isPhone ? 'h-4 w-4' : 'h-5 w-5'} />
                  </div>
                  <span className={`font-semibold text-slate-100 ${isPhone ? 'text-[10px]' : 'text-[11px]'}`}>
                    Phone / 911
                  </span>
                </button>
              </div>
            </div>

            {!isPhone && (
              <div className="rounded-xl border border-white/5 bg-slate-900/60 px-3 py-2 text-center text-[10px] text-slate-400">
                Press <strong className="text-slate-200">P</strong> or{' '}
                <strong className="text-slate-200">Esc</strong> anytime to pocket your phone
              </div>
            )}
          </div>
        )}

        {/* GALLERY APP (PHOTOS + VIDEOS) */}
        {activeApp === 'gallery' && (
          <div className="p-3.5">
            {selectedVideo ? (
              <div className="flex flex-col gap-3">
                <SocialVideoPlayer
                  videoUrl={selectedVideo.videoUrl}
                  posterDataUrl={selectedVideo.posterDataUrl}
                  durationSec={selectedVideo.durationSec}
                  className="h-48 w-full rounded-xl border border-white/15"
                />
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="font-semibold text-white">{selectedVideo.district}</span>
                  <span>
                    {selectedVideo.durationSec}s · {selectedVideo.timestamp}
                  </span>
                </div>
                {selectedVideo?.caption && (
                  <p className="rounded-lg bg-white/5 p-2 text-xs text-slate-200">
                    {selectedVideo.caption}
                  </p>
                )}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleShareVideo('baygram', selectedVideo)}
                    className="rounded-lg bg-pink-500/25 py-1.5 text-[11px] font-bold text-pink-200 hover:bg-pink-500/40"
                  >
                    BayGram
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareVideo('chirpbay', selectedVideo)}
                    className="rounded-lg bg-sky-500/25 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/40"
                  >
                    ChirpBay
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareVideo('palmatok', selectedVideo)}
                    className="rounded-lg bg-emerald-500/25 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/40"
                  >
                    PalmaTok
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedMedia(null)}
                    className="flex-1 rounded-lg border border-white/10 bg-white/5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/15"
                  >
                    Back to Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteVideo(selectedVideo.id);
                      setSelectedMedia(null);
                    }}
                    className="flex items-center justify-center gap-1 rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/35"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ) : selectedPhoto ? (
              <div className="flex flex-col gap-3">
                <img
                  src={selectedPhoto.dataUrl}
                  alt={selectedPhoto?.caption || 'Captured photo'}
                  className="w-full rounded-xl border border-white/15 object-cover"
                />
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="font-semibold text-white">{selectedPhoto.district}</span>
                  <span>
                    {selectedPhoto.filter} · {selectedPhoto.timestamp}
                  </span>
                </div>
                {selectedPhoto?.caption && (
                  <p className="rounded-lg bg-white/5 p-2 text-xs text-slate-200">
                    {selectedPhoto.caption}
                  </p>
                )}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSharePhoto('baygram', selectedPhoto)}
                    className="rounded-lg bg-pink-500/25 py-1.5 text-[11px] font-bold text-pink-200 hover:bg-pink-500/40"
                  >
                    BayGram
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSharePhoto('chirpbay', selectedPhoto)}
                    className="rounded-lg bg-sky-500/25 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/40"
                  >
                    ChirpBay
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSharePhoto('palmatok', selectedPhoto)}
                    className="rounded-lg bg-emerald-500/25 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/40"
                  >
                    PalmaTok
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedMedia(null)}
                    className="flex-1 rounded-lg border border-white/10 bg-white/5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/15"
                  >
                    Back to Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeletePhoto(selectedPhoto.id);
                      setSelectedMedia(null);
                    }}
                    className="flex items-center justify-center gap-1 rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/35"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ) : totalMediaCount === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                <Film className="h-10 w-10 text-slate-500" />
                <div className="text-sm font-semibold text-slate-200">
                  No photos or videos yet
                </div>
                <p className="max-w-[225px] text-xs text-slate-400">
                  Open PalmaCam to snap photos or record live 3D videos of San Palma Bay & share them on social media.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveApp('camera')}
                  className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-white hover:bg-sky-400"
                >
                  Open Camera
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {videos.map((vid) => (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => setSelectedMedia({ kind: 'video', id: vid.id })}
                    className="group relative overflow-hidden rounded-xl border border-rose-400/30 bg-slate-900 text-left"
                  >
                    <img
                      src={vid.posterDataUrl}
                      alt={vid.district}
                      className="h-24 w-full object-cover"
                    />
                    <span className="absolute top-1.5 right-1.5 flex items-center gap-1 rounded bg-rose-600/90 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                      <Video className="h-2.5 w-2.5" />
                      {vid.durationSec}s
                    </span>
                    {vid.isRobberyEvidence && (
                      <span className="absolute top-1.5 left-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950">
                        EVIDENCE
                      </span>
                    )}
                    <div className="p-1.5 text-[10px] font-medium text-slate-300 truncate">
                      {vid.district}
                    </div>
                  </button>
                ))}
                {photos.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setSelectedMedia({ kind: 'photo', id: photo.id })}
                    className="group relative overflow-hidden rounded-xl border border-white/10 bg-slate-900 text-left"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={photo.district}
                      className="h-24 w-full object-cover"
                    />
                    {photo.isRobberyEvidence && (
                      <span className="absolute top-1.5 left-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950">
                        EVIDENCE
                      </span>
                    )}
                    <div className="p-1.5 text-[10px] font-medium text-slate-300 truncate">
                      {photo.district}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* BAYGRAM (PHOTO & VIDEO REEL FEED) */}
        {activeApp === 'baygram' && (
          <div className="flex flex-col gap-3 p-3">
            {composerOpen && (
              <div className="flex flex-col gap-2 rounded-2xl border border-pink-400/35 bg-slate-900 p-3">
                <div className="text-xs font-bold text-pink-300">New BayGram Post</div>
                <textarea
                  rows={2}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder="Write a caption..."
                  className="w-full rounded-lg border border-white/10 bg-slate-950 p-2 text-xs text-white placeholder-slate-400 focus:border-pink-400 focus:outline-none"
                />
                {renderAttachmentPicker('border-pink-400')}
                <button
                  type="button"
                  onClick={() => handlePublishFromComposer('baygram')}
                  className="rounded-lg bg-gradient-to-r from-pink-500 to-amber-500 py-1.5 text-xs font-extrabold text-white"
                >
                  Share to BayGram
                </button>
              </div>
            )}

            {baygramPosts.map((post) => (
              <div
                key={post.id}
                className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/90"
              >
                <div className="flex items-center justify-between px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold text-white"
                      style={{ backgroundColor: post.avatarColor }}
                    >
                      {post.authorName[0]}
                    </div>
                    <div className="leading-tight">
                      <div className="text-xs font-bold text-white">{post.authorName}</div>
                      <div className="text-[10px] text-slate-400">{post.district}</div>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500">{post.time}</span>
                </div>

                {post.mediaType === 'video' && (post.videoUrl || post.videoScene) ? (
                  <SocialVideoPlayer
                    videoUrl={post.videoUrl}
                    posterDataUrl={post.posterDataUrl}
                    videoScene={post.videoScene}
                    durationSec={post.videoDurationSec}
                    className="h-44 w-full"
                    autoPlay={false}
                  />
                ) : post.photoDataUrl ? (
                  <img
                    src={post.photoDataUrl}
                    alt={post?.caption || 'BayGram post photo'}
                    className="h-44 w-full object-cover"
                  />
                ) : (
                  <div
                    className={`flex h-32 w-full flex-col justify-end p-3 ${
                      post.accentGradient || 'bg-gradient-to-br from-sky-600 to-indigo-800'
                    }`}
                  >
                    {post.tag && (
                      <span className="w-fit rounded bg-black/45 px-2 py-0.5 text-[10px] font-bold text-white">
                        {post.tag}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-2 p-3">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => onToggleLike(post.id)}
                      className={`flex items-center gap-1 text-xs font-bold ${
                        post.likedByPlayer ? 'text-pink-400' : 'text-slate-300 hover:text-pink-300'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${post.likedByPlayer ? 'fill-pink-400' : ''}`}
                      />
                      <span>{post.likes}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCommentsPostId((cur) => (cur === post.id ? null : post.id))
                      }
                      className="flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>{post.comments.length}</span>
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-200">
                    <strong className="mr-1.5 text-white">{post.handle}</strong>
                    {post?.caption ?? ''}
                  </p>

                  {openCommentsPostId === post.id && (
                    <div className="mt-1 flex flex-col gap-1.5 border-t border-white/10 pt-2">
                      {post.comments.map((c) => (
                        <div key={c.id} className="text-[11px] text-slate-300">
                          <strong className="mr-1 text-white">{c.handle}</strong>
                          <span>{c.text}</span>
                        </div>
                      ))}
                      <div className="flex gap-1.5 pt-1">
                        <input
                          type="text"
                          value={commentDrafts[post.id] ?? ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({
                              ...prev,
                              [post.id]: e.target.value,
                            }))
                          }
                          placeholder="Add comment..."
                          className="flex-1 rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1 text-[11px] text-white placeholder-slate-500 focus:border-pink-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSubmitComment(post.id)}
                          className="rounded-lg bg-pink-500/30 px-2.5 text-pink-200 hover:bg-pink-500/50"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CHIRPBAY (MICROBLOG, VIDEOS & LIVE SCANNER) */}
        {activeApp === 'chirpbay' && (
          <div className="flex flex-col gap-2.5 p-3">
            <div className="flex flex-col gap-2 rounded-2xl border border-cyan-400/25 bg-slate-900 p-3">
              <textarea
                rows={2}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                placeholder="What's happening in San Palma Bay?"
                maxLength={180}
                className="w-full rounded-lg border border-white/10 bg-slate-950 p-2 text-xs text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none"
              />
              {(photos.length > 0 || videos.length > 0) &&
                renderAttachmentPicker('border-cyan-400')}
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-400">
                  Posting as {activeCharProfile?.name}
                </span>
                <button
                  type="button"
                  onClick={() => handlePublishFromComposer('chirpbay')}
                  className="rounded-lg bg-cyan-500 px-3 py-1 text-xs font-extrabold text-slate-950 hover:bg-cyan-400"
                >
                  Chirp
                </button>
              </div>
            </div>

            {chirpbayPosts.map((post) => (
              <div
                key={post.id}
                className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-slate-900/90 p-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
                      style={{ backgroundColor: post.avatarColor }}
                    >
                      {post.authorName[0]}
                    </div>
                    <div className="min-w-0 leading-tight">
                      <div className="truncate text-xs font-bold text-white">
                        {post.authorName}
                      </div>
                      <div className="truncate text-[10px] text-slate-400">
                        {post.handle} · {post.time}
                      </div>
                    </div>
                  </div>
                  {post.tag && (
                    <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-300">
                      {post.tag}
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-slate-100">{post?.caption ?? ''}</p>

                {post.mediaType === 'video' && (post.videoUrl || post.videoScene) ? (
                  <SocialVideoPlayer
                    videoUrl={post.videoUrl}
                    posterDataUrl={post.posterDataUrl}
                    videoScene={post.videoScene}
                    durationSec={post.videoDurationSec}
                    className="h-36 w-full rounded-xl border border-white/10"
                    autoPlay={false}
                    compact
                  />
                ) : post.photoDataUrl ? (
                  <img
                    src={post.photoDataUrl}
                    alt="Chirp attachment"
                    className="h-36 w-full rounded-xl border border-white/10 object-cover"
                  />
                ) : null}

                <div className="flex items-center gap-4 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onToggleLike(post.id)}
                    className={`flex items-center gap-1 text-[11px] font-bold ${
                      post.likedByPlayer ? 'text-rose-400' : 'text-slate-400 hover:text-rose-300'
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${post.likedByPlayer ? 'fill-rose-400' : ''}`}
                    />
                    <span>{post.likes}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenCommentsPostId((cur) => (cur === post.id ? null : post.id))
                    }
                    className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-cyan-300"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{post.comments.length} Replies</span>
                  </button>
                </div>

                {openCommentsPostId === post.id && (
                  <div className="flex flex-col gap-1.5 border-t border-white/10 pt-2">
                    {post.comments.map((c) => (
                      <div key={c.id} className="text-[11px] text-slate-300">
                        <strong className="mr-1 text-cyan-300">{c.handle}</strong>
                        <span>{c.text}</span>
                      </div>
                    ))}
                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        value={commentDrafts[post.id] ?? ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        placeholder="Chirp a reply..."
                        className="flex-1 rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1 text-[11px] text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSubmitComment(post.id)}
                        className="rounded-lg bg-cyan-500/30 px-2.5 text-cyan-200 hover:bg-cyan-500/50"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* PALMATOK (VERTICAL VIDEO CLIPS FEED) */}
        {activeApp === 'palmatok' && (
          <div className="flex h-full flex-col gap-2.5 p-3">
            {composerOpen && (
              <div className="flex flex-col gap-2 rounded-2xl border border-emerald-400/35 bg-slate-900 p-3">
                <div className="text-xs font-bold text-emerald-300">
                  Create PalmaTok Video Clip
                </div>
                <textarea
                  rows={2}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder="Describe your clip..."
                  className="w-full rounded-lg border border-white/10 bg-slate-950 p-2 text-xs text-white placeholder-slate-400 focus:border-emerald-400 focus:outline-none"
                />
                {renderAttachmentPicker('border-emerald-400')}
                <button
                  type="button"
                  onClick={() => handlePublishFromComposer('palmatok')}
                  className="rounded-lg bg-emerald-500 py-1.5 text-xs font-extrabold text-slate-950"
                >
                  Publish Clip
                </button>
              </div>
            )}

            {palmatokPosts.length > 0 && (() => {
              const safeIdx =
                ((tokIndex % palmatokPosts.length) + palmatokPosts.length) %
                palmatokPosts.length;
              const clip = palmatokPosts[safeIdx];
              const isVideoClip = Boolean(clip.videoUrl || clip.videoScene);
              return (
                <div
                  className={`relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-slate-900 ${
                    isPhone ? 'min-h-[250px]' : 'min-h-[395px]'
                  }`}
                >
                  {isVideoClip ? (
                    <SocialVideoPlayer
                      key={clip.id}
                      videoUrl={clip.videoUrl}
                      posterDataUrl={clip.posterDataUrl}
                      videoScene={clip.videoScene}
                      durationSec={clip.videoDurationSec}
                      className="absolute inset-0 h-full w-full"
                      autoPlay
                      compact
                    />
                  ) : clip.photoDataUrl ? (
                    <img
                      src={clip.photoDataUrl}
                      alt={clip?.caption || 'PalmaTok photo clip'}
                      className="absolute inset-0 h-full w-full object-cover opacity-80"
                    />
                  ) : (
                    <div
                      className={`absolute inset-0 ${
                        clip.accentGradient ||
                        'bg-gradient-to-br from-emerald-600 via-teal-800 to-slate-950'
                      }`}
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35" />

                  {/* Top Clip Bar */}
                  <div className="relative z-10 flex items-center justify-between p-3 pointer-events-none">
                    <span className="inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[10px] font-bold text-emerald-300 ml-14">
                      <Flame className="h-3 w-3" />
                      {clip.tag || '#Trending'}
                    </span>
                    <div className="pointer-events-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setTokIndex((i) => i - 1)}
                        aria-label="Previous clip"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/65 text-white hover:bg-black/90"
                      >
                        <ChevronUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTokIndex((i) => i + 1)}
                        aria-label="Next clip"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/65 text-white hover:bg-black/90"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Bottom Clip Caption + Actions */}
                  <div className="relative z-10 flex flex-col gap-2 px-3.5 pb-11 pt-3 pointer-events-none">
                    <div className="flex items-end justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-white drop-shadow">
                          {clip.handle} ·{' '}
                          <span className="text-slate-200 font-normal">{clip.district}</span>
                        </div>
                        <p className="mt-1 text-xs leading-snug text-slate-100 drop-shadow">
                          {clip?.caption ?? ''}
                        </p>
                        <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300">
                          <Music className="h-3 w-3" />
                          <span>
                            San Palma Radio Mix · Clip {safeIdx + 1}/{palmatokPosts.length}
                          </span>
                        </div>
                      </div>

                      <div className="pointer-events-auto flex flex-col items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleLike(clip.id)}
                          className="flex flex-col items-center gap-0.5 text-white"
                        >
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-black/65">
                            <Heart
                              className={`h-4 w-4 ${
                                clip.likedByPlayer ? 'fill-rose-400 text-rose-400' : 'text-white'
                              }`}
                            />
                          </div>
                          <span className="text-[10px] font-bold">{clip.likes}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenCommentsPostId((cur) => (cur === clip.id ? null : clip.id))
                          }
                          className="flex flex-col items-center gap-0.5 text-white"
                        >
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-black/65">
                            <MessageCircle className="h-4 w-4" />
                          </div>
                          <span className="text-[10px] font-bold">{clip.comments.length}</span>
                        </button>
                      </div>
                    </div>

                    {openCommentsPostId === clip.id && (
                      <div className="pointer-events-auto mt-1 flex flex-col gap-1.5 rounded-xl border border-white/15 bg-slate-950/95 p-2.5">
                        {clip.comments.map((c) => (
                          <div key={c.id} className="text-[11px] text-slate-200">
                            <strong className="mr-1 text-emerald-300">{c.handle}</strong>
                            <span>{c.text}</span>
                          </div>
                        ))}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={commentDrafts[clip.id] ?? ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [clip.id]: e.target.value,
                              }))
                            }
                            placeholder="Drop a comment..."
                            className="flex-1 rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px] text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSubmitComment(clip.id)}
                            className="rounded-lg bg-emerald-500/30 px-2 text-emerald-200 hover:bg-emerald-500/50"
                          >
                            <Send className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* CONTACTS & 911 DISPATCH */}
        {activeApp === 'contacts' && (
          <div className="flex flex-col gap-3 p-3.5">
            <div className="rounded-2xl border border-amber-400/35 bg-slate-900 p-3.5">
              <div className="flex items-center gap-2 text-sm font-extrabold text-amber-300">
                <ShieldAlert className="h-4 w-4" />
                <span>SPPD 911 Dispatch</span>
              </div>
              <p className="mt-1 text-xs text-slate-300">
                {hud.activeRobberyStore
                  ? `Active store robbery detected at ${hud.activeRobberyStore}! Report now to dispatch officers and earn a $100 citizen tip.`
                  : 'Watch nearby shops. About 1 in 5 suspicious visitors may pull a mask inside—call 911 or stop them yourself for $450.'}
              </p>
              <button
                type="button"
                onClick={onReport911}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
              >
                <PhoneCall className="h-4 w-4" />
                <span>Report Robbery to 911</span>
              </button>
            </div>

            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
              Crew Speed Dial
            </div>

            {hud.characters.map((ch) => (
              <div
                key={ch.id}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-slate-900/90 p-3"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-extrabold text-slate-950"
                    style={{ backgroundColor: ch.accentColor }}
                  >
                    {ch.name[0]}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">{ch.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {ch.title} · <span className="text-sky-300">{ch.district}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onCallCrew(ch.id)}
                  className="flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                >
                  <Phone className="h-3 w-3" />
                  <span>Call</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
