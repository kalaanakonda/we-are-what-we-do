import { card } from './card.js';
export default { id: 'nebula', name: 'Nebula', line: 'Light held under the skin', show: ['skin', 'points'],
    // little gradient, much fine noise: the front eats lace instead of patches
    lace: 1, mask: [.05, .36, .22, .34], front: { skin: [1.0, 12.5], heal: [19.5, 23.6], max: .41 }, th: [0, 0, 1, 0], edge: [.16, .26, .62], bump: [1, 1, .92, 1], sss: [1, .36, .22], bounce: [.8, .55, .75],
    core: { rise: .13, drift: .028, col: [.46, .385, .41], shafts: 104, emit: 5, radius: .62, swirl: 2.6 }, glow: { col: [.10, .07, .13] }, nebA: [.10, .20, .85], nebB: [.70, .10, .42],
    lights: [ { pos: [-1.5, 1.7, 1.6], at: [.02, .5, .05], col: [6.5, 7.2, 10], cone: [15, 24], size: .3 }, { pos: [1.75, 1.2, -1.3], at: [.02, .52, 0], col: [16, 7, 10], cone: [14, 23], size: .18 }, { pos: [-1.6, .5, -1.25], at: [0, .74, 0], col: [5, 8, 12], cone: [7, 13], size: .34 } ],
    env: { top: [.006, .007, .013], bot: [.004, .003, .005], cards: [card([-.6, .5, .7], .4, .7, [.14, .16, .26]), card([.95, .2, -.35], .10, 1.1, [1.3, .55, .7]), card([-.95, .1, -.4], .10, 1.0, [.3, .8, 1.2])] },
    fog: [.002, .45, .3, .5], fogAmb: [0, 0, 0], exposure: 1.10, bloom: .085, grade: [1, .99, 1.02], accent: '#9d8bff' };
