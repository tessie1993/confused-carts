// The skies of the game, and what code asks about them. The colours of each live with the module that paints with them.
export const PRINT_IDS = ['sunset', 'night', 'winter', 'storm', 'dawn', 'noon', 'ember', 'aurora'];
export const lampsLit = (print) => print === 'night' || print === 'aurora'; // lanterns burn, windows shine, stars are out
export const snowy = (print) => print === 'winter';
export const wet = (print) => print === 'storm';
