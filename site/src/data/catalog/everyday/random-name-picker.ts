import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'random-name-picker', crate: 'sit-random', ui: 'spin-the-wheel', variantOf: 'spin-the-wheel', preset: { mode: 'names' },
  glyph: 'NAME', hub: 'everyday', name: 'Random name picker', h1: 'Random name picker',
  title: 'Random Name Picker: Spin to Pick a Name, Fairly',
  description: 'Paste a list of names and spin to pick one at random, for classrooms, giveaways, teams and turns. Remove each name once picked. Names stay on your device.',
  blurb: 'Pick a name for class, prizes or turns.', frameHeight: 980,
  intro: 'Paste a class list, a team roster or the entrants of a giveaway, one name per line, and spin to pick one at random. Each chosen name is removed from the wheel by default, so you can call on every student once, draw several prize winners in order, or set a speaking order for a meeting, with a record of the results. Every name has exactly the same chance, decided by your browser’s secure random numbers rather than by the spin. Because the tool runs entirely in your browser, the names you paste are never uploaded or stored, which suits school and staff lists.',
  steps: ['Paste the names, one per line. Sample names are loaded to start.', 'Press Spin. The picked name is shown large and added to the results.', 'The picked name is removed from the wheel; untick the option to allow repeats.', 'Press Shuffle list to mix the order of the names on the wheel.'],
  faq: [
    ['Can I pick several winners at once?', 'Spin once for each winner with “Remove the winner after each spin” ticked. The results list shows them in the order they were drawn.'],
    ['Can students see it on a projector?', 'Yes. The wheel and the picked name are large, and the page works on any screen size, including interactive whiteboards and phones.'],
    ['Are the names stored anywhere?', 'No. They exist only in this tab. Close the tab or reload the page and they are gone.'],
  ],
  related: ['spin-the-wheel', 'random-number-generator', 'sort-lines'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'In the classroom', p: ['Random name pickers help teachers call on students fairly instead of hearing from the same hands every time. Paste the class list at the start of the lesson, keep Remove the winner ticked, and each spin picks someone who has not yet been called; when the wheel is empty, paste the list again. Students can see the wheel on a projector or whiteboard, which makes the choice visibly fair. The same works for choosing groups: spin to fill the first group, then the next.'] },
  { h: 'Giveaways and prize draws', p: ['For a small giveaway, paste the names of everyone who entered, one per line, and spin once per prize with Remove the winner ticked, so nobody wins twice. If people earned extra entries, list their name once per entry. Remove obvious duplicates first with Remove duplicate lines, and keep the results list as a record of the order in which winners were drawn. For contests with legal rules, follow the rules that apply where you run it.'] },
  { h: 'Your list stays private', p: ['Class lists, employee names and customer details are personal information. Many online pickers save lists to their servers so you can reuse them. This one does not: the names exist only in this browser tab, are never sent anywhere, and are gone when you close the tab. Keep your list in a document of your own and paste it in when you need it.'] },
];
