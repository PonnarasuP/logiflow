import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const getLogisticsInsights = async (data: any) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze this logistics data and provide 3 key insights or recommendations for efficiency: ${JSON.stringify(data)}`,
      config: {
        systemInstruction: "You are a senior logistics consultant. Provide concise, professional insights.",
      },
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Unable to generate insights at this time.";
  }
};
