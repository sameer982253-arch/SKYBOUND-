/**
 * Real-time WebRTC Peer-to-Peer Voice Chat manager for Skybound squads & rooms.
 * Signaling runs directly through the existing server.ts WebSocket connection.
 */
export interface VoiceSignalHandlers {
  sendSignal: (targetId: string, payload: Record<string, unknown>) => void;
  onStatusChange: (status: { micOn: boolean; speaking: boolean; error: string | null }) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class VoiceChatManager {
  private handlers: VoiceSignalHandlers;
  private localStream: MediaStream | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private audioEls = new Map<string, HTMLAudioElement>();
  private micOn = false;
  private speaking = false;
  private error: string | null = null;
  private analyserCtx: AudioContext | null = null;
  private meterTimer: number | null = null;
  private myId: string | null = null;

  constructor(handlers: VoiceSignalHandlers) {
    this.handlers = handlers;
  }

  public setLocalId(id: string | null): void {
    this.myId = id;
  }

  public isMicOn(): boolean {
    return this.micOn;
  }

  public getLastError(): string | null {
    return this.error;
  }

  public async toggleMic(peerIds: string[]): Promise<boolean> {
    if (this.micOn) {
      this.disableMic();
      return false;
    }
    return this.enableMic(peerIds);
  }

  public async enableMic(peerIds: string[]): Promise<boolean> {
    if (!window.isSecureContext) {
      this.micOn = false;
      this.error = 'Mic needs HTTPS link';
      this.emit();
      return false;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.micOn = false;
      this.error = 'Mic unsupported on this browser';
      this.emit();
      return false;
    }
    try {
      const hasLiveTrack =
        this.localStream !== null &&
        this.localStream.getAudioTracks().some((t) => t.readyState === 'live');
      if (!hasLiveTrack) {
        if (this.localStream) {
          this.localStream.getTracks().forEach((t) => t.stop());
          this.localStream = null;
        }
        try {
          this.localStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
        } catch (constraintErr) {
          const name = constraintErr instanceof Error ? constraintErr.name : '';
          if (name === 'OverconstrainedError' || name === 'TypeError') {
            this.localStream = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: false,
            });
          } else {
            throw constraintErr;
          }
        }
        this.localStream.getAudioTracks().forEach((t) => {
          t.onended = () => {
            if (this.micOn) {
              this.micOn = false;
              this.speaking = false;
              this.error = 'Mic disconnected';
              this.emit();
            }
          };
        });
        this.startSpeakingMeter(this.localStream);
      }
      this.localStream!.getAudioTracks().forEach((t) => {
        t.enabled = true;
      });
      this.micOn = true;
      this.error = null;
      this.emit();

      // Attach local audio track to existing peers or initiate offers
      for (const pid of peerIds) {
        if (!pid || pid === this.myId) continue;
        await this.ensurePeer(pid, true);
      }
      return true;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      this.micOn = false;
      this.speaking = false;
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.error = 'No microphone found on device';
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        this.error = 'Mic is busy in another app';
      } else if (name === 'SecurityError') {
        this.error = 'Mic blocked by frame — open in new tab';
      } else if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.error = 'Mic blocked — Chrome/browser settings mein Allow karein';
      } else {
        this.error = 'Mic start failed — please retry';
      }
      this.emit();
      return false;
    }
  }

  public disableMic(): void {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
    }
    this.micOn = false;
    this.speaking = false;
    this.error = null;
    this.emit();
  }

  public syncPeers(activePeerIds: string[]): void {
    const alive = new Set(activePeerIds.filter((id) => id && id !== this.myId));
    for (const [id, pc] of this.peers.entries()) {
      if (!alive.has(id)) {
        pc.close();
        this.peers.delete(id);
        const el = this.audioEls.get(id);
        if (el) {
          el.srcObject = null;
          el.remove();
          this.audioEls.delete(id);
        }
      }
    }
    if (this.micOn && this.myId) {
      for (const id of alive) {
        if (!this.peers.has(id) && this.myId < id) {
          void this.ensurePeer(id, true);
        }
      }
    }
  }

  public async handleSignal(fromId: string, payload: Record<string, unknown>): Promise<void> {
    if (!fromId || fromId === this.myId) return;
    const pc = await this.ensurePeer(fromId, false);
    try {
      if (payload.sdpType === 'offer' && typeof payload.sdp === 'string') {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: payload.sdp }));
        if (this.localStream) {
          for (const track of this.localStream.getAudioTracks()) {
            const exists = pc.getSenders().some((s) => s.track === track);
            if (!exists) pc.addTrack(track, this.localStream);
          }
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.handlers.sendSignal(fromId, { sdpType: 'answer', sdp: answer.sdp });
      } else if (payload.sdpType === 'answer' && typeof payload.sdp === 'string') {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: payload.sdp }));
      } else if (payload.candidate && typeof payload.candidate === 'object') {
        await pc.addIceCandidate(new RTCIceCandidate(payload.candidate as RTCIceCandidateInit));
      }
    } catch {
      // ignore transient ICE / signaling races
    }
  }

  private async ensurePeer(peerId: string, createOffer: boolean): Promise<RTCPeerConnection> {
    let pc = this.peers.get(peerId);
    if (!pc) {
      pc = new RTCPeerConnection(RTC_CONFIG);
      this.peers.set(peerId, pc);

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          this.handlers.sendSignal(peerId, { candidate: ev.candidate.toJSON() });
        }
      };

      pc.ontrack = (ev) => {
        let audio = this.audioEls.get(peerId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.setAttribute('playsinline', 'true');
          document.body.appendChild(audio);
          this.audioEls.set(peerId, audio);
        }
        audio.srcObject = ev.streams[0];
        void audio.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (pc?.connectionState === 'failed' || pc?.connectionState === 'closed') {
          this.peers.delete(peerId);
        }
      };
    }

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        const already = pc.getSenders().some((s) => s.track === track);
        if (!already) pc.addTrack(track, this.localStream);
      }
    }

    if (createOffer && pc.signalingState === 'stable') {
      try {
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        this.handlers.sendSignal(peerId, { sdpType: 'offer', sdp: offer.sdp });
      } catch {
        // ignore negotiation race
      }
    }

    return pc;
  }

  private startSpeakingMeter(stream: MediaStream): void {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.analyserCtx = new AudioCtx();
      if (this.analyserCtx.state === 'suspended') {
        void this.analyserCtx.resume().catch(() => {});
      }
      const src = this.analyserCtx.createMediaStreamSource(stream);
      const analyser = this.analyserCtx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      this.meterTimer = window.setInterval(() => {
        if (!this.micOn) {
          if (this.speaking) {
            this.speaking = false;
            this.emit();
          }
          return;
        }
        if (this.analyserCtx && this.analyserCtx.state === 'suspended') {
          void this.analyserCtx.resume().catch(() => {});
        }
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const nextSpeaking = sum / buf.length > 18;
        if (nextSpeaking !== this.speaking) {
          this.speaking = nextSpeaking;
          this.emit();
        }
      }, 180);
    } catch {
      // ignore analyser failure
    }
  }

  private emit(): void {
    this.handlers.onStatusChange({
      micOn: this.micOn,
      speaking: this.speaking,
      error: this.error,
    });
  }

  public dispose(): void {
    if (this.meterTimer !== null) {
      window.clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    this.peers.forEach((pc) => pc.close());
    this.peers.clear();
    this.audioEls.forEach((el) => {
      el.srcObject = null;
      el.remove();
    });
    this.audioEls.clear();
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.analyserCtx) {
      this.analyserCtx.close().catch(() => {});
      this.analyserCtx = null;
    }
  }
}
