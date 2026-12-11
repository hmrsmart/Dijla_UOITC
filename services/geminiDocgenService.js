import { generateDocumentWithAI } from './geminiService.js';

export const generateDocument = async (docType, prompt, file) => {
    return generateDocumentWithAI(docType, prompt, file);
};
