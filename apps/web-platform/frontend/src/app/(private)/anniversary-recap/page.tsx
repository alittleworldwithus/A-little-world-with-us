'use client';

import React, { useEffect, useState } from 'react';
import {
  Film,
  Heart,
  Sparkles,
  MapPin,
  Calendar,
  Play,
  Pause,
  Camera,
  RefreshCw,
  Plus,
} from 'lucide-react';

interface MemoryClip {
  id: string;
  title: string;
  date: string;
  year: string;
  location: string;
}

interface TravelPin {
  id: string;
  place: string;
  country: string;
  visitedDate: string;
  story: string;
  isBucketList?: boolean;
}

const DEFAULT_MEMORIES: MemoryClip[] = [
  { id: '1', title: 'Sunset on U Bein Bridge', date: 'Nov 22, 2023', year: '3 Years Ago', location: 'Mandalay, Myanmar' },
  { id: '2', title: 'Bagan Hot Air Balloon Morning', date: 'Nov 22, 2024', year: '2 Years Ago', location: 'Bagan, Myanmar' },
  { id: '3', title: 'Cozy Rain Coffee at Inya Lake', date: 'Nov 22, 2025', year: '1 Year Ago', location: 'Yangon, Myanmar' },
];

const DEFAULT_PINS: TravelPin[] = [
  {
    id: 'pin-1',
    place: 'Inle Lake Floating Gardens',
    country: 'Shan State, Myanmar',
    visitedDate: 'January 2024',
    story: 'Watched traditional fishermen and stayed at an overwater wooden bungalow during foggy morning sunrise.',
  },
  {
    id: 'pin-2',
    place: 'Ngapali Beach Coral Coast',
    country: 'Rakhine, Myanmar',
    visitedDate: 'April 2025',
    story: 'Bicycled along the palm-fringed shoreline and collected seashells at low tide.',
  },
  {
    id: 'pin-3',
    place: 'Mount Popa Hilltop Monastery',
    country: 'Mandalay Region',
    visitedDate: 'November 2025',
    story: 'Climbed the 777 steps together and enjoyed the panoramic sunset view over the volcanic peak.',
  },
  {
    id: 'pin-4',
    place: 'Kyoto Bamboo Forest (Bucket List)',
    country: 'Japan',
    visitedDate: 'Planned Autumn 2027',
    story: 'Target dream anniversary trip to see the vibrant autumn maple leaves in Arashiyama.',
    isBucketList: true,
  },
];

export default function AnniversaryRecapPage() {
  const [activeTab, setActiveTab] = useState<'recap' | 'dates' | 'pinmap'>('recap');

  const anniversaryDays = 1248;
  const [soundtrack, setSoundtrack] = useState('acoustic');
  const [colorMood, setColorMood] = useState('golden');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [memories] = useState<MemoryClip[]>(DEFAULT_MEMORIES);
  const [exportingReel, setExportingReel] = useState(false);
  const [reelStatus, setReelStatus] = useState<string | null>(null);

  const [dateMood, setDateMood] = useState('romantic');
  const [generatingDate, setGeneratingDate] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);
  const [dateItinerary, setDateItinerary] = useState({
    title: 'Starlight Rooftop Dining & Acoustic Serenade',
    time: '6:30 PM - 10:00 PM',
    plan: [
      '6:30 PM - Meet at Sunset Terrace with warm seasonal drinks.',
      '7:45 PM - Private candlelit dinner & dessert sharing.',
      '9:15 PM - Evening acoustic music and exchange of handwritten notes.',
    ],
    loveLetter:
      'To the love of my life, every day together has been my favorite chapter. Thank you for making our little world so warm, kind, and unforgettable.',
  });

  const [pins, setPins] = useState<TravelPin[]>(DEFAULT_PINS);
  const [showPinForm, setShowPinForm] = useState(false);
  const [newPlace, setNewPlace] = useState('');
  const [newCountry, setNewCountry] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newStory, setNewStory] = useState('');
  const [newBucketList, setNewBucketList] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('alw_travel_pins');
      if (saved) {
        const parsed = JSON.parse(saved) as TravelPin[];
        if (Array.isArray(parsed) && parsed.length > 0) setPins(parsed);
      }
    } catch {
      // ignore invalid storage
    }
  }, []);

  useEffect(() => {
    if (!isPlaying || memories.length <= 1) return;
    const timer = window.setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % memories.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isPlaying, memories.length]);

  const handleExportWebm = async () => {
    if (exportingReel) return;
    if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
      setReelStatus('Browser MediaRecorder is unavailable; use a modern Chromium or Firefox browser.');
      return;
    }
    setExportingReel(true);
    setReelStatus('Rendering free 9:16 WebM memory reel in browser...');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 540;
      canvas.height = 960;
      const ctx = canvas.getContext('2d');
      if (!ctx || typeof canvas.captureStream !== 'function') {
        throw new Error('Canvas stream capture is unsupported in this browser.');
      }

      const palette =
        colorMood === 'pastel'
          ? ['#2a1d3d', '#5c3c82', '#d8b4fe']
          : colorMood === 'vintage'
            ? ['#2b2118', '#5c4028', '#fde68a']
            : ['#2d1b2e', '#7c2d4a', '#fbcfe8'];

      const stream = canvas.captureStream(24);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const finished = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });
      recorder.start(200);

      for (let idx = 0; idx < memories.length; idx += 1) {
        const clip = memories[idx];
        for (let frame = 0; frame < 18; frame += 1) {
          const grad = ctx.createLinearGradient(0, 0, 540, 960);
          grad.addColorStop(0, palette[0]);
          grad.addColorStop(1, palette[1]);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 540, 960);

          ctx.fillStyle = palette[2];
          ctx.font = 'bold 20px sans-serif';
          ctx.fillText(`DAY ${anniversaryDays} · ${clip.year.toUpperCase()}`, 42, 92);

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 34px serif';
          ctx.fillText(clip.title.slice(0, 28), 42, 460);

          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.font = '18px monospace';
          ctx.fillText(`${clip.location} · ${clip.date}`, 42, 510);
          ctx.fillText(`Audio Theme: ${soundtrack} · Mood: ${colorMood}`, 42, 890);
          await new Promise((r) => setTimeout(r, 45));
        }
      }

      recorder.stop();
      const blob = await finished;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `anniversary-reel-day-${anniversaryDays}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      setReelStatus(`Exported ${(blob.size / 1024).toFixed(1)} KB WebM memory reel.`);
    } catch (err) {
      setReelStatus(err instanceof Error ? err.message : 'Unable to export WebM reel.');
    } finally {
      setExportingReel(false);
    }
  };

  const handleGenerateDateIdea = async () => {
    if (generatingDate) return;
    setGeneratingDate(true);
    setDateError(null);
    const moodDescription =
      dateMood === 'adventure'
        ? 'Outdoor adventure, lakeside sunset, active nature exploration'
        : dateMood === 'cozy'
          ? 'Indoor cozy cinema night, cooking together, relaxing home evening'
          : 'Romantic evening dining, scenic walk, thoughtful keepsakes';
    try {
      const [ideasRes, letterRes] = await Promise.all([
        fetch('/api/ai/date-ideas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            budget: 'Balanced couple evening budget',
            location: 'Yangon or nearby getaway',
            interests: moodDescription,
          }),
        }),
        fetch('/api/ai/love-letter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            partnerName: 'My Love',
            relationshipLength: `${anniversaryDays} days`,
            specialMemories: memories.map((m) => m.title).join(', '),
            tone: `${dateMood}, sincere, warm`,
          }),
        }),
      ]);

      const ideasBody = (await ideasRes.json()) as {
        dateIdeas?: Array<{ title: string; description: string; estimatedCost: string; duration: string }>;
        error?: string;
      };
      const letterBody = (await letterRes.json()) as { loveLetter?: string; error?: string };

      if (!ideasRes.ok || !ideasBody.dateIdeas?.length) {
        throw new Error(ideasBody.error || `Date planner request failed (${ideasRes.status})`);
      }

      const firstIdea = ideasBody.dateIdeas[0];
      setDateItinerary({
        title: firstIdea.title,
        time: firstIdea.duration || 'Evening Plan',
        plan: ideasBody.dateIdeas.slice(0, 3).map(
          (idea, idx) => `Option ${idx + 1}: ${idea.title} (${idea.duration}, ${idea.estimatedCost}) — ${idea.description}`
        ),
        loveLetter:
          letterRes.ok && letterBody.loveLetter
            ? letterBody.loveLetter
            : dateItinerary.loveLetter,
      });
    } catch (caughtError) {
      setDateError(caughtError instanceof Error ? caughtError.message : 'Unable to generate live AI date plan.');
    } finally {
      setGeneratingDate(false);
    }
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlace.trim() || !newStory.trim()) return;
    const pin: TravelPin = {
      id: `pin-${Date.now()}`,
      place: newPlace.trim(),
      country: newCountry.trim() || 'Myanmar',
      visitedDate: newDate.trim() || '2026',
      story: newStory.trim(),
      isBucketList: newBucketList,
    };
    const next = [pin, ...pins];
    setPins(next);
    try {
      localStorage.setItem('alw_travel_pins', JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
    setNewPlace('');
    setNewCountry('');
    setNewDate('');
    setNewStory('');
    setNewBucketList(false);
    setShowPinForm(false);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 md:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/40 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-accent-1/10 border border-accent-1/20 rounded-2xl text-accent-1 shadow-sm">
            <Heart className="w-6 h-6 fill-accent-1/20" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-text-1">Anniversary & Memory Montage</h1>
              <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-accent-1/10 text-accent-1 border border-accent-1/20">
                Day {anniversaryDays} Together
              </span>
            </div>
            <p className="text-xs text-text-2 mt-1">
              Free-tier retrospective WebM reel generator, live AI date planner, and interactive couple travel map.
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-1.5 bg-card/60 border border-border/60 backdrop-blur-sm p-1 rounded-full">
          <button
            onClick={() => setActiveTab('recap')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'recap'
                ? 'bg-accent-1 text-white shadow-sm'
                : 'text-text-2 hover:text-text-1 hover:bg-card'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            Recap Video
          </button>
          <button
            onClick={() => setActiveTab('dates')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'dates'
                ? 'bg-accent-1 text-white shadow-sm'
                : 'text-text-2 hover:text-text-1 hover:bg-card'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Date Planner
          </button>
          <button
            onClick={() => setActiveTab('pinmap')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'pinmap'
                ? 'bg-accent-1 text-white shadow-sm'
                : 'text-text-2 hover:text-text-1 hover:bg-card'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            Travel Pin-Map
          </button>
        </nav>
      </div>

      {activeTab === 'recap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5 glass-card bg-card border border-border/70 p-6 rounded-2xl shadow-card">
            <h2 className="text-xs font-bold text-text-2 uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-4 h-4 text-accent-1" />
              On This Day Retrospective Moments
            </h2>

            <div className="space-y-3">
              {memories.map((m, idx) => (
                <div
                  key={m.id}
                  onClick={() => setCurrentSlideIndex(idx)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                    currentSlideIndex === idx
                      ? 'bg-accent-1/10 border-accent-1/40 ring-1 ring-accent-1/20 text-text-1'
                      : 'bg-card/60 border-border/50 text-text-2 hover:border-accent-1/30 hover:bg-accent-1/5'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-semibold text-text-1 text-xs">{m.title}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-accent-1/10 text-accent-1 border border-accent-1/20">
                        {m.year}
                      </span>
                    </div>
                    <div className="text-[11px] text-text-2 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-accent-1" />
                      <span>{m.location}</span>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-text-2">{m.date}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="bg-card/60 p-3 rounded-xl border border-border/50">
                <span className="text-[10px] text-text-2 font-semibold uppercase block mb-1">
                  Romantic Soundtrack
                </span>
                <select
                  value={soundtrack}
                  onChange={(e) => setSoundtrack(e.target.value)}
                  className="w-full bg-card border border-border/60 rounded-lg px-2.5 py-1 text-xs text-text-1 focus:outline-none focus:border-accent-1"
                >
                  <option value="acoustic">Acoustic Sunset (82 BPM)</option>
                  <option value="lofi">Lo-Fi Love Piano (74 BPM)</option>
                  <option value="strings">Starlight Strings (90 BPM)</option>
                </select>
              </div>

              <div className="bg-card/60 p-3 rounded-xl border border-border/50">
                <span className="text-[10px] text-text-2 font-semibold uppercase block mb-1">
                  Visual Mood Palette
                </span>
                <select
                  value={colorMood}
                  onChange={(e) => setColorMood(e.target.value)}
                  className="w-full bg-card border border-border/60 rounded-lg px-2.5 py-1 text-xs text-text-1 focus:outline-none focus:border-accent-1"
                >
                  <option value="golden">Golden Warmth Glow</option>
                  <option value="pastel">Dreamy Lavender Pastel</option>
                  <option value="vintage">35mm Vintage Film Grain</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleExportWebm()}
              disabled={exportingReel}
              className="w-full py-2.5 bg-accent-1 hover:opacity-90 disabled:opacity-60 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
            >
              <Film className="w-4 h-4" />
              <span>{exportingReel ? 'Rendering Free WebM Reel...' : 'Export Free Anniversary Montage (.webm)'}</span>
            </button>
            {reelStatus && (
              <p className="text-[11px] text-text-2 text-center">{reelStatus}</p>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4 glass-card bg-card border border-border/70 p-6 rounded-2xl shadow-card flex flex-col items-center">
            <h2 className="text-xs font-bold text-text-2 uppercase tracking-wider self-start flex items-center gap-2">
              <Camera className="w-4 h-4 text-accent-1" />
              Memory Reel Preview (9:16)
            </h2>

            <div className="w-56 aspect-[9/16] bg-accent-1/5 rounded-2xl border-2 border-accent-1/30 shadow-lg relative overflow-hidden flex flex-col justify-between p-4">
              <div className="absolute inset-0 bg-gradient-to-t from-accent-1/10 via-transparent to-accent-1/5 pointer-events-none z-10" />

              <div className="z-20 flex justify-between items-center text-[10px] font-mono text-accent-1">
                <span className="bg-accent-1/15 px-2 py-0.5 rounded border border-accent-1/25">
                  Day {anniversaryDays}
                </span>
                <span className="text-text-2">{memories[currentSlideIndex].year}</span>
              </div>

              <div className="z-20 self-center">
                <button
                  type="button"
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="w-12 h-12 rounded-full bg-accent-1 text-white flex items-center justify-center shadow-md hover:opacity-90 hover:scale-105 transition-all"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>
              </div>

              <div className="z-20 text-left space-y-1">
                <div className="text-xs font-bold text-text-1 leading-snug">
                  {memories[currentSlideIndex].title}
                </div>
                <div className="text-[10px] text-accent-1 flex items-center gap-1 font-mono">
                  <MapPin className="w-3 h-3 text-accent-1" />
                  <span>{memories[currentSlideIndex].location}</span>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-text-2 text-center">
              Client-side Canvas WebM export at $0.00 cost.
            </div>
          </div>
        </div>
      )}

      {activeTab === 'dates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4 glass-card bg-card border border-border/70 p-6 rounded-2xl shadow-card">
            <h2 className="text-xs font-bold text-text-2 uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent-1" />
              Date Night Theme & Mood
            </h2>

            <div className="space-y-2">
              {[
                { id: 'romantic', name: 'Candlelight & Fine Dining', desc: 'Private terrace, warm acoustic atmosphere, dessert.' },
                { id: 'adventure', name: 'Lakeside Campfire & Kayak', desc: 'Tandem kayak, shoreline relaxation, sunset trail.' },
                { id: 'cozy', name: 'Cinema Blanket Fort Night', desc: 'Projector screening, handmade dinner, fairy lights.' },
              ].map((m) => (
                <div
                  key={m.id}
                  onClick={() => setDateMood(m.id)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    dateMood === m.id
                      ? 'bg-accent-1/10 border-accent-1/40 ring-1 ring-accent-1/20'
                      : 'bg-card/60 border-border/50 hover:border-accent-1/30 hover:bg-accent-1/5'
                  }`}
                >
                  <div className="font-semibold text-xs text-text-1 mb-0.5">{m.name}</div>
                  <div className="text-[11px] text-text-2">{m.desc}</div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleGenerateDateIdea()}
              disabled={generatingDate}
              className="w-full py-2 bg-accent-1 hover:opacity-90 disabled:opacity-60 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generatingDate ? 'animate-spin' : ''}`} />
              <span>{generatingDate ? 'Generating via Free AI...' : 'Generate AI Date & Letter'}</span>
            </button>
            {dateError && (
              <p className="text-[11px] text-error bg-error/10 border border-error/25 rounded-lg p-2.5">
                {dateError}
              </p>
            )}
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="glass-card bg-card border border-border/70 p-6 rounded-2xl shadow-card space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-border/40">
                <h3 className="font-bold text-text-1 text-sm">{dateItinerary.title}</h3>
                <span className="text-xs font-mono text-accent-1">{dateItinerary.time}</span>
              </div>
              <div className="space-y-2 text-xs text-text-1">
                {dateItinerary.plan.map((step, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-card/60 border border-border/50">
                    {step}
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card bg-card border border-border/70 p-6 rounded-2xl shadow-card space-y-3">
              <span className="text-xs font-bold text-text-2 uppercase tracking-wider block">
                Heartfelt Anniversary Note
              </span>
              <p className="text-xs text-text-1 italic leading-relaxed p-4 rounded-xl bg-accent-1/5 border border-accent-1/15 whitespace-pre-line">
                {dateItinerary.loveLetter}
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'pinmap' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-text-1">Our Journey Footsteps & Memory Pins</h2>
              <p className="text-xs text-text-2">Places we have explored together across cities, beaches, and mountain tops</p>
            </div>
            <button
              type="button"
              onClick={() => setShowPinForm((v) => !v)}
              className="px-3.5 py-1.5 bg-accent-1 hover:opacity-90 text-white rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showPinForm ? 'Cancel' : 'Add New Journey Pin'}</span>
            </button>
          </div>

          {showPinForm && (
            <form
              onSubmit={handleSavePin}
              className="glass-card bg-card border border-accent-1/30 p-4 rounded-2xl grid grid-cols-1 md:grid-cols-2 gap-3 text-xs"
            >
              <input
                type="text"
                required
                placeholder="Place name (e.g., Kalaw Pine Ridge)"
                value={newPlace}
                onChange={(e) => setNewPlace(e.target.value)}
                className="rounded-lg border border-border bg-card px-3 py-2 text-text-1"
              />
              <input
                type="text"
                placeholder="Region / Country"
                value={newCountry}
                onChange={(e) => setNewCountry(e.target.value)}
                className="rounded-lg border border-border bg-card px-3 py-2 text-text-1"
              />
              <input
                type="text"
                placeholder="Date or Target Season"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="rounded-lg border border-border bg-card px-3 py-2 text-text-1"
              />
              <label className="flex items-center gap-2 px-2 text-text-2">
                <input
                  type="checkbox"
                  checked={newBucketList}
                  onChange={(e) => setNewBucketList(e.target.checked)}
                />
                Mark as Bucket List target
              </label>
              <textarea
                required
                rows={2}
                placeholder="Short story or memory note..."
                value={newStory}
                onChange={(e) => setNewStory(e.target.value)}
                className="md:col-span-2 rounded-lg border border-border bg-card px-3 py-2 text-text-1"
              />
              <div className="md:col-span-2 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-accent-1 text-white font-semibold"
                >
                  Save Journey Pin
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pins.map((pin) => (
              <div
                key={pin.id}
                className={`p-5 rounded-2xl border transition-all ${
                  pin.isBucketList
                    ? 'glass-card bg-card/60 border-dashed border-accent-2/40'
                    : 'glass-card bg-card border-border/70 shadow-card'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <MapPin className={`w-4 h-4 ${pin.isBucketList ? 'text-accent-2' : 'text-accent-1'}`} />
                    <h3 className="font-bold text-text-1 text-sm">{pin.place}</h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                      pin.isBucketList
                        ? 'bg-accent-2/10 text-accent-2 border border-accent-2/25'
                        : 'bg-accent-1/10 text-accent-1 border border-accent-1/20'
                    }`}
                  >
                    {pin.isBucketList ? 'Bucket List Target' : 'Visited'}
                  </span>
                </div>
                <div className="text-[11px] text-text-2 font-mono mb-2">
                  {pin.country} - {pin.visitedDate}
                </div>
                <p className="text-xs text-text-1 leading-relaxed bg-card/60 p-3 rounded-xl border border-border/50">
                  {pin.story}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
