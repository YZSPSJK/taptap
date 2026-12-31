export const LINES = [
  ['俏皮', '欸～這顆小籠包可是爆汁的喔！'],
  ['轻声提醒', '哎唷，還沒戳破啦，喝不到湯的耶！'],
  ['撒娇', '輕輕戳就好啦，皮很薄耶！'],
  ['惊喜', '哇！湯汁跑出來了耶！'],
  ['紧张', '欸欸欸，小心燙喔！'],
  ['着急', '齁～不要再戳了啦，湯都要漏光了！'],
  ['轻快', '對啦對啦，從這個小洞喝！'],
  ['满足', '嗯～這個湯看起來好鮮喔！'],
  ['急促', '慢一點啦！皮都快破掉了耶！'],
  ['催促', '快快快，湯汁要流掉囉！'],
  ['期待', '再喝一小口就成功了耶！'],
  ['欢呼', '哇賽！一滴都沒浪費耶！'],
  ['懊恼', '齁！整顆都破掉了啦！'],
  ['无奈', '哎呀，湯汁全流到蒸籠裡了！'],
  ['俏皮', '再給你一顆，這次要小心一點喔！']
];

// 配音槽 14 当前只有字幕。收到音频后放入 voice/14.mp3，将 14 加入此表。
const RECORDED = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15]);

export function createAudio() {
  const clips = new Map();
  let voice = null;
  let voiceEnded = null;

  function getClip(path) {
    let clip = clips.get(path);
    if (!clip) {
      clip = dy.createInnerAudioContext();
      clip.onError(error => console.warn('音频播放失败', path, error));
      clip.src = path;
      clips.set(path, clip);
    }
    return clip;
  }

  function play(clip, volume) {
    if (clip.currentTime > 0) clip.seek(0);
    clip.volume = volume;
    clip.play();
  }

  function silenceVoice() {
    if (!voice) return;
    voice.offEnded(voiceEnded);
    voice.pause();
    voice = null;
    voiceEnded = null;
  }

  return {
    speak(id, ended) {
      silenceVoice();
      if (!RECORDED.has(id)) return;
      voice = getClip('assets/audio/voice/' + String(id).padStart(2, '0') + '.mp3');
      voiceEnded = ended;
      voice.onEnded(voiceEnded);
      play(voice, .57);
    },
    effect(name, volume) { play(getClip('assets/audio/' + name + '.mp3'), volume); },
    stopVoice: silenceVoice,
    stopSipping() {
      clips.get('assets/audio/sip.mp3')?.pause();
      clips.get('assets/audio/sip2.mp3')?.pause();
    },
    pause() {
      silenceVoice();
      for (const clip of clips.values()) clip.pause();
    },
    dispose() {
      silenceVoice();
      for (const clip of clips.values()) clip.destroy();
      clips.clear();
    }
  };
}
