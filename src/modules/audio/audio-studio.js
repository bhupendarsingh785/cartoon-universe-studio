const MAX_AUDIO_BYTES = 100 * 1024 * 1024;
const SUPPORTED_AUDIO = new Set(['audio/mpeg','audio/mp3','audio/wav','audio/x-wav','audio/ogg','audio/webm','audio/mp4','audio/aac','audio/flac']);

export function validateAudioFile(file) {
  if (!file || typeof file.size !== 'number') throw new TypeError('Choose an audio file first.');
  if (file.size <= 0 || file.size > MAX_AUDIO_BYTES) throw new RangeError('Audio file must be between 1 byte and 100 MB.');
  const ext = file.name?.split('.').pop()?.toLowerCase();
  if (!SUPPORTED_AUDIO.has(file.type) && !['mp3','wav','ogg','m4a','aac','webm','flac'].includes(ext)) {
    throw new TypeError('Supported audio: MP3, WAV, OGG, M4A, AAC, WebM and FLAC (browser codec support varies).');
  }
  return true;
}

export function sampleWaveform(channelData, buckets = 900) {
  if (!channelData?.length) return [];
  const size = Math.max(1, Math.floor(channelData.length / Math.max(1, buckets)));
  const points = [];
  for (let start = 0; start < channelData.length; start += size) {
    let peak = 0;
    for (let i = start; i < Math.min(channelData.length, start + size); i++) peak = Math.max(peak, Math.abs(channelData[i]));
    points.push(peak);
  }
  return points;
}

// Deterministic Hindi/English grapheme-to-viseme heuristic. It is an editable
// starting point, not a speech recognizer or a phoneme forced-aligner.
export function graphemeToViseme(grapheme) {
  const g = String(grapheme || '').toLowerCase();
  if (/^[bmp]|^[बमपभ]$/.test(g)) return 'closed';
  if (/^[fv]|^[फव]$/.test(g)) return 'teeth';
  if (/^[ou]|^[ओऔउऊ]$/.test(g)) return 'round';
  if (/^[a]|^[आअ]$/.test(g)) return 'open';
  if (/^[eiy]|^[इईएऐएँ]$/.test(g)) return 'wide';
  if (/^[कखगघचछजझटठडढतथदधनलरयसशषहक़ख़ग़ज़ड़ढ़]$/.test(g)) return 'small';
  return 'rest';
}

export function buildApproximateVisemes(text, startMs, endMs, options = {}) {
  const tokens = Array.from(String(text || '').replace(/\s+/g, ' ').trim()).filter(ch => !/[\s,.;!?।॥]/u.test(ch));
  if (!tokens.length) return [];
  const start = Number(startMs), end = Number(endMs);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) throw new RangeError('Dialogue end time must be after its start time.');
  const step = (end - start) / tokens.length;
  const min = Math.max(25, Number(options.minCueMs) || 55);
  return tokens.map((token, index) => ({
    id: `viseme_${index}_${Math.round(start + index * step)}`,
    timeMs: Math.round(start + index * step),
    endMs: Math.round(Math.min(end, start + (index + 1) * step)),
    grapheme: token,
    shape: graphemeToViseme(token),
    confidence: 0.25,
    source: 'heuristic-editable'
  })).filter((cue, index, all) => cue.endMs - cue.timeMs >= Math.min(min, (end - start) / all.length));
}

export function createAudioStudio({ onChange = () => {} } = {}) {
  let audioContext = null;
  let currentUrl = null;
  let decoded = null;
  let fileMeta = null;
  let waveform = [];
  let speakers = [];
  let dialogue = [];
  let cues = [];

  async function loadFile(file) {
    validateAudioFile(file);
    const AudioContextCtor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContextCtor) throw new Error('Web Audio API is unavailable in this browser.');
    audioContext ??= new AudioContextCtor();
    const buffer = await file.arrayBuffer();
    decoded = await audioContext.decodeAudioData(buffer.slice(0));
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(file);
    fileMeta = { name: file.name, type: file.type || 'application/octet-stream', size: file.size, durationMs: Math.round(decoded.duration * 1000), sampleRate: decoded.sampleRate, channels: decoded.numberOfChannels };
    waveform = sampleWaveform(decoded.getChannelData(0));
    dialogue = [];
    cues = [];
    onChange({ type: 'audio-loaded', file: fileMeta });
    return { file: fileMeta, url: currentUrl, waveform: [...waveform] };
  }

  function setSpeakers(next) {
    speakers = next.map(s => ({ id: String(s.id), name: String(s.name || s.id), characterId: s.characterId || null }));
    onChange({ type: 'speakers-changed', speakers: getSpeakers() });
  }
  function setDialogue(next) {
    dialogue = next.map((line, i) => {
      const startMs = Number(line.startMs), endMs = Number(line.endMs);
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs < 0 || endMs <= startMs) throw new RangeError(`Dialogue line ${i + 1} has invalid timestamps.`);
      if (fileMeta && endMs > fileMeta.durationMs + 1) throw new RangeError(`Dialogue line ${i + 1} ends after the audio file.`);
      if (!String(line.text || '').trim()) throw new TypeError(`Dialogue line ${i + 1} needs text.`);
      return { id: line.id || `line_${i + 1}`, speakerId: line.speakerId || null, text: String(line.text).trim(), startMs, endMs };
    });
    cues = dialogue.flatMap(line => buildApproximateVisemes(line.text, line.startMs, line.endMs).map(cue => ({ ...cue, lineId: line.id, speakerId: line.speakerId })));
    onChange({ type: 'dialogue-changed', dialogue: getDialogue(), cues: getCues() });
    return getCues();
  }
  function updateCue(id, patch) {
    const cue = cues.find(c => c.id === id);
    if (!cue) throw new Error(`Viseme cue not found: ${id}`);
    Object.assign(cue, patch);
    onChange({ type: 'cue-edited', cue: { ...cue } });
    return { ...cue };
  }
  function getSpeakers() { return speakers.map(s => ({ ...s })); }
  function getDialogue() { return dialogue.map(s => ({ ...s })); }
  function getCues() { return cues.map(c => ({ ...c })); }
  function getFile() { return fileMeta ? { ...fileMeta } : null; }
  function getWaveform() { return [...waveform]; }
  function getAudioUrl() { return currentUrl; }
  function cueAt(timeMs, speakerId) { return cues.find(c => c.speakerId === speakerId && timeMs >= c.timeMs && timeMs < c.endMs) || null; }
  function restore(data = {}) {
    speakers = Array.isArray(data.speakers) ? data.speakers.map(s => ({ id: String(s.id), name: String(s.name || s.id), characterId: s.characterId || null })) : [];
    dialogue = Array.isArray(data.dialogue) ? data.dialogue.map(line => ({ ...line })) : [];
    cues = Array.isArray(data.cues) ? data.cues.map(cue => ({ ...cue })) : [];
    fileMeta = data.file ? { ...data.file } : null;
    onChange({ type: 'metadata-restored' });
  }
  function serialize() { return { file: getFile(), speakers: getSpeakers(), dialogue: getDialogue(), cues: getCues(), note: 'Audio bytes remain local to this browser session; re-import the original file after reload. Timing/viseme edits are serializable.' }; }
  function dispose() { if (currentUrl) URL.revokeObjectURL(currentUrl); currentUrl = null; decoded = null; audioContext?.close?.(); audioContext = null; }
  return { loadFile, setSpeakers, setDialogue, updateCue, getSpeakers, getDialogue, getCues, getFile, getWaveform, getAudioUrl, cueAt, restore, serialize, dispose };
}
