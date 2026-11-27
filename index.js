require('dotenv').config();
const http = require('http');
const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  EmbedBuilder,
  MessageFlags
} = require('discord.js');

// ---------- Config ----------
const TOKEN = process.env.DISCORD_TOKEN;
const GUILD_ID = process.env.GUILD_ID;          // your server ID
const UPI_ID = process.env.UPI_ID;
const OWNER_ID = process.env.OWNER_ID;
const PORT = process.env.PORT || 3000;

if (!TOKEN) { console.error('❌ Missing DISCORD_TOKEN'); process.exit(1); }
if (!UPI_ID) { console.error('❌ Missing UPI_ID'); process.exit(1); }
if (!GUILD_ID) { console.warn('⚠️ Missing GUILD_ID — commands will register globally (slow)'); }

// Plan definitions (edit here)
const PLANS = {
  basic:   { label: 'Basic Plan',   price: '₹99',  desc: 'Basic access'   },
  pro:     { label: 'Pro Plan',     price: '₹199', desc: 'Pro access'     },
  premium: { label: 'Premium Plan', price: '₹499', desc: 'Premium access' }
};

// ---------- Discord Client ----------
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
  console.log(`📡 Serving ${client.guilds.cache.size} guild(s)`);

  try {
    const plansCmd = new SlashCommandBuilder()
      .setName('plans')
      .setDescription('View payment plans and pay via UPI');

    if (GUILD_ID) {
      // Guild command: instant availability in that server
      await client.application.commands.create(plansCmd, GUILD_ID);
      console.log(`✅ Registered /plans in guild ${GUILD_ID}`);
    } else {
      // Global command: can take up to 1 hour to appear
      await client.application.commands.create(plansCmd);
      console.log('✅ Registered /plans globally (may take up to 1h)');
    }
  } catch (err) {
    console.error('❌ Failed to register commands:', err);
  }
});

client.on('interactionCreate', async (interaction) => {
  // Debug: log every interaction so you can confirm delivery
  if (interaction.isChatInputCommand()) {
    console.log(`📥 Command received: /${interaction.commandName} from ${interaction.user.tag}`);
  }
  if (interaction.isStringSelectMenu()) {
    console.log(`📥 Select received: ${interaction.customId} = ${interaction.values[0]} from ${interaction.user.tag}`);
  }

  try {
    // 1) /plans -> show select menu
    if (interaction.isChatInputCommand() && interaction.commandName === 'plans') {
      const menu = new StringSelectMenuBuilder()
        .setCustomId('select_plan')
        .setPlaceholder('Choose a plan to pay for')
        .addOptions(
          Object.entries(PLANS).map(([value, p]) =>
            new StringSelectMenuOptionBuilder()
              .setLabel(`${p.label} — ${p.price}`)
              .setDescription(p.desc)
              .setValue(value)
          )
        );

      const row = new ActionRowBuilder().addComponents(menu);

      await interaction.reply({
        content: '📋 **Available Plans**\nSelect a plan below to see payment details.',
        components: [row],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    // 2) plan selected -> show UPI details
    if (interaction.isStringSelectMenu() && interaction.customId === 'select_plan') {
      const planKey = interaction.values[0];
      const plan = PLANS[planKey];
      if (!plan) {
        return interaction.update({ content: 'Unknown plan.', embeds: [], components: [] });
      }

      const ownerMention = OWNER_ID ? `<@${OWNER_ID}>` : 'the server owner';

      const embed = new EmbedBuilder()
        .setTitle('💳 UPI Payment Details')
        .setColor(0x00AE86)
        .setDescription(
          `You selected: **${plan.label} — ${plan.price}**\n\n` +
          `**Step 1:** Copy the UPI ID below\n` +
          `**Step 2:** Send exactly **${plan.price}** via any UPI app (GPay / PhonePe / Paytm)\n` +
          `**Step 3:** Take a screenshot of the successful payment\n` +
          `**Step 4:** DM the screenshot to ${ownerMention}\n\n` +
          `⚠️ Access is granted **after** payment is verified.`
        )
        .addFields({
          name: '📌 UPI ID (tap to copy)',
          value: `\`\`\`\n${UPI_ID}\n\`\`\``
        })
        .setFooter({ text: 'Do NOT post payment screenshots publicly.' })
        .setTimestamp();

      await interaction.update({
        content: '',
        embeds: [embed],
        components: []
      });
      return;
    }
  } catch (err) {
    console.error('❌ Interaction error:', err);
    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      interaction.reply({
        content: 'Something went wrong. Try again.',
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

client.login(TOKEN).catch(err => {
  console.error('❌ Login failed:', err);
  process.exit(1);
});

// ---------- Keep-alive HTTP server (for Render free Web Service) ----------
http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('alive');
}).listen(PORT, () => {
  console.log(`🌐 HTTP keep-alive listening on ${PORT}`);
});
