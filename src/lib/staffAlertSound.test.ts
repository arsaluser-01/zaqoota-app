import { afterEach, describe, expect, it, vi } from 'vitest';
import { playStaffAlertTone, resumeStaffAlertAudio } from './staffAlertSound';

function fakeAudio(state = 'running') {
  const gain = { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() };
  const tone = { onended: null as null | (() => void), start: vi.fn(), stop: vi.fn(), disconnect: vi.fn(), frequency: { value: 0 }, connect: vi.fn(() => gain) };
  const audio = { state, currentTime: 4, destination: {}, resume: vi.fn(() => Promise.resolve()),
    createOscillator: vi.fn(() => tone), createGain: vi.fn(() => gain) };
  return { audio, context: audio as unknown as AudioContext, tone, gain };
}

afterEach(() => vi.useRealTimers());

describe('local staff sound reliability', () => {
  it('starts only a running context and waits for oscillator completion before reporting rendered', async () => {
    const { tone, gain, context } = fakeAudio();
    const completed = vi.fn();
    const playback = playStaffAlertTone(context).then(completed);
    expect(tone.start).toHaveBeenCalledWith(4);
    expect(tone.stop).toHaveBeenCalledWith(4.3);
    expect(completed).not.toHaveBeenCalled();
    tone.onended?.();
    await playback;
    expect(completed).toHaveBeenCalledExactlyOnceWith('rendered');
    expect(tone.disconnect).toHaveBeenCalledOnce();
    expect(gain.disconnect).toHaveBeenCalledOnce();
  });

  it('does not create a tone while audio is suspended or closed', async () => {
    for (const state of ['suspended', 'closed', 'interrupted']) {
      const { audio, context } = fakeAudio(state);
      await expect(playStaffAlertTone(context)).resolves.toBe('paused');
      expect(audio.createOscillator).not.toHaveBeenCalled();
    }
  });

  it('reports a tone construction error without throwing into the request queue', async () => {
    const { audio, context } = fakeAudio();
    audio.createOscillator.mockImplementation(() => { throw new Error('not supported'); });
    await expect(playStaffAlertTone(context)).resolves.toBe('failed');
  });

  it('times out an unfinished tone and distinguishes browser suspension from output failure', async () => {
    vi.useFakeTimers();
    const running = fakeAudio();
    const paused = fakeAudio();
    const first = playStaffAlertTone(running.context);
    const second = playStaffAlertTone(paused.context);
    paused.audio.state = 'suspended';
    await vi.advanceTimersByTimeAsync(1200);
    await expect(first).resolves.toBe('failed');
    await expect(second).resolves.toBe('paused');
  });

  it('calls resume immediately, recovers within the deadline, and bounds blocked autoplay wait', async () => {
    vi.useFakeTimers();
    const accepted = fakeAudio('suspended');
    accepted.audio.resume.mockImplementation(async () => { accepted.audio.state = 'running'; });
    await expect(resumeStaffAlertAudio(accepted.context)).resolves.toBe(true);
    expect(accepted.audio.resume).toHaveBeenCalledOnce();

    const blocked = fakeAudio('suspended');
    blocked.audio.resume.mockImplementation(() => new Promise(() => {}));
    const result = resumeStaffAlertAudio(blocked.context);
    expect(blocked.audio.resume).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1500);
    await expect(result).resolves.toBe(false);
  });
});
