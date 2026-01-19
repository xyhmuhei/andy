import { GoogleGenAI } from "@google/genai";
import { Frame } from "../types";

const SYSTEM_PROMPT = `
You are the AI game engine for a dark, otome visual novel called "The Coffin of Andy and Leyley". 
The mood is dark, psychological, obsessive, and romantic in a twisted way.
Your task is to generate the next scene in the specific script format based on the user's choice.

Format Rules:
[场景|BackgroundName|BGMName|Effects]
[对话|SpeakerName|SpriteName|SFXName]
Dialogue content here.
[/剧情]
[选项|"Choice A"|"Choice B"]

Use existing assets only from this list if possible, or describe generic ones:
Backgrounds: 废弃教堂的圣坛, 兄妹童年的卧室, 献祭用的地下室, 破旧的忏悔室...
BGM: 一个人的忧伤, 暧昧, 严肃刺激,紧张,戏剧性...
Sprites: 安德鲁 (use tags like 成年疲惫, 成年害羞, 成年亢奋), 旁白.

Keep the response short (1-3 frames max).
Always end with 2-4 choices.
Output ONLY the script format.
`;

export const generateNextSegment = async (history: Frame[], choice: string): Promise<string> => {
  if (!process.env.API_KEY) {
    console.error("API Key is missing");
    return "[对话|System||]API Key Missing. Cannot generate content.";
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // Construct context from last few frames
  const context = history.slice(-5).map(f => `${f.speaker}: ${f.content}`).join('\n');
  const prompt = `
  Context:
  ${context}
  
  User selected choice: "${choice}"
  
  Continue the story.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.8,
      }
    });

    return response.text || "";
  } catch (error) {
    console.error("Gemini API Error", error);
    return `[对话|System||]Connection Error. Please try again.`;
  }
};
