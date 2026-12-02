"""Original twelve-second pentatonic miniature with a softly lapping river."""

from pathlib import Path
import wave

import numpy as np


RATE = 48000
SECONDS = 12
SAMPLES = RATE * SECONDS
RNG = np.random.default_rng(1296)


def riverbed():
    """Filter the noise on a circle so there is no reset at the loop point."""
    hz = np.fft.rfftfreq(SAMPLES, 1 / RATE)
    gain = (1 - np.exp(-(hz / 90) ** 2)) / (1 + (hz / 470) ** 2)
    gain += .19 * np.exp(-((hz - 1050) / 590) ** 2)
    phases = np.arange(SAMPLES) * (2 * np.pi / SAMPLES)
    def water():
        data = np.fft.irfft(np.fft.rfft(RNG.normal(size=SAMPLES)) * gain)
        return data / np.std(data)
    central = water()
    channels = []
    for offset in (0, .4):
        swell = .65 + .24 * np.cos(3 * phases + offset) + .09 * np.sin(5 * phases + offset)
        channels.append(.013 * (.67 * central + .68 * water()) * swell)
    return np.column_stack(channels)


def pluck(midi, velocity):
    t = np.arange(int(4.7 * RATE)) / RATE
    freq = 440 * 2 ** ((midi - 69) / 12)
    y = np.zeros_like(t)
    # The highest modes die away early, leaving the resonance of the body.
    for h, weight in enumerate((1, .55, .25, .17, .09, .055, .028, .015), 1):
        damping = 1.46 + .37 * h
        oscillator = 2 * np.pi * freq * h * (1 + .000035 * h * h) * t
        y += weight * np.exp(-damping*t) * np.sin(oscillator)
    y += .09 * np.exp(-1.7*t) * np.sin(2*np.pi*freq*1.0021*t)
    y *= -np.expm1(-t / .006)
    # This tail taper avoids a hard truncation of the last resonance.
    y *= np.clip((t[-1] - t) / .12, 0, 1)
    return velocity * y


def ring_add(buffer, start, sound):
    first = min(len(sound), len(buffer) - start)
    buffer[start:start + first] += sound[:first]
    if first < len(sound):
        buffer[:len(sound) - first] += sound[first:]


def compose():
    dry = np.zeros((SAMPLES, 2))
    # Two phrases in D major pentatonic, answered once in the lower register.
    events = [
        (.53, 62, .34, -.24), (1.61, 69, .27, .14), (2.43, 74, .31, .23),
        (3.01, 76, .17, .20), (4.18, 71, .24, -.10),
        (5.39, 69, .18, -.17), (6.67, 62, .26, -.22),
        (7.76, 66, .28, -.04), (8.55, 69, .23, .18),
        (9.86, 64, .20, -.02), (10.52, 62, .27, -.18),
    ]
    for start, note, level, pan in events:
        angle = (1 + pan) * np.pi / 4
        mono = pluck(note, level)
        sound = np.column_stack((mono * np.cos(angle), mono * np.sin(angle)))
        ring_add(dry, round(RATE * start), sound)
    mix = dry + riverbed()
    # Circular reflections preserve ringing notes between consecutive loops.
    for delay, gain in ((.051,.082),(.091,.068),(.149,.058),(.231,.043),
                        (.347,.030),(.481,.021),(.623,.012)):
        mix += gain * np.roll(dry[:, ::-1], round(delay * RATE), axis=0)
    return mix * (.49 / np.abs(mix).max())


def main():
    pcm = np.rint(compose() * 32767).astype('<i2')
    destination = Path(__file__).with_name('江上.wav')
    with wave.open(str(destination), 'wb') as audio:
        audio.setparams((2, 2, RATE, SAMPLES, 'NONE', 'not compressed'))
        audio.writeframes(pcm.tobytes())
    with wave.open(str(destination), 'rb') as saved:
        assert saved.getparams()[:4] == (2, 2, RATE, SAMPLES)
        actual = np.frombuffer(saved.readframes(SAMPLES), dtype='<i2').reshape(-1, 2)
    values = actual / 32768
    peak = np.max(abs(values))
    seam = np.abs(values[0] - values[-1])
    assert peak < .51
    assert np.all(seam < np.quantile(abs(np.diff(values, axis=0)), .98, axis=0))
    print(f'{SECONDS}s stereo, peak {20*np.log10(peak):.1f} dBFS, '
          f'RMS {10*np.log10(np.mean(values**2)):.1f} dBFS, seam {seam}')


if __name__ == '__main__':
    main()
