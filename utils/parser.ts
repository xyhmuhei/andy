import { Frame, Choice } from '../types';

export const parseScript = (rawText: string): Frame[] => {
  const frames: Frame[] = [];
  const sceneBlocks = rawText.split('[场景|');
  
  // Skip the first empty split if it exists
  const blocksToProcess = sceneBlocks[0].trim() === '' ? sceneBlocks.slice(1) : sceneBlocks;

  let lastBg = '';
  let lastBgm = '';
  let lastFx: string[] = [];

  blocksToProcess.forEach((block, index) => {
    // 1. Parse Scene Info: [场景|LOC|BGM|FX]
    // The split removed '[场景|', so we look for the closing ']'
    const sceneEndIndex = block.indexOf(']');
    const sceneContent = block.substring(0, sceneEndIndex);
    const [bg, bgm, fxStr] = sceneContent.split('|');

    if (bg && bg.trim()) lastBg = bg.trim();
    if (bgm && bgm.trim()) lastBgm = bgm.trim();
    if (fxStr && fxStr.trim()) lastFx = fxStr.split(',').map(s => s.trim());
    else if (fxStr === '') lastFx = []; // Explicit empty clears FX

    // 2. Parse Dialogue Info: [对话|SPEAKER|SPRITE|SFX]Content...
    const dialogueParts = block.substring(sceneEndIndex + 1).split('[对话|');
    
    // Sometimes there might be multiple dialogues per scene (though structure suggests 1:1 usually)
    // Based on the provided structure, it seems to be [Scene] then [Dialogue].
    
    if (dialogueParts.length > 1) {
      const dialogueBlock = dialogueParts[1]; // The part after [对话|
      const dialogueEndIndex = dialogueBlock.indexOf(']');
      const dialogueMeta = dialogueBlock.substring(0, dialogueEndIndex);
      const [speaker, sprite, sfx] = dialogueMeta.split('|');
      
      // Content is everything after the dialogue meta closing bracket until the next tag or end
      let content = dialogueBlock.substring(dialogueEndIndex + 1).trim();
      
      // Check for [/剧情] or [选项] in the content and strip it
      let choices: Choice[] | undefined;

      if (content.includes('[/剧情]')) {
        const [realContent, rest] = content.split('[/剧情]');
        content = realContent.trim();
        
        // Check for choices in the rest
        if (rest.includes('[选项|')) {
           const choiceBlock = rest.split('[选项|')[1].split(']')[0];
           // Options are usually separated by |
           // Format: "Option 1"|"Option 2"
           // We need to parse this carefully.
           // Quick hack for the specific format provided: "A"|"B"
           choices = choiceBlock.split('|').map(c => ({
             text: c.replace(/"/g, '').trim(),
             action: 'generate_next'
           }));
        }
      }

      frames.push({
        id: `frame-${index}`,
        bg: lastBg,
        bgm: lastBgm,
        fx: lastFx,
        speaker: speaker.trim(),
        sprite: sprite ? sprite.trim() : undefined,
        sfx: sfx ? sfx.trim() : undefined,
        content: content,
        choices
      });
    }
  });

  return frames;
};
