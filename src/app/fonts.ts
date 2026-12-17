import { Assistant, JetBrains_Mono, Rubik } from 'next/font/google';

const rubik = Rubik({ subsets: ['hebrew', 'latin'], variable: '--font-rubik' });
const assistant = Assistant({ subsets: ['hebrew', 'latin'], variable: '--font-assistant' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains-mono' });

// For the <html> element of the root layout, and of global-error, which replaces it.
export const fonts = `${rubik.variable} ${assistant.variable} ${jetbrainsMono.variable}`;
