import express from 'express';
import cors from 'cors';
import path from 'path';
import { initDatabase } from './database';
import { startScheduledTasks } from './services/scheduledTasks';

import authRoutes from './routes/auth';
import projectRoutes from './routes/projects';
import donationRoutes from './routes/donations';
import beneficiaryRoutes from './routes/beneficiaries';
import disbursementRoutes from './routes/disbursements';
import auditRoutes from './routes/audits';
import notificationRoutes from './routes/notifications';
import reportRoutes from './routes/reports';
import photoRoutes from './routes/photos';

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

initDatabase();

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/beneficiaries', beneficiaryRoutes);
app.use('/api/disbursements', disbursementRoutes);
app.use('/api/audits', auditRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/photos', photoRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '慈善基金会系统后端运行正常' });
});

app.get('/api/stats', (req, res) => {
  const { db } = require('./database');
  
  const projectCount = db.prepare('SELECT COUNT(*) as count FROM projects').get().count;
  const donationCount = db.prepare('SELECT COUNT(*) as count FROM donations').get().count;
  const totalDonations = db.prepare('SELECT COALESCE(SUM(amount), 0) as total FROM donations WHERE status = "completed"').get().total;
  const beneficiaryCount = db.prepare('SELECT COUNT(*) as count FROM beneficiaries').get().count;
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;

  res.json({
    stats: {
      project_count: projectCount,
      donation_count: donationCount,
      total_donations: totalDonations,
      beneficiary_count: beneficiaryCount,
      user_count: userCount
    }
  });
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
  startScheduledTasks();
});

export default app;
