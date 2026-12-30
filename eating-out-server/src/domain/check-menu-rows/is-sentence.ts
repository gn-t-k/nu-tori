export const isSentence = (text: string): boolean => /。|(?:です|ます)$/u.test(text.trim());
