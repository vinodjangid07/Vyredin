// Non-game apps that Discord often reports as "Playing".
// Add or remove entries here (case-insensitive).
const BLOCKED_APPS = [
  // Editors & IDEs
  'antigravity',
  'visual studio code',
  'code',
  'cursor',
  'windsurf',
  'intellij idea',
  'webstorm',
  'pycharm',
  'sublime text',
  'neovim',
  'vim',

  // Browsers
  'google chrome',
  'chrome',
  'firefox',
  'mozilla firefox',
  'microsoft edge',
  'edge',
  'brave',
  'opera',
  'opera gx',
  'safari',
  'arc',
  'vivaldi',

  // Media, productivity & tools
  'spotify',
  'vlc',
  'vlc media player',
  'obs',
  'obs studio',
  'streamlabs',
  'figma',
  'notion',
  'postman',
  'docker desktop',
  'windows terminal',
  'terminal',
  'powershell',
];

const blockedSet = new Set(BLOCKED_APPS.map((name) => name.trim().toLowerCase()));

/**
 * Normalizes an activity name for consistent matching.
 * @param {string} name
 * @returns {string}
 */
function normalizeAppName(name) {
  return name.trim().toLowerCase();
}

/**
 * Returns true if the given activity name is in the non-game blocklist.
 * @param {string} name
 * @returns {boolean}
 */
function isBlockedApp(name) {
  return blockedSet.has(normalizeAppName(name));
}

module.exports = {
  BLOCKED_APPS,
  normalizeAppName,
  isBlockedApp,
};
