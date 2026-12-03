#!/usr/bin/env python3
"""VOCAL CHARACTER LIBRARY · signature sound generator

Synthesises the twenty signature sounds from small physical and spectral models.
No recordings and no voices are used anywhere: every sample is computed here from
numbers, with fixed seeds, so running this again gives the same files.

Writes, for every character id:
  sounds/preview/<id>.mp3            the generated sound at 44.1 kHz, for listening on the page
  sounds/mic-ready/<id>/1.wav-4.wav  a mic-ready set: 16-bit mono 22.05 kHz, sized for the
                                     EP-2350's ~1 MB (all four + a config fit with room to spare)
     1.wav  the signature sound
     2.wav  a short hit cut from its start
     3.wav  the sound reversed (a swell; the mic can't reverse audio itself)
     4.wav  the sound an octave down, at half speed

Usage: python3 characters/sounds/generate.py        (needs numpy, scipy and ffmpeg)
"""
import json, os, subprocess, sys, wave
import numpy as np
from scipy.signal import butter, sosfilt, lfilter

SR = 44100
OUT = os.path.dirname(os.path.abspath(__file__))
TAU = 2 * np.pi


def t(sec):
    return np.arange(int(sec * SR)) / SR


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype='band', fs=SR, output='sos'), x)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, btype='low', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, btype='high', fs=SR, output='sos'), x)


def reson(x, f, q):
    """two-pole resonator at f Hz"""
    r = np.exp(-np.pi * f / q / SR)
    a = [1, -2 * r * np.cos(TAU * f / SR), r * r]
    return lfilter([1 - r], a, x)


def env(n, a, d):
    """attack seconds, exponential decay time constant seconds"""
    tt = np.arange(n) / SR
    e = np.exp(-tt / d)
    na = max(1, int(a * SR))
    e[:na] *= np.linspace(0, 1, na)
    return e


def fade(x, fi=0.005, fo=0.05):
    x = x.copy()
    a, b = int(fi * SR), int(fo * SR)
    if a: x[:a] *= np.linspace(0, 1, a)
    if b: x[-b:] *= np.linspace(1, 0, b)
    return x


def loopable(x, xf=0.25):
    """crossfade the tail into the head so start/stop playback loops without a click"""
    n = int(xf * SR)
    head, tail = x[:n].copy(), x[-n:]
    w = np.linspace(0, 1, n)
    y = x[n:].copy()
    y[-n:] = tail * (1 - w) + head * w
    return y


def loud(x, target=0.14):
    """soft limiting (tanh) until the rms reaches target: brings up clicky, crackly sounds"""
    x = norm(x, 1.0)
    g = 1.0
    while g < 40 and np.sqrt(np.mean((np.tanh(x * g) / np.tanh(g)) ** 2)) < target:
        g *= 1.25
    return np.tanh(x * g) / np.tanh(g)


def norm(x, peak=0.7):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def partials(dur, f0, ratios, amps, decays, detune=0.0, rng=None):
    tt = t(dur)
    y = np.zeros_like(tt)
    for r, a, d in zip(ratios, amps, decays):
        f = f0 * r
        y += a * np.sin(TAU * f * tt) * np.exp(-tt / d)
        if detune:
            y += a * 0.6 * np.sin(TAU * (f + detune * r) * tt + 1.3) * np.exp(-tt / d)
    return y


def noise(n, rng):
    return rng.standard_normal(n)


def brown(n, rng):
    b = np.cumsum(rng.standard_normal(n))
    return hp(b - np.mean(b), 20)


# ---------------------------------------------------------------- the twenty sounds
def oracle(rng):  # singing bowl
    d = 5.5
    y = partials(d, 196, [1, 2.71, 5.12, 8.21, 11.7], [1, .55, .3, .16, .08], [3.2, 2.1, 1.2, .7, .4], detune=0.9)
    y += bp(noise(len(y), rng), 2000, 7000) * env(len(y), .001, .02) * .3
    return y


def ghost(rng):  # creaking door: stick-slip impulses into wood resonances
    d = 2.6
    n = int(d * SR)
    x = np.zeros(n)
    tt, rate = 0.15, 0
    while tt < d - .2:
        rate = 30 + 55 * (0.5 + 0.5 * np.sin(tt * 2.3 + 1)) + rng.normal(0, 6)
        i = int(tt * SR)
        x[i] = rng.uniform(.6, 1)
        tt += 1 / max(rate, 12)
    y = reson(x, 420, 18) + .7 * reson(x, 1050, 25) + .4 * reson(x, 2300, 30) + .15 * reson(x, 160, 8)
    shape = np.sin(np.linspace(0, np.pi, n)) ** .6
    return y * shape


def angel(rng):  # wet finger on a glass rim
    d = 5.8
    tt = t(d)
    vib = 1 + .0016 * np.sin(TAU * 5.1 * tt)
    ph = TAU * np.cumsum(932.0 * vib) / SR
    y = np.sin(ph) + .18 * np.sin(2 * ph + .4) + .05 * np.sin(3.01 * ph)
    am = (1 + .12 * np.sin(TAU * 3.3 * tt)) * np.minimum(1, tt / .9) * np.minimum(1, (d - tt) / .8)
    y = y * am + .02 * bp(noise(len(tt), rng), 900, 1000) * am
    return y


def dreamer(rng):  # rain on a window
    d = 8.4
    n = int(d * SR)
    bed = lp(hp(noise(n, rng), 400), 6000) * .035
    drops = np.zeros(n)
    for _ in range(900):
        i = rng.integers(0, n - 4000)
        drops[i] += rng.uniform(.2, 1) ** 2
    y = bed + reson(drops, 2600, 6) * .5 + reson(drops, 5200, 8) * .25 + lp(drops, 1800) * .6
    return loopable(y)


def machine(rng):  # metal pipe strike: free-free bar modes
    d = 2.2
    y = partials(d, 512, [1, 2.756, 5.404, 8.933, 13.34], [1, .7, .45, .3, .15], [1.4, .9, .55, .35, .2])
    y += bp(noise(len(y), rng), 3000, 9000) * env(len(y), 0, .008) * .8
    return y


def android(rng):  # servo whirr: motor harmonics ramping up and down
    d = 1.25
    tt = t(d)
    f = 160 + 260 * np.sin(np.pi * np.minimum(tt / d, 1)) ** 1.5
    ph = TAU * np.cumsum(f) / SR
    y = sum(np.sin(k * ph) / k for k in range(1, 12))
    y = bp(y, 300, 4000) + .025 * bp(noise(len(tt), rng), 2000, 6000)
    y *= np.minimum(1, tt / .05) * np.minimum(1, (d - tt) / .12)
    return y


def glitch(rng):  # a CD skipping on a small synth phrase
    notes = [440, 554.4, 659.3, 880, 659.3, 554.4]
    frag = np.concatenate([fade(np.sin(TAU * f * t(.11)) * .6 + .3 * np.sign(np.sin(TAU * f / 2 * t(.11))) * .3, .002, .02) for f in notes])
    chunk = frag[int(.18 * SR):int(.31 * SR)]
    parts = [frag[:int(.31 * SR)]]
    for k in range(5):
        c = chunk.copy()
        c[:60] += rng.uniform(-.9, .9, 60)
        parts.append(c)
    parts.append(frag[int(.42 * SR):])
    parts.append(chunk[::-1] * .5)
    y = np.concatenate(parts)
    return lp(y, 9000)


def broadcast(rng):  # AM radio tuning sweep
    d = 3.2
    tt = t(d)
    n = len(tt)
    stat = bp(noise(n, rng), 300, 3400) * .25
    pos = np.linspace(-1, 1, n)  # dial position; station at 0
    whistle_f = np.abs(pos) * 3200 + 20
    whistle = np.sin(TAU * np.cumsum(whistle_f) / SR) * .35 * np.clip(np.abs(pos) * 3, 0, 1)
    station = (np.sin(TAU * 196 * tt) + .6 * np.sin(TAU * 247 * tt) + .5 * np.sin(TAU * 294 * tt)) * (1 + .5 * np.sin(TAU * 2.1 * tt))
    near = np.exp(-(pos / .18) ** 2)
    y = stat * (1 - .7 * near) + whistle * (1 - near) + bp(station, 300, 3400) * near * .5
    return y


def coven(rng):  # crackling fire
    d = 7.4
    n = int(d * SR)
    roar = lp(brown(n, rng), 300) * .02
    hiss = lp(hp(noise(n, rng), 2500), 8000) * .02 * (1 + np.sin(TAU * .3 * t(d)))
    cr = np.zeros(n)
    for _ in range(420):
        i = rng.integers(0, n - 2000)
        cr[i:i + 3] += rng.uniform(-1, 1, 3) * rng.uniform(.1, 1) ** 1.6
    pops = reson(cr, 1800, 4) * .4 + hp(cr, 3000) * .6
    return loopable(roar / (np.max(np.abs(roar)) or 1) * .25 + hiss + pops)


def vessel(rng):  # gong: dense inharmonic partials with a slight downward glide
    d = 6.0
    tt = t(d)
    y = np.zeros_like(tt)
    for k in range(24):
        f = 88 * (1 + k * 0.53 + rng.uniform(-.08, .08)) * (1 - .015 * (1 - np.exp(-tt / .6)))
        a = 1 / (1 + k * .35)
        bloom = 1 - np.exp(-tt / (.02 + .04 * k))
        y += a * np.sin(TAU * np.cumsum(f) / SR + rng.uniform(0, 6)) * np.exp(-tt / (4.2 / (1 + k * .18))) * bloom
    y += lp(noise(len(tt), rng), 900) * env(len(tt), 0, .05) * .5
    return y


def seer(rng):  # pendulum clock: alternating tick / tock
    beats, per = 12, .5
    n = int(beats * per * SR)
    tick = np.zeros(n)
    tock = np.zeros(n)
    for b in range(beats):
        i = int(b * per * SR) + int(rng.uniform(0, 30))
        (tick if b % 2 == 0 else tock)[i] = 1
    y = reson(tick, 3100, 90) + .6 * reson(tick, 5200, 120) + reson(tock, 2300, 80) + .6 * reson(tock, 4100, 110)
    y += .15 * reson(tick + tock, 650, 6)
    return y


def hollow(rng):  # drips into still water, in a small stone space
    d = 6.2
    n = int(d * SR)
    y = np.zeros(n)
    tt0 = .2
    while tt0 < d - .4:
        dn = int(.06 * SR)
        tt = np.arange(dn) / SR
        f0 = rng.uniform(700, 1300)
        chirp = np.sin(TAU * np.cumsum(f0 * (1 + 1.6 * tt / .06)) / SR) * np.exp(-tt / .018)
        i = int(tt0 * SR)
        y[i:i + dn] += chirp * rng.uniform(.5, 1)
        tt0 += rng.uniform(.35, 1.1)
    ir = noise(int(1.4 * SR), rng) * np.exp(-np.arange(int(1.4 * SR)) / SR / .35)
    wet = np.convolve(y, lp(ir, 3000))[:n]
    out = y + wet / (np.max(np.abs(wet)) or 1) * .35
    return loopable(out, .2)


def raver(rng):  # shaker in sixteenths at 128 bpm, two bars
    step = 60 / 128 / 4
    n = int(32 * step * SR)
    y = np.zeros(n)
    acc = [1, .45, .7, .45]
    for s in range(32):
        i = int(s * step * SR)
        ln = int(.07 * SR)
        hit = hp(noise(ln, rng), 5000) * env(ln, .004, .025) * acc[s % 4] * rng.uniform(.85, 1)
        y[i:i + ln] += hit[:max(0, min(ln, n - i))]
    return y


def warehouse(rng):  # roller shutter: slat rattles into metal resonances
    d = 3.2
    n = int(d * SR)
    x = np.zeros(n)
    tt = .05
    while tt < d - .3:
        i = int(tt * SR)
        x[i] = rng.uniform(.4, 1)
        tt += 1 / (22 + 6 * np.sin(tt * 3)) + rng.normal(0, .004)
    y = reson(x, 690, 35) + .8 * reson(x, 1530, 45) + .5 * reson(x, 3100, 50) + .3 * reson(x, 210, 10)
    rumble = lp(brown(n, rng), 140)
    y = y / (np.max(np.abs(y)) or 1) + rumble / (np.max(np.abs(rumble)) or 1) * .35
    y *= np.minimum(1, np.linspace(0, 6, n)) * np.minimum(1, np.linspace(5, 0, n))
    slam = reson(np.r_[np.zeros(n - int(.25 * SR)), 1, np.zeros(int(.25 * SR) - 1)], 140, 6)
    return y + slam / (np.max(np.abs(slam)) or 1) * .8


def diva(rng):  # electric-piano chord (FM tine)
    d = 3.4
    tt = t(d)
    y = np.zeros_like(tt)
    for f in [130.81, 196.0, 246.94, 293.66, 329.63]:
        idx = 2.2 * np.exp(-tt / .25)
        mod = np.sin(TAU * f * 14 * tt) * np.exp(-tt / .05) * .9
        y += np.sin(TAU * f * tt + idx * np.sin(TAU * f * tt) + mod) * np.exp(-tt / 1.6)
    return y * (1 + .03 * np.sin(TAU * 4.5 * tt))


def mc(rng):  # vinyl scratch on a brass-like stab
    stab_t = t(.5)
    stab = sum(np.sign(np.sin(TAU * f * stab_t)) * .3 for f in [233.1, 293.7, 349.2])
    stab = lp(stab, 3000) * np.exp(-stab_t / .35)
    d = 1.25
    tt = t(d)
    rate = np.sin(TAU * 3.2 * tt) * 1.6 * (np.sin(TAU * 1.6 * tt) > -.3)
    pos = np.clip(np.cumsum(rate) / SR * SR * .5 + .05 * SR, 0, len(stab) - 2)
    i = pos.astype(int)
    y = stab[i] * np.minimum(1, np.abs(rate) * 1.5)
    y += hp(noise(len(tt), rng), 4000) * .03
    return y


def numbers_station(rng):  # shortwave whistle, static and an interval chime
    d = 3.4
    tt = t(d)
    n = len(tt)
    fadeamt = .6 + .4 * np.sin(TAU * .7 * tt + 1)
    stat = bp(noise(n, rng), 250, 3000) * .25 * fadeamt
    wf = 1800 * np.exp(-tt / .9) + 60
    whistle = np.sin(TAU * np.cumsum(wf) / SR) * .3 * np.exp(-tt / 1.4)
    chime = np.zeros(n)
    for k, f in enumerate([784, 659.3, 523.3]):
        s = int((1.4 + k * .42) * SR)
        ln = n - s
        ct = np.arange(ln) / SR
        chime[s:] += np.sin(TAU * f * ct) * np.exp(-ct / .5) * .45
    y = stat + whistle + bp(chime * (1 + .4 * np.sin(TAU * 7 * tt)), 300, 3000) * fadeamt
    return y


def operator(rng):  # rotary dial: wind-up, then five pulses and the governor whirr
    n = int(1.6 * SR)
    y = np.zeros(n)
    wind = bp(noise(int(.45 * SR), rng), 600, 2500) * .12 * np.linspace(.4, 1, int(.45 * SR))
    y[int(.05 * SR):int(.5 * SR)] += wind
    x = np.zeros(n)
    for k in range(5):
        x[int((.75 + k * .1) * SR)] = 1
    clicks = reson(x, 2400, 20) + .7 * reson(x, 900, 12)
    gov = (np.sin(TAU * 74 * t(1.6)) > .3).astype(float) * .2
    run = np.zeros(n)
    run[int(.7 * SR):int(1.3 * SR)] = 1
    whirr = bp(gov * run + noise(n, rng) * .05 * run, 200, 3000)
    stop = np.zeros(n)
    stop[int(1.32 * SR)] = 1
    return y + clicks + whirr * .6 + reson(stop, 1200, 15) * .8


def archivist(rng):  # record run-out groove: crackle, pops, hiss, and the once-a-turn thump
    d = 6.3
    n = int(d * SR)
    hiss = lp(hp(noise(n, rng), 1500), 9000) * .025
    cr = np.zeros(n)
    for _ in range(1400):
        cr[rng.integers(0, n)] += rng.uniform(-1, 1) * rng.uniform(0, 1) ** 4
    crackle = hp(cr, 1200) * .9
    pops = np.zeros(n)
    for _ in range(14):
        pops[rng.integers(0, n - 500)] = rng.uniform(.5, 1)
    thump = np.zeros(n)
    for k in range(int(d / 1.8) + 1):
        i = int((.3 + k * 1.8) * SR)
        if i < n: thump[i] = 1
    y = hiss + crackle + lp(pops, 2500) * 2 + reson(thump, 55, 3) * .5
    return loopable(y)


def lost_frequency(rng):  # FM static between stations with fragments drifting through
    d = 6.3
    tt = t(d)
    n = len(tt)
    stat = lp(noise(n, rng), 12000) * .22
    frag_env = np.clip(np.sin(TAU * .23 * tt + .5) * 2 - .9, 0, 1) ** 2
    frag = sum(np.sin(TAU * f * tt * (1 + .004 * np.sin(TAU * .4 * tt))) for f in [220, 277.2, 329.6, 440]) * .2
    whistle = np.sin(TAU * np.cumsum(5200 + 400 * np.sin(TAU * .15 * tt)) / SR) * .03
    y = stat * (1 - .6 * frag_env) + bp(frag, 200, 5000) * frag_env + whistle
    return loopable(y)


SOUNDS = {
    'oracle': (oracle, 'startstop'), 'ghost': (ghost, 'oneshot'), 'angel': (angel, 'startstop'), 'dreamer': (dreamer, 'startstop'),
    'machine': (machine, 'oneshot'), 'android': (android, 'oneshot'), 'glitch': (glitch, 'oneshot'), 'broadcast': (broadcast, 'oneshot'),
    'coven': (coven, 'startstop'), 'vessel': (vessel, 'oneshot'), 'seer': (seer, 'startstop'), 'hollow': (hollow, 'startstop'),
    'raver': (raver, 'startstop'), 'warehouse': (warehouse, 'oneshot'), 'diva': (diva, 'oneshot'), 'mc': (mc, 'oneshot'),
    'numbers-station': (numbers_station, 'oneshot'), 'operator': (operator, 'oneshot'), 'archivist': (archivist, 'startstop'), 'lost-frequency': (lost_frequency, 'startstop')
}
DESCRIBE = {
    'oracle': 'a singing bowl, struck once', 'ghost': 'a slowly creaking door', 'angel': 'a wet finger on a glass rim', 'dreamer': 'rain on a window',
    'machine': 'a struck metal pipe', 'android': 'a small servo motor', 'glitch': 'a CD skipping on a synth phrase', 'broadcast': 'an AM radio tuned through a station',
    'coven': 'a crackling fire', 'vessel': 'a gong', 'seer': 'a pendulum clock', 'hollow': 'water dripping in a stone space',
    'raver': 'a shaker in sixteenths at 128 bpm', 'warehouse': 'a roller shutter coming down', 'diva': 'an electric-piano chord', 'mc': 'a vinyl scratch on a brass stab',
    'numbers-station': 'a shortwave whistle, static and an interval chime', 'operator': 'a rotary phone dialling a 5', 'archivist': 'a record\'s run-out groove', 'lost-frequency': 'FM static between stations'
}
# recordings of the EP-2350's own output, once someone makes them: { 'oracle': 'characters/sounds/hardware-demos/oracle-prophecy.mp3' }
HARDWARE_DEMOS = {}
LOUDEN = {'seer': .1, 'coven': .12, 'archivist': .1, 'hollow': .1, 'raver': .12}
# the playmode for 2.wav (hit), 3.wav (reversed swell) and 4.wav (octave down)
VARIANT_MODES = ['oneshot', 'oneshot', 'hold']


def write_wav(path, x, sr):
    x = np.clip(x, -1, 1)
    pcm = (x * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes())


def resample(x, sr_from, sr_to):
    n = int(round(len(x) * sr_to / sr_from))
    lpx = lp(x, sr_to * 0.45, 8)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), lpx)


def main():
    os.makedirs(os.path.join(OUT, 'preview'), exist_ok=True)
    manifest = {}
    for k, (fn, mode) in SOUNDS.items():
        rng = np.random.default_rng(sum(map(ord, k)) * 7919)
        x = fn(rng)
        if k in LOUDEN: x = loud(x, LOUDEN[k])
        x = norm(fade(x, .003, .04), .7)
        x = np.concatenate([np.zeros(int(.02 * SR)), x, np.zeros(int(.05 * SR))])
        # preview mp3 at 44.1 kHz
        tmp = os.path.join(OUT, 'preview', k + '.wav')
        write_wav(tmp, x, SR)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-codec:a', 'libmp3lame', '-b:a', '112k', os.path.join(OUT, 'preview', k + '.mp3')], check=True)
        os.remove(tmp)
        # mic-ready set at 22.05 kHz
        mr = 22050
        sig = resample(x, SR, mr)
        hit = fade(sig[:int(.9 * mr)], .001, .25)
        rev = fade(sig[::-1][-int(min(len(sig), 2.2 * mr)):], .3, .01)
        low = resample(x, SR, mr * 2)  # played back at 22.05 kHz: half speed, an octave down
        low = fade(low[:int(3.2 * mr)], .002, .4)
        d = os.path.join(OUT, 'mic-ready', k)
        os.makedirs(d, exist_ok=True)
        sizes = []
        for i, y in enumerate([sig, hit, rev, low]):
            p = os.path.join(d, f'{i + 1}.wav')
            write_wav(p, norm(y, .89), mr)
            sizes.append(os.path.getsize(p))
        manifest[k] = {'playmodes': [mode] + VARIANT_MODES, 'seconds': [round(len(y) / mr, 2) for y in [sig, hit, rev, low]], 'bytes': sizes}
        print(f'{k:16} {sum(sizes) / 1024:7.1f} kB  {manifest[k]["seconds"]}')
    with open(os.path.join(OUT, 'generated.json'), 'w') as f:
        json.dump(manifest, f, indent=1)
    # the page's manifest (characters/data/sounds.js) is written from the same numbers
    lines = []
    for k, m in manifest.items():
        e = {'id': k, 'sound': DESCRIBE[k], 'status': 'generated', 'preview': f'characters/sounds/preview/{k}.mp3',
             'micReady': [f'characters/sounds/mic-ready/{k}/{i + 1}.wav' for i in range(4)], 'playmodes': m['playmodes'],
             'seconds': m['seconds'], 'bytes': m['bytes'], 'hardwareDemo': HARDWARE_DEMOS.get(k)}
        lines.append('    ' + json.dumps(e, ensure_ascii=False))
    js = ('/* VOCAL CHARACTER LIBRARY · signature sounds (written by characters/sounds/generate.py: do not edit by hand)\n'
          ' * Every sound is synthesised in code. No recordings and no voices. They are not recordings of the EP-2350:\n'
          ' * a hardware demo is only listed in hardwareDemo when someone records the mic itself.\n'
          ' *   preview   the generated sound, 44.1 kHz mp3, for listening on the page\n'
          ' *   micReady  1.wav-4.wav: the sound, a short hit, reversed, an octave down (16-bit mono 22.05 kHz)\n */\n'
          '(function (root) {\n  \'use strict\';\n  const SOUNDS = [\n' + ',\n'.join(lines) + '\n  ];\n'
          '  root.ND_VOICE_SOUNDS = SOUNDS;\n  if (typeof module === \'object\' && module.exports) module.exports = SOUNDS;\n'
          '})(typeof self !== \'undefined\' ? self : this);\n')
    with open(os.path.join(OUT, '..', 'data', 'sounds.js'), 'w') as f:
        f.write(js)


if __name__ == '__main__':
    main()
