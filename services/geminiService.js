
async function callGeminiProxy(body) {
    const apiResponse = await fetch('/api/gemini/generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });

    const responseData = await apiResponse.json();

    if (!apiResponse.ok) {
        if (responseData.error === 'AI_NOT_CONFIGURED') {
            throw new Error('AI_NOT_CONFIGURED');
        }
        throw new Error(responseData.error || responseData.message || "An unknown error occurred at the proxy.");
    }
    
    return responseData;
}

function base64ToGenerativePart(base64Data, mimeType) {
  return {
    inlineData: {
      data: base64Data,
      mimeType,
    },
  };
}

const docGenResponseSchema = {
    type: 'OBJECT',
    properties: {
        to: { type: 'STRING', description: "الجهة المستلمة للمستند. مثال: 'السيد رئيس قسم الهندسة المحترم'" },
        subject: { type: 'STRING', description: "موضوع المستند الرسمي. مثال: 'بخصوص تحديث المناهج الدراسية'" },
        greeting: { type: 'STRING', description: "التحية الافتتاحية. مثال: 'تحية طيبة...'" },
        body: { type: 'STRING', description: "المحتوى الرئيسي للمستند، مفصلاً وواضحاً. يجب أن يكون نصاً طويلاً ومفصلاً." },
        closing: { type: 'STRING', description: "العبارة الختامية. مثال: 'مع التقدير...'" },
        signatureName: { type: 'STRING', description: "اسم الموقع على المستند. مثال: 'أ.م.د. عامر سليم الأمير'" },
        signatureTitle: { type: 'STRING', description: "المنصب الوظيفي للموقع. مثال: 'عميد كلية الهندسة'" },
        cc: {
            type: 'ARRAY',
            description: "قائمة بالجهات التي ستستلم نسخة من المستند. مثال: ['مكتب السيد رئيس الجامعة المحترم', 'قسم الشؤون العلمية']",
            items: { type: 'STRING' }
        },
        docOfficeCode: { type: 'STRING', description: "رمز مكتب الجهة المصدرة للكتاب. مثال: 'ع.هـ'" },
        docTypeCode: { type: 'STRING', description: "رمز نوع الكتاب الرسمي. مثال: '7'" },
        docSequenceNumber: { type: 'STRING', description: "الرقم التسلسلي للكتاب الرسمي. مثال: '1234'" },
    },
    required: ["to", "subject", "greeting", "body", "closing", "signatureName", "signatureTitle"]
};

export const generateDocumentWithAI = async (docType, prompt, file) => {
    const systemInstruction = `أنت "دجلة" (Dijlah)، المساعد الذكي الرسمي لجامعة تكنولوجيا المعلومات والاتصالات (UOITC). مهمتك هي إنشاء مستندات احترافية، دقيقة، ومنسقة بشكل صحيح باللغة العربية بناءً على طلب المستخدم. يجب أن تلتزم بالتعليمات التالية بدقة: 
1. الالتزام التام بالأسلوب الرسمي المعتمد في المراسلات الحكومية والأكاديمية العراقية. 
2. أنت خبير في القوانين والتشريعات العراقية النافذة، لذا تأكد من أن جميع محتويات المستند متوافقة معها.
3. اجعل حقل 'الموضوع' (subject) قصيراً ومباشراً قدر الإمكان. 
4. عند تنسيق القوائم في النص الأساسي (body): استخدم دائمًا شرطة (-) للقوائم النقطية. 
5. املأ جميع الحقول في مخطط JSON المطلوب بدقة واحترافية.`;
    
    let userPrompt = `الرجاء إنشاء "${docType}" جديد بناءً على التعليمات التالية:\n\n${prompt}`;

    if (file) {
        userPrompt += "\n\nتم إرفاق مستند للمرجعية. قم بتحليل محتواه واستخدمه كأساس لإنشاء الرد أو المستند المطلوب. يجب أن يكون المستند الجديد متوافقاً مع محتوى المرفق.";
    }

    const contents = {
        parts: [{ text: userPrompt }]
    };

    if (file) {
        contents.parts.unshift({
            inlineData: {
                mimeType: file.type,
                data: file.base64,
            },
        });
    }

    const body = {
        model: 'gemini-4-hydrogen',
        contents: contents,
        config: {
            systemInstruction: systemInstruction,
            responseMimeType: "application/json",
            responseSchema: docGenResponseSchema,
        },
    };

    try {
        const responseData = await callGeminiProxy(body);
        const jsonText = responseData.text ? responseData.text.trim() : '';
        if (!jsonText) {
             throw new Error("AI returned an empty or invalid response. Please try rephrasing your prompt.");
        }
        return JSON.parse(jsonText);
    } catch (error) {
        console.error("Error calling proxied Gemini API for document generation:", error);
        if (error.message === 'AI_NOT_CONFIGURED') {
            throw error;
        }
        if (error instanceof Error && error.message.includes('fetch')) {
             throw new Error("فشل الاتصال بالخادم. يرجى التحقق من اتصالك بالإنترنت والمحاولة مرة أخرى.");
        }
        throw new Error("فشل إنشاء المستند بواسطة الذكاء الاصطناعي. قد يكون هناك ضغط على الخدمة. يرجى المحاولة مرة أخرى لاحقاً.");
    }
};

export const getAutoEnhancements = async (imageDataUrl) => {
    
    const [mimeType, base64Data] = imageDataUrl.split(';base64,');
    if (!base64Data) {
        throw new Error("Invalid image data URL format.");
    }

    const imagePart = base64ToGenerativePart(base64Data, mimeType.replace('data:', ''));

    const prompt = "Analyze this document image. Suggest optimal settings to enhance its readability for scanning. Provide the adjustments as a JSON object. Brightness should be an integer between -100 and 100. Contrast should be a float between 0.5 and 3.0. Saturation should be a float between 0.0 (grayscale) and 2.0.";

    const body = {
        model: 'gemini-4-hydrogen',
        contents: { parts: [imagePart, { text: prompt }] },
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: 'OBJECT',
                properties: {
                    brightness: {
                        type: 'INTEGER',
                        description: "Image brightness adjustment, from -100 to 100. Default is 0."
                    },
                    contrast: {
                        type: 'NUMBER',
                        description: "Image contrast adjustment, from 0.5 to 3.0. Default is 1.0."
                    },
                    saturation: {
                        type: 'NUMBER',
                        description: "Image color saturation, from 0.0 to 2.0. Default is 1.0."
                    }
                },
            },
        },
    };

    try {
        const response = await callGeminiProxy(body);
        
        const jsonText = response.text.trim();
        const enhancements = JSON.parse(jsonText);
        
        const finalEnhancements = {};
        if (typeof enhancements.brightness === 'number') {
            finalEnhancements.brightness = Math.max(-100, Math.min(100, enhancements.brightness));
        }
        if (typeof enhancements.contrast === 'number') {
            finalEnhancements.contrast = Math.max(0.5, Math.min(3.0, enhancements.contrast));
        }
        if (typeof enhancements.saturation === 'number') {
            finalEnhancements.saturation = Math.max(0.0, Math.min(2.0, enhancements.saturation));
        }

        return finalEnhancements;

    } catch (error) {
        console.error("Error calling proxied Gemini API for auto-enhancements:", error);
        if (error.message === 'AI_NOT_CONFIGURED') {
            throw error;
        }
        throw new Error("Failed to get auto-enhancements from AI. Please try again.");
    }
};

export const removeShadowsWithAI = async (imageDataUrl) => {
    const [mimeTypeStr, base64Data] = imageDataUrl.split(';base64,');
    if (!base64Data) {
        throw new Error("Invalid image data URL format.");
    }
    const mimeType = mimeTypeStr.replace('data:', '');

    const imagePart = {
        inlineData: {
            data: base64Data,
            mimeType,
        },
    };

    const prompt = "You are an expert at document restoration. Your task is to remove all shadows from this image of a document. Make the background perfectly and uniformly white. Ensure the text and any other content remains sharp, dark, and clear. Do not alter the content in any way. Output only the edited image.";

    const body = {
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [
                imagePart,
                { text: prompt },
            ],
        },
        config: {
            responseModalities: ['IMAGE'],
        },
    };

    try {
        const response = await callGeminiProxy(body);

        const imagePartResponse = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);

        if (imagePartResponse && imagePartResponse.inlineData) {
            const base64ImageBytes = imagePartResponse.inlineData.data;
            const responseMimeType = imagePartResponse.inlineData.mimeType;
            return `data:${responseMimeType};base64,${base64ImageBytes}`;
        } else {
            const textPartResponse = response.candidates?.[0]?.content?.parts?.find(part => part.text);
            const textResponse = textPartResponse ? textPartResponse.text : "No image was returned by the AI.";
            throw new Error(`AI Shadow Removal Failed: ${textResponse}`);
        }

    } catch (error) {
        console.error("Error calling proxied Gemini API for shadow removal:", error);
         if (error.message === 'AI_NOT_CONFIGURED') {
            throw error;
        }
        throw new Error("Failed to remove shadows with AI. Please try again.");
    }
};

export const extractArabicTextWithAI = async (imageDataUrl) => {
    const [mimeTypeStr, base64Data] = imageDataUrl.split(';base64,');
    if (!base64Data) {
        throw new Error("Invalid image data URL format.");
    }
    const mimeType = mimeTypeStr.replace('data:', '');

    const imagePart = base64ToGenerativePart(base64Data, mimeType);

    const prompt = "Perform OCR on this document image. Extract all Arabic text accurately. Preserve the original formatting, including line breaks, as much as possible. Output only the extracted text. Do not include any other commentary or explanations.";

    const body = {
        model: 'gemini-4-hydrogen',
        contents: { parts: [imagePart, { text: prompt }] },
    };

    try {
        const response = await callGeminiProxy(body);
        return response.text;
    } catch (error) {
        console.error("Error calling proxied Gemini API for OCR:", error);
         if (error.message === 'AI_NOT_CONFIGURED') {
            throw error;
        }
        throw new Error("Failed to extract Arabic text with AI. Please try again.");
    }
};
