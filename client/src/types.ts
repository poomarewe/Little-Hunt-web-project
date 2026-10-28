export interface Member {
  id: string;
  email: string;
  name: string;
  role: 'member' | 'admin';
  status: 'active' | 'suspended';
  photoUrl: string | null;
}
export interface Lookup {
  id: string;
  name: string;
}
export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  price: string;
  brandId: string;
  typeId: string;
  brandName: string;
  typeName: string;
  imageUrl: string | null;
}
export interface ProductList {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
}
export interface CartItem {
  productId: string;
  quantity: number;
  name: string;
  price: string;
  subtotal: string;
  imageUrl: string | null;
}
export interface Cart {
  id: string | null;
  memberId?: string;
  status: string;
  items: CartItem[];
  quantity: number;
  total: string;
  confirmedAt?: string;
}
export interface Order {
  id: string;
  confirmedAt: string;
  quantity: number;
  total: string;
}
export interface AdminDashboardData {
  days: number;
  timeZone: string;
  revenue: string;
  orderCount: number;
  itemsSold: number;
  averageOrder: string;
  allTimeRevenue: string;
  productCount: number;
  memberCount: number;
  daily: { date: string; revenue: string; orders: number }[];
  recentOrders: (Order & { memberName: string })[];
  topProducts: { id: string; name: string; quantity: number; revenue: string }[];
}
