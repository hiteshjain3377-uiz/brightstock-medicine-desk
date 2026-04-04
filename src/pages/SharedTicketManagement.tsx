import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import menufyLogo from "@/assets/menufy-logo.png";
import { Ticket, MessageSquare, Clock, Store, Send, Shield, AlertCircle, CheckCircle, Loader2, Building2, BarChart3, LayoutDashboard, Users, MessagesSquare, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import SharedStoresPanel from "@/components/superadmin/SharedStoresPanel";
import BranchManagementPanel from "@/components/superadmin/BranchManagementPanel";
import BranchExternalDashboard from "@/components/superadmin/BranchExternalDashboard";
import ManagerExternalDashboard from "@/components/superadmin/ManagerExternalDashboard";
import DirectorTicketsTab from "@/components/superadmin/DirectorTicketsTab";
import DirectorQueriesTab from "@/components/superadmin/DirectorQueriesTab";
import type { Branch as BranchRecord } from "@/components/superadmin/branch/types";
import { BranchManagerAccessPanel } from "@/components/superadmin/branch/BranchManagerAccessPanel";
import ManagerExecutivePanel from "@/components/superadmin/ManagerExecutivePanel";
import ScopedLeadsTab from "@/components/superadmin/ScopedLeadsTab";
import ManagerComparisonTab from "@/components/superadmin/branch/ManagerComparisonTab";
import ExecutiveComparisonTab from "@/components/superadmin/branch/ExecutiveComparisonTab";
import { syncTicketById } from "@/lib/superadmin-sync";
import { formatSoftwareLabel } from "@/lib/software-label";
import { SoftwareBadge } from "@/components/superadmin/SoftwareBadge";
import { SoftwareFilter } from "@/components/superadmin/SoftwareFilter";

interface SupportTicket {
  id: string;
  store_id: string;
  store_name: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
  branch_id?: string | null;
  assigned_manager_access_id?: string | null;
  assigned_executive_id?: string | null;
  last_replied_by_manager_access_id?: string | null;
  resolved_by_manager_access_id?: string | null;
  product_slug?: string | null;
  source?: "local" | "synced";
}

interface TicketReply {
  id: string;
  ticket_id: string;
  message: string;
  is_admin_reply: boolean;
  created_at: string;
  manager_access_id?: string | null;
}

type Branch = BranchRecord;

interface BranchStore {
  id: string;
  name: string;
  created_at: string;
  status: string;
  created_by_manager_access_id?: string | null;
  assigned_manager_access_id?: string | null;
  created_by_executive_id?: string | null;
}

interface BranchOrder {
  id: string;
  store_id: string;
  total_amount: number | null;
  created_at: string;
  status: string | null;
}

interface BranchSubscription {
  id: string;
  store_id: string;
  amount: number;
  payment_status: string;
  created_at: string;
  plan_type: string;
}

interface BranchQuery {
  id: string;
  branch_id?: string | null;
  assigned_manager_access_id?: string | null;
  assigned_executive_id?: string | null;
  lifecycle_state: string;
  lead_stage: string;
  created_at: string;
  first_contacted_at: string | null;
  product_slug?: string | null;
}

interface ManagerAccess {
  id: string;
  name: string;
  branch_id?: string | null;
}

interface ExecutiveAccess {
  id: string;
  name: string;
  branch_id: string | null;
  parent_manager_access_id: string | null;
}

interface BranchManagerPerformance {
  id: string;
  name: string;
  newStoresAdded: number;
  assignedTickets: number;
  assignedLeads: number;
  repliedTickets: number;
  resolvedTickets: number;
}


const SharedTicketManagement = () => {
  const navigate = useNavigate();
  const { branchSlug } = useParams();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const isBranchMode = Boolean(branchSlug);
  const managerIdParam = searchParams.get("manager");
  const executiveCodeParam = searchParams.get("code")?.trim().toUpperCase() ?? "";
  const isExecutiveMode = Boolean(executiveCodeParam);
  const isDirectorMode = !branchSlug && !managerIdParam && !isExecutiveMode;
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [accessCode, setAccessCode] = useState("");
  const [password, setPassword] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replies, setReplies] = useState<TicketReply[]>([]);
  const [newReply, setNewReply] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [softwareFilter, setSoftwareFilter] = useState("all");
  const [linkEnabled, setLinkEnabled] = useState(false);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [branch, setBranch] = useState<Branch | null>(null);
  const [managerAccess, setManagerAccess] = useState<ManagerAccess | null>(null);
  const [executiveAccess, setExecutiveAccess] = useState<ExecutiveAccess | null>(null);
  const [managerLinkTarget, setManagerLinkTarget] = useState<ManagerAccess | null>(null);
  const [executiveLinkTarget, setExecutiveLinkTarget] = useState<ExecutiveAccess | null>(null);
  const [branchStores, setBranchStores] = useState<BranchStore[]>([]);
  const [branchOrders, setBranchOrders] = useState<BranchOrder[]>([]);
  const [branchSubscriptions, setBranchSubscriptions] = useState<BranchSubscription[]>([]);
  const [branchQueries, setBranchQueries] = useState<BranchQuery[]>([]);
  const [branchManagers, setBranchManagers] = useState<ManagerAccess[]>([]);
  const [managerExecIds, setManagerExecIds] = useState<string[]>([]);

  useEffect(() => {
    void checkLinkEnabled();
  }, [branchSlug, managerIdParam, executiveCodeParam]);

  useEffect(() => {
    if (!isAuthenticated) return;

    const sharedChannel = supabase
      .channel(`shared-management-${branch?.id ?? managerAccess?.branch_id ?? executiveAccess?.branch_id ?? 'global'}-${managerAccess?.id ?? executiveAccess?.id ?? 'branch'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, () => {
        void refreshScopedData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contact_queries' }, () => {
        void refreshScopedData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'manager_external_accesses' }, () => {
        void refreshScopedData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'synced_tickets' }, () => {
        void refreshScopedData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'synced_leads' }, () => {
        void refreshScopedData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stores' }, () => {
        void refreshScopedData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(sharedChannel);
    };
  }, [isAuthenticated, branch?.id, managerAccess?.id, managerAccess?.branch_id, executiveAccess?.id, executiveAccess?.branch_id]);

  const checkLinkEnabled = async () => {
    setIsLoading(true);
    setManagerLinkTarget(null);
    setExecutiveLinkTarget(null);

    if (isExecutiveMode) {
      const { data: executiveData, error: executiveError } = await supabase
        .from("branch_executives" as any)
        .select("id, name, branch_id, parent_manager_access_id, access_code")
        .eq("access_code", executiveCodeParam)
        .eq("is_enabled", true)
        .maybeSingle();

      const resolvedExecutive = ((executiveData as unknown) as ExecutiveAccess | null) ?? null;
      if (executiveError || !resolvedExecutive?.branch_id) {
        setBranch(null);
        setLinkEnabled(false);
        setIsLoading(false);
        return;
      }

      const { data: branchData, error: branchError } = await supabase
        .from("branches" as any)
        .select("id, name, slug, external_access_enabled, external_access_password, access_code")
        .eq("id", resolvedExecutive.branch_id)
        .maybeSingle();

      if (branchError || !branchData || !(branchData as unknown as Branch).external_access_enabled) {
        setBranch(null);
        setLinkEnabled(false);
        setIsLoading(false);
        return;
      }

      setBranch((branchData as unknown) as Branch);
      setExecutiveLinkTarget(resolvedExecutive);
      setLinkEnabled(true);
      setIsLoading(false);
      return;
    }

    if (branchSlug) {
      const { data, error } = await supabase
        .from("branches" as any)
        .select("id, name, slug, external_access_enabled, external_access_password, access_code")
        .eq("slug", branchSlug)
        .maybeSingle();

      if (error || !data || !(data as unknown as Branch).external_access_enabled) {
        setBranch(null);
        setLinkEnabled(false);
        setIsLoading(false);
        return;
      }

      const resolvedBranch = data as unknown as Branch;
      setBranch(resolvedBranch);

      if (managerIdParam) {
        const { data: managerData } = await supabase
          .from("manager_external_accesses" as any)
          .select("id, name, branch_id, access_code")
          .eq("id", managerIdParam)
          .eq("branch_id", resolvedBranch.id)
          .eq("is_enabled", true)
          .maybeSingle();

        setManagerLinkTarget(((managerData as unknown) as ManagerAccess | null) ?? null);
      }

      setLinkEnabled(true);
      setIsLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("super_admin_settings")
      .select("ticket_link_enabled")
      .single();

    if (error || !data?.ticket_link_enabled) {
      setLinkEnabled(false);
      setIsLoading(false);
      return;
    }

    setBranch(null);
    setLinkEnabled(true);
    setIsLoading(false);
  };

  const verifyPassword = async () => {
    const trimmedAccessCode = accessCode.trim().toUpperCase();
    const trimmedPassword = password.trim();

    if (!trimmedAccessCode) {
      toast({ title: "Please enter the access code", variant: "destructive" });
      return;
    }

    setIsVerifying(true);

    if (isExecutiveMode) {
      const { data: executiveRecord, error: executiveError } = await supabase
        .from("branch_executives" as any)
        .select("id, name, branch_id, parent_manager_access_id, access_code, access_password")
        .eq("access_code", executiveCodeParam)
        .eq("is_enabled", true)
        .maybeSingle();

      const matchedExecutive = ((executiveRecord as unknown) as (ExecutiveAccess & { access_code: string; access_password: string }) | null) ?? null;

      if (executiveError || !matchedExecutive?.branch_id) {
        toast({ title: "Executive not found", variant: "destructive" });
        setIsVerifying(false);
        return;
      }

      const { data: branchRecord, error: branchError } = await supabase
        .from("branches" as any)
        .select("id, name, slug, external_access_password, external_access_enabled, access_code")
        .eq("id", matchedExecutive.branch_id)
        .maybeSingle();

      const branchData = branchRecord as unknown as (Branch & { external_access_password: string | null; access_code: string }) | null;
      if (branchError || !branchData || !branchData.external_access_enabled) {
        toast({ title: "Executive portal is disabled", variant: "destructive" });
        setIsVerifying(false);
        return;
      }

      if (matchedExecutive.access_code !== trimmedAccessCode) {
        toast({ title: "Incorrect access code", variant: "destructive" });
        setIsVerifying(false);
        return;
      }

      const expectedExecutivePassword = matchedExecutive.access_password?.trim() || matchedExecutive.access_code;
      if (trimmedPassword !== expectedExecutivePassword) {
        toast({ title: "Incorrect password", variant: "destructive" });
        setIsVerifying(false);
        return;
      }

      setExecutiveAccess(matchedExecutive);
      setManagerAccess(null);
      setBranch(branchData);
      setIsAuthenticated(true);
      await Promise.all([
        fetchTickets(branchData.id, matchedExecutive.parent_manager_access_id, matchedExecutive.id),
        fetchManagerInsights(branchData.id, matchedExecutive.parent_manager_access_id, matchedExecutive.id),
      ]);
      toast({ title: "Access granted!" });
      setIsVerifying(false);
      return;
    }

    if (branchSlug) {
      const { data, error } = await supabase
        .from("branches" as any)
        .select("id, name, slug, external_access_password, external_access_enabled, access_code")
        .eq("slug", branchSlug)
        .maybeSingle();

      const branchData = data as unknown as (Branch & { external_access_password: string | null; access_code: string }) | null;

      if (error || !branchData) {
        toast({ title: "Branch not found", variant: "destructive" });
        setIsVerifying(false);
        return;
      }

      if (!branchData.external_access_enabled) {
        toast({ title: "Branch external access is disabled", variant: "destructive" });
        setIsVerifying(false);
        return;
      }

      if (managerIdParam) {
        const { data: managerRecord, error: managerError } = await supabase
          .from("manager_external_accesses" as any)
          .select("id, name, branch_id, access_code, access_password")
          .eq("id", managerIdParam)
          .eq("branch_id", branchData.id)
          .eq("is_enabled", true)
          .maybeSingle();

        const matchedManager = ((managerRecord as unknown) as (ManagerAccess & { access_code: string; access_password: string }) | null) ?? null;

        if (managerError || !matchedManager) {
          toast({ title: "Manager not found", variant: "destructive" });
          setIsVerifying(false);
          return;
        }

        if (matchedManager.access_code !== trimmedAccessCode) {
          toast({ title: "Incorrect access code", variant: "destructive" });
          setIsVerifying(false);
          return;
        }

        const expectedManagerPassword = matchedManager.access_password?.trim() || matchedManager.access_code;
        if (trimmedPassword !== expectedManagerPassword) {
          toast({ title: "Incorrect password", variant: "destructive" });
          setIsVerifying(false);
          return;
        }

        setExecutiveAccess(null);
        setManagerAccess(matchedManager);
        setBranch(branchData);
        setIsAuthenticated(true);
        await Promise.all([fetchTickets(branchData.id, matchedManager.id, null), fetchManagerInsights(branchData.id, matchedManager.id, null)]);
        toast({ title: "Access granted!" });
        setIsVerifying(false);
        return;
      }

      // Branch-level login
      if (branchData.access_code !== trimmedAccessCode) {
        toast({ title: "Incorrect access code", variant: "destructive" });
        setIsVerifying(false);
        return;
      }

      const branchExpectedPassword = branchData.external_access_password?.trim() || branchData.access_code;
      if (trimmedPassword !== branchExpectedPassword) {
        toast({ title: "Incorrect password", variant: "destructive" });
        setIsVerifying(false);
        return;
      }

      setExecutiveAccess(null);
      setManagerAccess(null);
      setBranch(branchData);
      setIsAuthenticated(true);
      await Promise.all([fetchTickets(branchData.id), fetchBranchInsights(branchData.id)]);
      toast({ title: "Access granted!" });
      setIsVerifying(false);
      return;
    }

    const { data, error } = await supabase
      .from("super_admin_settings")
      .select("ticket_link_enabled, ticket_link_password, access_code")
      .single();

    if (error || !data?.ticket_link_enabled) {
      toast({ title: "Director dashboard is disabled", variant: "destructive" });
      setIsVerifying(false);
      return;
    }

    if ((data.access_code ?? "") !== trimmedAccessCode) {
      toast({ title: "Incorrect access code", variant: "destructive" });
      setIsVerifying(false);
      return;
    }

    const expectedDirectorPassword = (data.ticket_link_password ?? "").trim() || (data.access_code ?? "");

    if (trimmedPassword === expectedDirectorPassword) {
      setExecutiveAccess(null);
      setManagerAccess(null);
      setBranch(null);
      setIsAuthenticated(true);
      await Promise.all([fetchTickets(), fetchManagerInsights(null)]);
      toast({ title: "Access granted!" });
    } else {
      toast({ title: "Incorrect password", variant: "destructive" });
    }

    setIsVerifying(false);
  };

  const fetchTickets = async (branchId?: string, managerId?: string | null, executiveId?: string | null) => {
    let query = supabase.from("support_tickets").select("*").order("created_at", { ascending: false });
    let syncedQuery = supabase
      .from("synced_tickets" as never)
      .select("id, external_store_id, store_name, subject, description, status, priority, created_at, updated_at, branch_id, assigned_manager_access_id, assigned_executive_id, product_slug, synced_at")
      .order("created_at", { ascending: false });

    const targetBranchId = branchId ?? branch?.id ?? managerAccess?.branch_id ?? executiveAccess?.branch_id;
    if (targetBranchId) {
      query = query.eq("branch_id", targetBranchId);
      syncedQuery = syncedQuery.eq("branch_id", targetBranchId);
    }

    const scopedExecutiveId = executiveId ?? executiveAccess?.id ?? null;
    const scopedManagerId = managerId ?? managerAccess?.id ?? null;

    if (scopedExecutiveId) {
      query = query.eq("assigned_executive_id", scopedExecutiveId);
      syncedQuery = syncedQuery.eq("assigned_executive_id", scopedExecutiveId);
    } else if (scopedManagerId) {
      query = query.eq("assigned_manager_access_id", scopedManagerId);
      syncedQuery = syncedQuery.eq("assigned_manager_access_id", scopedManagerId);
    }

    const [{ data, error }, { data: syncedData, error: syncedError }] = await Promise.all([query, syncedQuery]);

    if (!error && !syncedError) {
      const localTickets = (((data as SupportTicket[] | null) ?? []).map((ticket) => ({ ...ticket, source: "local" as const })));
      const localIds = new Set(localTickets.map((ticket) => ticket.id));
      const mergedSyncedTickets = ((((syncedData as unknown) as any[] | null) ?? [])
        .filter((ticket) => !localIds.has(ticket.id))
        .map(
          (ticket): SupportTicket => ({
            id: ticket.id,
            store_id: ticket.external_store_id ?? "",
            store_name: ticket.store_name ?? "Unknown",
            subject: ticket.subject ?? "",
            description: ticket.description ?? "",
            status: ticket.status ?? "open",
            priority: ticket.priority ?? "medium",
            created_at: ticket.created_at ?? ticket.synced_at ?? new Date().toISOString(),
            updated_at: ticket.updated_at ?? ticket.synced_at ?? ticket.created_at ?? new Date().toISOString(),
            branch_id: ticket.branch_id ?? null,
            assigned_manager_access_id: ticket.assigned_manager_access_id ?? null,
            assigned_executive_id: ticket.assigned_executive_id ?? null,
            last_replied_by_manager_access_id: null,
            resolved_by_manager_access_id: null,
            product_slug: ticket.product_slug ?? null,
            source: "synced",
          }),
        ));

      const nextTickets = [...localTickets, ...mergedSyncedTickets].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      setTickets(nextTickets);

      if (selectedTicket) {
        const refreshedSelectedTicket = nextTickets.find((ticket) => ticket.id === selectedTicket.id) ?? null;
        setSelectedTicket(refreshedSelectedTicket);
      }
    }
  };

  const fetchBranchInsights = async (branchId: string) => {
    const [{ data: storesData }, { data: managersData }] = await Promise.all([
      supabase
        .from("stores")
        .select("id, name, created_at, status, created_by_manager_access_id, assigned_manager_access_id, created_by_executive_id")
        .eq("branch_id", branchId)
        .order("created_at", { ascending: false }),
      supabase
        .from("manager_external_accesses" as any)
        .select("id, name, branch_id")
        .eq("branch_id", branchId)
        .eq("is_enabled", true)
        .order("created_at", { ascending: true }),
    ]);

    const scopedStores = (storesData as BranchStore[] | null) ?? [];
    setBranchStores(scopedStores);
    setBranchManagers(((managersData as unknown) as ManagerAccess[] | null) ?? []);

    const storeIds = scopedStores.map((store) => store.id);
    const [{ data: scopedOrders }, { data: scopedSubscriptions }, { data: scopedQueries }, { data: syncedQueries }] = await Promise.all([
      storeIds.length > 0
        ? supabase.from("orders").select("id, store_id, total_amount, created_at, status").in("store_id", storeIds).order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      storeIds.length > 0
        ? supabase.from("store_subscriptions").select("id, store_id, amount, payment_status, created_at, plan_type").in("store_id", storeIds).order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      supabase
        .from("contact_queries")
        .select("id, branch_id, assigned_manager_access_id, assigned_executive_id, lifecycle_state, lead_stage, created_at, first_contacted_at")
        .eq("branch_id", branchId)
        .order("created_at", { ascending: false }),
      supabase
        .from("synced_leads" as never)
        .select("id, branch_id, assigned_manager_access_id, assigned_executive_id, lifecycle_state, lead_stage, created_at, product_slug")
        .eq("branch_id", branchId)
        .order("created_at", { ascending: false }),
    ]);

    setBranchOrders((scopedOrders as BranchOrder[] | null) ?? []);
    setBranchSubscriptions((scopedSubscriptions as BranchSubscription[] | null) ?? []);
    const localQueries = (scopedQueries as BranchQuery[] | null) ?? [];
    const localIds = new Set(localQueries.map((query) => query.id));
    const mergedSyncedQueries = ((((syncedQueries as unknown) as any[] | null) ?? [])
      .filter((query) => !localIds.has(query.id))
      .map(
        (query): BranchQuery => ({
          id: query.id,
          branch_id: query.branch_id ?? null,
          assigned_manager_access_id: query.assigned_manager_access_id ?? null,
          assigned_executive_id: query.assigned_executive_id ?? null,
          lifecycle_state: query.lifecycle_state ?? "active",
          lead_stage: query.lead_stage ?? "fresh",
          created_at: query.created_at,
          first_contacted_at: null,
          product_slug: query.product_slug ?? null,
        }),
      ));
    setBranchQueries([...localQueries, ...mergedSyncedQueries].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
  };

  const fetchManagerInsights = async (
    targetBranchId?: string | null,
    managerId?: string | null,
    executiveId?: string | null,
  ) => {
    if (targetBranchId) {
      const [{ data: branchData }, { data: managersData }] = await Promise.all([
        supabase
          .from("branches" as any)
          .select("id, name, slug, external_access_enabled, external_access_password, manager_name, description, created_at, updated_at")
          .eq("id", targetBranchId)
          .maybeSingle(),
        supabase
          .from("manager_external_accesses" as any)
          .select("id, name, branch_id")
          .eq("branch_id", targetBranchId)
          .eq("is_enabled", true)
          .order("created_at", { ascending: true }),
      ]);

      setBranch(((branchData as unknown) as Branch | null) ?? null);
      setBranchManagers(((managersData as unknown) as ManagerAccess[] | null) ?? []);
    } else {
      setBranch(null);
      setBranchManagers([]);
    }

    const scopedManagerId = managerId ?? managerAccess?.id ?? executiveAccess?.parent_manager_access_id ?? null;
    const scopedExecutiveId = executiveId ?? executiveAccess?.id ?? null;

    let storesQuery = supabase
      .from("stores")
      .select("id, name, created_at, status, created_by_manager_access_id, assigned_manager_access_id, created_by_executive_id")
      .order("created_at", { ascending: false });

    if (targetBranchId) {
      storesQuery = storesQuery.eq("branch_id", targetBranchId);
    }

    // Fetch all executives under this manager to determine created-by scope
    let fetchedExecIds: string[] = [];
    if (scopedManagerId) {
      const { data: execData } = await supabase
        .from("branch_executives" as any)
        .select("id")
        .eq("parent_manager_access_id", scopedManagerId);
      fetchedExecIds = ((execData as unknown as { id: string }[]) ?? []).map((e) => e.id);
      setManagerExecIds(fetchedExecIds);
    } else {
      setManagerExecIds([]);
    }

    // Fetch all branch stores and apply strict hierarchy ownership rules client-side.

    const { data: storesData } = await storesQuery;

    const scopedStores = (storesData as BranchStore[] | null) ?? [];
    setBranchStores(scopedStores);

    const storeIds = scopedStores.map((store) => store.id);
    let queriesQuery = supabase
      .from("contact_queries")
      .select("id, branch_id, assigned_manager_access_id, assigned_executive_id, lifecycle_state, lead_stage, created_at, first_contacted_at")
      .order("created_at", { ascending: false });

    let syncedQueriesQuery = supabase
      .from("synced_leads" as never)
      .select("id, branch_id, assigned_manager_access_id, assigned_executive_id, lifecycle_state, lead_stage, created_at, product_slug")
      .order("created_at", { ascending: false });

    if (targetBranchId) {
      queriesQuery = queriesQuery.eq("branch_id", targetBranchId);
      syncedQueriesQuery = syncedQueriesQuery.eq("branch_id", targetBranchId);
    }

    if (scopedExecutiveId) {
      queriesQuery = queriesQuery.eq("assigned_executive_id", scopedExecutiveId);
      syncedQueriesQuery = syncedQueriesQuery.eq("assigned_executive_id", scopedExecutiveId);
    } else if (scopedManagerId) {
      queriesQuery = queriesQuery.eq("assigned_manager_access_id", scopedManagerId);
      syncedQueriesQuery = syncedQueriesQuery.eq("assigned_manager_access_id", scopedManagerId);
    }

    const [{ data: scopedOrders }, { data: scopedSubscriptions }, { data: scopedQueries }, { data: syncedQueries }] = await Promise.all([
      storeIds.length > 0
        ? supabase.from("orders").select("id, store_id, total_amount, created_at, status").in("store_id", storeIds).order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      storeIds.length > 0
        ? supabase.from("store_subscriptions").select("id, store_id, amount, payment_status, created_at, plan_type").in("store_id", storeIds).order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      queriesQuery,
      syncedQueriesQuery,
    ]);

    setBranchOrders((scopedOrders as BranchOrder[] | null) ?? []);
    setBranchSubscriptions((scopedSubscriptions as BranchSubscription[] | null) ?? []);
    const localQueries = (scopedQueries as BranchQuery[] | null) ?? [];
    const localIds = new Set(localQueries.map((query) => query.id));
    const mergedSyncedQueries = ((((syncedQueries as unknown) as any[] | null) ?? [])
      .filter((query) => !localIds.has(query.id))
      .map(
        (query): BranchQuery => ({
          id: query.id,
          branch_id: query.branch_id ?? null,
          assigned_manager_access_id: query.assigned_manager_access_id ?? null,
          assigned_executive_id: query.assigned_executive_id ?? null,
          lifecycle_state: query.lifecycle_state ?? "active",
          lead_stage: query.lead_stage ?? "fresh",
          created_at: query.created_at,
          first_contacted_at: null,
          product_slug: query.product_slug ?? null,
        }),
      ));
    setBranchQueries([...localQueries, ...mergedSyncedQueries].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
  };

  const refreshScopedData = async () => {
    if (branch?.id && !managerAccess && !executiveAccess && isBranchMode) {
      await Promise.all([fetchTickets(branch.id), fetchBranchInsights(branch.id)]);
      return;
    }

    const scopedManagerId = managerAccess?.id ?? executiveAccess?.parent_manager_access_id ?? null;
    const scopedExecutiveId = executiveAccess?.id ?? null;
    const targetBranchId = managerAccess?.branch_id ?? executiveAccess?.branch_id ?? branch?.id ?? null;
    await Promise.all([
      fetchTickets(targetBranchId ?? undefined, scopedManagerId, scopedExecutiveId),
      fetchManagerInsights(targetBranchId, scopedManagerId, scopedExecutiveId),
    ]);
  };

  const fetchReplies = async (ticketId: string) => {
    const { data, error } = await supabase
      .from("ticket_replies")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true });

    if (!error) {
      setReplies((data as TicketReply[] | null) ?? []);
    }
  };

  const handleSelectTicket = (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    void fetchReplies(ticket.id);
  };

  const handleSendReply = async () => {
    if (!selectedTicket || !newReply.trim()) return;
    if (selectedTicket.source === "synced") {
      toast({ title: "Replies are disabled for synced tickets", description: "Reply from the source software for federated tickets.", variant: "destructive" });
      return;
    }

    setIsSending(true);
    const managerAccessId = managerAccess?.id ?? executiveAccess?.parent_manager_access_id ?? null;
    const { error } = await supabase.from("ticket_replies").insert({
      ticket_id: selectedTicket.id,
      message: newReply.trim(),
      is_admin_reply: true,
      manager_access_id: managerAccessId,
    } as any);

    if (!error && managerAccessId) {
      await supabase
        .from("support_tickets")
        .update({ last_replied_by_manager_access_id: managerAccessId, updated_at: new Date().toISOString() } as any)
        .eq("id", selectedTicket.id);

      void syncTicketById("head-admin", selectedTicket.id);
    }

    if (error) {
      toast({ title: "Failed to send reply", variant: "destructive" });
    } else {
      setNewReply("");
      await fetchReplies(selectedTicket.id);
      await fetchTickets(
        branch?.id ?? managerAccess?.branch_id ?? executiveAccess?.branch_id ?? undefined,
        managerAccess?.id ?? executiveAccess?.parent_manager_access_id ?? null,
        executiveAccess?.id ?? null,
      );
      toast({ title: "Reply sent!" });
    }
    setIsSending(false);
  };

  const handleUpdateStatus = async (ticketId: string, newStatus: string) => {
    if (selectedTicket?.id === ticketId && selectedTicket.source === "synced") {
      toast({ title: "Status updates are disabled for synced tickets", description: "Update this ticket from the source software.", variant: "destructive" });
      return;
    }

    const managerAccessId = managerAccess?.id ?? executiveAccess?.parent_manager_access_id ?? null;
    const updatePayload: Record<string, string | null> = {
      status: newStatus,
      updated_at: new Date().toISOString(),
    };

    if ((newStatus === "resolved" || newStatus === "closed") && managerAccessId) {
      updatePayload.resolved_by_manager_access_id = managerAccessId;
    }

    const { error } = await supabase
      .from("support_tickets")
      .update(updatePayload as any)
      .eq("id", ticketId);

    if (!error) {
      void syncTicketById("head-admin", ticketId);

      await fetchTickets(
        branch?.id ?? managerAccess?.branch_id ?? executiveAccess?.branch_id ?? undefined,
        managerAccess?.id ?? executiveAccess?.parent_manager_access_id ?? null,
        executiveAccess?.id ?? null,
      );
      if (selectedTicket?.id === ticketId) {
        setSelectedTicket({
          ...selectedTicket,
          status: newStatus,
          resolved_by_manager_access_id:
            newStatus === "resolved" || newStatus === "closed"
              ? managerAccessId ?? selectedTicket.resolved_by_manager_access_id ?? null
              : selectedTicket.resolved_by_manager_access_id ?? null,
        });
      }
      toast({ title: `Status updated to ${newStatus}` });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "open":
        return <Badge className="bg-blue-subtle text-[hsl(var(--blue-subtle-foreground))] border-transparent">Open</Badge>;
      case "in_progress":
        return <Badge className="bg-orange-subtle text-[hsl(var(--orange-subtle-foreground))] border-transparent">In Progress</Badge>;
      case "resolved":
        return <Badge className="bg-green-subtle text-[hsl(var(--green-subtle-foreground))] border-transparent">Resolved</Badge>;
      case "closed":
        return <Badge variant="secondary">Closed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "high":
        return <Badge variant="destructive">High</Badge>;
      case "medium":
        return <Badge className="bg-orange-subtle text-[hsl(var(--orange-subtle-foreground))] border-transparent">Medium</Badge>;
      case "low":
        return <Badge className="bg-green-subtle text-[hsl(var(--green-subtle-foreground))] border-transparent">Low</Badge>;
      default:
        return <Badge variant="outline">{priority}</Badge>;
    }
  };

  const filteredTickets = useMemo(
    () => tickets.filter((ticket) => {
      const matchesStatus = statusFilter === "all" || ticket.status === statusFilter;
      const matchesSoftware = softwareFilter === "all" || (ticket.product_slug ?? "") === softwareFilter;
      return matchesStatus && matchesSoftware;
    }),
    [tickets, statusFilter, softwareFilter],
  );

  // Scoped data for manager/executive dashboards — defensive client-side filtering
  const scopedManagerId = managerAccess?.id ?? executiveAccess?.parent_manager_access_id ?? null;
  const scopedExecutiveId = executiveAccess?.id ?? null;

  const scopedDashboardStores = useMemo(() => {
    if (scopedExecutiveId) {
      return branchStores.filter((store) => store.created_by_executive_id === scopedExecutiveId);
    }

    if (!scopedManagerId) return branchStores;

    return branchStores.filter((s) =>
      s.assigned_manager_access_id === scopedManagerId ||
      s.created_by_manager_access_id === scopedManagerId ||
      (s.created_by_executive_id && managerExecIds.includes(s.created_by_executive_id))
    );
  }, [branchStores, scopedManagerId, scopedExecutiveId, managerExecIds]);

  const scopedDashboardTickets = useMemo(() => {
    if (scopedExecutiveId) return tickets.filter((t) => t.assigned_executive_id === scopedExecutiveId);
    if (scopedManagerId) return tickets.filter((t) => t.assigned_manager_access_id === scopedManagerId);
    return tickets;
  }, [tickets, scopedManagerId, scopedExecutiveId]);

  const scopedDashboardQueries = useMemo(() => {
    if (scopedExecutiveId) return branchQueries.filter((q) => q.assigned_executive_id === scopedExecutiveId);
    if (scopedManagerId) return branchQueries.filter((q) => q.assigned_manager_access_id === scopedManagerId);
    return branchQueries;
  }, [branchQueries, scopedManagerId, scopedExecutiveId]);

  const scopedDashboardOrders = useMemo(() => {
    if (!scopedManagerId) return branchOrders;
    const scopedStoreIds = new Set(scopedDashboardStores.map((s) => s.id));
    return branchOrders.filter((o) => scopedStoreIds.has(o.store_id));
  }, [branchOrders, scopedDashboardStores, scopedManagerId]);

  const scopedDashboardSubscriptions = useMemo(() => {
    if (!scopedManagerId) return branchSubscriptions;
    const scopedStoreIds = new Set(scopedDashboardStores.map((s) => s.id));
    return branchSubscriptions.filter((s) => scopedStoreIds.has(s.store_id));
  }, [branchSubscriptions, scopedDashboardStores, scopedManagerId]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!linkEnabled) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-destructive" />
            </div>
            <CardTitle>Access Disabled</CardTitle>
            <CardDescription>
              {isExecutiveMode
                ? "Executive portal access is disabled."
                : isBranchMode
                  ? "This branch external link is disabled."
                  : isDirectorMode
                    ? "Director external dashboard access is disabled in settings."
                    : "External ticket access has been disabled by the administrator."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full" onClick={() => navigate("/")}>
              Go to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 bg-muted">
              <img
                src="/menufy-logo.png"
                alt="MENUfy"
                className="w-16 h-16 object-contain"
              />
            </div>
            <CardTitle>
              {executiveLinkTarget?.name
                ? `${executiveLinkTarget.name} Dashboard`
                : managerLinkTarget?.name
                  ? `${managerLinkTarget.name} Dashboard`
                  : branch?.name
                    ? `${branch.name} Tickets`
                    : isDirectorMode
                      ? "Director External Dashboard"
                      : "Support Tickets"}
            </CardTitle>
            <CardDescription>
              {executiveLinkTarget?.name
                ? `Enter ${executiveLinkTarget.name}'s access code and password to access this executive dashboard.`
                : managerLinkTarget?.name
                  ? `Enter ${managerLinkTarget.name}'s access code and password to access this manager dashboard.`
                  : branch?.name
                    ? "Enter the branch access code and password to access the dashboard."
                    : isDirectorMode
                      ? "Enter the director access code and password to access the external dashboard."
                      : "Enter the access code and password to access the dashboard."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="access-code">Access Code</Label>
              <Input
                id="access-code"
                type="text"
                placeholder="Enter access code"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && void verifyPassword()}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void verifyPassword()}
              />
            </div>
            <Button className="w-full" onClick={() => void verifyPassword()} disabled={isVerifying}>
              {isVerifying ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Shield className="w-4 h-4 mr-2" />}
              Access Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img src={menufyLogo} alt="MENUfy" className="h-10 w-auto shrink-0" loading="eager" />
              <div className="min-w-0">
                <h1 className="font-bold text-lg text-foreground">
                  {executiveAccess?.name
                    ? `${executiveAccess.name} Dashboard`
                    : managerAccess?.name
                      ? `${managerAccess.name} Dashboard`
                      : branch
                        ? branch.name
                        : isDirectorMode
                          ? "Director Dashboard"
                          : "External Management"}
                </h1>
                <p className="text-xs text-muted-foreground">
                  {executiveAccess
                    ? "Executive ticket queue, assigned leads, and performance overview."
                    : branch
                      ? "Branch-specific tickets, branch analytics, and manager dashboards"
                      : isDirectorMode
                        ? "Control all branches, create and delete branches, compare branch revenue, track store growth, and review each manager's performance."
                        : "Tickets and branches"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {executiveAccess?.name ? <Badge variant="secondary">{executiveAccess.name}</Badge> : null}
              {managerAccess?.name ? <Badge variant="secondary">{managerAccess.name}</Badge> : null}
              {executiveAccess ? <Badge variant="outline">Executive</Badge> : null}
              {isDirectorMode ? <Badge variant="secondary">Director</Badge> : null}
              <Badge variant="outline" className="gap-1 shrink-0">
                <CheckCircle className="w-3 h-3 text-[hsl(var(--green-subtle-foreground))]" />
                Authenticated
              </Badge>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-4 py-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            {isDirectorMode ? (
              <TabsList className="flex h-auto flex-wrap justify-start gap-2 bg-muted/60 p-1">
                <TabsTrigger value="dashboard" className="gap-2">
                  <LayoutDashboard className="w-4 h-4" />
                  Dashboard
                </TabsTrigger>
                <TabsTrigger value="analytics" className="gap-2">
                  <BarChart3 className="w-4 h-4" />
                  Analytics
                </TabsTrigger>
                <TabsTrigger value="stores" className="gap-2">
                  <Store className="w-4 h-4" />
                  Stores
                </TabsTrigger>
                <TabsTrigger value="branch-comparison" className="gap-2">
                  <Building2 className="w-4 h-4" />
                  Branch Comparison
                </TabsTrigger>
                <TabsTrigger value="all-branches" className="gap-2">
                  <Building2 className="w-4 h-4" />
                  All Branches
                </TabsTrigger>
                <TabsTrigger value="director-tickets" className="gap-2">
                  <Ticket className="w-4 h-4" />
                  Tickets
                </TabsTrigger>
                <TabsTrigger value="director-queries" className="gap-2">
                  <MessagesSquare className="w-4 h-4" />
                  Queries
                </TabsTrigger>
              </TabsList>
            ) : (
              <TabsList className="flex h-auto flex-wrap justify-start gap-2 bg-muted/60 p-1">
                <>
                  <TabsTrigger value="dashboard" className="gap-2">
                    <LayoutDashboard className="w-4 h-4" />
                    Dashboard
                  </TabsTrigger>
                  <TabsTrigger value="analytics" className="gap-2">
                    <BarChart3 className="w-4 h-4" />
                    Analytics
                  </TabsTrigger>
                </>
                <TabsTrigger value="tickets" className="gap-2">
                  <Ticket className="w-4 h-4" />
                  Ticket
                </TabsTrigger>
                <TabsTrigger value="leads" className="gap-2">
                  <MessagesSquare className="w-4 h-4" />
                  Leads
                </TabsTrigger>
                <TabsTrigger value="stores" className="gap-2">
                  <Store className="w-4 h-4" />
                  Stores
                </TabsTrigger>
                {isBranchMode && branch && !managerAccess && !executiveAccess ? (
                  <>
                    <TabsTrigger value="managers" className="gap-2">
                      <Users className="w-4 h-4" />
                      Managers
                    </TabsTrigger>
                    <TabsTrigger value="manager-comparison" className="gap-2">
                      <BarChart3 className="w-4 h-4" />
                      Manager Comparison
                    </TabsTrigger>
                    <TabsTrigger value="executive-comparison" className="gap-2">
                      <BarChart3 className="w-4 h-4" />
                      Executive Comparison
                    </TabsTrigger>
                  </>
                ) : null}
                {managerAccess && !executiveAccess ? (
                  <>
                    <TabsTrigger value="executives" className="gap-2">
                      <UserPlus className="w-4 h-4" />
                      Executives
                    </TabsTrigger>
                    <TabsTrigger value="executive-comparison" className="gap-2">
                      <BarChart3 className="w-4 h-4" />
                      Executive Comparison
                    </TabsTrigger>
                  </>
                ) : null}
                {!isBranchMode && !managerAccess && !executiveAccess && (
                  <TabsTrigger value="branches" className="gap-2">
                    <Building2 className="w-4 h-4" />
                    Branch
                  </TabsTrigger>
                )}
              </TabsList>
            )}

          {isBranchMode && branch && !managerAccess && !executiveAccess ? (
            <TabsContent value="dashboard" className="mt-0">
              <BranchExternalDashboard
                view="dashboard"
                branch={branch}
                stores={branchStores}
                tickets={tickets}
                queries={branchQueries}
                orders={branchOrders}
                subscriptions={branchSubscriptions}
                onStoreCreated={() => void refreshScopedData()}
              />
            </TabsContent>
          ) : isDirectorMode ? (
            <>
              <TabsContent value="dashboard" className="mt-0">
                <BranchManagementPanel hideTabs forcedTab="dashboard" />
              </TabsContent>
              <TabsContent value="analytics" className="mt-0">
                <BranchManagementPanel hideTabs forcedTab="analytics" />
              </TabsContent>
              <TabsContent value="stores" className="mt-0">
                <SharedStoresPanel />
              </TabsContent>
              <TabsContent value="branch-comparison" className="mt-0">
                <BranchManagementPanel hideTabs forcedTab="branch-comparison" />
              </TabsContent>
              <TabsContent value="all-branches" className="mt-0">
                <BranchManagementPanel hideTabs forcedTab="branches" />
              </TabsContent>
            </>
          ) : (
            <TabsContent value="dashboard" className="mt-0">
              <ManagerExternalDashboard
                view="dashboard"
                managerName={executiveAccess?.name ?? managerAccess?.name}
                managerAccessId={managerAccess?.id ?? executiveAccess?.parent_manager_access_id ?? null}
                actorRole={executiveAccess ? "executive" : "manager"}
                actorId={executiveAccess?.id ?? managerAccess?.id ?? null}
                branchId={managerAccess?.branch_id ?? executiveAccess?.branch_id ?? null}
                stores={scopedDashboardStores}
                tickets={scopedDashboardTickets}
                queries={scopedDashboardQueries}
                orders={scopedDashboardOrders}
                subscriptions={scopedDashboardSubscriptions}
                onStoreCreated={() => void refreshScopedData()}
              />
            </TabsContent>
          )}

          {isDirectorMode ? (
            <TabsContent value="director-tickets" className="mt-0">
              <DirectorTicketsTab />
            </TabsContent>
          ) : null}

          {isDirectorMode ? (
            <TabsContent value="director-queries" className="mt-0">
              <DirectorQueriesTab />
            </TabsContent>
          ) : null}

          {isBranchMode && branch && !managerAccess && !executiveAccess ? (
            <TabsContent value="analytics" className="mt-0">
              <BranchExternalDashboard
                view="analytics"
                branch={branch}
                stores={branchStores}
                tickets={tickets}
                queries={branchQueries}
                orders={branchOrders}
                subscriptions={branchSubscriptions}
                onStoreCreated={() => void refreshScopedData()}
              />
            </TabsContent>
          ) : !isDirectorMode ? (
            <TabsContent value="analytics" className="mt-0">
              <ManagerExternalDashboard
                view="analytics"
                managerName={executiveAccess?.name ?? managerAccess?.name}
                managerAccessId={managerAccess?.id ?? executiveAccess?.parent_manager_access_id ?? null}
                actorRole={executiveAccess ? "executive" : "manager"}
                actorId={executiveAccess?.id ?? managerAccess?.id ?? null}
                branchId={managerAccess?.branch_id ?? executiveAccess?.branch_id ?? null}
                stores={scopedDashboardStores}
                tickets={scopedDashboardTickets}
                queries={scopedDashboardQueries}
                orders={scopedDashboardOrders}
                subscriptions={scopedDashboardSubscriptions}
                onStoreCreated={() => void refreshScopedData()}
              />
            </TabsContent>
          ) : null}

          {isBranchMode && branch && !managerAccess && !executiveAccess ? (
            <TabsContent value="managers" className="mt-0">
              <BranchManagerAccessPanel
                branch={branch}
                managerPerformance={branchManagers.map((manager) => ({
                  id: manager.id,
                  name: manager.name,
                  newStoresAdded: branchStores.filter((store) => store.created_by_manager_access_id === manager.id).length,
                  assignedTickets: tickets.filter((ticket) => ticket.assigned_manager_access_id === manager.id).length,
                  assignedLeads: branchQueries.filter((query) => query.assigned_manager_access_id === manager.id).length,
                  repliedTickets: tickets.filter((ticket) => ticket.last_replied_by_manager_access_id === manager.id).length,
                  resolvedTickets: tickets.filter((ticket) => ticket.resolved_by_manager_access_id === manager.id).length,
                }))}
              />
            </TabsContent>
          ) : null}

          {managerAccess && !executiveAccess ? (
            <TabsContent value="executives" className="mt-0">
              <ManagerExecutivePanel
                managerAccessId={managerAccess.id}
                managerName={managerAccess.name}
                branchId={managerAccess.branch_id ?? branch?.id ?? null}
                branchName={branch?.name}
              />
            </TabsContent>
          ) : null}

          {isBranchMode && branch && !managerAccess && !executiveAccess ? (
            <TabsContent value="manager-comparison" className="mt-0">
              <ManagerComparisonTab branchId={branch.id} />
            </TabsContent>
          ) : null}

          {isBranchMode && branch && !managerAccess && !executiveAccess ? (
            <TabsContent value="executive-comparison" className="mt-0">
              <ExecutiveComparisonTab branchId={branch.id} />
            </TabsContent>
          ) : null}

          {managerAccess && !executiveAccess ? (
            <TabsContent value="executive-comparison" className="mt-0">
              <ExecutiveComparisonTab branchId={managerAccess.branch_id ?? branch?.id ?? ""} managerAccessId={managerAccess.id} />
            </TabsContent>
          ) : null}

          <TabsContent value="tickets" className="mt-0">
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-1 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-semibold text-foreground">All Tickets ({filteredTickets.length})</h2>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-[140px] h-9 text-xs bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <SoftwareFilter value={softwareFilter} onChange={setSoftwareFilter} className="w-full h-9 text-xs" />
                </div>

                <ScrollArea className="h-[calc(100vh-260px)] rounded-2xl border border-border bg-card">
                  <div className="space-y-2 p-3">
                    {filteredTickets.map((ticket) => (
                      <Card
                        key={ticket.id}
                        className={`cursor-pointer transition-colors hover:bg-muted/50 ${selectedTicket?.id === ticket.id ? "border-primary bg-primary/5" : ""}`}
                        onClick={() => handleSelectTicket(ticket)}
                      >
                        <CardContent className="p-3">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <h3 className="font-medium text-sm line-clamp-1">{ticket.subject}</h3>
                            {getStatusBadge(ticket.status)}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Store className="w-3 h-3" />
                            <span className="truncate">{ticket.store_name}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground mt-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <Clock className="w-3 h-3" />
                              <span>{format(new Date(ticket.created_at), "dd MMM yyyy, HH:mm")}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {ticket.product_slug ? <SoftwareBadge slug={ticket.product_slug} /> : null}
                              {getPriorityBadge(ticket.priority)}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                    {filteredTickets.length === 0 && (
                      <div className="text-center py-8 text-muted-foreground">No tickets found</div>
                    )}
                  </div>
                </ScrollArea>
              </div>

              <div className="lg:col-span-2">
                {selectedTicket ? (
                  <Card className="h-[calc(100vh-220px)] flex flex-col">
                    <CardHeader className="border-b">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <CardTitle className="text-lg">{selectedTicket.subject}</CardTitle>
                          <CardDescription className="flex items-center gap-2 mt-1">
                            <Store className="w-3 h-3" />
                            {selectedTicket.store_name} • {format(new Date(selectedTicket.created_at), "dd MMM yyyy, HH:mm")}
                          </CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                          {selectedTicket.product_slug ? <Badge variant="secondary" className="text-[10px]">{formatSoftwareLabel(selectedTicket.product_slug)}</Badge> : null}
                          {getPriorityBadge(selectedTicket.priority)}
                          <Select value={selectedTicket.status} onValueChange={(value) => void handleUpdateStatus(selectedTicket.id, value)} disabled={selectedTicket.source === "synced"}>
                            <SelectTrigger className="w-[140px] h-8 text-xs bg-background">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="open">Open</SelectItem>
                              <SelectItem value="in_progress">In Progress</SelectItem>
                              <SelectItem value="resolved">Resolved</SelectItem>
                              <SelectItem value="closed">Closed</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
                      <ScrollArea className="flex-1 p-4">
                        <div className="mb-4 p-3 bg-muted rounded-lg">
                          <p className="text-sm font-medium mb-1">Original Issue:</p>
                          <p className="text-sm text-muted-foreground whitespace-pre-wrap">{selectedTicket.description}</p>
                        </div>

                        <div className="space-y-3">
                          {replies.map((reply) => (
                            <div
                              key={reply.id}
                              className={`p-3 rounded-lg max-w-[85%] ${reply.is_admin_reply ? "ml-auto bg-primary text-primary-foreground" : "bg-muted"}`}
                            >
                              <p className="text-sm whitespace-pre-wrap">{reply.message}</p>
                              <p className={`text-xs mt-1 ${reply.is_admin_reply ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                                {reply.is_admin_reply ? "Admin" : "Store"} • {format(new Date(reply.created_at), "HH:mm")}
                              </p>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>

                      <div className="p-4 border-t">
                        <div className="flex gap-2">
                          <Textarea
                            placeholder={selectedTicket.source === "synced" ? "Replies for synced tickets must be handled in the source software" : "Type your reply..."}
                            value={newReply}
                            onChange={(e) => setNewReply(e.target.value)}
                            className="min-h-[60px] resize-none"
                            disabled={selectedTicket.source === "synced"}
                          />
                          <Button onClick={() => void handleSendReply()} disabled={!newReply.trim() || isSending || selectedTicket.source === "synced"} size="icon" className="h-auto">
                            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="h-[calc(100vh-220px)] flex items-center justify-center">
                    <div className="text-center text-muted-foreground">
                      <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>Select a ticket to view details</p>
                    </div>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          {!isDirectorMode && (
            <TabsContent value="leads" className="mt-0">
              <ScopedLeadsTab
                branchId={branch?.id ?? managerAccess?.branch_id ?? executiveAccess?.branch_id ?? null}
                managerAccessId={executiveAccess ? null : managerAccess?.id ?? null}
                executiveId={executiveAccess?.id ?? null}
              />
            </TabsContent>
          )}

          <TabsContent value="stores" className="mt-0">
            <SharedStoresPanel />
          </TabsContent>


          {!isBranchMode && !isDirectorMode && (
            <TabsContent value="branches" className="mt-0">
              <BranchManagementPanel />
            </TabsContent>
          )}
        </Tabs>
      </main>
    </div>
  );
};

export default SharedTicketManagement;
