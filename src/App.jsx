import { useState, useEffect, useMemo } from 'react';
import { Clock, Play, Square, History, AlertCircle, Database, Download, Calendar, Users, Briefcase, Plus, X, UserPlus, Edit2, Trash2, Settings } from 'lucide-react';
import { supabase } from './supabase';

// Valores improvisados para cuando la base de datos no está conectada (Demo Mode)
const MOCK_EMPLOYEES = [
  { id: '1', name: 'Ana García', role: 'admin', department: 'Recursos Humanos' },
  { id: '2', name: 'Carlos López', role: 'employee', department: 'Ventas' },
  { id: '3', name: 'María Rodríguez', role: 'employee', department: 'Operaciones' },
  { id: '4', name: 'Teodoro Escobar', role: 'admin', department: 'Gerencia' },
];

let MOCK_LOGS = [
  {
    id: 'm1',
    employee_id: '2',
    clock_in: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // hace 4 horas
    clock_out: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(), // hace 1 hora
    status: 'completed'
  },
  {
    id: 'm2',
    employee_id: '1',
    clock_in: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // hace 2 horas
    clock_out: null,
    status: 'working'
  }
];

function App() {
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [timeLogs, setTimeLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [adminData, setAdminData] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newEmployee, setNewEmployee] = useState({
    name: '',
    email: '',
    role: 'employee',
    department: ''
  });
  const [showManageModal, setShowManageModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  
  // Filtros
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });

  const isDemoMode = supabase.isMock;
  const currentUser = useMemo(() => employees.find(e => e.id === selectedEmployee), [employees, selectedEmployee]);
  const isAdmin = currentUser?.role === 'admin';

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch employees on mount
  useEffect(() => {
    fetchEmployees();
  }, []);

  // Fetch logs when employee or dates change
  useEffect(() => {
    if (selectedEmployee) {
      fetchTimeLogs(selectedEmployee);
    } else {
      setTimeLogs([]);
      setActiveSession(null);
    }
  }, [selectedEmployee, startDate, endDate]);

  // Fetch all data for admin
  useEffect(() => {
    if (isAdmin && !isDemoMode) {
      fetchAdminData();
    }
  }, [isAdmin, isDemoMode]);

  const validateEmail = (email) => {
    return String(email)
      .toLowerCase()
      .match(
        /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
      );
  };

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      setError(null);

      if (isDemoMode) {
        // Simular un pequeño retraso de red
        setTimeout(() => {
          setEmployees(MOCK_EMPLOYEES);
          setLoading(false);
        }, 400);
        return;
      }

      // Conexión real a Supabase
      const { data, error } = await supabase.from('employees').select('*').order('name');
      
      if (error) {
        if (error.message.includes('relation "public.employees" does not exist')) {
          setError('La base de datos aún no está configurada. Sigue las instrucciones para ejecutar el script SQL en Supabase.');
        } else {
          throw error;
        }
      } else {
        setEmployees(data || []);
      }
    } catch (err) {
      console.error('Error fetching employees:', err);
      setError('Error al conectar con Supabase. Verifica tus llaves en .env');
    } finally {
      if (!isDemoMode) setLoading(false);
    }
  };

  const fetchTimeLogs = async (employeeId) => {
    try {
      setLoading(true);

      if (isDemoMode) {
        setTimeout(() => {
          const logs = MOCK_LOGS.filter(l => l.employee_id === employeeId)
                                .filter(l => {
                                  const date = l.clock_in.split('T')[0];
                                  return date >= startDate && date <= endDate;
                                })
                                .sort((a,b) => new Date(b.clock_in) - new Date(a.clock_in));
          setTimeLogs(logs);
          const active = logs.find(log => log.status === 'working');
          setActiveSession(active || null);
          setLoading(false);
        }, 300);
        return;
      }

      let query = supabase
        .from('time_logs')
        .select('*')
        .eq('employee_id', employeeId)
        .gte('clock_in', `${startDate}T00:00:00`)
        .lte('clock_in', `${endDate}T23:59:59`)
        .order('clock_in', { ascending: false });

      const { data, error } = await query;

      if (error) throw error;
      
      setTimeLogs(data || []);
      
      const active = data?.find(log => log.status === 'working');
      setActiveSession(active || null);
    } catch (err) {
      console.error('Error fetching logs:', err);
    } finally {
      if (!isDemoMode) setLoading(false);
    }
  };

  const fetchAdminData = async () => {
    try {
      const { data, error } = await supabase
        .from('time_logs')
        .select('*, employees(name)')
        .gte('clock_in', `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01T00:00:00`);
      
      if (error) throw error;
      setAdminData(data || []);
    } catch (err) {
      console.error('Error fetching admin data:', err);
    }
  };

  const exportToCSV = () => {
    if (timeLogs.length === 0) return;
    
    const headers = ['Fecha', 'Entrada', 'Salida', 'Duracion', 'Estado'];
    const rows = timeLogs.map(log => [
      formatDate(log.clock_in),
      formatTime(log.clock_in),
      formatTime(log.clock_out),
      calculateDuration(log.clock_in, log.clock_out),
      log.status
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `reporte_${currentUser?.name || 'empleado'}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    if (!newEmployee.name || !newEmployee.department) return;
    
    if (newEmployee.email && !validateEmail(newEmployee.email)) {
      alert('Por favor ingresa un correo electrónico válido.');
      return;
    }

    try {
      setLoading(true);
      if (isDemoMode) {
        const mockNew = { ...newEmployee, id: Date.now().toString() };
        MOCK_EMPLOYEES.push(mockNew);
        setEmployees([...MOCK_EMPLOYEES]);
        setShowAddModal(false);
        return;
      }

      const { error } = await supabase
        .from('employees')
        .insert([newEmployee]);

      if (error) throw error;
      
      setShowAddModal(false);
      setNewEmployee({ name: '', email: '', role: 'employee', department: '' });
      await fetchEmployees();
    } catch (err) {
      console.error('Error adding employee:', err);
      alert(`Error al registrar personal: ${err.message || 'Error desconocido'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateEmployee = async (e) => {
    e.preventDefault();
    if (!editingEmployee.name || !editingEmployee.department) return;

    if (editingEmployee.email && !validateEmail(editingEmployee.email)) {
      alert('Por favor ingresa un correo electrónico válido.');
      return;
    }

    try {
      setLoading(true);
      if (isDemoMode) {
        const idx = MOCK_EMPLOYEES.findIndex(e => e.id === editingEmployee.id);
        if (idx > -1) MOCK_EMPLOYEES[idx] = editingEmployee;
        setEmployees([...MOCK_EMPLOYEES]);
        setEditingEmployee(null);
        return;
      }

      const { error } = await supabase
        .from('employees')
        .update({
          name: editingEmployee.name,
          email: editingEmployee.email,
          role: editingEmployee.role,
          department: editingEmployee.department
        })
        .eq('id', editingEmployee.id);

      if (error) throw error;
      
      setEditingEmployee(null);
      await fetchEmployees();
    } catch (err) {
      console.error('Error updating employee:', err);
      alert(`Error al actualizar personal: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEmployee = async (id) => {
    if (!confirm('¿Estás seguro de que deseas eliminar a este empleado? Se borrarán todos sus registros de tiempo.')) return;

    try {
      setLoading(true);
      if (isDemoMode) {
        const idx = MOCK_EMPLOYEES.findIndex(e => e.id === id);
        if (idx > -1) MOCK_EMPLOYEES.splice(idx, 1);
        setEmployees([...MOCK_EMPLOYEES]);
        return;
      }

      const { error } = await supabase
        .from('employees')
        .delete()
        .eq('id', id);

      if (error) throw error;
      
      // Actualizar el estado local inmediatamente para que desaparezca de todas las listas
      setEmployees(prev => prev.filter(e => e.id !== id));
      if (selectedEmployee === id) setSelectedEmployee('');
      
      // Opcional: refrescar datos del administrador si estamos en esa vista
      if (isAdmin) fetchAdminData();
      
    } catch (err) {
      console.error('Error deleting employee:', err);
      alert(`Error al eliminar personal: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleClockIn = async () => {
    if (!selectedEmployee) return;
    
    try {
      setLoading(true);

      if (isDemoMode) {
        const newLog = {
          id: 'm' + Date.now(),
          employee_id: selectedEmployee,
          clock_in: new Date().toISOString(),
          status: 'working'
        };
        MOCK_LOGS.push(newLog);
        await fetchTimeLogs(selectedEmployee);
        return;
      }

      const { error } = await supabase
        .from('time_logs')
        .insert([
          { 
            employee_id: selectedEmployee, 
            clock_in: new Date().toISOString(),
            status: 'working'
          }
        ]);

      if (error) throw error;
      await fetchTimeLogs(selectedEmployee);
    } catch (err) {
      console.error('Error clocking in:', err);
      alert('Hubo un error al registrar la entrada.');
    } finally {
      if (!isDemoMode) setLoading(false);
    }
  };

  const handleClockOut = async () => {
    if (!activeSession) return;
    
    try {
      setLoading(true);

      if (isDemoMode) {
        const logIndex = MOCK_LOGS.findIndex(l => l.id === activeSession.id);
        if (logIndex > -1) {
          MOCK_LOGS[logIndex].clock_out = new Date().toISOString();
          MOCK_LOGS[logIndex].status = 'completed';
        }
        await fetchTimeLogs(selectedEmployee);
        return;
      }

      const { error } = await supabase
        .from('time_logs')
        .update({ 
          clock_out: new Date().toISOString(),
          status: 'completed'
        })
        .eq('id', activeSession.id);

      if (error) throw error;
      await fetchTimeLogs(selectedEmployee);
    } catch (err) {
      console.error('Error clocking out:', err);
      alert('Hubo un error al registrar la salida.');
    } finally {
      if (!isDemoMode) setLoading(false);
    }
  };

  const formatTime = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const calculateDuration = (inTime, outTime) => {
    if (!inTime || !outTime) return '-';
    const diff = new Date(outTime) - new Date(inTime);
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    return `${hours}h ${minutes}m`;
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1>TimeTracker Pro</h1>
        <p>Sistema de Control de Horas Inteligente</p>
      </header>

      {isDemoMode && !error && (
        <div style={{ 
          background: 'rgba(245, 158, 11, 0.15)', 
          border: '1px solid rgba(245, 158, 11, 0.4)', 
          padding: '1rem', 
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          color: '#fcd34d',
          marginBottom: '1rem'
        }}>
          <Database size={24} />
          <div>
            <strong>Modo Demostración Activo:</strong> Estás viendo datos improvisados porque la conexión a Supabase (.env) aún no está configurada. Puedes probar la interfaz libremente.
          </div>
        </div>
      )}

      {error ? (
        <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', borderColor: 'var(--danger-color)' }}>
          <AlertCircle size={48} color="var(--danger-color)" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ color: 'var(--danger-color)', marginBottom: '1rem' }}>Configuración Necesaria</h2>
          <p>{error}</p>
        </div>
      ) : (
        <div className="dashboard-grid">
          
          {/* Controls Panel */}
          <div className="glass-panel controls-panel">
            <div className="employee-selector">
              <label htmlFor="employee">Seleccionar Empleado</label>
              <select 
                id="employee" 
                value={selectedEmployee} 
                onChange={(e) => setSelectedEmployee(e.target.value)}
                disabled={loading}
              >
                <option value="">-- Selecciona tu perfil --</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.name} ({emp.role})</option>
                ))}
              </select>
              <button className="add-person-btn" onClick={() => setShowAddModal(true)}>
                <UserPlus size={14} /> Personal Nuevo
              </button>
              {isAdmin && (
                <button className="manage-btn" style={{ marginTop: '0.5rem' }} onClick={() => setShowManageModal(true)}>
                  <Settings size={14} /> Gestionar Personal
                </button>
              )}
            </div>

            <div className="time-display">
              {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>

            <div className="action-buttons">
              <button 
                className="btn btn-success" 
                onClick={handleClockIn}
                disabled={!selectedEmployee || activeSession || loading}
              >
                <Play size={20} /> Entrada
              </button>
              
              <button 
                className="btn btn-danger" 
                onClick={handleClockOut}
                disabled={!selectedEmployee || !activeSession || loading}
              >
                <Square size={20} /> Salida
              </button>
            </div>
            
            {activeSession && (
              <div style={{ marginTop: '1rem', textAlign: 'center', color: '#10b981', fontSize: '0.9rem' }}>
                🟢 Sesión activa iniciada a las {formatTime(activeSession.clock_in)}
              </div>
            )}
          </div>

          {/* Admin Panel (Condicional) */}
          {isAdmin && (
            <div className="glass-panel admin-panel">
              <div className="history-header" style={{ border: 'none', marginBottom: 0 }}>
                <h2 className="history-title">
                  <Users size={24} color="var(--primary-color)" />
                  Resumen del Equipo (Mes Actual)
                </h2>
              </div>
              <div className="admin-summary-grid">
                {employees.filter(e => e.role !== 'admin' || true).map(emp => {
                  const empLogs = adminData.filter(l => l.employee_id === emp.id);
                  const totalMinutes = empLogs.reduce((acc, log) => {
                    if (!log.clock_in || !log.clock_out) return acc;
                    return acc + (new Date(log.clock_out) - new Date(log.clock_in)) / 60000;
                  }, 0);
                  const h = Math.floor(totalMinutes / 60);
                  const m = Math.round(totalMinutes % 60);

                  return (
                    <div key={emp.id} className="summary-card">
                      <h3>{emp.name}</h3>
                      <div className="summary-stats">
                        <span className="summary-value">{h}h {m}m</span>
                        <span className="summary-label">{empLogs.length} sesiones</span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        <Briefcase size={12} style={{ marginRight: '4px' }} />
                        {emp.department}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* History Panel */}
          <div className="glass-panel history-panel">
            <div className="history-header">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <h2 className="history-title">
                  <History size={24} color="var(--primary-color)" />
                  Historial de Registros
                </h2>
              </div>
              
              {selectedEmployee && (
                <button className="export-btn" onClick={exportToCSV}>
                  <Download size={18} /> Exportar CSV
                </button>
              )}
            </div>

            {selectedEmployee && (
              <div className="filters-container">
                <div className="filter-group">
                  <label><Calendar size={12} /> Desde</label>
                  <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                </div>
                <div className="filter-group">
                  <label><Calendar size={12} /> Hasta</label>
                  <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                </div>
              </div>
            )}

            {!selectedEmployee ? (
              <div className="empty-state">
                <Clock size={48} opacity={0.5} />
                <p>Selecciona un empleado para ver su historial.</p>
              </div>
            ) : loading && timeLogs.length === 0 ? (
              <div className="loading-state">
                <Clock className="spinner" size={32} />
                <p>Cargando registros...</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Entrada</th>
                      <th>Salida</th>
                      <th>Duración</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeLogs.length === 0 ? (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
                          No hay registros para este empleado.
                        </td>
                      </tr>
                    ) : (
                      timeLogs.map(log => (
                        <tr key={log.id}>
                          <td>{formatDate(log.clock_in)}</td>
                          <td>{formatTime(log.clock_in)}</td>
                          <td>{formatTime(log.clock_out)}</td>
                          <td>{calculateDuration(log.clock_in, log.clock_out)}</td>
                          <td>
                            <span className={`status-badge status-${log.status}`}>
                              {log.status === 'working' ? 'Trabajando' : 'Completado'}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          
        </div>
      )}

      {/* Modal: Nuevo Personal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="glass-panel modal-content">
            <div className="history-header" style={{ border: 'none', marginBottom: 0 }}>
              <h2 className="history-title">
                <UserPlus size={24} color="var(--success-color)" />
                Registrar Personal Nuevo
              </h2>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleAddEmployee} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label>Nombre Completo</label>
                <input 
                  type="text" 
                  required 
                  placeholder="Ej: JUAN PÉREZ"
                  value={newEmployee.name}
                  onChange={e => setNewEmployee({...newEmployee, name: e.target.value.toUpperCase()})}
                />
              </div>

              <div className="form-group">
                <label>Correo Electrónico</label>
                <input 
                  type="email" 
                  placeholder="juan@empresa.com"
                  value={newEmployee.email}
                  onChange={e => setNewEmployee({...newEmployee, email: e.target.value})}
                />
              </div>

              <div className="form-group">
                <label>Departamento</label>
                <input 
                  type="text" 
                  required
                  placeholder="Ej: Ventas, IT, Operaciones"
                  value={newEmployee.department}
                  onChange={e => setNewEmployee({...newEmployee, department: e.target.value})}
                />
              </div>

              <div className="form-group">
                <label>Rol</label>
                <select 
                  value={newEmployee.role}
                  onChange={e => setNewEmployee({...newEmployee, role: e.target.value})}
                >
                  <option value="employee">Empleado</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-success" disabled={loading}>
                  {loading ? 'Guardando...' : 'Guardar Personal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Gestionar Personal */}
      {showManageModal && (
        <div className="modal-overlay">
          <div className="glass-panel modal-content" style={{ maxWidth: '600px' }}>
            <div className="history-header" style={{ border: 'none', marginBottom: 0 }}>
              <h2 className="history-title">
                <Users size={24} color="var(--primary-color)" />
                Gestión de Personal
              </h2>
              <button onClick={() => {setShowManageModal(false); setEditingEmployee(null);}} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={24} />
              </button>
            </div>

            {editingEmployee ? (
              <form onSubmit={handleUpdateEmployee} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="form-group">
                  <label>Nombre Completo</label>
                  <input 
                    type="text" 
                    required 
                    value={editingEmployee.name}
                    onChange={e => setEditingEmployee({...editingEmployee, name: e.target.value.toUpperCase()})}
                  />
                </div>
                <div className="form-group">
                  <label>Correo Electrónico</label>
                  <input 
                    type="email" 
                    value={editingEmployee.email}
                    onChange={e => setEditingEmployee({...editingEmployee, email: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label>Departamento</label>
                  <input 
                    type="text" 
                    required
                    value={editingEmployee.department}
                    onChange={e => setEditingEmployee({...editingEmployee, department: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label>Rol</label>
                  <select 
                    value={editingEmployee.role}
                    onChange={e => setEditingEmployee({...editingEmployee, role: e.target.value})}
                  >
                    <option value="employee">Empleado</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => setEditingEmployee(null)}>
                    Volver
                  </button>
                  <button type="submit" className="btn btn-success" disabled={loading}>
                    Guardar Cambios
                  </button>
                </div>
              </form>
            ) : (
              <div className="employee-list">
                {employees.map(emp => (
                  <div key={emp.id} className="employee-list-item">
                    <div className="employee-info">
                      <h4>{emp.name}</h4>
                      <p>{emp.department} • {emp.role}</p>
                    </div>
                    <div className="item-actions">
                      <button className="action-btn edit" onClick={() => setEditingEmployee(emp)}>
                        <Edit2 size={16} />
                      </button>
                      <button className="action-btn delete" onClick={() => handleDeleteEmployee(emp.id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
