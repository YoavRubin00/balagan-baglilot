// THE ONE PLACE that says what the game allows, for the server and for the page (src/game/rules.js reads it too).
// kill: people who are hit can stay down. over: a car can run people over. Off = everyone steps aside, nobody is touched.
// What players may do to people in the street. To flip one, change the word here or set its environment variable.
export const DEFAULTS = { kill: true, over: false };
export const allowed = (k, env = {}) => (env[`${k.toUpperCase()}_OFF`] === '1' ? false : env[`${k.toUpperCase()}_ON`] === '1' ? true : DEFAULTS[k]);
