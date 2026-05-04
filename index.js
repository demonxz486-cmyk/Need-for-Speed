const { Telegraf, Markup } = require('telegraf');
const express = require('express');
const fs = require('fs');
const path = require('path');
const bodyParser = require('body-parser');
const morgan = require('morgan');

const BOT_TOKEN = process.env.BOT_TOKEN || 'YOUR_BOT_TOKEN';
const WEB_APP_URL = process.env.WEB_APP_URL || 'https://your-app.com';

const bot = new Telegraf(BOT_TOKEN);
const app = express();

// Имитация БД с расширенной структурой
const db = {
  users: {},
  leaderboard: [],
  referrals: {}
};

app.use(morgan('dev'));
app.use(bodyParser.json());

app.get('/', (req, res) => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  res.send(html);
});

app.post('/api/save-result', (req, res) => {
  const { user, score, time, trackSeed } = req.body;
  if (!user || !user.id) return res.status(400).json({ error: 'Неверные данные' });

  const entry = {
    username: user.username || user.first_name,
    userId: user.id,
    score: parseInt(score),
    time: parseFloat(time),
    date: new Date().toISOString()
  };

  db.leaderboard.push(entry);
  db.leaderboard.sort((a, b) => b.score - a.score);
  db.leaderboard = db.leaderboard.slice(0, 50);

  res.json({ success: true, rank: db.leaderboard.findIndex(e => e.userId === user.id) + 1 });
});

app.get('/api/leaderboard', (req, res) => {
  res.json(db.leaderboard.slice(0, 10));
});

bot.start((ctx) => {
  const startPayload = ctx.startPayload;
  if (startPayload && startPayload.startsWith('ref_')) {
    const referrerId = startPayload.replace('ref_', '');
    db.referrals[ctx.from.id] = referrerId;
  }

  const welcome = `🏎 **TURBO RACING PRO**\n\nПривет, ${ctx.from.first_name}! Это не просто гонки, это битва за лидерство на процедурно-генерируемых трассах.\n\n🚦 **Твои возможности:**\n— Гоняй на бесконечных трассах\n— Ставь рекорды скорости\n— Приглашай друзей и соревнуйся\n\nГотов нажать на газ?`;

  ctx.replyWithPhoto('https://images.unsplash.com/photo-1511919884226-fd3cad34687c?q=80&w=1000', {
    caption: welcome,
    parse_mode: 'MarkdownV2',
    ...Markup.inlineKeyboard([
      [Markup.button.webApp('🚀 НАЧАТЬ ЗАЕЗД', WEB_APP_URL)],
      [Markup.button.callback('🏆 Зал славы', 'show_leaderboard'), Markup.button.callback('⚙️ Гараж', 'garage')],
      [Markup.button.switchToChat('🏁 Вызвать друга на дуэль', 'Попробуй побить мой рекорд в Turbo Racing!')]
    ])
  });
});

bot.action('show_leaderboard', (ctx) => {
  if (db.leaderboard.length === 0) {
    return ctx.answerCbQuery('Трасса пуста! Будь первым!', { show_alert: true });
  }
  
  let text = '🏆 **ТОП-10 ПИЛОТОВ**\n\n';
  db.leaderboard.slice(0, 10).forEach((u, i) => {
    text += `${i + 1}. ${u.username} — ${u.score} очков (${u.time}с)\n`;
  });

  ctx.editMessageCaption(text, {
    parse_mode: 'Markdown',
    ...Markup.inlineKeyboard([[Markup.button.callback('⬅️ Назад', 'back_to_main')]])
  });
});

bot.action('garage', (ctx) => {
  ctx.answerCbQuery('Гараж в разработке! Скоро вы сможете тюнинговать авто.', { show_alert: true });
});

bot.action('back_to_main', (ctx) => {
  ctx.editMessageCaption(`🏎 **TURBO RACING PRO**\n\nГотов к новому заезду?`, {
    ...Markup.inlineKeyboard([
      [Markup.button.webApp('🚀 НАЧАТЬ ЗАЕЗД', WEB_APP_URL)],
      [Markup.button.callback('🏆 Зал славы', 'show_leaderboard')],
      [Markup.button.switchToChat('🏁 Пригласить друга', 'Давай в Turbo Racing!')]
    ])
  });
});

bot.catch((err) => console.error('Ошибка бота:', err));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  bot.launch().then(() => console.log('Бот запущен'));
});

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));