// Voice between the contractors in one co-op world. The game server only passes
// the connection offers. Speech goes browser to browser, and nothing is filtered.
const STUN = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

export function createVoice({ signal, volume }) {
  const peers = new Map();
  let local = null;
  let mic = 'off';
  let open = false;
  let talking = false;

  async function microphone() {
    if (local) return local;
    try {
      local = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      mic = 'on';
      local.getAudioTracks().forEach(track => (track.enabled = talking || open));
      for (const peer of peers.values()) addTracks(peer);
      return local;
    } catch {
      mic = 'denied';
      return null;
    }
  }

  function addTracks(peer) {
    if (!local) return;
    for (const track of local.getAudioTracks()) {
      if (!peer.pc.getSenders().some(sender => sender.track === track)) peer.pc.addTrack(track, local);
    }
  }

  function peer(id) {
    if (peers.has(id)) return peers.get(id);
    const pc = new RTCPeerConnection(STUN);
    const audio = new Audio();
    audio.autoplay = true;
    const entry = { pc, audio, muted: false, failed: false };
    peers.set(id, entry);
    pc.onicecandidate = event => {
      if (event.candidate) signal(id, { candidate: event.candidate });
    };
    pc.ontrack = event => {
      audio.srcObject = event.streams[0];
      audio.volume = entry.muted ? 0 : volume();
    };
    pc.onconnectionstatechange = () => {
      entry.failed = pc.connectionState === 'failed';
    };
    addTracks(entry);
    return entry;
  }

  async function offer(id) {
    const entry = peer(id);
    const description = await entry.pc.createOffer();
    await entry.pc.setLocalDescription(description);
    signal(id, { description: entry.pc.localDescription });
  }

  return {
    get mic() {
      return mic;
    },
    get open() {
      return open;
    },
    failed() {
      return [...peers.values()].some(entry => entry.failed);
    },
    async setOpen(next) {
      open = next;
      if (open) await microphone();
      local?.getAudioTracks().forEach(track => (track.enabled = open || talking));
    },
    async hold(on) {
      talking = on;
      if (on) await microphone();
      if (!open) local?.getAudioTracks().forEach(track => (track.enabled = talking));
    },
    mute(id, muted) {
      const entry = peers.get(id);
      if (!entry) return;
      entry.muted = muted;
      entry.audio.volume = muted ? 0 : volume();
    },
    setVolume() {
      for (const entry of peers.values()) entry.audio.volume = entry.muted ? 0 : volume();
    },
    async see(ids, self) {
      for (const id of ids) {
        if (id === self || peers.has(id)) continue;
        // The lower id starts the call, so both sides do not offer at once.
        if (self < id) await offer(id);
        else peer(id);
      }
      for (const id of [...peers.keys()]) if (!ids.includes(id)) this.drop(id);
    },
    async hear({ from, data }) {
      const entry = peer(from);
      if (data.description) {
        await entry.pc.setRemoteDescription(data.description);
        if (data.description.type === 'offer') {
          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          signal(from, { description: entry.pc.localDescription });
        }
      } else if (data.candidate) {
        try {
          await entry.pc.addIceCandidate(data.candidate);
        } catch {
          // A candidate can arrive before the description. The next offer repairs it.
        }
      }
    },
    drop(id) {
      const entry = peers.get(id);
      if (!entry) return;
      entry.pc.close();
      entry.audio.srcObject = null;
      peers.delete(id);
    },
    stop() {
      for (const id of [...peers.keys()]) this.drop(id);
      local?.getTracks().forEach(track => track.stop());
      local = null;
      talking = false;
    },
  };
}
