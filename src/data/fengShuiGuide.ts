// Residents can check these details even when they are absent from the floor plan.
const bedroom = 'https://winfredquek.com/insights/feng-shui-bedroom-bed-position';
const mirrors = 'https://www.anjiecho.com/holistic-spaces-blog/2018/7/8/q-a-sunday-mirrors-bedroom';
const bedside = 'https://mystofa.com/guides/living/feng-shui-bedroom';
const desk = 'https://www.goodhousekeeping.com/home/decorating-ideas/g69889049/feng-shui-office-ideas-boost-mood/';

export const fengShuiGuide = [
  { title: 'Beam over the bed', question: 'Is an exposed beam directly above your pillow or mattress?', meaning: 'A beam pressing down over the sleeper symbolises pressure in traditional readings.', action: 'Try shifting the bed clear of the beam’s projection.', source: bedroom },
  { title: 'Mirror reflecting the bed', question: 'From your pillow, can you see yourself in a mirror or mirrored wardrobe?', meaning: 'Some schools associate the reflection with activity in a space intended for rest. Other schools welcome bedroom mirrors, especially to see an entrance.', action: 'If you follow the first custom, angle the mirror away or cover it at night.', source: bedroom, other: mirrors },
  { title: 'Heavy objects overhead', question: 'Is a bulky cupboard or heavy decoration directly above the bed?', meaning: 'In bedroom feng shui, a large object overhead can symbolise a burden.', action: 'Try the bed against a different wall, clear of the overhead object.', source: bedside },
  { title: 'Sharp corner pointing at the pillow', question: 'Does an exposed cabinet corner point towards the pillow?', meaning: 'Some practitioners describe a projecting corner as directing sharp qi towards a resting place.', action: 'Turn the cabinet or shift the pillow out of the corner’s line.', source: bedside },
  { title: 'Seeing the bedroom entrance', question: 'When sitting up against the headboard, can you see who comes in?', meaning: 'Being able to see the entrance symbolises awareness and a sense of command.', action: 'Try a diagonal view of the door and check the sightline past any tall wardrobe.', source: mirrors },
  { title: 'Support behind the desk chair', question: 'When you sit at your desk, is there a solid wall behind your chair?', meaning: 'A solid backing symbolises support in the traditional desk position.', action: 'Try placing the chair with its back towards a wall while keeping the door in view.', source: desk },
  { title: 'Clear home entrance', question: 'Do shoes or storage boxes stop your home’s main door from opening fully?', meaning: 'The main entrance is traditionally called the mouth of qi. Clutter there symbolises an obstructed welcome.', action: 'Move loose items outside the door’s swing and keep the entry open.', source: 'https://fengshuisignal.com/rooms/entryway/' },
  { title: 'Shared bathroom wall', question: 'Is the toilet directly behind the wall supporting your headboard?', meaning: 'Some practitioners avoid this arrangement because they traditionally regard a toilet as an unclean place and prefer a different backing for the head of the bed.', action: 'If this custom matters to you, try another solid wall for the headboard.', source: bedroom },
];
