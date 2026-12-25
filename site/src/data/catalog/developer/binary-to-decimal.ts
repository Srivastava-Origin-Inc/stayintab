import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'binary-to-decimal', crate: 'sit-calc', ui: 'number-base-converter', variantOf: 'number-base-converter', preset: { from: 2, value: '1011 0110' },
  glyph: '01→9', hub: 'developer', name: 'Binary to decimal', h1: 'Binary to decimal converter',
  title: 'Binary to Decimal Converter: Exact at Any Length, Free',
  description: 'Convert binary numbers to decimal, and to hex and octal, as you type. Long numbers stay exact; signed 8 to 64-bit values are shown too.',
  blurb: 'Binary to decimal, hex and octal as you type.', frameHeight: 600,
  intro: 'Paste a binary number, with or without spaces between groups of four, and read its decimal value straight away, with hex and octal beside it. Long numbers stay exact, digit for digit. If the bits come from a program, the converter also shows what they mean as a signed number at 8, 16, 32 and 64 bits, so 1111 1111 reads as 255 unsigned or −1 signed.',
  steps: ['Paste the binary number; spaces between groups are fine.', 'Read the decimal value, with hex and octal below it.', 'Open the fixed-size table to see the value as a signed number.', 'Copy the result you need.'],
  faq: [
    ['How is binary converted to decimal?', 'Multiply each digit by its place value, 1, 2, 4, 8, 16 and so on from the right, and add them up. 1011 0110 is 128 + 32 + 16 + 4 + 2 = 182.'],
    ['Why does 11111111 show as both 255 and −1?', 'Unsigned, eight 1s are 255. A program that stores signed numbers in 8 bits reads the same bits as −1, by two’s complement. Which is right depends on the program.'],
    ['Is there a length limit?', 'Up to 5,000 digits, far longer than any value a program uses. Results stay exact.'],
  ],
  related: ['number-base-converter', 'text-to-binary', 'hex-to-rgb'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Place values in binary', p: ['From the right, binary places are worth 1, 2, 4, 8, 16, 32, 64 and 128 for the first byte, doubling each time. To read a binary number, add the place values where the digit is 1. Eight bits hold 0 to 255, sixteen hold 0 to 65,535, and every extra bit doubles the range.'] },
  { h: 'Signed or unsigned?', p: ['The same bits can mean two numbers. As an unsigned value, 1000 0000 is 128. A program that stores signed 8-bit numbers reads it as −128, because the top bit counts as negative in two’s complement. The table under the result shows both readings for 8, 16, 32 and 64 bits, so you can match what your code or device expects.'] },
];
