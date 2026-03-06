import React, { useState, useEffect } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Navigate, 
  useNavigate,
  Link
} from 'react-router-dom';
import { 
  LayoutDashboard, 
  Package, 
  Users, 
  DollarSign, 
  Truck, 
  LogOut, 
  ShoppingCart, 
  ClipboardList,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Menu,
  X,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  LineChart, 
  Line,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { User, Order, Item, FinanceRecord, OrderItem } from './types';
import { cn, formatCurrency, formatDate } from './lib/utils';
import { getLogisticsInsights } from './services/geminiService';

// --- Components ---

const SidebarItem = ({ icon: Icon, label, to, active, onClick }: any) => (
  <Link
    to={to}
    onClick={onClick}
    className={cn(
      "flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group",
      active 
        ? "bg-black text-white shadow-lg" 
        : "text-zinc-500 hover:bg-zinc-100 hover:text-black"
    )}
  >
    <Icon size={20} className={cn(active ? "text-white" : "group-hover:scale-110 transition-transform")} />
    <span className="font-medium">{label}</span>
  </Link>
);

const StatCard = ({ title, value, icon: Icon, trend, color }: any) => (
  <div className="bg-white p-6 rounded-2xl border border-zinc-100 shadow-sm hover:shadow-md transition-shadow">
    <div className="flex justify-between items-start mb-4">
      <div className={cn("p-3 rounded-xl", color)}>
        <Icon size={24} className="text-white" />
      </div>
      {trend && (
        <span className={cn(
          "text-xs font-bold px-2 py-1 rounded-full",
          trend > 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
        )}>
          {trend > 0 ? '+' : ''}{trend}%
        </span>
      )}
    </div>
    <h3 className="text-zinc-500 text-sm font-medium mb-1">{title}</h3>
    <p className="text-2xl font-bold text-zinc-900 tracking-tight">{value}</p>
  </div>
);

// --- Pages ---

const LoginPage = ({ onLogin }: { onLogin: (user: User) => void }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        const user = await res.json();
        onLogin(user);
        navigate('/');
      } else {
        setError('Invalid credentials');
      }
    } catch (err) {
      setError('Something went wrong');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white p-8 rounded-3xl shadow-xl border border-zinc-100"
      >
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="bg-black p-2 rounded-lg">
            <Truck className="text-white" size={24} />
          </div>
          <h1 className="text-2xl font-bold tracking-tighter">LogiFlow</h1>
        </div>
        <h2 className="text-xl font-semibold mb-6 text-center">Welcome back</h2>
        {error && <p className="text-rose-500 text-sm mb-4 text-center">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Email</label>
            <input 
              type="email" 
              required
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-black outline-none transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@logiflow.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Password</label>
            <input 
              type="password" 
              required
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-black outline-none transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <button 
            type="submit"
            className="w-full bg-black text-white py-3 rounded-xl font-semibold hover:bg-zinc-800 transition-colors mt-2"
          >
            Sign In
          </button>
        </form>
        <div className="mt-8 pt-6 border-t border-zinc-100 text-center">
          <p className="text-xs text-zinc-400 uppercase tracking-widest font-bold mb-4">Demo Credentials</p>
          <div className="grid grid-cols-3 gap-2 text-[10px] font-mono">
            <div className="p-2 bg-zinc-50 rounded">Admin: admin@logiflow.com / admin123</div>
            <div className="p-2 bg-zinc-50 rounded">Sup: sup@logiflow.com / sup123</div>
            <div className="p-2 bg-zinc-50 rounded">Cust: cust@logiflow.com / cust123</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// --- Admin Dashboard ---
const AdminDashboard = ({ user }: { user: User }) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [finances, setFinances] = useState<FinanceRecord[]>([]);
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [insights, setInsights] = useState<string>('');
  const [loadingInsights, setLoadingInsights] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [ordersRes, financesRes, supsRes] = await Promise.all([
      fetch('/api/orders?role=admin'),
      fetch('/api/finances'),
      fetch('/api/admin/supervisors')
    ]);
    setOrders(await ordersRes.json());
    setFinances(await financesRes.json());
    setSupervisors(await supsRes.json());
  };

  const generateInsights = async () => {
    setLoadingInsights(true);
    const data = {
      totalOrders: orders.length,
      pendingOrders: orders.filter(o => o.status === 'pending').length,
      totalRevenue: finances.filter(f => f.type === 'income').reduce((acc, curr) => acc + curr.amount, 0),
      totalExpenses: finances.filter(f => f.type === 'expense').reduce((acc, curr) => acc + curr.amount, 0)
    };
    const res = await getLogisticsInsights(data);
    setInsights(res || '');
    setLoadingInsights(false);
  };

  const totalRevenue = finances.filter(f => f.type === 'income').reduce((acc, curr) => acc + curr.amount, 0);
  const totalExpenses = finances.filter(f => f.type === 'expense').reduce((acc, curr) => acc + curr.amount, 0);

  const chartData = finances.slice(0, 10).reverse().map(f => ({
    date: new Date(f.date).toLocaleDateString(),
    amount: f.amount,
    type: f.type
  }));

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Overview</h1>
          <p className="text-zinc-500">Welcome back, {user.name}</p>
        </div>
        <button 
          onClick={generateInsights}
          disabled={loadingInsights}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50"
        >
          <Sparkles size={18} />
          {loadingInsights ? 'Analyzing...' : 'AI Insights'}
        </button>
      </div>

      <AnimatePresence>
        {insights && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-indigo-50 border border-indigo-100 p-6 rounded-2xl relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-4">
              <button onClick={() => setInsights('')} className="text-indigo-400 hover:text-indigo-600">
                <X size={20} />
              </button>
            </div>
            <div className="flex items-start gap-4">
              <div className="bg-indigo-600 p-2 rounded-lg text-white">
                <Sparkles size={20} />
              </div>
              <div>
                <h3 className="font-bold text-indigo-900 mb-2">LogiFlow AI Analysis</h3>
                <div className="text-indigo-800 text-sm leading-relaxed whitespace-pre-wrap">
                  {insights}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Total Revenue" value={formatCurrency(totalRevenue)} icon={DollarSign} color="bg-emerald-500" trend={12} />
        <StatCard title="Total Expenses" value={formatCurrency(totalExpenses)} icon={AlertCircle} color="bg-rose-500" trend={-5} />
        <StatCard title="Active Orders" value={orders.filter(o => o.status !== 'delivered').length} icon={Package} color="bg-blue-500" />
        <StatCard title="Supervisors" value={supervisors.length} icon={Users} color="bg-zinc-800" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-2xl border border-zinc-100 shadow-sm">
          <h3 className="text-lg font-bold mb-6">Financial Trends</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#888' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#888' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="amount" fill="#000" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-zinc-100 shadow-sm">
          <h3 className="text-lg font-bold mb-6">Recent Orders</h3>
          <div className="space-y-4">
            {orders.slice(0, 5).map(order => (
              <div key={order.id} className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="bg-white p-2 rounded-lg border border-zinc-200">
                    <Package size={18} className="text-zinc-600" />
                  </div>
                  <div>
                    <p className="font-bold text-sm">Order #{order.id}</p>
                    <p className="text-xs text-zinc-500">{order.customer_name}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm">{formatCurrency(order.total_amount)}</p>
                  <span className={cn(
                    "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase",
                    order.status === 'delivered' ? "bg-emerald-100 text-emerald-700" : "bg-zinc-200 text-zinc-700"
                  )}>
                    {order.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Admin Specific Sub-Pages ---

const SupervisorManagement = () => {
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => { fetchSups(); }, []);
  const fetchSups = async () => {
    const res = await fetch('/api/admin/supervisors');
    setSupervisors(await res.json());
  };

  const addSupervisor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/supervisors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    if (res.ok) {
      setName(''); setEmail(''); setPassword('');
      fetchSups();
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">Supervisor Management</h1>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <div className="bg-white p-6 rounded-2xl border border-zinc-100 shadow-sm">
            <h3 className="font-bold mb-4">Add New Supervisor</h3>
            <form onSubmit={addSupervisor} className="space-y-4">
              <input 
                placeholder="Full Name" 
                className="w-full p-3 rounded-xl border border-zinc-200 outline-none focus:ring-2 focus:ring-black"
                value={name} onChange={e => setName(e.target.value)} required
              />
              <input 
                placeholder="Email" type="email"
                className="w-full p-3 rounded-xl border border-zinc-200 outline-none focus:ring-2 focus:ring-black"
                value={email} onChange={e => setEmail(e.target.value)} required
              />
              <input 
                placeholder="Password" type="password"
                className="w-full p-3 rounded-xl border border-zinc-200 outline-none focus:ring-2 focus:ring-black"
                value={password} onChange={e => setPassword(e.target.value)} required
              />
              <button className="w-full bg-black text-white py-3 rounded-xl font-bold">Create Account</button>
            </form>
          </div>
        </div>
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-zinc-50 border-b border-zinc-100">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase">Name</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase">Email</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {supervisors.map(s => (
                  <tr key={s.id}>
                    <td className="px-6 py-4 font-medium">{s.name}</td>
                    <td className="px-6 py-4 text-zinc-500">{s.email}</td>
                    <td className="px-6 py-4"><span className="px-2 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded-full uppercase">Active</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

const FinanceTracker = () => {
  const [finances, setFinances] = useState<FinanceRecord[]>([]);
  useEffect(() => {
    fetch('/api/finances').then(r => r.json()).then(setFinances);
  }, []);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">Financial Ledger</h1>
      <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-zinc-50 border-b border-zinc-100">
            <tr>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase">Date</th>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase">Category</th>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase">Type</th>
              <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {finances.map(f => (
              <tr key={f.id}>
                <td className="px-6 py-4 text-sm">{formatDate(f.date)}</td>
                <td className="px-6 py-4 font-medium">{f.category}</td>
                <td className="px-6 py-4">
                  <span className={cn(
                    "px-2 py-1 text-[10px] font-bold rounded-full uppercase",
                    f.type === 'income' ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                  )}>{f.type}</span>
                </td>
                <td className={cn("px-6 py-4 font-bold", f.type === 'income' ? "text-emerald-600" : "text-rose-600")}>
                  {f.type === 'income' ? '+' : '-'}{formatCurrency(f.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const DeliveryTracker = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  useEffect(() => {
    fetch('/api/orders?role=admin').then(r => r.json()).then(setOrders);
  }, []);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">Global Delivery Monitor</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {orders.map(order => (
          <div key={order.id} className="bg-white p-6 rounded-2xl border border-zinc-100 shadow-sm">
            <div className="flex justify-between items-start mb-4">
              <div className="bg-zinc-100 p-2 rounded-lg"><Truck size={20} /></div>
              <span className={cn(
                "text-[10px] font-bold px-2 py-1 rounded-full uppercase",
                order.status === 'delivered' ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
              )}>{order.status}</span>
            </div>
            <h3 className="font-bold mb-1">Order #{order.id}</h3>
            <p className="text-xs text-zinc-400 mb-4">{order.customer_name} • {formatDate(order.created_at)}</p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-zinc-500">Supervisor:</span> <span className="font-medium">{order.supervisor_name || 'Unassigned'}</span></div>
              <div className="flex justify-between"><span className="text-zinc-500">Destination:</span> <span className="font-medium truncate max-w-[150px]">{order.delivery_address}</span></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- Supervisor Dashboard ---
const SupervisorDashboard = ({ user }: { user: User }) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    const res = await fetch(`/api/orders?role=supervisor&userId=${user.id}`);
    setOrders(await res.json());
  };

  const updateStatus = async (orderId: number, status: string) => {
    await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, supervisor_id: user.id }),
    });
    fetchOrders();
    if (selectedOrder?.id === orderId) {
      setSelectedOrder({ ...selectedOrder, status: status as any });
    }
  };

  const viewOrderDetails = async (order: Order) => {
    setSelectedOrder(order);
    const res = await fetch(`/api/orders/${order.id}/items`);
    setOrderItems(await res.json());
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Order Processing</h1>
        <p className="text-zinc-500">Manage and update customer deliveries</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm overflow-hidden">
            <div className="p-4 border-bottom border-zinc-100 bg-zinc-50 flex justify-between items-center">
              <h3 className="font-bold">Active Queue</h3>
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">{orders.length} Orders</span>
            </div>
            <div className="divide-y divide-zinc-100">
              {orders.map(order => (
                <div 
                  key={order.id} 
                  onClick={() => viewOrderDetails(order)}
                  className={cn(
                    "p-4 flex items-center justify-between cursor-pointer transition-colors",
                    selectedOrder?.id === order.id ? "bg-zinc-50" : "hover:bg-zinc-50/50"
                  )}
                >
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      order.status === 'pending' ? "bg-amber-400" : 
                      order.status === 'processing' ? "bg-blue-400" : "bg-emerald-400"
                    )} />
                    <div>
                      <p className="font-bold">Order #{order.id}</p>
                      <p className="text-xs text-zinc-500">{order.customer_name} • {formatDate(order.created_at)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-medium text-zinc-600">{formatCurrency(order.total_amount)}</span>
                    <button className="p-2 hover:bg-zinc-200 rounded-lg transition-colors">
                      <Search size={16} className="text-zinc-400" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {selectedOrder ? (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white p-6 rounded-2xl border border-zinc-100 shadow-lg sticky top-8"
            >
              <h3 className="text-lg font-bold mb-4">Order Details</h3>
              <div className="space-y-4 mb-6">
                <div>
                  <p className="text-xs text-zinc-400 uppercase font-bold tracking-wider mb-1">Customer</p>
                  <p className="font-medium">{selectedOrder.customer_name}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-400 uppercase font-bold tracking-wider mb-1">Address</p>
                  <p className="text-sm text-zinc-600">{selectedOrder.delivery_address}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-400 uppercase font-bold tracking-wider mb-1">Items</p>
                  <div className="space-y-2 mt-2">
                    {orderItems.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-sm">
                        <span>{item.item_name} x{item.quantity}</span>
                        <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-zinc-100">
                <p className="text-xs text-zinc-400 uppercase font-bold tracking-wider mb-3">Update Status</p>
                <div className="grid grid-cols-2 gap-2">
                  {['processing', 'shipped', 'delivered', 'cancelled'].map(status => (
                    <button
                      key={status}
                      onClick={() => updateStatus(selectedOrder.id, status)}
                      className={cn(
                        "px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all",
                        selectedOrder.status === status 
                          ? "bg-black text-white shadow-md" 
                          : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                      )}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="bg-zinc-100 border-2 border-dashed border-zinc-200 rounded-2xl p-12 text-center">
              <ClipboardList size={48} className="mx-auto text-zinc-300 mb-4" />
              <p className="text-zinc-500 font-medium">Select an order to view details and process</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- Customer Dashboard ---
const CustomerDashboard = ({ user }: { user: User }) => {
  const [items, setItems] = useState<Item[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [cart, setCart] = useState<{item: Item, quantity: number}[]>([]);
  const [address, setAddress] = useState('');
  const [view, setView] = useState<'shop' | 'orders'>('shop');

  useEffect(() => {
    fetchItems();
    fetchOrders();
  }, []);

  const fetchItems = async () => {
    const res = await fetch('/api/items');
    setItems(await res.json());
  };

  const fetchOrders = async () => {
    const res = await fetch(`/api/orders?role=customer&userId=${user.id}`);
    setOrders(await res.json());
  };

  const addToCart = (item: Item) => {
    setCart(prev => {
      const existing = prev.find(i => i.item.id === item.id);
      if (existing) {
        return prev.map(i => i.item.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { item, quantity: 1 }];
    });
  };

  const placeOrder = async () => {
    if (!address) return alert('Please enter delivery address');
    const total = cart.reduce((acc, curr) => acc + (curr.item.price * curr.quantity), 0);
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_id: user.id,
        items: cart.map(c => ({ name: c.item.name, quantity: c.quantity, price: c.item.price })),
        total_amount: total,
        delivery_address: address
      }),
    });
    if (res.ok) {
      setCart([]);
      setAddress('');
      fetchOrders();
      setView('orders');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Customer Portal</h1>
          <p className="text-zinc-500">Browse items and track your orders</p>
        </div>
        <div className="flex bg-zinc-100 p-1 rounded-xl">
          <button 
            onClick={() => setView('shop')}
            className={cn("px-4 py-2 rounded-lg text-sm font-bold transition-all", view === 'shop' ? "bg-white shadow-sm" : "text-zinc-500")}
          >
            Shop
          </button>
          <button 
            onClick={() => setView('orders')}
            className={cn("px-4 py-2 rounded-lg text-sm font-bold transition-all", view === 'orders' ? "bg-white shadow-sm" : "text-zinc-500")}
          >
            My Orders
          </button>
        </div>
      </div>

      {view === 'shop' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
            {items.map(item => (
              <div key={item.id} className="bg-white rounded-2xl border border-zinc-100 shadow-sm overflow-hidden group">
                <div className="h-48 overflow-hidden">
                  <img 
                    src={item.image_url} 
                    alt={item.name} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="p-6">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-lg">{item.name}</h3>
                    <span className="font-bold text-black">{formatCurrency(item.price)}</span>
                  </div>
                  <p className="text-zinc-500 text-sm mb-6 line-clamp-2">{item.description}</p>
                  <button 
                    onClick={() => addToCart(item)}
                    className="w-full flex items-center justify-center gap-2 bg-zinc-100 text-black py-3 rounded-xl font-bold hover:bg-black hover:text-white transition-all"
                  >
                    <Plus size={18} />
                    Add to Cart
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-zinc-100 shadow-lg sticky top-8">
              <div className="flex items-center gap-2 mb-6">
                <ShoppingCart size={20} />
                <h3 className="text-lg font-bold">Your Cart</h3>
              </div>
              
              {cart.length === 0 ? (
                <p className="text-zinc-400 text-center py-8">Cart is empty</p>
              ) : (
                <>
                  <div className="space-y-4 mb-6 max-h-[300px] overflow-y-auto pr-2">
                    {cart.map((c, idx) => (
                      <div key={idx} className="flex justify-between items-center">
                        <div>
                          <p className="font-bold text-sm">{c.item.name}</p>
                          <p className="text-xs text-zinc-500">Qty: {c.quantity}</p>
                        </div>
                        <span className="font-medium text-sm">{formatCurrency(c.item.price * c.quantity)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-6 border-t border-zinc-100 space-y-4">
                    <div className="flex justify-between font-bold text-lg">
                      <span>Total</span>
                      <span>{formatCurrency(cart.reduce((acc, curr) => acc + (curr.item.price * curr.quantity), 0))}</span>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Delivery Address</label>
                      <textarea 
                        className="w-full p-3 rounded-xl border border-zinc-200 text-sm outline-none focus:ring-2 focus:ring-black"
                        rows={3}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Enter full address..."
                      />
                    </div>
                    <button 
                      onClick={placeOrder}
                      className="w-full bg-black text-white py-4 rounded-xl font-bold hover:bg-zinc-800 transition-colors"
                    >
                      Place Order
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-zinc-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-100">
                  <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Order ID</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Total</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {orders.map(order => (
                  <tr key={order.id} className="hover:bg-zinc-50/50 transition-colors">
                    <td className="px-6 py-4 font-bold text-sm">#{order.id}</td>
                    <td className="px-6 py-4 text-sm text-zinc-600">{formatDate(order.created_at)}</td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider",
                        order.status === 'delivered' ? "bg-emerald-100 text-emerald-700" : 
                        order.status === 'pending' ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"
                      )}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-bold text-sm">{formatCurrency(order.total_amount)}</td>
                    <td className="px-6 py-4 text-sm text-zinc-500 max-w-xs truncate">{order.delivery_address}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// --- Main Layout ---
const DashboardLayout = ({ user, onLogout }: { user: User, onLogout: () => void }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const navigate = useNavigate();

  const handleLogout = () => {
    onLogout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex">
      {/* Sidebar */}
      <aside className={cn(
        "fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-zinc-100 transition-transform duration-300 transform",
        sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        <div className="h-full flex flex-col p-6">
          <div className="flex items-center gap-3 mb-10 px-2">
            <div className="bg-black p-2 rounded-lg">
              <Truck className="text-white" size={20} />
            </div>
            <span className="text-xl font-bold tracking-tighter">LogiFlow</span>
          </div>

          <nav className="flex-1 space-y-2">
            {user.role === 'admin' && (
              <>
                <SidebarItem icon={LayoutDashboard} label="Dashboard" to="/" active={window.location.pathname === '/'} />
                <SidebarItem icon={Users} label="Supervisors" to="/supervisors" active={window.location.pathname === '/supervisors'} />
                <SidebarItem icon={DollarSign} label="Finances" to="/finances" active={window.location.pathname === '/finances'} />
                <SidebarItem icon={Truck} label="Deliveries" to="/deliveries" active={window.location.pathname === '/deliveries'} />
              </>
            )}
            {user.role === 'supervisor' && (
              <>
                <SidebarItem icon={ClipboardList} label="Order Queue" to="/" active={window.location.pathname === '/'} />
                <SidebarItem icon={Truck} label="My Shipments" to="/shipments" active={window.location.pathname === '/shipments'} />
              </>
            )}
            {user.role === 'customer' && (
              <>
                <SidebarItem icon={ShoppingCart} label="Shop" to="/" active={window.location.pathname === '/'} />
                <SidebarItem icon={Package} label="My Orders" to="/orders" active={window.location.pathname === '/orders'} />
              </>
            )}
          </nav>

          <div className="pt-6 border-t border-zinc-100">
            <div className="flex items-center gap-3 px-2 mb-6">
              <div className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center font-bold text-zinc-600">
                {user.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{user.name}</p>
                <p className="text-xs text-zinc-400 truncate uppercase tracking-widest">{user.role}</p>
              </div>
            </div>
            <button 
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors font-medium"
            >
              <LogOut size={20} />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 overflow-y-auto">
        <header className="h-16 bg-white border-b border-zinc-100 flex items-center justify-between px-8 lg:hidden">
          <div className="flex items-center gap-3">
            <Truck size={24} />
            <span className="font-bold">LogiFlow</span>
          </div>
          <button onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </header>
        <div className="p-8 max-w-7xl mx-auto">
          <Routes>
            {user.role === 'admin' && (
              <>
                <Route path="/" element={<AdminDashboard user={user} />} />
                <Route path="/supervisors" element={<SupervisorManagement />} />
                <Route path="/finances" element={<FinanceTracker />} />
                <Route path="/deliveries" element={<DeliveryTracker />} />
              </>
            )}
            {user.role === 'supervisor' && (
              <>
                <Route path="/" element={<SupervisorDashboard user={user} />} />
                <Route path="/shipments" element={<SupervisorDashboard user={user} />} />
              </>
            )}
            {user.role === 'customer' && (
              <>
                <Route path="/" element={<CustomerDashboard user={user} />} />
                <Route path="/orders" element={<CustomerDashboard user={user} />} />
              </>
            )}
            {/* Add other routes as needed */}
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </div>
      </main>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('logiflow_user');
    return saved ? JSON.parse(saved) : null;
  });

  const handleLogin = (user: User) => {
    setUser(user);
    localStorage.setItem('logiflow_user', JSON.stringify(user));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('logiflow_user');
  };

  return (
    <Router>
      <Routes>
        <Route 
          path="/login" 
          element={user ? <Navigate to="/" /> : <LoginPage onLogin={handleLogin} />} 
        />
        <Route 
          path="/*" 
          element={user ? <DashboardLayout user={user} onLogout={handleLogout} /> : <Navigate to="/login" />} 
        />
      </Routes>
    </Router>
  );
}
