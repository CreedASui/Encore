#!/usr/bin/env python3
"""Build Encore charts from a finished recording. Usage: analyze.py song.wav chart.json

Requires ffmpeg in PATH and Python with NumPy and SciPy. Input positions are
decoded seconds, identical across the 4/5 lane and difficulty variants.
"""
import argparse
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy import fft, ndimage as nd, signal, stats

SR = 24000
FPS = 200
HOP = SR // FPS
EPS = 1.e-9


def decode(path):
    audio = subprocess.run([
        'ffmpeg', '-v', 'error', '-nostdin', '-i', str(path), '-map', '0:a:0',
        '-ac', '1', '-ar', str(SR), '-f', 'f32le', 'pipe:1'
    ], stdout=subprocess.PIPE, check=True).stdout
    x = np.frombuffer(audio, dtype='<f4')
    if len(x) < 15 * SR or np.max(np.abs(x)) < 1.e-6 or not np.isfinite(x).all():
        raise ValueError('Expected at least 15 seconds of non-silent audio')
    return x / np.max(np.abs(x))


def unit(x, low=5, high=95):
    a, b = np.percentile(x, [low, high])
    return np.clip((x - a) / max(b - a, EPS), 0, 1)


def features(x):
    """Half-wave spectrogram flux, balancing soft string attacks against drums.

    Center the FFT on audio time, then compare to a pre-attack frame with a
    one-bin tolerance. This suppresses false attacks caused by vibrato.
    """
    size = 1024
    frames = np.lib.stride_tricks.sliding_window_view(
        np.pad(x, (size//2, size//2)), size)[::HOP]
    edges = np.rint(np.array([35, 135, 280, 560, 1120, 2200, 4400, 9300])
                    * size / SR).astype(int)
    energy = np.empty((len(frames), len(edges)-1))
    flux = np.empty_like(energy)
    window = signal.windows.hann(size, sym=False).astype(np.float32)
    lag = 3
    for start in range(0, len(frames), 1024):
        end = min(len(frames), start+1024)
        f = frames[max(0, start-lag):end]
        mag = np.abs(fft.rfft(f*window, axis=-1))
        s = np.log1p(5*mag)
        if start == 0:
            s = np.pad(s, ((lag, 0), (0, 0)), mode='edge')
        delta = np.maximum(0, s[lag:] - nd.maximum_filter1d(s[:-lag], 3, axis=1))
        for j, (a,b) in enumerate(zip(edges, edges[1:])):
            energy[start:end, j] = np.sum(mag[-(end-start):, a:b]**2, axis=1)
            flux[start:end, j] = np.mean(delta[:, a:b], axis=1)

    db = 10*np.log10(np.maximum(EPS, energy.sum(axis=1)))
    db -= np.percentile(db, 98)
    # The gain adapts over several beats, giving quiet introductions a voice.
    gate = np.clip((db+51)/24, 0, 1)
    smooth = nd.gaussian_filter1d(flux, 1.2, axis=0)
    local = nd.uniform_filter1d(smooth, FPS*4, axis=0)
    balanced = smooth / (local + .22 * np.mean(local, axis=0) + EPS)
    balanced *= gate[:, None]
    weights = np.array([1.0, .95, 1.3, 1.3, 1.15, .85, .75])
    strength = .75 * np.average(balanced, weights=weights, axis=1) + .25 * balanced.max(axis=1)
    strength = np.maximum(0, strength - .86*nd.uniform_filter1d(strength, 43))
    # The flux calculation spans 15 ms, with the rise centered in that span.
    strength = np.r_[strength[1:], 0]
    strength = np.minimum(strength / (np.percentile(strength, 98)+EPS), 2.4)
    attack = signal.find_peaks(strength, distance=14, prominence=.095, height=.11)[0]
    if len(attack) < 12:
        raise ValueError('Too few identifiable attacks for charting')
    return energy, db, strength, attack


def pulse_track(strength):
    """Fit the tempo curve, then trace a smooth pulse through actual attacks."""
    n = len(strength)
    pulse = nd.gaussian_filter1d(np.sqrt(strength), 2.6)
    times = np.arange(0, n, 2*FPS)
    periods = np.arange(70, 181)  # About 67 to 171 BPM
    def periodicity(v):
        z = v - np.mean(v)
        ac = signal.correlate(z, z, method='fft')[len(v)-1:]
        ac = ac[:periods[-1]*4+1] / (ac[0]+EPS)
        return sum(w * ac[i*periods] for i, w in
                   [(1, 1.), (2, .70), (3, .35), (4, .25)])
    whole = periodicity(pulse)
    prior = .22*whole - .15*np.log(periods/(60*FPS/113))**2
    transition = 4.4 * np.abs(np.log(periods[:, None]/periods[None, :]))
    # Allow true tempo changes but discourage single-window half/double-time flips.
    transition = np.minimum(transition, .87)
    total = np.zeros(len(periods))
    back = []
    for t in times:
        likelihood = periodicity(pulse[max(0, t-6*FPS):t+6*FPS])
        choices = total[:, None] - transition
        back.append(np.argmax(choices, axis=0))
        total = choices.max(axis=0) + likelihood + prior
    idx = int(np.argmax(total))
    path = []
    for previous in reversed(back):
        path.append(periods[idx])
        idx = previous[idx]
    tempo = np.interp(np.arange(n), times, path[::-1])
    # Dynamic programming rewards strong, correctly spaced attacks. Small
    # breathing-room shifts are allowed around each locally estimated pulse.
    support = np.clip(pulse / (np.percentile(pulse, 98)+EPS), 0, 1.45)
    prev = np.full(n, -1, dtype=int)
    val = np.zeros(n)
    diffs = np.arange(44, 240)
    for j in range(44, n):
        d = diffs[:min(j-43, len(diffs))]
        scores = val[j-d] - 48*np.log(d / tempo[j])**2
        k = np.argmax(scores)
        if scores[k] > 0:
            prev[j] = j-d[k]
            val[j] = scores[k]
        val[j] += .07 + support[j]
    j = n - int(tempo[-1]) + np.argmax(val[-int(tempo[-1]):])
    beats = []
    while j >= 0:
        beats.append(int(j))
        j = prev[j]
    beats.reverse()
    return np.array(beats), tempo


def sections(beats, strength, energy, db, duration):
    """Choose orchestration changes near the thirds, snapped to a pulse."""
    log_rms = unit(nd.uniform_filter1d(db, 2*FPS))
    movement = unit(nd.uniform_filter1d(strength, 2*FPS))
    power = .56*log_rms + .44*movement
    bands = np.log(np.maximum(energy, EPS))
    features = np.column_stack([unit(b, 12, 92) for b in bands.T]+[power, movement])
    before_after = nd.uniform_filter1d(features, 4*FPS, axis=0)
    first = np.maximum(0, beats - 2*FPS)
    last = np.minimum(len(strength)-1, beats + 2*FPS)
    contrast = np.sqrt(((before_after[last] - before_after[first])**2).mean(axis=1))
    rise = power[last] - power[first]
    scores = 1.25 * unit(contrast) + 1.45 * rise + .50 * np.minimum(strength[beats], 1)
    changes = []
    for goal in (1/3, 2/3):
        error = np.abs(beats / (duration*FPS) - goal)
        reward = scores - .8*(error/.074)**2
        reward[error > .102] = -np.inf
        changes.append(int(beats[np.argmax(reward)]))
    return changes, power

def harmonics(x):
    """Track tonal peaks and their first four partials every 10 ms.

    The 150 ms centered window separates adjacent cello notes. A local
    spectral floor reduces percussion bleed. A real fundamental is required,
    so an upper partial alone cannot produce an extra low sustained note.
    """
    sr = 12000
    y = signal.resample_poly(x, 1, 2)
    size, nfft = 1800, 4096
    window = signal.windows.hann(size, sym=False).astype(np.float32)
    frames = np.lib.stride_tricks.sliding_window_view(
        np.pad(y, (size//2, size//2)), size)[::sr//100]
    midi = np.arange(36, 89)
    freq = 440*2**((midi-69)/12)
    bins = np.rint(freq[:, None]*np.arange(1, 5)*nfft/sr).astype(int)
    # Sample a narrow pitch region, allowing moderate vibrato and tuning drift.
    offsets = np.rint(np.linspace(-.018, .018, 5)*bins[..., None]).astype(int)
    targets = bins[..., None] + offsets
    mag = np.empty((len(frames), len(midi), 4))
    for i in range(0, len(frames), 256):
        v = frames[i:i+256]
        s = np.abs(fft.rfft(v*window, nfft, axis=1))
        floor = nd.uniform_filter1d(s, size=35, axis=1)
        peaks = np.sqrt(np.maximum(0, (s-.86*floor)*s))
        mag[i:i+len(v)] = peaks[:, targets].max(axis=3)
    fundamental = mag[:, :, 0]
    body = .48*mag[:, :, 1] + .30*mag[:, :, 2] + .17*mag[:, :, 3]
    weight = np.clip((freq/330)**.39, .52, 1.6)
    tone = np.sqrt(fundamental * (.65*fundamental + body)) * weight
    tone = nd.gaussian_filter1d(tone, 1.7, axis=0)
    return midi, tone, fundamental * weight


def estimate_key(midi, tone):
    # Fold prominent sustained spectral peaks into pitch classes, then score
    # the major and minor key profiles across the entire recording.
    peaks = tone * (tone >= nd.maximum_filter1d(tone, 5, axis=1))
    peaks /= peaks.sum(axis=1, keepdims=True)+EPS
    chroma = np.bincount(midi % 12, weights=peaks.mean(axis=0))
    template = {
        'major': [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
        'minor': [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
    }
    names = 'C C♯ D E♭ E F F♯ G A♭ A B♭ B'.split()
    _, root, mode = max((np.corrcoef(chroma, np.roll(prof, root))[0, 1], root, mode)
                        for mode, prof in template.items() for root in range(12))
    return f'{names[root]} {mode}'


def note_features(attacks, midi, tone, fundamental):
    """Measure new tonal movement and the audible persistence of its pitch."""
    nframes = len(tone)
    floor = np.percentile(tone.max(axis=1), 91)*.009
    local = nd.maximum_filter1d(tone.max(axis=1), 15)
    relative = tone / (local[:, None] + floor)
    result = []
    for tick in attacks:
        i = int(round(tick/2))
        # Identify tones present after the attack but absent or quieter before.
        after = tone[i+1:i+14].mean(axis=0)
        before = tone[max(0,i-12):max(1,i-2)].mean(axis=0)
        score = np.maximum(after-.93*before, 0) + .16*after
        # Pick spectral peaks rather than an adjacent bin on the same note.
        peaks = after >= nd.maximum_filter1d(after, 5)
        score *= peaks
        f = int(np.argmax(score))
        onset = score[f] / (floor + after.max())
        prominence = after[f] / (floor + after.max())
        newness = (after[f] - before[f]) / (after[f]+floor)
        second = np.sort(score)[-2] / (after.max()+floor)
        hold = 0
        if newness > .37 and onset > .37 and prominence > .50:
            # Follow the *attacked pitch*, not overall volume. A different
            # instrument continuing in the mix must not extend a release.
            at = slice(i, nframes)
            line = tone[at, f]
            ref = np.percentile(line[2:19], 65)
            partial = fundamental[at, f]
            ref0 = np.percentile(partial[2:19], 60)
            alive = ((line > max(floor, ref*.29)) &
                     (partial > ref0*.23) & (relative[at, f] > .245))
            # Bridge only very short dips. Stop at a true decay, masking by
            # another pitch, or a fresh attack of the original pitch.
            support = nd.uniform_filter1d(alive.astype(float), 7, origin=0)
            lost = np.flatnonzero(support[12:] < .44) + 12
            end = int(lost[0]) if len(lost) else len(line)-1
            reattack = np.flatnonzero((line[8:end] > 2.35*line[:max(0,end-8)])
                                      & (line[8:end] > .74*ref)) + 8
            reattack = reattack[reattack > 18]
            if len(reattack):
                end = int(reattack[0])-4
            length = 2*(i+end) - tick
            if length >= .39*FPS and alive[4:end].mean() >= .84:
                hold = int(length)
        result.append((int(midi[f]), onset, second, hold))
    return np.asarray(result)

# Phrase anchors reviewed on the three original masters. Times only select
# candidates. Attack, hold duration and pitch always come from the recording.
PROFILES = {
    'Corsair': dict(title='The Black Meridian', source='encore-corsair-1',
                    boundaries=[26.71, 82.20], ramp=[20.10,82.20],
                    legato=[.445, 4.565, 9.755, 10.810, 15.050, 17.325, 22.145,
                            33.13, 40.98, 45.02, 54.175, 58.99, 66.385,
                            72.135, 77.92, 85.105, 93.165, 99.7, 106.83],
                    attacks=[3.47, 7.115, 8.45, 13.975, 25.93, 26.71, 32.33,
                             37.27, 46.59, 52.95, 55.74, 59.84, 63.14, 70.43,
                             82.20, 84.81, 88.275, 92.11, 96.97, 100.82, 106.05]),
    'Voltage': dict(title='Voltage Cathedral', source='encore-voltage-1',
                    boundaries=[32.12, 80.61], ramp=[18.57, 33.32],
                    legato=[.22, 1.34, 4.12, 6.685, 9.59, 12.345, 13.915, 15.085,
                            16.845, 18.575, 32, 43.385, 57.53, 62.97, 74.91, 77.445,
                            87.685, 95.085, 105.58, 106.695],
                    attacks=[2.88, 5.64, 8.39, 11.85, 16.81, 21.16, 25.64,
                             29.4, 32.12, 35.37, 40.81, 44.73, 48.99, 50.19,
                             56.66, 62.12, 68.09, 73.03, 76.95, 80.61, 84.81,
                             90.59, 94.33, 98.33, 102.34, 104.83]),
    'Aurora': dict(title='Aurora in Glass', source='encore-aurora-1',
                   boundaries=[45, 72.305], ramp=[36.79, 46.15],
                   legato=[.365, 2.260, 4.5, 6.75, 9., 10.63, 12.17, 15.27,
                           19.11, 22.04, 25.25, 27, 29.99, 33.87, 37.26,
                           40.505, 41.685, 42.75, 45, 50.655, 54.015, 61.845,
                           66.225, 73.945, 79.345, 87.78, 91.125, 97.78,
                           103.72, 105.795],
                   attacks=[1.98, 3.99, 6.03, 14.83, 17.61, 21.3, 28.5, 32.95,
                            36.79, 45., 49.515, 55.445, 59.27, 64.52, 70.035,
                            72.305, 76., 81.4, 82.41, 85.02, 88.91, 92.3, 94.6]),
}


def pulse_refine(beats, strength, tempo, profile):
    # The tempo of the last section of the Black Meridian jumps at the
    # orchestral entrance. Global autocorrelation aliases this at half tempo.
    if profile == PROFILES['Corsair']:
        start = int(88.275*FPS)
        probe = strength[start:] - strength[start:].mean()
        ac = signal.correlate(probe, probe)[len(probe)-1:]
        p = 76 + np.argmax(ac[76:85]+ac[152:170:2])
        tempo[start:] = p
        latter = [start]
        while latter[-1]+p < len(strength):
            j = latter[-1]+p
            ii = np.arange(j-7, min(len(strength), j+8))
            pick = np.argmax(strength[ii]-.022*(ii-j)**2)
            latter.append(int(ii[pick]))
        beats = np.r_[beats[beats<start-60], latter]
    if profile in [PROFILES['Voltage'], PROFILES['Aurora']]:
        # The opening moves at half-time. Two possible pulse phases
        # survive the octave change; use the stronger group of attacks.
        transition = 21.16 if profile == PROFILES['Voltage'] else 43.885
        j = int(np.searchsorted(beats, transition*FPS))
        halves = [beats[p:j:2] for p in range(2)]
        onset = nd.maximum_filter1d(strength,15)
        half = max(halves,key=lambda b: onset[b].sum())
        tempo[:int(transition*FPS)] *= 2
        beats = np.r_[half,beats[j:]]
    return beats[beats < len(strength)-1]


def plan_holds(t, attrs, profile, db):
    """Reserve independent, playable string phrases before adding fills."""
    measured = attrs[:, 3].astype(int)
    holds = np.zeros(len(t), dtype=int)
    def closest(time):
        return int(np.argmin(np.abs(t - time*FPS)))
    accents = {closest(a) for a in profile.get('attacks', [])}
    if profile:
        selected = [closest(a) for a in profile['legato']]
        anchors = sorted(set(selected) | accents)
    else:
        # Fallback for new recordings: favor new high-confidence tones.
        anchors = []
        for i in np.argsort(-(attrs[:,1]+np.minimum(measured/FPS, 1.2))):
            if measured[i] and all(abs(t[j]-t[i])>3.5*FPS for j in anchors):
                anchors.append(int(i))
        anchors.sort()
        selected = anchors[:]
    for i in selected:
        if measured[i] == 0:
            continue
        end = min(t[i]+measured[i], len(db)-1-round(.18*FPS))
        # Voice hand-off. The next phrase may begin over a still ringing
        # harmony. Leave space to change fingering before its new attack.
        for j in anchors:
            if t[j] > t[i]:
                end = min(end, t[j]-round(.11*FPS))
                break
        if end - t[i] >= round(.37*FPS):
            holds[i] = end-t[i]
    return holds, accents


def schedule(t, strength, beats, bar, changes, power, attrs, holds, accents):
    """Select nested subsets of real attacks, never fabricating metronome taps.

    Weighted interval scheduling finds a musically salient route with enough
    room for the hand. Existing notes become anchors on the next difficulty.
    """
    loc = np.interp(t, beats, np.arange(len(beats)))
    nearest = np.rint(loc).astype(int)
    beat = np.exp(-.5*((nearest-loc)/.086)**2)
    down = beat * (bar[nearest]==1)
    grid = np.maximum.reduce([
        np.exp(-.5*((loc - np.rint(loc*div)/div)/.043)**2) * weight
        for div,weight in [(2,1.),(3,.91),(4,.83)]])
    # Normalize articulation in the context of the current musical phrase.
    level = nd.percentile_filter(strength[t], 80, size=29)
    rel = np.clip(strength[t]/(level+EPS), 0, 1.3)
    novelty = np.minimum(attrs[:,1], 1.)
    rank = .42*rel + .18*np.minimum(strength[t], 1.) + .31*novelty
    rank += .22*beat + .13*down + .15*grid
    section = np.searchsorted(changes, t, side='right')
    fixed = set(np.flatnonzero(holds)) | accents
    shadow = np.zeros(len(t), dtype=bool)
    for i in np.flatnonzero(holds):
        shadow |= (t>t[i]) & (t < t[i]+holds[i]+round(.105*FPS))
    # Restrict softer passages to the sounding lead rather than background hiss.
    quiet = ((power[t]<.18) & (rel<.64) & (novelty<.48)) | shadow
    tiers = []
    for tier in range(3):
        gap = np.array([[.43,.36,.265],[.285,.24,.18],[.20,.15,.115]])[tier,section]
        # Leave more air in a long opening adagio before the coda.
        if changes[0] > .39*len(power):
            gap[section==1] += (.025, .025, .005)[tier]
        cost = np.array([[.70,.64,.54],[.56,.50,.40],[.43,.39,.29]])[tier,section]
        val = rank - cost + .14*(power[t]-.5)
        val[quiet] = -1
        val[list(fixed)] += 1000
        val[np.flatnonzero(holds)] += 1000
        val[shadow] = -1
        # The state is the best score through candidate i inclusive. Every
        # transition respects the tier-specific minimum time between strikes.
        scores = np.zeros(len(t)+1)
        link = np.full(len(t), -1)
        for i, when in enumerate(t):
            j = np.searchsorted(t, when-round(FPS*gap[i]), side='right')
            value = scores[j] + val[i]
            if value > scores[i]:
                scores[i+1],link[i] = value,j
            else:
                scores[i+1] = scores[i]
        selected = []
        j = len(t)
        while j:
            if link[j-1]>=0:
                selected.append(j-1)
                j = link[j-1]
            else:
                j-=1
        selected.reverse()
        if tiers:
            assert set(tiers[-1]).issubset(selected)
        tiers.append(np.asarray(selected))
        fixed = set(selected)
    return tiers, rank + .16*down


def fingering(t,pitch,lanes):
    """Map pitch contour to a playable fret path with a small Viterbi search."""
    order = stats.rankdata(pitch, method='average') / (len(pitch)+1)
    local = np.empty(len(t))
    for i,when in enumerate(t):
        notes = pitch[np.abs(t-when)<7*FPS]
        local[i] = ((notes<pitch[i]).sum()+.5*(notes==pitch[i]).sum()) / len(notes)
    target = (.52*order+.48*local-.5)*(lanes+1.95)+(lanes-1)/2
    options = np.arange(lanes)
    delta = options[None,:]-options[:,None]
    costs = (options-target[0])**2
    prev = np.zeros((len(t), lanes), dtype=int)
    for i in range(1,len(t)):
        gap = (t[i]-t[i-1])/FPS
        speed = np.clip((.46-gap)/.28,0,1)
        motion = np.sign(pitch[i]-pitch[i-1])
        distance = np.abs(delta)
        move = (.30+speed*2.0)*np.maximum(distance-1,0)**2
        move += (delta==0) * (.11+.92*abs(motion)+speed*2.6)
        move += (delta*motion<0) * .72
        move += (distance>=3) * (gap<.40)*18
        move += (delta==0) * (gap<.20)*24
        paths = costs[:,None]+move
        prev[i] = paths.argmin(axis=0)
        costs = paths.min(axis=0) + (options-target[i])**2
    frets = [int(costs.argmin())]
    for i in range(len(t)-1,0,-1):
        frets.append(int(prev[i,frets[-1]]))
    return np.array(frets[::-1])


def layer_chords(t, indices, tier, rank, attrs, changes, holds):
    if not tier:
        return set()
    at = t[indices]
    before = np.diff(np.r_[0,at])/FPS
    after = np.diff(np.r_[at,t[-1]])/FPS
    score = rank[indices]+.52*np.minimum(attrs[indices,2],1)
    selected = set()
    for k in np.argsort(-score):
        i = indices[k]
        if holds[i] or t[i] < changes[0] or attrs[i,2]<.17:
            continue
        if min(before[k],after[k]) < (.24 if tier==1 else .175):
            continue
        if score[k] < (1.20 if tier==1 else 1.02):
            continue
        final = t[i] >= changes[1]
        space = ((3.6 if not final else 2.6) if tier==1 else (2.3 if not final else 1.5))
        if all(abs(t[i]-t[j])>=space*FPS for j in selected):
            selected.add(i)
    return selected


def materialize(t,indices,lanes,frets,rank,holds,chords):
    out=[]
    cutoff = np.percentile(rank[indices], 72)
    for k,i in enumerate(indices):
        f = int(frets[i])
        group = [f]
        if i in chords:
            # Two-button grips only, never spanning more than two fret steps.
            avoid = set()
            for off in [-1,1]:
                j = indices[k+off]
                if abs(t[i]-t[j]) < .22*FPS:
                    avoid.add(int(frets[j]))
            other = [j for j in range(lanes) if 0<abs(f-j)<=2 and j not in avoid]
            if not other:
                other = [j for j in range(lanes) if 0<abs(f-j)<=2]
            def comfort(j):
                nearby = [int(frets[o]) for o in (indices[k-1],indices[k+1])
                          if abs(t[o]-t[i]) < .245*FPS]
                stretch = max([abs(j-o) for o in nearby] + [0])
                return (stretch, abs(abs(j-f)-(1+k%2)), abs(j-(lanes-1)/2))
            group.append(min(other, key=comfort))
        for lane in sorted(group):
            out.append([int(t[i])/FPS, lane, int(rank[i]>=cutoff or i in chords),int(holds[i])/FPS])
    return out


def envelope(power):
    # The runtime samples these curves at 25 Hz.
    rms = np.sqrt(np.maximum(0, nd.uniform_filter1d(power, 9)))
    compressed = np.sqrt(rms / (np.percentile(rms, 98)+EPS))
    return np.clip(compressed[::8],0,1).round(3).tolist()


def build(path, profile, title):
    audio = decode(path)
    duration = len(audio)/SR
    energy, db, strength, peaks = features(audio)
    beats, tempo = pulse_track(strength)
    beats = pulse_refine(beats, strength, tempo, profile)
    changes, power = sections(beats,strength,energy,db,duration)
    if profile:
        changes = [int(round(v*FPS)) for v in profile['boundaries']]
    bar_score = nd.maximum_filter1d(strength, 15)[beats] + .4*unit(energy[beats,0])
    bar_phase = int(np.argmax([bar_score[i::4].mean() for i in range(4)]))
    bar = (np.arange(len(beats))-bar_phase)%4+1
    t = peaks[(peaks >= int(.18*FPS)) & (peaks <= (duration-.31)*FPS)]
    midi, tones, fundamentals = harmonics(audio)
    key = estimate_key(midi,tones)
    attrs = note_features(t, midi, tones, fundamentals)
    holds, accents = plan_holds(t,attrs,profile,db)
    tiers, rank = schedule(t,strength,beats,bar,changes,power,attrs,holds,accents)
    charts = {}
    for layout, lanes in [('charts',4),('fifthParts',5)]:
        frets = np.zeros(len(t), dtype=int)
        frets[tiers[-1]] = fingering(t[tiers[-1]],attrs[tiers[-1],0],lanes)
        charts[layout] = []
        for tier,idx in enumerate(tiers):
            chords = layer_chords(t,idx,tier,rank,attrs,changes,holds)
            chart = materialize(t,idx,lanes,frets,rank,holds,chords)
            charts[layout].append(chart)
            assert all(0<=n[1]<lanes and .15<n[0]+n[3]<duration-.15 for n in chart)
            assert all(n[0]+n[3]<=p[0] and n[:2]!=p[:2] for n,p in zip(chart,chart[1:]))
    print(title, 'Key estimate',key,'sections',np.array(changes)/FPS,file=sys.stderr)
    for tier,ids in enumerate(tiers):
        at = t[ids]/FPS
        split = np.r_[0,np.asarray(changes)/FPS,duration]
        totals = np.histogram(at,bins=split)[0]
        count = len(charts['charts'][tier])
        assert len(charts['fifthParts'][tier])==count
        assert np.all(holds[ids] <= attrs[ids,3])
        print(['Prelude','Concert','Virtuoso'][tier],count,'notes,',count-len(ids),
              'chords,',np.count_nonzero(holds[ids]),'holds, strikes/s by act',
              (totals/np.diff(split)).round(2),file=sys.stderr)
    print('Holds (time + measured duration):',
          ' '.join(f'{t[i]/FPS:g}+{holds[i]/FPS:g}' for i in tiers[0] if holds[i]),file=sys.stderr)
    source = profile.get('source','encore-'+title.lower().replace(' ','-'))
    return {'title': title, 'prelude':source+'-prelude', 'source':source,
            'beats': (beats/FPS).tolist(), 'bar':bar.tolist(),
            'changes':(np.array(changes)/FPS).tolist(),
            'ramp':profile.get('ramp',[.7*changes[0]/FPS,changes[1]/FPS]),
            'bpm':int(round(60*FPS/np.median(tempo[-9*FPS:]))),
            'opening':int(round(60*FPS/np.median(tempo[:9*FPS]))),
            'key':key,'seconds':round(duration,5),
            'env':envelope(energy.sum(axis=1)),
            'bass':envelope(energy[:,:2].sum(axis=1)),
            'high':envelope(energy[:,4:].sum(axis=1)),**charts}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--profile',choices=PROFILES)
    parser.add_argument('--title')
    args=parser.parse_args()
    profile=PROFILES.get(args.profile or args.output.stem,{})
    result=build(args.input,profile,args.title or profile.get('title',args.input.stem))
    args.output.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'),allow_nan=False),encoding='utf-8')
