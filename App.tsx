import React, { useState, useEffect, useRef, useCallback } from 'react';
import { INITIAL_SCRIPT, ASSETS, ASSETS_BASE_URL } from './constants';
import { parseScript } from './utils/parser';
import { generateNextSegment } from './services/geminiService';
import { Frame } from './types';
import Typewriter from './components/Typewriter';

// Configuration Interface
interface GameConfig {
    volume: { bgm: number; sfx: number };
    textSpeed: number; // ms per char (lower is faster)
    autoSpeed: number; // multiplier for reading time
    spriteScale: number; // 0.8 to 1.5
    uiOpacity: number; // 0.2 to 1.0
    spriteX: number; // Horizontal offset percentage (-50 to 50)
    spriteY: number; // Vertical offset percentage (-50 to 50)
}

const DEFAULT_CONFIG: GameConfig = {
    volume: { bgm: 0.4, sfx: 0.7 },
    textSpeed: 30,
    autoSpeed: 1.0,
    spriteScale: 1.0,
    uiOpacity: 0.85,
    spriteX: 0,
    spriteY: 0
};

const App: React.FC = () => {
  const [frames, setFrames] = useState<Frame[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const [showChoices, setShowChoices] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  // Custom Input State
  const [customChoice, setCustomChoice] = useState('');

  // UI States
  const [logOpen, setLogOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [isUiHidden, setIsUiHidden] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false); // New State for Portrait Mode
  const [activeTab, setActiveTab] = useState<'audio' | 'text' | 'visual'>('audio');

  // Config State (with persistence)
  const [config, setConfig] = useState<GameConfig>(() => {
      const saved = localStorage.getItem('andy_leyley_config');
      return saved ? { ...DEFAULT_CONFIG, ...JSON.parse(saved) } : DEFAULT_CONFIG;
  });

  // Save config when it changes
  useEffect(() => {
      localStorage.setItem('andy_leyley_config', JSON.stringify(config));
  }, [config]);
  
  // Audio Refs
  const bgmRef = useRef<HTMLAudioElement | null>(null);
  const sfxRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const parsed = parseScript(INITIAL_SCRIPT);
    setFrames(parsed);
  }, []);

  const currentFrame = frames[currentIndex];

  // BGM Manager
  useEffect(() => {
    if (!isStarted || !currentFrame) return;

    if (currentFrame.bgm && ASSETS.bgm[currentFrame.bgm]) {
      const url = `${ASSETS_BASE_URL}${ASSETS.bgm[currentFrame.bgm]}`;
      // Check if already playing this track
      if (bgmRef.current?.src !== url) {
        if (bgmRef.current) {
          bgmRef.current.pause();
        }
        bgmRef.current = new Audio(url);
        bgmRef.current.loop = true;
        bgmRef.current.volume = config.volume.bgm;
        bgmRef.current.play().catch(e => console.warn("Audio autoplay blocked", e));
      }
    }
  }, [currentIndex, isStarted, currentFrame]);

  // Volume Effect
  useEffect(() => {
    if (bgmRef.current) bgmRef.current.volume = config.volume.bgm;
    if (sfxRef.current) sfxRef.current.volume = config.volume.sfx;
  }, [config.volume]);

  // SFX Manager
  useEffect(() => {
    if (!isStarted || !currentFrame) return;

    if (currentFrame.sfx && ASSETS.sfx[currentFrame.sfx]) {
       const url = `${ASSETS_BASE_URL}${ASSETS.sfx[currentFrame.sfx]}`;
       sfxRef.current = new Audio(url);
       sfxRef.current.volume = config.volume.sfx;
       sfxRef.current.play().catch(e => console.warn("SFX blocked", e));
    }
  }, [currentIndex, isStarted, currentFrame]);

  // Auto Play Logic
  useEffect(() => {
    let timeoutId: number;
    if (autoPlay && !isTyping && !showChoices && !isLoading && !isUiHidden && isStarted) {
        // Calculate reading time: base 1s + (150ms * factor) per character, max 8s
        const charTime = 150 / config.autoSpeed;
        const baseTime = 1000 / config.autoSpeed;
        const readingTime = Math.min(8000, Math.max(1000, baseTime + (currentFrame?.content.length || 0) * charTime));
        
        timeoutId = window.setTimeout(() => {
            handleNext();
        }, readingTime);
    }
    return () => window.clearTimeout(timeoutId);
  }, [autoPlay, isTyping, showChoices, isLoading, isUiHidden, isStarted, currentFrame, config.autoSpeed]);

  const handleNext = useCallback(() => {
    // If UI is hidden, clicking anywhere restores it first
    if (isUiHidden) {
        setIsUiHidden(false);
        return;
    }

    if (isTyping) {
      setIsTyping(false); // Skip typing
      return;
    }

    if (currentFrame?.choices) {
        setShowChoices(true);
        setAutoPlay(false); // Stop auto on choices
        return;
    }

    if (currentIndex < frames.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setIsTyping(true);
    } else {
        // End of current buffer
        setShowChoices(true);
        setAutoPlay(false);
    }
  }, [isTyping, currentIndex, frames.length, currentFrame, isUiHidden]);

  const handleChoice = async (choiceText: string) => {
    setShowChoices(false);
    setIsLoading(true);
    setCustomChoice(''); // Clear input
    
    // Call Gemini
    const newScript = await generateNextSegment(frames.slice(0, currentIndex + 1), choiceText);
    const newFrames = parseScript(newScript);
    
    if (newFrames.length > 0) {
        setFrames(prev => [...prev, ...newFrames]);
        setCurrentIndex(prev => prev + 1);
        setIsTyping(true);
    }
    
    setIsLoading(false);
  };

  const toggleFullscreen = () => {
      if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen();
          setIsFullscreen(true);
      } else {
          if (document.exitFullscreen) {
              document.exitFullscreen();
              setIsFullscreen(false);
          }
      }
  };

  // --- Logic for Saving and Loading ---

  const handleSave = (e: React.MouseEvent) => {
      e.stopPropagation();
      const saveData = {
          frames,
          currentIndex,
          timestamp: new Date().toISOString()
      };
      localStorage.setItem('andy_leyley_save', JSON.stringify(saveData));
      alert("存档成功");
  };

  const loadGameData = (showAlert: boolean) => {
      const saved = localStorage.getItem('andy_leyley_save');
      if (saved) {
          try {
              const data = JSON.parse(saved);
              setFrames(data.frames);
              setCurrentIndex(data.currentIndex);
              setIsTyping(true);
              setIsStarted(true);
              setAutoPlay(false);
              setShowChoices(false);
              setSettingsOpen(false);
              if (showAlert) alert("读取成功");
          } catch (err) {
              console.error(err);
              alert("存档损坏");
          }
      } else {
          alert("未找到存档记录");
      }
  };

  const handleLoad = (e: React.MouseEvent) => {
      e.stopPropagation();
      loadGameData(true);
  };

  const handleStartLoad = () => {
      loadGameData(false);
  };

  // --- Rendering Assets ---

  const getBackgroundUrl = () => {
    if (!currentFrame?.bg) return '';
    return ASSETS.backgrounds[currentFrame.bg] 
      ? `url(${ASSETS_BASE_URL}${ASSETS.backgrounds[currentFrame.bg]})` 
      : '';
  };

  const getSpriteUrl = () => {
    if (!currentFrame?.sprite) return '';
    return ASSETS.sprites[currentFrame.sprite]
      ? `${ASSETS_BASE_URL}${ASSETS.sprites[currentFrame.sprite]}`
      : '';
  };

  const isNarrator = currentFrame?.speaker === '旁白';

  // --- Start Screen ---

  if (!isStarted) {
      return (
          <div className="w-full h-screen flex items-center justify-center bg-black text-white relative overflow-hidden">
             <div className="absolute inset-0 bg-[url('https://files.catbox.moe/vyshnn.png')] bg-cover bg-center opacity-30 animate-pulse"></div>
             
             <div className="z-10 text-center p-12 border border-[#e5acb6] glass-panel rounded-lg shadow-[0_0_50px_rgba(229,172,182,0.2)]">
                 <h1 className="text-5xl font-serif mb-2 text-[#e5acb6] tracking-widest drop-shadow-md">安迪与莉莉的棺材</h1>
                 <p className="text-sm text-gray-400 mb-10 tracking-[0.2em] uppercase">The Coffin of Andy and Leyley</p>
                 
                 <div className="flex flex-col gap-4 w-64 mx-auto">
                    {/* Start Button */}
                    <button 
                        onClick={() => setIsStarted(true)}
                        className="group relative px-6 py-3 overflow-hidden border border-[#88a892] text-[#88a892] hover:text-[#1a1a1a] transition-colors duration-300"
                    >
                        <div className="absolute inset-0 bg-[#88a892] -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out z-0"></div>
                        <span className="relative z-10 font-bold tracking-widest">开始游戏</span>
                    </button>

                    {/* Load Button */}
                    <button 
                        onClick={handleStartLoad}
                        className="group relative px-6 py-3 overflow-hidden border border-[#e5acb6] text-[#e5acb6] hover:text-[#1a1a1a] transition-colors duration-300"
                    >
                        <div className="absolute inset-0 bg-[#e5acb6] -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out z-0"></div>
                        <span className="relative z-10 font-bold tracking-widest">读取存档</span>
                    </button>
                 </div>
             </div>
          </div>
      )
  }

  // --- Main Game Screen ---

  return (
    // Outer Container for Orientation Management
    <div className="w-screen h-screen bg-black flex items-center justify-center overflow-hidden">
        
        {/* Game Container: Resizes based on portrait mode */}
        <div 
            className={`relative bg-[#1a1a1a] select-none transition-all duration-500 ease-in-out shadow-2xl overflow-hidden
                ${isPortrait 
                    ? 'h-full aspect-[9/16] border-x border-gray-800' 
                    : 'w-full h-full'
                }`}
            onClick={handleNext}
        >
          {/* Background Layer */}
          <div 
            className="absolute inset-0 bg-cover bg-center transition-all duration-1000 ease-in-out"
            style={{ backgroundImage: getBackgroundUrl() }}
          />
          
          {/* FX Layer */}
          <div className={`absolute inset-0 pointer-events-none z-10 ${currentFrame?.fx?.includes('下雨') ? 'rain' : ''} ${currentFrame?.fx?.includes('闪烁') ? 'flash' : ''} ${currentFrame?.fx?.includes('超恋爱感') ? 'dokidoki' : ''}`} />

          {/* Character Layer */}
          {!isNarrator && getSpriteUrl() && (
            <div 
                className={`absolute transition-all duration-500 z-20 ${currentFrame?.fx?.includes('近看') ? 'translate-y-[10%]' : ''}`}
                style={{ 
                    top: `calc(50% + ${config.spriteY}%)`,
                    left: `calc(50% + ${config.spriteX}%)`,
                    transform: `translate(-50%, -50%) scale(${config.spriteScale * (currentFrame?.fx?.includes('近看') ? 1.25 : 1)})`
                }}
            >
               <img src={getSpriteUrl()} alt="Character" className="h-full object-contain drop-shadow-2xl" />
            </div>
          )}


          {/* UI Layer */}
          <div className={`absolute bottom-[4%] left-[5%] right-[5%] z-30 pointer-events-none flex flex-col items-center transition-opacity duration-300 ${isUiHidden ? 'opacity-0' : 'opacity-100'}`}>
            
            {/* Speaker Name Tag */}
            {!isNarrator && currentFrame?.speaker && (
                 <div className="self-start mb-[-2px] ml-8 px-6 py-2 bg-[#e5acb6] text-[#1a1a1a] font-bold text-lg shadow-lg clip-path-polygon z-40 relative">
                     {currentFrame.speaker}
                     <style>{`.clip-path-polygon { clip-path: polygon(0 0, 100% 0, 90% 100%, 0% 100%); }`}</style>
                 </div>
            )}

            {/* Dialogue Box */}
            <div 
                className={`w-full glass-panel text-[#e0dce3] p-8 md:p-10 rounded-xl min-h-[160px] relative pointer-events-auto transition-all duration-300 ${isNarrator ? 'border-[#88a892]/30 bg-black/60' : ''}`}
                style={{ backgroundColor: isNarrator ? `rgba(0,0,0,${Math.min(0.9, config.uiOpacity + 0.1)})` : `rgba(26,26,26,${config.uiOpacity})` }}
            >
               <div className={`text-xl md:text-2xl leading-relaxed font-serif tracking-wide ${currentFrame?.textEffect === '颤抖' ? 'animate-shake' : ''}`}>
                  {currentFrame && (
                      <Typewriter 
                        text={currentFrame.content} 
                        speed={config.textSpeed} 
                        isActive={isTyping} 
                        onComplete={() => setIsTyping(false)} 
                      />
                  )}
               </div>
               
               {/* Fast Forward Button (Inside Chatbox) */}
               {!showChoices && !isLoading && (
                   <button 
                        className="absolute bottom-4 right-14 text-[#e5acb6]/50 hover:text-[#e5acb6] hover:scale-110 transition-all p-2 z-50"
                        onClick={(e) => { e.stopPropagation(); handleNext(); }}
                        title="快进 (Fast Forward)"
                   >
                       <i className="fa-solid fa-forward-step fa-lg"></i>
                   </button>
               )}
               
               {/* Blinking Cursor / Next Indicator */}
               {!isTyping && !showChoices && !isLoading && (
                   <div className="absolute bottom-4 right-6 text-[#e5acb6] animate-bounce text-xl">▼</div>
               )}
            </div>
          </div>

          {/* Choices Overlay */}
          {(showChoices || isLoading) && (
            <div className="absolute inset-0 z-50 bg-black/80 flex flex-col items-center justify-center p-4">
                {isLoading ? (
                    <div className="text-[#e5acb6] text-2xl font-serif animate-pulse">正在编织命运...</div>
                ) : (
                    <div className="flex flex-col gap-4 w-full max-w-lg animate-in fade-in zoom-in duration-300">
                        {currentFrame?.choices?.map((c, idx) => (
                            <button 
                                key={idx}
                                onClick={(e) => { e.stopPropagation(); handleChoice(c.text); }}
                                className="group relative overflow-hidden px-8 py-4 border-2 border-[#88a892] text-[#88a892] font-bold text-lg hover:text-[#1a1a1a] transition-colors duration-300 bg-black/50 backdrop-blur-sm"
                            >
                                <div className="absolute inset-0 bg-[#88a892] -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out z-0"></div>
                                <span className="relative z-10 font-serif">{c.text}</span>
                            </button>
                        ))}
                        
                        {/* Divider if choices exist */}
                        {currentFrame?.choices && currentFrame.choices.length > 0 && (
                            <div className="flex items-center gap-4 text-gray-600 my-2">
                                <div className="h-px bg-gray-700 flex-1"></div>
                                <span className="font-serif text-sm italic tracking-widest text-gray-500">OR</span>
                                <div className="h-px bg-gray-700 flex-1"></div>
                            </div>
                        )}

                        {/* Custom Input Field */}
                        <div className="relative group w-full">
                             <input 
                                 type="text"
                                 value={customChoice}
                                 onChange={(e) => setCustomChoice(e.target.value)}
                                 onKeyDown={(e) => {
                                     if (e.key === 'Enter' && customChoice.trim()) {
                                         handleChoice(customChoice);
                                     }
                                 }}
                                 onClick={(e) => e.stopPropagation()}
                                 placeholder="自主决定行动 (Type your own action)..."
                                 className="w-full bg-black/40 border-2 border-[#e5acb6]/50 text-[#e0dce3] px-6 py-4 rounded focus:border-[#e5acb6] focus:outline-none font-serif placeholder:text-gray-600 transition-all focus:bg-black/60 focus:shadow-[0_0_20px_rgba(229,172,182,0.1)]"
                             />
                             <button 
                                  onClick={(e) => {
                                      e.stopPropagation();
                                      if (customChoice.trim()) handleChoice(customChoice);
                                  }}
                                  className={`absolute right-4 top-1/2 -translate-y-1/2 text-[#e5acb6] transition-opacity duration-200 ${customChoice.trim() ? 'opacity-100' : 'opacity-30'}`}
                                  disabled={!customChoice.trim()}
                             >
                                  <i className="fa-solid fa-paper-plane fa-lg"></i>
                             </button>
                        </div>
                    </div>
                )}
            </div>
          )}

          {/* Sidebar / Menu */}
          <div className={`absolute top-4 right-4 z-50 flex flex-col gap-3 transition-transform duration-300 ${isUiHidden ? 'translate-x-20' : 'translate-x-0'}`}>
             {/* Sidebar Button Component */}
             <SidebarBtn icon="fa-book-open" onClick={() => setLogOpen(true)} tooltip="记录" />
             <SidebarBtn icon={autoPlay ? "fa-pause" : "fa-play"} onClick={() => setAutoPlay(!autoPlay)} active={autoPlay} tooltip="自动" />
             <SidebarBtn icon="fa-floppy-disk" onClick={handleSave} tooltip="保存" />
             <SidebarBtn icon="fa-folder-open" onClick={handleLoad} tooltip="读取" />
             <SidebarBtn icon={isPortrait ? "fa-desktop" : "fa-mobile-screen-button"} onClick={() => setIsPortrait(!isPortrait)} tooltip={isPortrait ? "横屏" : "竖屏"} />
             <SidebarBtn icon={isFullscreen ? "fa-compress" : "fa-expand"} onClick={toggleFullscreen} tooltip="全屏" />
             <SidebarBtn icon="fa-gear" onClick={() => setSettingsOpen(true)} tooltip="设置" />
             <SidebarBtn icon="fa-eye-slash" onClick={(e) => { e.stopPropagation(); setIsUiHidden(true); }} tooltip="隐藏" />
          </div>

          {/* Settings Modal */}
          {settingsOpen && (
              <div className="absolute inset-0 z-[60] bg-black/80 flex items-center justify-center" onClick={(e) => { e.stopPropagation(); setSettingsOpen(false); }}>
                  <div className="glass-panel w-full max-w-lg rounded-lg overflow-hidden flex flex-col max-h-[80vh]" onClick={(e) => e.stopPropagation()}>
                      
                      {/* Header */}
                      <div className="flex items-center justify-between p-6 border-b border-gray-700 bg-black/40">
                          <h2 className="text-2xl text-[#e5acb6] font-serif">设置 | Settings</h2>
                          <button onClick={() => setSettingsOpen(false)} className="text-gray-400 hover:text-white transition-colors">
                              <i className="fa-solid fa-xmark fa-lg"></i>
                          </button>
                      </div>

                      {/* Tabs */}
                      <div className="flex border-b border-gray-700">
                          <SettingsTab label="文本与音频" isActive={activeTab === 'audio'} onClick={() => setActiveTab('audio')} icon="fa-sliders" />
                          <SettingsTab label="立绘与画面" isActive={activeTab === 'visual'} onClick={() => setActiveTab('visual')} icon="fa-image" />
                      </div>
                      
                      {/* Content */}
                      <div className="p-8 space-y-8 overflow-y-auto">
                          {activeTab === 'audio' && (
                              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                                  <SettingsSlider 
                                    label="背景音乐 (BGM)" 
                                    value={config.volume.bgm} 
                                    onChange={(v) => setConfig({...config, volume: {...config.volume, bgm: v}})} 
                                  />
                                  <SettingsSlider 
                                    label="音效 (SFX)" 
                                    value={config.volume.sfx} 
                                    onChange={(v) => setConfig({...config, volume: {...config.volume, sfx: v}})} 
                                  />
                                  <hr className="border-gray-700 my-4" />
                                  <SettingsSlider 
                                    label="文本显示速度" 
                                    value={100 - config.textSpeed} // Invert for UI: Higher is faster
                                    min={10} max={90} step={10}
                                    onChange={(v) => setConfig({...config, textSpeed: 100 - v})} 
                                    leftLabel="慢" rightLabel="快"
                                  />
                                  <SettingsSlider 
                                    label="自动播放速度" 
                                    value={config.autoSpeed} 
                                    min={0.5} max={2.0} step={0.1}
                                    onChange={(v) => setConfig({...config, autoSpeed: v})} 
                                    leftLabel="慢" rightLabel="快"
                                  />
                              </div>
                          )}

                          {activeTab === 'visual' && (
                              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                                  <SettingsSlider 
                                    label="立绘大小 (Sprite Scale)" 
                                    value={config.spriteScale} 
                                    min={0.8} max={1.3} step={0.05}
                                    onChange={(v) => setConfig({...config, spriteScale: v})} 
                                    leftLabel="小" rightLabel="大"
                                  />
                                  <SettingsSlider 
                                    label="立绘水平位置 (Sprite X)" 
                                    value={config.spriteX} 
                                    min={-30} max={30} step={1}
                                    onChange={(v) => setConfig({...config, spriteX: v})} 
                                    leftLabel="左" rightLabel="右"
                                  />
                                  <SettingsSlider 
                                    label="立绘垂直位置 (Sprite Y)" 
                                    value={config.spriteY} 
                                    min={-30} max={30} step={1}
                                    onChange={(v) => setConfig({...config, spriteY: v})} 
                                    leftLabel="上" rightLabel="下"
                                  />
                                  <hr className="border-gray-700 my-4" />
                                  <SettingsSlider 
                                    label="界面透明度 (UI Opacity)" 
                                    value={config.uiOpacity} 
                                    min={0.2} max={1.0} step={0.05}
                                    onChange={(v) => setConfig({...config, uiOpacity: v})} 
                                    leftLabel="透明" rightLabel="实色"
                                  />
                              </div>
                          )}
                      </div>
                  </div>
              </div>
          )}

          {/* Log Overlay */}
          {logOpen && (
              <div 
                className="absolute inset-0 z-[60] bg-black/95 p-8 overflow-y-auto"
                onClick={(e) => { e.stopPropagation(); setLogOpen(false); }}
              >
                 <div className="max-w-3xl mx-auto space-y-6">
                     <div className="flex justify-between items-center border-b border-[#e5acb6]/30 pb-4 mb-8">
                         <h2 className="text-2xl text-[#e5acb6]">历史记录</h2>
                         <button onClick={() => setLogOpen(false)} className="text-gray-400 hover:text-white"><i className="fa-solid fa-xmark fa-xl"></i></button>
                     </div>
                     {frames.slice(0, currentIndex + 1).map((f, i) => (
                         <div key={i} className="flex flex-col gap-1">
                             <span className={`text-sm font-bold ${f.speaker === '旁白' ? 'text-[#88a892]' : 'text-[#e5acb6]'}`}>
                                 {f.speaker || '???'}
                             </span>
                             <p className="text-gray-300 font-serif border-b border-gray-800 pb-2">{f.content}</p>
                         </div>
                     ))}
                 </div>
              </div>
          )}
        </div>

    </div>
  );
};

// --- Sub Components ---

const SidebarBtn = ({ icon, onClick, active = false, tooltip }: { icon: string, onClick: (e: React.MouseEvent) => void, active?: boolean, tooltip: string }) => (
    <div className="relative group">
        <button 
            onClick={(e) => { e.stopPropagation(); onClick(e); }} 
            className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all duration-200 
                ${active 
                    ? 'bg-[#e5acb6] text-black border-[#e5acb6] shadow-[0_0_10px_#e5acb6]' 
                    : 'bg-black/50 border-[#e5acb6]/30 text-[#e5acb6] hover:bg-[#e5acb6] hover:text-black hover:scale-110'
                }`}
        >
            <i className={`fa-solid ${icon}`}></i>
        </button>
        <span className="absolute right-12 top-1/2 -translate-y-1/2 bg-black/80 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none border border-gray-700">
            {tooltip}
        </span>
    </div>
);

const SettingsTab = ({ label, isActive, onClick, icon }: { label: string, isActive: boolean, onClick: () => void, icon: string }) => (
    <button 
        onClick={onClick}
        className={`flex-1 py-4 flex items-center justify-center gap-2 transition-colors ${isActive ? 'bg-[#e5acb6]/10 text-[#e5acb6] border-b-2 border-[#e5acb6]' : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'}`}
    >
        <i className={`fa-solid ${icon}`}></i>
        <span className="font-bold">{label}</span>
    </button>
);

const SettingsSlider = ({ label, value, onChange, min=0, max=1, step=0.1, leftLabel, rightLabel }: { label: string, value: number, onChange: (v: number) => void, min?: number, max?: number, step?: number, leftLabel?: string, rightLabel?: string }) => (
    <div>
        <div className="flex justify-between mb-2">
            <label className="text-gray-300 font-medium">{label}</label>
            <span className="text-[#e5acb6] font-mono text-sm">
                {typeof value === 'number' ? Math.round(value * 100) / 100 : value}
            </span>
        </div>
        <div className="flex items-center gap-4">
            {leftLabel && <span className="text-xs text-gray-500">{leftLabel}</span>}
            <input 
                type="range" min={min} max={max} step={step}
                value={value} 
                onChange={(e) => onChange(parseFloat(e.target.value))}
                className="w-full accent-[#e5acb6] h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer"
            />
            {rightLabel && <span className="text-xs text-gray-500">{rightLabel}</span>}
        </div>
    </div>
);

export default App;