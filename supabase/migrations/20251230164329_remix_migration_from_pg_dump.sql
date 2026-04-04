CREATE EXTENSION IF NOT EXISTS "pg_graphql";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "plpgsql";
CREATE EXTENSION IF NOT EXISTS "supabase_vault";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";
BEGIN;

--
-- PostgreSQL database dump
--


-- Dumped from database version 17.6
-- Dumped by pg_dump version 18.1

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


SET default_table_access_method = heap;

--
-- Name: attendance; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    store_id uuid NOT NULL,
    date date DEFAULT CURRENT_DATE NOT NULL,
    check_in timestamp with time zone,
    check_out timestamp with time zone,
    status text DEFAULT 'absent'::text NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    check_in_latitude numeric(10,8),
    check_in_longitude numeric(11,8),
    check_out_latitude numeric(10,8),
    check_out_longitude numeric(11,8),
    face_verified boolean DEFAULT false,
    location_verified boolean DEFAULT false,
    work_mode text DEFAULT 'office'::text
);


--
-- Name: employee_otp; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_otp (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    phone text NOT NULL,
    otp_code text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '00:10:00'::interval) NOT NULL,
    verified boolean DEFAULT false NOT NULL
);


--
-- Name: employees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employees (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    employee_id text NOT NULL,
    name text NOT NULL,
    email text,
    phone text,
    department text,
    designation text,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    face_data text,
    casual_leave_balance integer DEFAULT 12,
    sick_leave_balance integer DEFAULT 6,
    privilege_leave_balance integer DEFAULT 12,
    compoff_balance integer DEFAULT 0,
    weekly_off text DEFAULT 'sunday'::text,
    profile_photo text,
    home_latitude numeric,
    home_longitude numeric,
    home_geo_fence_radius integer DEFAULT 2000
);


--
-- Name: holidays; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.holidays (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    name text NOT NULL,
    date date NOT NULL,
    is_optional boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    end_date date
);


--
-- Name: leaves; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leaves (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    store_id uuid NOT NULL,
    leave_type text NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: overtime_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.overtime_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    store_id uuid NOT NULL,
    date date NOT NULL,
    overtime_hours numeric(4,2) DEFAULT 0 NOT NULL,
    compoff_eligible boolean DEFAULT false,
    compoff_used boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: regularization_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.regularization_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    store_id uuid NOT NULL,
    request_type text NOT NULL,
    request_date date NOT NULL,
    original_check_in timestamp with time zone,
    original_check_out timestamp with time zone,
    requested_check_in timestamp with time zone,
    requested_check_out timestamp with time zone,
    reason text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT regularization_requests_request_type_check CHECK ((request_type = ANY (ARRAY['missed_punch'::text, 'correction'::text, 'late_justification'::text, 'early_departure'::text]))),
    CONSTRAINT regularization_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);


--
-- Name: shift_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shift_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    shift_id uuid NOT NULL,
    effective_from date NOT NULL,
    effective_to date,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: shifts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shifts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    name text NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    grace_period integer DEFAULT 15,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: store_admin_otp; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.store_admin_otp (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    otp_code text NOT NULL,
    store_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '00:10:00'::interval) NOT NULL,
    verified boolean DEFAULT false NOT NULL
);


--
-- Name: store_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.store_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    plan_type text NOT NULL,
    amount integer NOT NULL,
    start_date timestamp with time zone DEFAULT now() NOT NULL,
    end_date timestamp with time zone,
    payment_status text DEFAULT 'pending'::text NOT NULL,
    upi_transaction_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT store_subscriptions_payment_status_check CHECK ((payment_status = ANY (ARRAY['pending'::text, 'completed'::text, 'expired'::text]))),
    CONSTRAINT store_subscriptions_plan_type_check CHECK ((plan_type = ANY (ARRAY['1_month'::text, '3_months'::text, '6_months'::text, '12_months'::text, 'lifetime'::text])))
);


--
-- Name: stores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    owner_name text NOT NULL,
    email text NOT NULL,
    access_code text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    latitude numeric(10,8),
    longitude numeric(11,8),
    geo_fence_radius integer DEFAULT 100,
    contact_number text,
    whatsapp_number text,
    owner_email text,
    owner_contact_number text,
    owner_whatsapp_number text,
    second_owner_name text,
    second_owner_email text,
    second_owner_contact_number text,
    second_owner_whatsapp_number text
);


--
-- Name: super_admin_otp; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.super_admin_otp (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    otp_code text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '00:10:00'::interval) NOT NULL,
    verified boolean DEFAULT false NOT NULL
);


--
-- Name: support_tickets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.support_tickets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    store_id uuid NOT NULL,
    subject text NOT NULL,
    description text NOT NULL,
    category text DEFAULT 'general'::text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    response text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT support_tickets_category_check CHECK ((category = ANY (ARRAY['attendance'::text, 'leave'::text, 'payroll'::text, 'general'::text, 'technical'::text]))),
    CONSTRAINT support_tickets_status_check CHECK ((status = ANY (ARRAY['open'::text, 'in_progress'::text, 'resolved'::text, 'closed'::text])))
);


--
-- Name: attendance attendance_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_pkey PRIMARY KEY (id);


--
-- Name: employee_otp employee_otp_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_otp
    ADD CONSTRAINT employee_otp_pkey PRIMARY KEY (id);


--
-- Name: employees employees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_pkey PRIMARY KEY (id);


--
-- Name: holidays holidays_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.holidays
    ADD CONSTRAINT holidays_pkey PRIMARY KEY (id);


--
-- Name: leaves leaves_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leaves
    ADD CONSTRAINT leaves_pkey PRIMARY KEY (id);


--
-- Name: overtime_records overtime_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overtime_records
    ADD CONSTRAINT overtime_records_pkey PRIMARY KEY (id);


--
-- Name: regularization_requests regularization_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.regularization_requests
    ADD CONSTRAINT regularization_requests_pkey PRIMARY KEY (id);


--
-- Name: shift_assignments shift_assignments_employee_id_shift_id_effective_from_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shift_assignments
    ADD CONSTRAINT shift_assignments_employee_id_shift_id_effective_from_key UNIQUE (employee_id, shift_id, effective_from);


--
-- Name: shift_assignments shift_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shift_assignments
    ADD CONSTRAINT shift_assignments_pkey PRIMARY KEY (id);


--
-- Name: shifts shifts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shifts
    ADD CONSTRAINT shifts_pkey PRIMARY KEY (id);


--
-- Name: store_admin_otp store_admin_otp_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_admin_otp
    ADD CONSTRAINT store_admin_otp_pkey PRIMARY KEY (id);


--
-- Name: store_subscriptions store_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_subscriptions
    ADD CONSTRAINT store_subscriptions_pkey PRIMARY KEY (id);


--
-- Name: stores stores_access_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stores
    ADD CONSTRAINT stores_access_code_key UNIQUE (access_code);


--
-- Name: stores stores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stores
    ADD CONSTRAINT stores_pkey PRIMARY KEY (id);


--
-- Name: super_admin_otp super_admin_otp_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.super_admin_otp
    ADD CONSTRAINT super_admin_otp_pkey PRIMARY KEY (id);


--
-- Name: support_tickets support_tickets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_pkey PRIMARY KEY (id);


--
-- Name: idx_store_subscriptions_end_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_store_subscriptions_end_date ON public.store_subscriptions USING btree (end_date);


--
-- Name: idx_store_subscriptions_store_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_store_subscriptions_store_id ON public.store_subscriptions USING btree (store_id);


--
-- Name: store_subscriptions update_store_subscriptions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_store_subscriptions_updated_at BEFORE UPDATE ON public.store_subscriptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: attendance attendance_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: attendance attendance_store_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE;


--
-- Name: employee_otp employee_otp_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_otp
    ADD CONSTRAINT employee_otp_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: employees employees_store_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE;


--
-- Name: holidays holidays_store_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.holidays
    ADD CONSTRAINT holidays_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE;


--
-- Name: leaves leaves_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leaves
    ADD CONSTRAINT leaves_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: leaves leaves_store_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leaves
    ADD CONSTRAINT leaves_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE;


--
-- Name: overtime_records overtime_records_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overtime_records
    ADD CONSTRAINT overtime_records_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: overtime_records overtime_records_store_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overtime_records
    ADD CONSTRAINT overtime_records_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE;


--
-- Name: regularization_requests regularization_requests_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.regularization_requests
    ADD CONSTRAINT regularization_requests_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: regularization_requests regularization_requests_store_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.regularization_requests
    ADD CONSTRAINT regularization_requests_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE;


--
-- Name: shift_assignments shift_assignments_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shift_assignments
    ADD CONSTRAINT shift_assignments_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: shift_assignments shift_assignments_shift_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shift_assignments
    ADD CONSTRAINT shift_assignments_shift_id_fkey FOREIGN KEY (shift_id) REFERENCES public.shifts(id) ON DELETE CASCADE;


--
-- Name: shifts shifts_store_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shifts
    ADD CONSTRAINT shifts_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE;


--
-- Name: store_admin_otp store_admin_otp_store_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_admin_otp
    ADD CONSTRAINT store_admin_otp_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE;


--
-- Name: store_subscriptions store_subscriptions_store_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_subscriptions
    ADD CONSTRAINT store_subscriptions_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE;


--
-- Name: support_tickets support_tickets_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: support_tickets support_tickets_store_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_store_id_fkey FOREIGN KEY (store_id) REFERENCES public.stores(id) ON DELETE CASCADE;


--
-- Name: attendance Allow public access to attendance; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to attendance" ON public.attendance USING (true) WITH CHECK (true);


--
-- Name: employee_otp Allow public access to employee_otp; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to employee_otp" ON public.employee_otp USING (true) WITH CHECK (true);


--
-- Name: employees Allow public access to employees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to employees" ON public.employees USING (true) WITH CHECK (true);


--
-- Name: holidays Allow public access to holidays; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to holidays" ON public.holidays USING (true) WITH CHECK (true);


--
-- Name: leaves Allow public access to leaves; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to leaves" ON public.leaves USING (true) WITH CHECK (true);


--
-- Name: overtime_records Allow public access to overtime_records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to overtime_records" ON public.overtime_records USING (true) WITH CHECK (true);


--
-- Name: regularization_requests Allow public access to regularization_requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to regularization_requests" ON public.regularization_requests USING (true) WITH CHECK (true);


--
-- Name: shift_assignments Allow public access to shift_assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to shift_assignments" ON public.shift_assignments USING (true) WITH CHECK (true);


--
-- Name: shifts Allow public access to shifts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to shifts" ON public.shifts USING (true) WITH CHECK (true);


--
-- Name: store_admin_otp Allow public access to store_admin_otp; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to store_admin_otp" ON public.store_admin_otp USING (true) WITH CHECK (true);


--
-- Name: store_subscriptions Allow public access to store_subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to store_subscriptions" ON public.store_subscriptions USING (true) WITH CHECK (true);


--
-- Name: stores Allow public access to stores; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to stores" ON public.stores USING (true) WITH CHECK (true);


--
-- Name: support_tickets Allow public access to support_tickets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public access to support_tickets" ON public.support_tickets USING (true) WITH CHECK (true);


--
-- Name: super_admin_otp Allow public delete for OTP cleanup; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public delete for OTP cleanup" ON public.super_admin_otp FOR DELETE USING (true);


--
-- Name: super_admin_otp Allow public insert for OTP; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public insert for OTP" ON public.super_admin_otp FOR INSERT WITH CHECK (true);


--
-- Name: super_admin_otp Allow public select for OTP verification; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public select for OTP verification" ON public.super_admin_otp FOR SELECT USING (true);


--
-- Name: super_admin_otp Allow public update for OTP; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public update for OTP" ON public.super_admin_otp FOR UPDATE USING (true);


--
-- Name: attendance; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

--
-- Name: employee_otp; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employee_otp ENABLE ROW LEVEL SECURITY;

--
-- Name: employees; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

--
-- Name: holidays; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;

--
-- Name: leaves; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leaves ENABLE ROW LEVEL SECURITY;

--
-- Name: overtime_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.overtime_records ENABLE ROW LEVEL SECURITY;

--
-- Name: regularization_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.regularization_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: shift_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.shift_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: shifts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;

--
-- Name: store_admin_otp; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.store_admin_otp ENABLE ROW LEVEL SECURITY;

--
-- Name: store_subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.store_subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: stores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;

--
-- Name: super_admin_otp; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.super_admin_otp ENABLE ROW LEVEL SECURITY;

--
-- Name: support_tickets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--




COMMIT;