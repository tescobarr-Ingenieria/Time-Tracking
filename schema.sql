-- 1. Tabla de Empleados
CREATE TABLE public.employees (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    role TEXT DEFAULT 'employee'::text CHECK (role IN ('employee', 'admin')),
    department TEXT
);

-- 2. Tabla de Registros de Tiempo (Time Logs)
CREATE TABLE public.time_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
    clock_in TIMESTAMP WITH TIME ZONE NOT NULL,
    clock_out TIMESTAMP WITH TIME ZONE,
    status TEXT DEFAULT 'working'::text CHECK (status IN ('working', 'completed', 'break')),
    notes TEXT
);

-- 3. Habilitar Row Level Security (Seguridad a Nivel de Fila)
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_logs ENABLE ROW LEVEL SECURITY;

-- 4. Políticas de Seguridad (Policies)
-- Política para que cualquier persona autenticada (o anónima si es un kiosko) pueda ver los empleados
CREATE POLICY "Allow public read access to employees" 
ON public.employees FOR SELECT 
USING (true);

-- Política para insertar empleados
CREATE POLICY "Allow public insert to employees" 
ON public.employees FOR INSERT 
WITH CHECK (true);

-- Política para eliminar empleados
CREATE POLICY "Allow public delete to employees" 
ON public.employees FOR DELETE 
USING (true);

-- Política para que los empleados puedan registrar su entrada/salida (Insert)
CREATE POLICY "Allow public insert to time_logs" 
ON public.time_logs FOR INSERT 
WITH CHECK (true);

-- Política para que los empleados puedan actualizar su hora de salida (Update)
CREATE POLICY "Allow public update to time_logs" 
ON public.time_logs FOR UPDATE 
USING (true);

-- Política para ver los registros
CREATE POLICY "Allow public read access to time_logs" 
ON public.time_logs FOR SELECT 
USING (true);

-- 5. Insertar Datos de Prueba (Opcional)
INSERT INTO public.employees (name, email, role, department)
VALUES 
    ('Ana García', 'ana@empresa.com', 'admin', 'Recursos Humanos'),
    ('Carlos López', 'carlos@empresa.com', 'employee', 'Ventas'),
    ('María Rodríguez', 'maria@empresa.com', 'employee', 'Operaciones');
