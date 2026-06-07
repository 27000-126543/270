import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Heart, User, Lock, AlertCircle } from 'lucide-react';

const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(username, password);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || '登录失败，请检查用户名和密码');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = (role: string) => {
    const accounts: Record<string, { username: string; password: string }> = {
      admin: { username: 'admin', password: '123456' },
      project_manager: { username: 'manager1', password: '123456' },
      donor: { username: 'donor1', password: '123456' },
      beneficiary: { username: 'beneficiary1', password: '123456' },
      finance: { username: 'finance1', password: '123456' },
      auditor: { username: 'auditor1', password: '123456' },
    };
    
    setUsername(accounts[role].username);
    setPassword(accounts[role].password);
  };

  const roleNames: Record<string, string> = {
    admin: '系统管理员',
    project_manager: '项目负责人',
    donor: '捐赠人',
    beneficiary: '受益人',
    finance: '财务主管',
    auditor: '审计员',
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl flex bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="hidden md:flex md:w-1/2 bg-gradient-to-br from-primary-600 to-primary-800 p-12 flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                <Heart className="w-7 h-7 text-white" fill="white" />
              </div>
              <h1 className="text-2xl font-bold text-white">国际慈善基金会</h1>
            </div>
            <h2 className="text-3xl font-bold text-white mb-4">捐赠项目管理与善款溯源系统</h2>
            <p className="text-primary-100 text-lg">
              透明、高效、可信赖的慈善管理平台，让每一份爱心都能精准送达。
            </p>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-white/80">
              <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center">✓</div>
              <span>项目全生命周期管理</span>
            </div>
            <div className="flex items-center gap-3 text-white/80">
              <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center">✓</div>
              <span>善款流向全程可追溯</span>
            </div>
            <div className="flex items-center gap-3 text-white/80">
              <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center">✓</div>
              <span>多角色协同工作</span>
            </div>
          </div>
        </div>

        <div className="w-full md:w-1/2 p-8 md:p-12">
          <div className="md:hidden flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
              <Heart className="w-6 h-6 text-primary-600" fill="currentColor" />
            </div>
            <h1 className="text-xl font-bold text-gray-800">国际慈善基金会</h1>
          </div>

          <h2 className="text-2xl font-bold text-gray-800 mb-2">欢迎回来</h2>
          <p className="text-gray-500 mb-8">请登录您的账户以继续</p>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3 text-red-700">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span className="text-sm">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label">用户名</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="input-field pl-10"
                  placeholder="请输入用户名"
                  required
                />
              </div>
            </div>

            <div>
              <label className="label">密码</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-10"
                  placeholder="请输入密码"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary py-3 text-base font-medium"
            >
              {loading ? '登录中...' : '登录'}
            </button>
          </form>

          <div className="mt-8">
            <p className="text-sm text-gray-500 mb-3">快捷登录（测试账号，密码均为 123456）：</p>
            <div className="flex flex-wrap gap-2">
              {Object.keys(roleNames).map((role) => (
                <button
                  key={role}
                  onClick={() => quickLogin(role)}
                  className="px-3 py-1.5 text-xs bg-gray-100 hover:bg-gray-200 rounded-full text-gray-600 transition-colors"
                >
                  {roleNames[role]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
