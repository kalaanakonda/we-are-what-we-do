import { card } from './card.js';
export default { id: 'xray', name: 'X‑Ray', line: 'Skin, muscle, bone', show: ['skin', 'muscle', 'bones', 'flakes', 'points'],
    mask: [.60, .35, .04, .01], front: { skin: [1.2, 9.6], muscle: [8.2, 17.6], heal: [18.9, 23.95], heal2: [18.0, 22.0], max: 1.05, max2: .93 }, flakes: { life: 4.2, rise: .11, size: 1 },
    th: [1, 0, 0, .75], edge: [1, .23, .035], bump: [1, 1, .92, 1], sss: [1, .34, .16], bounce: [1, .55, .42],
    lights: [ { pos: [-2.3, 1.5, .9], at: [.02, .5, .05], col: [34, 29.5, 25], cone: [15, 24], size: .34 }, { pos: [1.75, 1.25, -1.35], at: [.02, .52, 0], col: [14, 19, 27], cone: [14, 23], size: .18 }, { pos: [-1.6, .2, -1.25], at: [0, .5, 0], col: [9, 6, 4.6], cone: [14, 23], size: .2 } ],
    env: { top: [.030, .036, .046], bot: [.008, .007, .007], cards: [card([-.55, .55, .75], .55, .8, [1.5, 1.35, 1.2]), card([.95, .2, -.35], .14, 1.1, [1.8, 2.5, 3.6]), card([-.9, -.05, -.5], .12, .9, [1.1, .75, .55])] },
    fog: [.06, .30, .20, 1.0], fogAmb: [0, 0, 0], exposure: 1.12, bloom: .055, grade: [1, .985, .97], accent: '#ff7a3c' };
