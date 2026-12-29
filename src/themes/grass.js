import { card } from './card.js';
export default { id: 'grass', name: 'Overgrowth', line: 'Moss, blades, small flowers', show: ['skin', 'grass', 'points'],
    // climbs from the wrist to the fingertips (growF in mat_grass.js), covered by t=12, then withers back the same way
    mask: [-.55, .55, .30, .12], maskBias: 1, grow: { in: [.6, 14.2], out: [19.2, 23.6] }, th: [0, 1, 0, 0], edge: [.3, .5, .1], bump: [1, 1, .95, 1], sss: [1, .34, .16], bounce: [.80, .85, .50],
    lights: [ { pos: [2.0, 1.75, 1.15], at: [.02, .55, .05], col: [112, 98, 73], cone: [14, 23], size: .10 }, { pos: [-1.9, 1.5, -1.3], at: [.02, .52, 0], col: [48, 64, 70], cone: [14, 23], size: .16 }, { pos: [1.9, 1.3, -1.9], at: [0, .55, 0], col: [105, 90, 48], cone: [12, 20], size: .16 } ],
    env: { fill: .75, top: [.050, .062, .072], bot: [.010, .012, .006], cards: [card([.4, .9, .3], .7, .7, [.85, .98, 1.1], .3), card([.7, .45, .7], .25, .3, [2.6, 2.1, 1.4]), card([-.9, .1, .4], .15, .8, [.45, .55, .62])] },
    fog: [.025, .3, .3, 1.0], fogAmb: [0, 0, 0], exposure: 1.2, bloom: .045, grade: [1.01, 1, .97], accent: '#a8c94e' };
