export interface Branch {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  manager_name: string | null;
  external_access_enabled: boolean;
  external_access_password: string | null;
  access_code: string;
  created_at: string;
  updated_at: string;
}

export interface StoreRecord {
  id: string;
  name: string;
  branch_id: string | null;
  assigned_manager_access_id?: string | null;
  created_by_manager_access_id?: string | null;
  created_at: string;
}

export interface OrderRecord {
  store_id: string;
  total_amount: number | string | null;
  created_at: string;
}

export interface BranchPerformance {
  branchId: string;
  totalRevenue: number;
  totalStores: number;
  recentStoreOpenings: number;
}

export interface BranchManagerAccess {
  id: string;
  branch_id: string | null;
  name: string;
  access_code: string;
  access_password: string;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}