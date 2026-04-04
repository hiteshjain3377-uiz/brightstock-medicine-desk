import { supabase } from "@/integrations/supabase/client";

const sanitizeLetters = (value: string) => value.replace(/[^A-Za-z]/g, "").toUpperCase();

export const getBranchCodeFromName = (value?: string | null, fallback = "HQ") => {
  const normalized = sanitizeLetters(value ?? "");
  return (normalized.slice(0, 2) || fallback).padEnd(2, "X");
};

export const getStoreCodePrefix = (value?: string | null, fallback = "STR") => {
  const normalized = sanitizeLetters(value ?? "");
  return (normalized.slice(0, 3) || fallback).padEnd(3, "X");
};

export const generateStoreAccessCode = async (storeName?: string | null) => {
  const { data, error } = await supabase.rpc("generate_store_access_code", {
    _store_name: storeName ?? "",
  } as never);

  if (error || typeof data !== "string") {
    throw new Error(error?.message || "Failed to generate store access code");
  }

  return data;
};

export const generateBisionnAccessCode = async (roleCode: string, branchCode: string) => {
  const { data, error } = await supabase.rpc("generate_bisionn_access_code", {
    _role_code: roleCode,
    _branch_code: branchCode,
  } as never);

  if (error || typeof data !== "string") {
    throw new Error(error?.message || "Failed to generate access code");
  }

  return data;
};
