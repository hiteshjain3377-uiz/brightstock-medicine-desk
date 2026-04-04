-- Create table for super admin settings
CREATE TABLE public.super_admin_settings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    access_code TEXT NOT NULL DEFAULT 'SUPERADMIN2024',
    password TEXT NOT NULL DEFAULT 'SUPERADMIN2024',
    admin1_face_data TEXT,
    admin1_name TEXT DEFAULT 'Admin 1',
    admin2_face_data TEXT,
    admin2_name TEXT DEFAULT 'Admin 2',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.super_admin_settings ENABLE ROW LEVEL SECURITY;

-- Create policy for public read (for login verification)
CREATE POLICY "Allow public read for login verification" 
ON public.super_admin_settings 
FOR SELECT 
USING (true);

-- Create policy for public update (for password changes after face verification)
CREATE POLICY "Allow public update for password changes" 
ON public.super_admin_settings 
FOR UPDATE 
USING (true);

-- Insert default settings
INSERT INTO public.super_admin_settings (access_code, password, admin1_name, admin2_name)
VALUES ('SUPERADMIN2024', 'SUPERADMIN2024', 'Admin 1', 'Admin 2');

-- Add trigger for updated_at
CREATE TRIGGER update_super_admin_settings_updated_at
BEFORE UPDATE ON public.super_admin_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();