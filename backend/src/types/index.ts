export type UserRole = 'project_manager' | 'donor' | 'beneficiary' | 'finance' | 'auditor' | 'admin';

export interface User {
  id: string;
  username: string;
  password: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  avatar?: string;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  category: string;
  region: string;
  target_amount: number;
  current_amount: number;
  budget_suggestion?: number;
  sustainability_score?: number;
  status: 'pending' | 'approved' | 'rejected' | 'active' | 'completed' | 'suspended';
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  manager_id: string;
  start_date?: string;
  end_date?: string;
  progress: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectMilestone {
  id: string;
  project_id: string;
  title: string;
  description?: string;
  percentage: number;
  amount: number;
  status: 'pending' | 'in_progress' | 'completed' | 'approved';
  due_date?: string;
  completed_date?: string;
  created_at: string;
}

export interface Donation {
  id: string;
  donor_id: string;
  project_id: string;
  amount: number;
  payment_method?: string;
  status: 'pending' | 'completed' | 'refunded';
  certificate_url?: string;
  created_at: string;
}

export interface FundAllocationPlan {
  id: string;
  donation_id: string;
  project_id: string;
  phase: string;
  amount: number;
  purpose: string;
  status: 'pending' | 'allocated' | 'spent';
  created_at: string;
}

export interface Beneficiary {
  id: string;
  user_id: string;
  project_id?: string;
  id_number: string;
  full_name: string;
  gender?: string;
  age?: number;
  address?: string;
  income_level?: number;
  family_members?: number;
  difficulty_proof_url?: string;
  identity_proof_url?: string;
  poverty_standard_match?: boolean;
  status: 'pending' | 'approved' | 'rejected' | 'active' | 'completed';
  created_at: string;
  updated_at: string;
}

export interface Disbursement {
  id: string;
  project_id: string;
  milestone_id?: string;
  beneficiary_id?: string;
  amount: number;
  budget_deviation: number;
  status: 'pending' | 'beneficiary_confirmed' | 'approved' | 'completed' | 'rejected' | 'locked';
  execution_report_url?: string;
  beneficiary_confirmation_date?: string;
  approved_date?: string;
  disbursed_date?: string;
  created_at: string;
  updated_at: string;
}

export interface Audit {
  id: string;
  project_id: string;
  auditor_id: string;
  type: 'random' | 'targeted' | 'scheduled';
  status: 'pending' | 'in_progress' | 'completed';
  risk_level_before?: string;
  risk_level_after?: string;
  findings?: string;
  recommendations?: string;
  started_at?: string;
  completed_at?: string;
  created_at: string;
}

export interface AuditChecklistItem {
  id: string;
  audit_id: string;
  item: string;
  description?: string;
  status: 'pending' | 'pass' | 'fail' | 'na';
  notes?: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: 'donation' | 'disbursement' | 'alert' | 'audit' | 'report' | 'project';
  title: string;
  content: string;
  related_id?: string;
  is_read: boolean;
  voucher_url?: string;
  created_at: string;
}

export interface MonthlyReport {
  id: string;
  month: string;
  project_id: string;
  budget_execution_rate?: number;
  fund_efficiency_score?: number;
  beneficiary_satisfaction?: number;
  generated_at: string;
}

export interface FundFlowRecord {
  id: string;
  project_id: string;
  from_entity: string;
  to_entity: string;
  amount: number;
  description?: string;
  transaction_date: string;
}
