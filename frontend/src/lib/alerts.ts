type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

let audio: AudioContext | undefined;

export function playReadyChime() {
  try {
    const Audio = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Audio) return;
    const context = audio ??= new Audio();
    if (context.state === "suspended") void context.resume().catch(() => {});
    const start = context.currentTime;
    for (const [offset, frequency] of [[0, 523.25], [0.16, 659.25]]) {
      const tone = context.createOscillator();
      const gain = context.createGain();
      const time = start + offset;
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(0.07, time + 0.025);
      gain.gain.linearRampToValueAtTime(0, time + 0.22);
      tone.connect(gain);
      gain.connect(context.destination);
      tone.onended = () => {
        tone.disconnect();
        gain.disconnect();
      };
      tone.start(time);
      tone.stop(time + 0.22);
    }
  } catch {
    // Audio can be unavailable in the native webview.
  }
}

export function notifyRunReady(title: string, body: string) {
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted")
      new Notification(title, { body });
  } catch {
    // The in-app alert remains available when desktop notifications fail.
  }
}
