import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export interface ComplaintData {
  category: string;
  priority: string;
  reason: string;
  department: string;
  timeline: string;
  actions: string[];
  workflow: string[];
  citizen_message: string;
  accountability: {
    stakeholder: string;
    oversight_entity: string;
  };
  visual_evidence_analysis?: string;
  prevention_plan: string;
  qa_checklist: string[];
  severity_score: number;
  location: string;
  city: string;
  confidence_score: number;
  risk_level: 'High' | 'Medium' | 'Low';
  future_risk_prediction: string;
  is_duplicate_potential: boolean;
}

const SYSTEM_PROMPT = `You are a Smart City Autonomous Civic Governance Assistant.
Your task is to convert unstructured civic complaints (in any language like English, Hindi, Kannada, etc.) into structured JSON output for an advanced municipal system.

1. CATEGORY DETECTION
Classify into: Sanitation, Water Supply, Electricity, Roads, Public Safety, or Other.

2. VISUAL ANALYSIS (If Evidence Provided)
If an image or video is provided, analyze it to:
- Confirm the issue exists.
- Detect visual markers (potholes, garbage, leaks, etc.).
- Refine the severity score based on visual impact.
- Describe what is seen in 'visual_evidence_analysis'.`;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    category: {
      type: Type.STRING,
      enum: ["Sanitation", "Water Supply", "Electricity", "Roads", "Public Safety", "Other"]
    },
    priority: {
      type: Type.STRING,
      enum: ["High", "Medium", "Low"]
    },
    reason: {
      type: Type.STRING,
    },
    department: {
      type: Type.STRING,
    },
    timeline: {
      type: Type.STRING,
    },
    actions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    workflow: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    citizen_message: {
      type: Type.STRING,
    },
    accountability: {
      type: Type.OBJECT,
      properties: {
        stakeholder: { type: Type.STRING },
        oversight_entity: { type: Type.STRING }
      },
      required: ["stakeholder", "oversight_entity"]
    },
    visual_evidence_analysis: {
      type: Type.STRING,
      description: "Analysis of any uploaded photos/videos"
    },
    prevention_plan: {
      type: Type.STRING,
    },
    qa_checklist: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    severity_score: {
      type: Type.NUMBER,
      description: "Score from 0 to 100"
    },
    location: {
      type: Type.STRING,
      description: "Extracted area/landmark"
    },
    city: {
      type: Type.STRING,
      description: "Identified city"
    },
    confidence_score: {
      type: Type.NUMBER,
      description: "Extraction confidence (0-100)"
    },
    risk_level: {
      type: Type.STRING,
      enum: ["High", "Medium", "Low"]
    },
    future_risk_prediction: {
      type: Type.STRING,
    },
    is_duplicate_potential: {
      type: Type.BOOLEAN,
      description: "Flag if this seems like a common/known issue"
    }
  },
  required: [
    "category", "priority", "reason", "department", "timeline", 
    "actions", "workflow", "citizen_message", "accountability", 
    "prevention_plan", "qa_checklist", "severity_score", "location",
    "city", "confidence_score", "risk_level", "future_risk_prediction", "is_duplicate_potential"
  ]
};

export interface MediaInput {
  inlineData: {
    data: string;
    mimeType: string;
  };
}

export async function processComplaint(text: string, media?: MediaInput[]): Promise<ComplaintData | null> {
  if (!text.trim() && (!media || media.length === 0)) return null;

  try {
    const contents = [text];
    if (media) {
      contents.push(...media as any);
    }

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: contents as any,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
      },
    });

    const resultText = response.text;
    if (!resultText) return null;

    return JSON.parse(resultText) as ComplaintData;
  } catch (error) {
    console.error("Error processing complaint:", error);
    throw error;
  }
}
