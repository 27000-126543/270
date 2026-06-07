import cron from 'node-cron';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import { createNotification } from './notificationService';

function generateMonthlyReports() {
  const now = new Date();
  const targetMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const activeProjects = db.prepare(`
    SELECT id, title, manager_id FROM projects 
    WHERE status IN ('active', 'approved')
  `).all() as any[];

  for (const project of activeProjects) {
    const disbursed = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) as total 
      FROM disbursements 
      WHERE project_id = ? AND status IN ('approved', 'completed')
    `).get(project.id) as any;

    const budgetExecutionRate = project.target_amount > 0 
      ? Math.round((disbursed.total / project.target_amount) * 10000) / 100 
      : 0;

    const milestones = db.prepare(`
      SELECT COUNT(*) as total, SUM(CASE WHEN status = 'completed' OR status = 'approved' THEN 1 ELSE 0 END) as completed
      FROM project_milestones 
      WHERE project_id = ?
    `).get(project.id) as any;

    const completionRate = milestones && milestones.total > 0 
      ? (milestones.completed / milestones.total) * 100 
      : 70;

    const disbursements = db.prepare(`
      SELECT AVG(ABS(budget_deviation)) as avg_deviation 
      FROM disbursements 
      WHERE project_id = ? AND status IN ('approved', 'completed')
    `).get(project.id) as any;

    const avgDeviation = disbursements?.avg_deviation || 0;
    const deviationScore = Math.max(0, 100 - avgDeviation * 5);
    const fundEfficiency = Math.round((completionRate * 0.6 + deviationScore * 0.4) * 100) / 100;

    const beneficiaries = db.prepare(`
      SELECT COUNT(*) as total, 
             SUM(CASE WHEN status = 'active' OR status = 'completed' THEN 1 ELSE 0 END) as satisfied
      FROM beneficiaries 
      WHERE project_id = ?
    `).get(project.id) as any;

    const beneficiarySatisfaction = beneficiaries && beneficiaries.total > 0
      ? Math.round((beneficiaries.satisfied / beneficiaries.total) * 10000) / 100
      : 75;

    const existing = db.prepare('SELECT id FROM monthly_reports WHERE month = ? AND project_id = ?').get(targetMonth, project.id);

    if (existing) {
      db.prepare(`
        UPDATE monthly_reports SET
          budget_execution_rate = ?,
          fund_efficiency_score = ?,
          beneficiary_satisfaction = ?,
          generated_at = CURRENT_TIMESTAMP
        WHERE month = ? AND project_id = ?
      `).run(budgetExecutionRate, fundEfficiency, beneficiarySatisfaction, targetMonth, project.id);
    } else {
      db.prepare(`
        INSERT INTO monthly_reports (id, month, project_id, budget_execution_rate, fund_efficiency_score, beneficiary_satisfaction)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), targetMonth, project.id, budgetExecutionRate, fundEfficiency, beneficiarySatisfaction);
    }

    createNotification(
      project.manager_id,
      'report',
      '月度报告已生成',
      `项目"${project.title}"的${targetMonth}月度报告已生成。`,
      project.id
    );
  }

  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' OR role = 'finance'").all() as any[];
  for (const admin of admins) {
    createNotification(
      admin.id,
      'report',
      '月度统计报表已推送',
      `${targetMonth}月度统计报表已生成，包含${activeProjects.length}个项目，请查收。`,
      undefined
    );
  }

  console.log(`[${new Date().toISOString()}] 月度报表自动生成完成，共${activeProjects.length}个项目`);
}

export function startScheduledTasks() {
  console.log('定时任务已启动');
  
  cron.schedule('0 0 1 * *', () => {
    console.log('执行月度报表生成任务...');
    generateMonthlyReports();
  }, {
    timezone: 'Asia/Shanghai'
  });

  console.log('每月1日00:00将自动生成月度报表');
}
