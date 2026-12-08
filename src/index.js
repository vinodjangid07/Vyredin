require('dotenv/config');
const {
  Client,
  Events,
  GatewayIntentBits,
  ActivityType,
  PermissionsBitField,
} = require('discord.js');
const { isBlockedApp, normalizeAppName } = require('./blocklist');

const token = process.env.DISCORD_TOKEN;
const activityChannelId = process.env.ACTIVITY_CHANNEL_ID;

const startDelaySeconds = Number(process.env.START_DELAY_SECONDS) || 45;
const START_DELAY_MS = Math.max(1, startDelaySeconds) * 1000;
const DUPLICATE_COOLDOWN_MS = 5 * 60_000;
const ANNOUNCE_STOP = process.env.ANNOUNCE_STOP === 'true';

if (!token || !activityChannelId) {
  console.error('Missing DISCORD_TOKEN or ACTIVITY_CHANNEL_ID in .env');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildPresences,
  ],
});

let allowedGuildId = null;
let activityChannel = null;

// Pending start timers keyed by `${userId}:${normalizedGame}`
const pendingStarts = new Map();
// Currently active announced games keyed by `${userId}:${normalizedGame}`
const activeAnnounced = new Map();
// Timestamp of last announcement per `${userId}:${normalizedGame}`
const lastAnnouncedAt = new Map();
// Latest non-blocked Playing games map per userId: Map<normalizedGame, displayGameName>
const latestUserGames = new Map();

/**
 * Extracts non-blocked Playing games from a presence as a Map<normalizedName, displayName>.
 * @param {import('discord.js').Presence | null | undefined} presence
 * @returns {Map<string, string>}
 */
function getPlayableGames(presence) {
  const games = new Map();
  if (!presence?.activities?.length) return games;

  for (const activity of presence.activities) {
    if (activity.type !== ActivityType.Playing || !activity.name) continue;
    if (isBlockedApp(activity.name)) continue;

    const key = normalizeAppName(activity.name);
    if (!games.has(key)) {
      games.set(key, activity.name.trim());
    }
  }

  return games;
}

/**
 * Sends a clean message to the configured activity channel with no pings.
 * @param {string} content
 */
async function sendActivityMessage(content) {
  if (!activityChannel) return;
  await activityChannel.send({
    content,
    allowedMentions: { parse: [] },
  });
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);

  try {
    const channel = await readyClient.channels.fetch(activityChannelId);
    if (!channel || !channel.isTextBased() || !channel.guildId) {
      console.error(`Channel ${activityChannelId} is not a valid guild text channel.`);
      process.exit(1);
    }

    const botMember = channel.guild.members.me ?? (await channel.guild.members.fetchMe());
    const perms = channel.permissionsFor(botMember);
    if (
      !perms?.has(PermissionsBitField.Flags.ViewChannel) ||
      !perms?.has(PermissionsBitField.Flags.SendMessages)
    ) {
      console.error(`Missing ViewChannel or SendMessages permission in #${channel.name}.`);
      process.exit(1);
    }

    allowedGuildId = channel.guildId;
    activityChannel = channel;
    console.log(
      `Vyredin ready. Watching server "${channel.guild.name}" (${allowedGuildId}) -> #${channel.name} (${channel.id})`
    );
    console.log(
      `Config: startDelay=${START_DELAY_MS / 1000}s, duplicateCooldown=${DUPLICATE_COOLDOWN_MS / 1000}s, announceStop=${ANNOUNCE_STOP}`
    );
  } catch (err) {
    console.error(`Failed to initialize channel ${activityChannelId}:`, err.message);
    process.exit(1);
  }
});

client.on(Events.PresenceUpdate, async (oldPresence, newPresence) => {
  if (!allowedGuildId || !activityChannel) return;
  if (!newPresence.guild || newPresence.guild.id !== allowedGuildId) return;
  if (newPresence.user?.bot) return;

  const userId = newPresence.userId;
  const memberName = newPresence.member?.displayName || newPresence.user?.username || userId;

  const previousGames = getPlayableGames(oldPresence);
  const currentGames = getPlayableGames(newPresence);
  latestUserGames.set(userId, currentGames);

  // Handle games that stopped
  for (const [normalizedGame, oldGameName] of previousGames) {
    if (currentGames.has(normalizedGame)) continue;

    const key = `${userId}:${normalizedGame}`;
    if (pendingStarts.has(key)) {
      clearTimeout(pendingStarts.get(key));
      pendingStarts.delete(key);
      console.log(`[Cancelled] ${memberName} stopped ${oldGameName} before ${START_DELAY_MS / 1000}s`);
    }

    if (activeAnnounced.has(key)) {
      const { gameName } = activeAnnounced.get(key);
      activeAnnounced.delete(key);
      console.log(`[Stopped] ${memberName} stopped ${gameName}`);

      if (ANNOUNCE_STOP) {
        try {
          const msg = `🛑 **${memberName}** stopped playing **${gameName}**.`;
          await sendActivityMessage(msg);
          console.log(`[Announced Stop] ${msg}`);
        } catch (err) {
          console.error(`Failed to send stop announcement for ${memberName} (${gameName}):`, err.message);
        }
      }
    }
  }

  // Handle newly started games
  for (const [normalizedGame, gameName] of currentGames) {
    const key = `${userId}:${normalizedGame}`;

    if (activeAnnounced.has(key) || pendingStarts.has(key)) continue;

    const lastTime = lastAnnouncedAt.get(key);
    if (lastTime && Date.now() - lastTime < DUPLICATE_COOLDOWN_MS) {
      const remainingSec = Math.ceil((DUPLICATE_COOLDOWN_MS - (Date.now() - lastTime)) / 1000);
      console.log(`[Cooldown] Skipping ${memberName} -> ${gameName} (${remainingSec}s remaining)`);
      continue;
    }

    console.log(`[Pending] ${memberName} started ${gameName} — waiting ${START_DELAY_MS / 1000}s...`);

    const timer = setTimeout(async () => {
      pendingStarts.delete(key);

      const currentForUser = latestUserGames.get(userId);
      if (!currentForUser?.has(normalizedGame)) return;
      if (activeAnnounced.has(key)) return;

      activeAnnounced.set(key, { gameName, startedAt: Date.now() });
      lastAnnouncedAt.set(key, Date.now());

      try {
        const msg = `🎮 **${memberName}** just started playing **${gameName}**! Who's joining?`;
        await sendActivityMessage(msg);
        console.log(`[Announced] ${msg}`);
      } catch (err) {
        console.error(`Failed to send announcement for ${memberName} (${gameName}):`, err.message);
      }
    }, START_DELAY_MS);

    pendingStarts.set(key, timer);
  }
});

client.on(Events.Error, (err) => {
  console.error('Discord client error:', err.message);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);
  for (const timer of pendingStarts.values()) {
    clearTimeout(timer);
  }
  pendingStarts.clear();
  client.destroy();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

client.login(token).catch((err) => {
  console.error('Failed to log in:', err.message);
  process.exit(1);
});
