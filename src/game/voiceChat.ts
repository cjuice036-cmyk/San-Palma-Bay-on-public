import type { VoiceSignalPayload } from './multiplayerClient';

interface PeerAudioEntry {
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingIce: RTCIceCandidateInit[];
  connected: boolean;
}

export interface VoiceChatCallbacks {
  sendSignal: (to: string, signal: VoiceSignalPayload) => void;
  sendState: (enabled: boolean, muted: boolean) => void;
  sendSpeaking: (speaking: boolean) => void;
  onStatusChange: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class VoiceChatManager {
  private selfPlayerId = '';
  private joined = false;
  private muted = false;
  private speaking = false;
  private listenOnly = false;
  private errorMessage: string | null = null;
  private outputVolume = 0.85;
  private outputMuted = false;

  private localStream: MediaStream | null = null;
  private vadCtx: AudioContext | null = null;
  private vadAnalyser: AnalyserNode | null = null;
  private vadData: Uint8Array<ArrayBuffer> | null = null;
  private vadTimer: number | null = null;
  private peers = new Map<string, PeerAudioEntry>();

  constructor(private readonly callbacks: VoiceChatCallbacks) {}

  public isJoined(): boolean {
    return this.joined;
  }

  public isMuted(): boolean {
    return this.muted || this.listenOnly;
  }

  public isSpeaking(): boolean {
    return this.speaking && this.joined && !this.isMuted();
  }

  public getConnectedPeersCount(): number {
    let count = 0;
    for (const p of this.peers.values()) {
      if (p.connected) count++;
    }
    return count;
  }

  public getError(): string | null {
    return this.errorMessage;
  }

  public setOutputAudio(volume: number, muted: boolean): void {
    this.outputVolume = Math.max(0, Math.min(1, volume));
    this.outputMuted = muted;
    const effective = this.outputMuted ? 0 : this.outputVolume;
    for (const p of this.peers.values()) {
      p.audioEl.volume = effective;
      p.audioEl.muted = this.outputMuted;
    }
  }

  public async join(selfPlayerId: string, voicePeerIds: string[]): Promise<void> {
    if (this.joined) return;
    this.selfPlayerId = selfPlayerId;
    this.errorMessage = null;
    this.listenOnly = false;

    if (typeof window === 'undefined' || typeof RTCPeerConnection === 'undefined') {
      this.errorMessage = 'Voice chat is not supported in this browser.';
      this.callbacks.onStatusChange();
      return;
    }

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        this.muted = false;
        this.setupLocalVad(this.localStream);
      } catch (err) {
        this.localStream = null;
        this.listenOnly = true;
        this.muted = true;
        this.errorMessage =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Mic blocked — joined in Listen-Only mode'
            : 'No mic found — joined in Listen-Only mode';
      }
    } else {
      this.listenOnly = true;
      this.muted = true;
      this.errorMessage = 'Mic unavailable — joined in Listen-Only mode';
    }

    this.joined = true;
    this.callbacks.sendState(true, this.isMuted());

    for (const peerId of voicePeerIds) {
      if (peerId && peerId !== this.selfPlayerId) {
        this.syncPeer(peerId, true);
      }
    }

    this.callbacks.onStatusChange();
  }

  public leave(): void {
    if (!this.joined) return;
    this.joined = false;
    this.speaking = false;
    this.listenOnly = false;
    this.errorMessage = null;

    this.teardownLocalVad();
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }

    for (const peerId of Array.from(this.peers.keys())) {
      this.removePeer(peerId);
    }

    this.callbacks.sendSpeaking(false);
    this.callbacks.sendState(false, true);
    this.callbacks.onStatusChange();
  }

  public async toggleMute(): Promise<void> {
    if (!this.joined) return;
    if (this.listenOnly && this.muted) {
      // Attempt to acquire microphone if user clicks unmute from listen-only mode
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          this.localStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
          this.listenOnly = false;
          this.errorMessage = null;
          this.setupLocalVad(this.localStream);
          for (const entry of this.peers.values()) {
            for (const track of this.localStream.getAudioTracks()) {
              entry.pc.addTrack(track, this.localStream);
            }
          }
        } catch {
          this.errorMessage = 'Microphone permission required to speak';
          this.callbacks.onStatusChange();
          return;
        }
      } else {
        return;
      }
    }

    this.muted = !this.muted;
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !this.muted;
      }
    }
    if (this.muted && this.speaking) {
      this.speaking = false;
      this.callbacks.sendSpeaking(false);
    }
    this.callbacks.sendState(true, this.isMuted());
    this.callbacks.onStatusChange();
  }

  public syncPeer(peerId: string, remoteVoiceEnabled: boolean): void {
    if (!this.joined || !peerId || peerId === this.selfPlayerId) return;
    if (!remoteVoiceEnabled) {
      this.removePeer(peerId);
      this.callbacks.onStatusChange();
      return;
    }
    const existing = this.peers.get(peerId);
    if (existing) return;

    const entry = this.createPeerEntry(peerId);
    this.peers.set(peerId, entry);

    // Deterministic initiator avoids simultaneous offer glare; if listenOnly, initiate or accept cleanly
    const shouldOffer = this.selfPlayerId < peerId;
    if (shouldOffer) {
      void this.initiateOffer(peerId, entry);
    }
  }

  public removePeer(peerId: string): void {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    this.peers.delete(peerId);
    try {
      entry.pc.close();
    } catch {
      // Ignore close error
    }
    entry.audioEl.srcObject = null;
    entry.audioEl.remove();
  }

  public async handleSignal(from: string, signal: VoiceSignalPayload): Promise<void> {
    if (!this.joined || !from || from === this.selfPlayerId) return;
    let entry = this.peers.get(from);
    if (!entry) {
      entry = this.createPeerEntry(from);
      this.peers.set(from, entry);
    }

    try {
      if (signal.kind === 'offer') {
        const polite = this.selfPlayerId > from;
        const offerCollision =
          entry.makingOffer || entry.pc.signalingState !== 'stable';
        entry.ignoreOffer = !polite && offerCollision;
        if (entry.ignoreOffer) return;

        await entry.pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        await this.flushPendingIce(entry);
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        if (entry.pc.localDescription) {
          this.callbacks.sendSignal(from, {
            kind: 'answer',
            sdp: entry.pc.localDescription,
          });
        }
      } else if (signal.kind === 'answer') {
        if (entry.pc.signalingState === 'have-local-offer') {
          await entry.pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          await this.flushPendingIce(entry);
        }
      } else if (signal.kind === 'ice') {
        if (entry.pc.remoteDescription) {
          try {
            await entry.pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } catch {
            // Ignore stale ICE
          }
        } else {
          entry.pendingIce.push(signal.candidate);
        }
      }
    } catch {
      // Ignore transient WebRTC negotiation races
    }
  }

  private createPeerEntry(peerId: string): PeerAudioEntry {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', 'true');
    audioEl.volume = this.outputMuted ? 0 : this.outputVolume;
    audioEl.muted = this.outputMuted;
    audioEl.style.display = 'none';
    document.body.appendChild(audioEl);

    const entry: PeerAudioEntry = {
      pc,
      audioEl,
      makingOffer: false,
      ignoreOffer: false,
      pendingIce: [],
      connected: false,
    };

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    } else {
      // Allow receiving audio even in listen-only mode without a microphone track
      try {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      } catch {
        // Ignore if unsupported
      }
    }

    pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        this.callbacks.sendSignal(peerId, {
          kind: 'ice',
          candidate: evt.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (evt) => {
      const [stream] = evt.streams;
      if (stream) {
        audioEl.srcObject = stream;
      } else {
        const ms = new MediaStream([evt.track]);
        audioEl.srcObject = ms;
      }
      void audioEl.play().catch(() => {});
    };

    pc.onnegotiationneeded = () => {
      if (this.selfPlayerId < peerId) {
        void this.initiateOffer(peerId, entry);
      }
    };

    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      entry.connected = st === 'connected';
      if (st === 'failed' || st === 'closed') {
        entry.connected = false;
      }
      this.callbacks.onStatusChange();
    };

    return entry;
  }

  private async initiateOffer(peerId: string, entry: PeerAudioEntry): Promise<void> {
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer();
      if (entry.pc.signalingState !== 'stable') return;
      await entry.pc.setLocalDescription(offer);
      if (entry.pc.localDescription) {
        this.callbacks.sendSignal(peerId, {
          kind: 'offer',
          sdp: entry.pc.localDescription,
        });
      }
    } catch {
      // Ignore transient offer error
    } finally {
      entry.makingOffer = false;
    }
  }

  private async flushPendingIce(entry: PeerAudioEntry): Promise<void> {
    if (!entry.pc.remoteDescription || entry.pendingIce.length === 0) return;
    const queued = entry.pendingIce.splice(0, entry.pendingIce.length);
    for (const cand of queued) {
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore invalid ICE
      }
    }
  }

  private setupLocalVad(stream: MediaStream): void {
    this.teardownLocalVad();
    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.vadCtx = ctx;
      this.vadAnalyser = analyser;
      this.vadData = data;

      this.vadTimer = window.setInterval(() => {
        if (!this.joined || !this.vadAnalyser || !this.vadData) return;
        if (this.isMuted()) {
          if (this.speaking) {
            this.speaking = false;
            this.callbacks.sendSpeaking(false);
            this.callbacks.onStatusChange();
          }
          return;
        }
        this.vadAnalyser.getByteFrequencyData(this.vadData);
        let sum = 0;
        for (let i = 0; i < this.vadData.length; i++) {
          sum += this.vadData[i];
        }
        const avg = sum / this.vadData.length;
        const nextSpeaking = avg > 14;
        if (nextSpeaking !== this.speaking) {
          this.speaking = nextSpeaking;
          this.callbacks.sendSpeaking(nextSpeaking);
          this.callbacks.onStatusChange();
        }
      }, 120);
    } catch {
      // Ignore VAD unsupported error
    }
  }

  private teardownLocalVad(): void {
    if (this.vadTimer !== null) {
      window.clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
    this.vadAnalyser = null;
    this.vadData = null;
    if (this.vadCtx) {
      void this.vadCtx.close().catch(() => {});
      this.vadCtx = null;
    }
  }

  public dispose(): void {
    this.leave();
  }
}
