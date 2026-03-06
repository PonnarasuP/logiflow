export interface User {
  id: number;
  email: string;
  role: 'admin' | 'supervisor' | 'customer';
  name: string;
}

export interface Item {
  id: number;
  name: string;
  price: number;
  description: string;
  image_url: string;
}

export interface Order {
  id: number;
  customer_id: number;
  supervisor_id?: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  total_amount: number;
  delivery_address: string;
  created_at: string;
  customer_name?: string;
  supervisor_name?: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  item_name: string;
  quantity: number;
  price: number;
}

export interface FinanceRecord {
  id: number;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  date: string;
}
