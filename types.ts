export interface Frame {
  id: string;
  bg?: string;
  bgm?: string;
  fx?: string[];
  speaker?: string;
  sprite?: string;
  sfx?: string;
  textEffect?: string;
  content: string;
  choices?: Choice[];
}

export interface Choice {
  text: string;
  action: string; 
}

export interface AssetCollection {
  backgrounds: Record<string, string>;
  sprites: Record<string, string>;
  bgm: Record<string, string>;
  sfx: Record<string, string>;
}

export interface GameState {
  currentFrameIndex: number;
  frames: Frame[];
  history: Frame[];
  isTyping: boolean;
  autoPlay: boolean;
  volume: {
    bgm: number;
    sfx: number;
  };
  isLoading: boolean;
  error?: string;
}
