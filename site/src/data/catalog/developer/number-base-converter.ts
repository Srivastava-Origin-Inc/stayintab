import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'number-base-converter', crate: 'sit-calc', glyph: '0b1', hub: 'developer', name: 'Number base converter', h1: 'Binary, hex and decimal converter',
  title: 'Binary, Hex, Decimal and Octal Converter, Any Length',
  description: 'Convert numbers between binary, hex, decimal, octal and any base up to 36, exact at any length. Two’s complement views, and text to binary or hex.',
  blurb: 'Binary, hex, decimal and octal; text to binary.', frameHeight: 600,
  intro: 'Type a number in binary, octal, decimal, hexadecimal or any base from 2 to 36 and see it in all the others at once, with copy buttons. Numbers of any length stay exact, so a 64-bit hash or a 200-digit number converts without rounding. Prefixes such as 0x, 0b and 0o are understood, spaces and underscores between digits are ignored, and negative numbers are shown as a program stores them, in two’s complement at 8, 16, 32 and 64 bits. The Text tab turns words into binary, hex or decimal byte codes and back.',
  steps: ['Type or paste a number, such as 255, 0xFF or 0b1111 1111.', 'Leave “Written in” on Detect, or choose the base it is written in.', 'Copy the binary, octal, decimal or hex result, or set another base to see.', 'For words, choose Text: type text to get its codes, or paste codes to read the text.'],
  table: { caption: 'Common values', head: ['Decimal', 'Binary · Hex'], rows: [['10', '1010 · A'], ['15', '1111 · F'], ['16', '1 0000 · 10'], ['100', '110 0100 · 64'], ['255', '1111 1111 · FF'], ['256', '1 0000 0000 · 100'], ['1024', '100 0000 0000 · 400'], ['65535', '1111 1111 1111 1111 · FFFF']] },
  faq: [
    ['How do I convert binary to decimal by hand?', 'Each binary digit is worth twice the one to its right: 1, 2, 4, 8, 16 and so on from the right. Add the values where there is a 1. 1011 is 8 + 0 + 2 + 1 = 11.'],
    ['Why is hexadecimal used so much?', 'One hex digit is exactly four binary digits, so a byte is always two hex digits: 1111 1111 is FF. Hex is a short, exact way to write binary, which is why colours, memory addresses and hashes use it.'],
    ['What is two’s complement?', 'How computers store negative whole numbers. For −1 in 8 bits, every bit is 1 (FF). The converter shows the stored pattern for each size the number fits, and what the same bits mean as signed and unsigned values.'],
    ['Can it convert fractions such as 0.1?', 'No, whole numbers only. Fractions in binary are usually endless (0.1 in decimal never ends in binary), which is why computers round them.'],
  ],
  related: ['text-to-binary', 'binary-to-decimal', 'hash-generator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How bases work', p: ['A base says how many digits there are before you carry. Decimal has ten (0 to 9), binary two (0 and 1), octal eight and hexadecimal sixteen, using A to F for ten to fifteen. Each place is worth the base times the place to its right, so in hex 1F is 1 × 16 + 15 = 31. Bases above 10 keep going through the alphabet; base 36 uses all of 0 to 9 and A to Z, which is why it appears in short links and IDs.'] },
  { h: 'Reading what programmers write', p: ['Code marks the base with a prefix: 0x for hex (0xFF), 0b for binary (0b1010) and 0o for octal (0o755). With “Detect” chosen, the converter reads those prefixes and treats everything else as decimal. Long numbers are easier to check in groups, so the binary result is also shown in fours and the hex result in bytes.'], list: ['Spaces, commas, underscores and apostrophes between digits are ignored: 1_000_000 and 1,000,000 both work.', 'Negative numbers keep their sign in every base; the fixed-size table shows the bits a program would store.', 'The value is exact at any length: nothing is rounded through floating point.'] },
];
