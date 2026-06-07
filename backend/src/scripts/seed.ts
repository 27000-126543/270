import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { db, initDatabase, loadData } from '../database';

function seedDatabase() {
  console.log('开始初始化数据库...');

  initDatabase();
  loadData();

  const hashedPassword = bcrypt.hashSync('123456', 10);

  const users = [
    { id: uuidv4(), username: 'admin', password: hashedPassword, name: '系统管理员', email: 'admin@charity.org', role: 'admin' },
    { id: uuidv4(), username: 'manager1', password: hashedPassword, name: '张经理', email: 'manager1@charity.org', role: 'project_manager' },
    { id: uuidv4(), username: 'donor1', password: hashedPassword, name: '李先生', email: 'donor1@example.com', role: 'donor' },
    { id: uuidv4(), username: 'donor2', password: hashedPassword, name: '王女士', email: 'donor2@example.com', role: 'donor' },
    { id: uuidv4(), username: 'beneficiary1', password: hashedPassword, name: '赵小明', email: 'beneficiary1@example.com', role: 'beneficiary' },
    { id: uuidv4(), username: 'finance1', password: hashedPassword, name: '陈财务', email: 'finance1@charity.org', role: 'finance' },
    { id: uuidv4(), username: 'auditor1', password: hashedPassword, name: '刘审计', email: 'auditor1@charity.org', role: 'auditor' },
  ];

  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (existingUsers && existingUsers.count > 0) {
    console.log('数据库已有数据，跳过初始化...');
  } else {
    const userStmt = db.prepare(`
      INSERT INTO users (id, username, password, name, email, role)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const user of users) {
      userStmt.run(user.id, user.username, user.password, user.name, user.email, user.role);
    }

    console.log('用户数据初始化完成');
  }

  const managerUser = users.find(u => u.role === 'project_manager')!;
  const donorUser1 = users.find(u => u.username === 'donor1')!;
  const donorUser2 = users.find(u => u.username === 'donor2')!;
  const beneficiaryUser = users.find(u => u.role === 'beneficiary')!;

  const existingProjects = db.prepare('SELECT COUNT(*) as count FROM projects').get();
  if (existingProjects.count === 0) {
    const projects = [
      {
        id: uuidv4(),
        title: '山区儿童教育支持计划',
        description: '为西南山区的贫困儿童提供教育资源，包括学校建设、师资培训和助学金发放。项目覆盖3个贫困县，预计受益儿童超过2000人。',
        category: 'education',
        region: '西南地区',
        target_amount: 500000,
        current_amount: 350000,
        budget_suggestion: 480000,
        sustainability_score: 85,
        status: 'active',
        risk_level: 'low',
        manager_id: managerUser.id,
        progress: 65,
        start_date: '2024-01-01',
        end_date: '2024-12-31'
      },
      {
        id: uuidv4(),
        title: '乡村医疗站建设项目',
        description: '在偏远乡村建设标准化医疗站，配备基本医疗设备和医护人员培训。项目将解决5个行政村的就医难问题。',
        category: 'healthcare',
        region: '西北地区',
        target_amount: 800000,
        current_amount: 420000,
        budget_suggestion: 780000,
        sustainability_score: 78,
        status: 'active',
        risk_level: 'medium',
        manager_id: managerUser.id,
        progress: 45,
        start_date: '2024-03-01',
        end_date: '2025-02-28'
      },
      {
        id: uuidv4(),
        title: '洪涝灾区重建援助',
        description: '为南方洪涝灾区提供紧急物资援助和家园重建支持。包括临时安置、房屋修缮和灾后心理疏导。',
        category: 'disaster_relief',
        region: '华南地区',
        target_amount: 1200000,
        current_amount: 980000,
        budget_suggestion: 1150000,
        sustainability_score: 72,
        status: 'active',
        risk_level: 'medium',
        manager_id: managerUser.id,
        progress: 80,
        start_date: '2024-06-01',
        end_date: '2024-11-30'
      },
      {
        id: uuidv4(),
        title: '农村饮水安全工程',
        description: '解决北方农村地区的饮水安全问题，建设净水设施和输水管网。项目将使10个自然村的村民受益。',
        category: 'poverty_alleviation',
        region: '华北地区',
        target_amount: 650000,
        current_amount: 0,
        budget_suggestion: 620000,
        sustainability_score: 88,
        status: 'pending',
        risk_level: 'low',
        manager_id: managerUser.id,
        progress: 0,
        start_date: null,
        end_date: null
      }
    ];

    const projectStmt = db.prepare(`
      INSERT INTO projects (id, title, description, category, region, target_amount, current_amount, budget_suggestion, sustainability_score, status, risk_level, manager_id, progress, start_date, end_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const project of projects) {
      projectStmt.run(
        project.id, project.title, project.description, project.category, project.region,
        project.target_amount, project.current_amount, project.budget_suggestion,
        project.sustainability_score, project.status, project.risk_level, project.manager_id,
        project.progress, project.start_date, project.end_date
      );
    }

    console.log('项目数据初始化完成');

    const educationProject = projects[0];
    const medicalProject = projects[1];
    const disasterProject = projects[2];

    const milestones = [
      { projectId: educationProject.id, title: '需求调研与规划', percentage: 20, amount: 100000, status: 'completed' },
      { projectId: educationProject.id, title: '学校基础设施建设', percentage: 40, amount: 200000, status: 'completed' },
      { projectId: educationProject.id, title: '设备采购与安装', percentage: 25, amount: 125000, status: 'in_progress' },
      { projectId: educationProject.id, title: '师资培训与运营', percentage: 15, amount: 75000, status: 'pending' },
      
      { projectId: medicalProject.id, title: '选址与设计', percentage: 15, amount: 120000, status: 'completed' },
      { projectId: medicalProject.id, title: '医疗站建设', percentage: 45, amount: 360000, status: 'in_progress' },
      { projectId: medicalProject.id, title: '设备采购', percentage: 25, amount: 200000, status: 'pending' },
      { projectId: medicalProject.id, title: '人员培训', percentage: 15, amount: 120000, status: 'pending' },
      
      { projectId: disasterProject.id, title: '紧急物资发放', percentage: 30, amount: 360000, status: 'completed' },
      { projectId: disasterProject.id, title: '临时安置点建设', percentage: 25, amount: 300000, status: 'completed' },
      { projectId: disasterProject.id, title: '房屋修缮', percentage: 30, amount: 360000, status: 'in_progress' },
      { projectId: disasterProject.id, title: '灾后心理疏导', percentage: 15, amount: 180000, status: 'pending' }
    ];

    const milestoneStmt = db.prepare(`
      INSERT INTO project_milestones (id, project_id, title, percentage, amount, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const milestone of milestones) {
      milestoneStmt.run(uuidv4(), milestone.projectId, milestone.title, milestone.percentage, milestone.amount, milestone.status);
    }

    console.log('项目里程碑数据初始化完成');

    const donations = [
      { id: uuidv4(), donor_id: donorUser1.id, project_id: educationProject.id, amount: 100000, payment_method: '支付宝', status: 'completed' },
      { id: uuidv4(), donor_id: donorUser2.id, project_id: educationProject.id, amount: 250000, payment_method: '银行转账', status: 'completed' },
      { id: uuidv4(), donor_id: donorUser1.id, project_id: medicalProject.id, amount: 300000, payment_method: '微信支付', status: 'completed' },
      { id: uuidv4(), donor_id: donorUser2.id, project_id: medicalProject.id, amount: 120000, payment_method: '银行转账', status: 'completed' },
      { id: uuidv4(), donor_id: donorUser1.id, project_id: disasterProject.id, amount: 500000, payment_method: '银行转账', status: 'completed' },
      { id: uuidv4(), donor_id: donorUser2.id, project_id: disasterProject.id, amount: 480000, payment_method: '支付宝', status: 'completed' },
    ];

    const donationStmt = db.prepare(`
      INSERT INTO donations (id, donor_id, project_id, amount, payment_method, status, certificate_url)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const donation of donations) {
      donationStmt.run(donation.id, donation.donor_id, donation.project_id, donation.amount, donation.payment_method, donation.status, `/certificates/${donation.id}.pdf`);
    }

    console.log('捐赠数据初始化完成');

    const beneficiaryId = uuidv4();
    db.prepare(`
      INSERT INTO beneficiaries (id, user_id, project_id, id_number, full_name, gender, age, address, income_level, family_members, poverty_standard_match, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      beneficiaryId, beneficiaryUser.id, educationProject.id,
      '510123199001011234', '赵小明', '男', 12, '四川省凉山彝族自治州某村',
      1800, 4, 1, 'active'
    );

    console.log('受益人数据初始化完成');

    const historicalData = [
      { category: 'education', region: '西南地区', average_budget: 450000, success_rate: 0.85, avg_sustainability_score: 82, sample_count: 28 },
      { category: 'education', region: '西北地区', average_budget: 380000, success_rate: 0.78, avg_sustainability_score: 75, sample_count: 15 },
      { category: 'healthcare', region: '西南地区', average_budget: 720000, success_rate: 0.82, avg_sustainability_score: 78, sample_count: 22 },
      { category: 'healthcare', region: '西北地区', average_budget: 680000, success_rate: 0.75, avg_sustainability_score: 72, sample_count: 18 },
      { category: 'disaster_relief', region: '华南地区', average_budget: 1200000, success_rate: 0.9, avg_sustainability_score: 70, sample_count: 35 },
      { category: 'poverty_alleviation', region: '华北地区', average_budget: 600000, success_rate: 0.88, avg_sustainability_score: 85, sample_count: 25 },
    ];

    const histStmt = db.prepare(`
      INSERT INTO historical_project_data (id, category, region, average_budget, success_rate, avg_sustainability_score, sample_count)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const data of historicalData) {
      histStmt.run(uuidv4(), data.category, data.region, data.average_budget, data.success_rate, data.avg_sustainability_score, data.sample_count);
    }

    const regionalNeeds = [
      { region: '西南地区', category: 'education', demand_level: 5, population_impact: 50000 },
      { region: '西南地区', category: 'healthcare', demand_level: 4, population_impact: 35000 },
      { region: '西北地区', category: 'healthcare', demand_level: 5, population_impact: 42000 },
      { region: '西北地区', category: 'education', demand_level: 4, population_impact: 28000 },
      { region: '华南地区', category: 'disaster_relief', demand_level: 5, population_impact: 80000 },
      { region: '华北地区', category: 'poverty_alleviation', demand_level: 4, population_impact: 45000 },
    ];

    const needStmt = db.prepare(`
      INSERT INTO regional_needs (id, region, category, demand_level, population_impact)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const need of regionalNeeds) {
      needStmt.run(uuidv4(), need.region, need.category, need.demand_level, need.population_impact);
    }

    console.log('历史数据和区域需求数据初始化完成');

    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const reports = [
      { project_id: educationProject.id, budget_execution_rate: 68.5, fund_efficiency_score: 82.3, beneficiary_satisfaction: 90.0 },
      { project_id: medicalProject.id, budget_execution_rate: 42.1, fund_efficiency_score: 75.6, beneficiary_satisfaction: 85.0 },
      { project_id: disasterProject.id, budget_execution_rate: 78.2, fund_efficiency_score: 88.5, beneficiary_satisfaction: 92.0 },
    ];

    const reportStmt = db.prepare(`
      INSERT INTO monthly_reports (id, month, project_id, budget_execution_rate, fund_efficiency_score, beneficiary_satisfaction)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const report of reports) {
      reportStmt.run(uuidv4(), currentMonth, report.project_id, report.budget_execution_rate, report.fund_efficiency_score, report.beneficiary_satisfaction);
    }

    console.log('月度报告数据初始化完成');

    const fundFlows = [
      { project_id: educationProject.id, from_entity: '捐赠人-李先生', to_entity: '基金会账户', amount: 100000, description: '教育项目捐款' },
      { project_id: educationProject.id, from_entity: '捐赠人-王女士', to_entity: '基金会账户', amount: 250000, description: '教育项目捐款' },
      { project_id: educationProject.id, from_entity: '基金会账户', to_entity: '施工方', amount: 200000, description: '学校建设工程款' },
      { project_id: medicalProject.id, from_entity: '捐赠人-李先生', to_entity: '基金会账户', amount: 300000, description: '医疗项目捐款' },
      { project_id: medicalProject.id, from_entity: '捐赠人-王女士', to_entity: '基金会账户', amount: 120000, description: '医疗项目捐款' },
      { project_id: disasterProject.id, from_entity: '捐赠人-李先生', to_entity: '基金会账户', amount: 500000, description: '救灾项目捐款' },
      { project_id: disasterProject.id, from_entity: '捐赠人-王女士', to_entity: '基金会账户', amount: 480000, description: '救灾项目捐款' },
      { project_id: disasterProject.id, from_entity: '基金会账户', to_entity: '物资供应商', amount: 360000, description: '紧急物资采购' },
    ];

    const flowStmt = db.prepare(`
      INSERT INTO fund_flow_records (id, project_id, from_entity, to_entity, amount, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const flow of fundFlows) {
      flowStmt.run(uuidv4(), flow.project_id, flow.from_entity, flow.to_entity, flow.amount, flow.description);
    }

    console.log('资金流向数据初始化完成');

    const disbursementRules = [
      { project_id: educationProject.id, milestone_percentage: 100, require_beneficiary_confirmation: 1, require_execution_report: 1, max_budget_deviation: 10 },
      { project_id: medicalProject.id, milestone_percentage: 100, require_beneficiary_confirmation: 1, require_execution_report: 1, max_budget_deviation: 10 },
      { project_id: disasterProject.id, milestone_percentage: 100, require_beneficiary_confirmation: 0, require_execution_report: 1, max_budget_deviation: 15 },
    ];

    const ruleStmt = db.prepare(`
      INSERT INTO disbursement_rules (id, project_id, milestone_percentage, require_beneficiary_confirmation, require_execution_report, max_budget_deviation)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const rule of disbursementRules) {
      ruleStmt.run(uuidv4(), rule.project_id, rule.milestone_percentage, rule.require_beneficiary_confirmation, rule.require_execution_report, rule.max_budget_deviation);
    }

    console.log('拨款规则数据初始化完成');

    const notifications = [
      { user_id: managerUser.id, type: 'donation', title: '收到新的捐赠', content: '项目"山区儿童教育支持计划"收到了¥100,000的新捐赠。', related_id: educationProject.id, is_read: 0 },
      { user_id: managerUser.id, type: 'project', title: '项目已批准', content: '您的项目"洪涝灾区重建援助"已获批准。', related_id: disasterProject.id, is_read: 0 },
      { user_id: donorUser1.id, type: 'donation', title: '感谢您的捐赠', content: '您向"山区儿童教育支持计划"捐赠了¥100,000，电子证书已生成。', related_id: donations[0].id, is_read: 0 },
      { user_id: donorUser2.id, type: 'donation', title: '感谢您的捐赠', content: '您向"洪涝灾区重建援助"捐赠了¥480,000，电子证书已生成。', related_id: donations[5].id, is_read: 0 },
      { user_id: beneficiaryUser.id, type: 'project', title: '受益人申请已通过', content: '恭喜！您的受益人资格申请已通过审核。', related_id: beneficiaryId, is_read: 0 },
    ];

    const notifStmt = db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, content, related_id, is_read)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const notif of notifications) {
      notifStmt.run(uuidv4(), notif.user_id, notif.type, notif.title, notif.content, notif.related_id, notif.is_read);
    }

    console.log('通知数据初始化完成');
  }

  console.log('\n========================================');
  console.log('数据库初始化完成！');
  console.log('默认登录密码均为：123456');
  console.log('测试账号：');
  console.log('  管理员: admin / 123456');
  console.log('  项目负责人: manager1 / 123456');
  console.log('  捐赠人: donor1 / 123456');
  console.log('  捐赠人: donor2 / 123456');
  console.log('  受益人: beneficiary1 / 123456');
  console.log('  财务主管: finance1 / 123456');
  console.log('  审计员: auditor1 / 123456');
  console.log('========================================\n');
}

seedDatabase();
