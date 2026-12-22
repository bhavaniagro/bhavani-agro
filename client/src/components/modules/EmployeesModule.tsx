import React, { useState, useEffect } from 'react';
import { UserCheck, Plus, Search, Phone, Briefcase, Edit, Trash2 } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ConfirmModal } from '../modals/ConfirmModal';
import { Employee } from '../../types/erp';
import { ModuleHeader } from '../common/ModuleHeader';
import { CustomSelect } from '../common/CustomSelect';
import { sortByLatest } from '../../utils/sortUtils';

export const EmployeesModule: React.FC = () => {
  const { employees, addEmployee, updateEmployee, deleteEmployee } = useERP();
  const [deptFilter, setDeptFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deletingEmployeeId, setDeletingEmployeeId] = useState<string | null>(null);

  // Form State
  const [empCode, setEmpCode] = useState('');
  const [empName, setEmpName] = useState('');
  const [empDept, setEmpDept] = useState('Production');
  const [empRole, setEmpRole] = useState('');
  const [empMobile, setEmpMobile] = useState('');
  const [empDate, setEmpDate] = useState(new Date().toISOString().split('T')[0]);
  const [empSalary, setEmpSalary] = useState<number | ''>('');

  const resetEmployeeForm = () => {
    setEmpCode(`EMP-2609-0${employees.length + 1}`);
    setEmpName('');
    setEmpDept('Production');
    setEmpRole('');
    setEmpMobile('');
    setEmpDate(new Date().toISOString().split('T')[0]);
    setEmpSalary('');
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showAddModal) setShowAddModal(false);
        if (editingEmployee) setEditingEmployee(null);
        if (deletingEmployeeId) setDeletingEmployeeId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAddModal, editingEmployee, deletingEmployeeId]);

  const departments = ['All', 'Production', 'Sales', 'Purchase', 'Accounts', 'Warehouse', 'Dispatch', 'Administration'];

  const filteredEmployees = sortByLatest(employees.filter(e => {
    const matchesDept = deptFilter === 'All' || e.department === deptFilter;
    const matchesSearch = e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.employeeCode.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesDept && matchesSearch;
  }));

  const totalPayroll = employees.reduce((acc, curr) => acc + curr.monthlySalary, 0);

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    await addEmployee({
      employeeCode: empCode || `EMP-2609-0${employees.length + 1}`,
      name: empName,
      department: empDept as any,
      role: empRole,
      mobile: empMobile,
      joiningDate: empDate,
      monthlySalary: Number(empSalary),
      status: 'Active'
    });
    setShowAddModal(false);
    resetEmployeeForm();
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;
    const targetEmp = editingEmployee;
    setEditingEmployee(null);
    await updateEmployee(targetEmp.id, targetEmp);
  };

  const handleDeleteEmployeeConfirm = async () => {
    if (!deletingEmployeeId) return;
    const id = deletingEmployeeId;
    setDeletingEmployeeId(null);
    await deleteEmployee(id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <ModuleHeader
        tabs={
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-neutral-200 pb-3">
            <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto p-1 bg-neutral-100 rounded-lg">
              {departments.map(d => (
                <button
                  key={d}
                  onClick={() => setDeptFilter(d)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    deptFilter === d ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search employee..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="text-xs pl-8 pr-3 py-1.5 bg-white border border-neutral-200 rounded-md w-full outline-none text-neutral-800"
              />
            </div>
          </div>
        }
      >
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              Staff &amp; Workforce Directory
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">
              ₹{totalPayroll.toLocaleString('en-IN')} Monthly Payroll
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Plant management across departments: Production, Sales, Purchase, Warehouse, Accounts, and Dispatch.
          </p>
        </div>

        <button
          onClick={() => {
            resetEmployeeForm();
            setShowAddModal(true);
          }}
          className="px-3.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap self-start md:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Employee</span>
        </button>
      </ModuleHeader>

      {/* Employees Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
        <table className="w-full text-xs text-center">
          <thead>
            <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600">
              <th className="text-center p-3">Emp Code &amp; Name</th>
              <th className="text-center p-3">Department</th>
              <th className="text-center p-3">Role / Designation</th>
              <th className="text-center p-3">Contact</th>
              <th className="text-center p-3">Joining Date</th>
              <th className="p-3 text-center">Monthly Salary (₹)</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {filteredEmployees.map(emp => (
              <tr key={emp.id} className="hover:bg-neutral-50/70 transition-colors">
                <td className="text-center p-3">
                  <div className="font-bold text-neutral-900">{emp.name}</div>
                  <div className="text-[10px] text-neutral-400 font-mono">{emp.employeeCode}</div>
                </td>
                <td className="text-center p-3 text-neutral-700">{emp.department}</td>
                <td className="text-center p-3 font-medium text-neutral-900">{emp.role}</td>
                <td className="text-center p-3 font-mono text-neutral-600">{emp.mobile}</td>
                <td className="text-center p-3 text-neutral-600">{emp.joiningDate}</td>
                <td className="p-3 text-center font-mono tabular-nums font-bold text-neutral-900">
                  ₹{emp.monthlySalary.toLocaleString('en-IN')}
                </td>
                <td className="p-3 text-center">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase">
                    {emp.status}
                  </span>
                </td>
                <td className="p-3 text-center whitespace-nowrap">
                  <div className="flex items-center justify-center gap-1.5">
                    <button
                      onClick={() => setEditingEmployee(emp)}
                      className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer shadow-2xs"
                      title="Edit Employee"
                    >
                      <Edit className="w-3.5 h-3.5 text-neutral-600" />
                    </button>
                    <button
                      onClick={() => setDeletingEmployeeId(emp.id)}
                      className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer shadow-2xs"
                      title="Delete Employee"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredEmployees.length === 0 && (
              <tr>
                <td colSpan={8} className="p-8 text-center text-neutral-500">
                  <p className="mb-2 text-xs">No Employees found.</p>
                  <button
                    type="button"
                    onClick={() => {
                      resetEmployeeForm();
                      setShowAddModal(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add First Employee</span>
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ADD EMPLOYEE MODAL */}
      {showAddModal && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setShowAddModal(false); }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-md p-5 text-xs my-auto"
          >
            <h3 className="text-sm font-bold text-neutral-900 mb-3">Add New Employee</h3>
            <form onSubmit={handleCreateEmployee} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Emp Code <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    value={empCode}
                    onChange={(e) => setEmpCode(e.target.value)}
                    className="w-full border border-neutral-300 rounded p-2 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Full Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    className="w-full border border-neutral-300 rounded p-2"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Department</label>
                  <CustomSelect
                    value={empDept}
                    onChange={setEmpDept}
                    options={departments.filter(d => d !== 'All')}
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Role / Designation <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    value={empRole}
                    onChange={(e) => setEmpRole(e.target.value)}
                    className="w-full border border-neutral-300 rounded p-2"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Mobile <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    value={empMobile}
                    onChange={(e) => setEmpMobile(e.target.value)}
                    className="w-full border border-neutral-300 rounded p-2 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Monthly Salary (₹) <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    value={empSalary}
                    onChange={(e) => setEmpSalary(Number(e.target.value))}
                    className="w-full border border-neutral-300 rounded p-2 font-mono"
                    required
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 border border-neutral-300 rounded text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white font-semibold rounded cursor-pointer shadow-xs"
                >
                  Add Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT EMPLOYEE MODAL */}
      {editingEmployee && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditingEmployee(null); }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-md p-5 text-xs my-auto"
          >
            <h3 className="text-sm font-bold text-neutral-900 mb-3">Edit Employee {editingEmployee.employeeCode}</h3>
            <form onSubmit={handleUpdateEmployee} className="space-y-3">
              <div>
                <label className="block text-neutral-700 font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  value={editingEmployee.name}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, name: e.target.value })}
                  className="w-full border border-neutral-300 rounded p-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Department</label>
                  <CustomSelect
                    value={editingEmployee.department}
                    onChange={(val) => setEditingEmployee({ ...editingEmployee, department: val as any })}
                    options={departments.filter(d => d !== 'All')}
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Role / Designation</label>
                  <input
                    type="text"
                    value={editingEmployee.role}
                    onChange={(e) => setEditingEmployee({ ...editingEmployee, role: e.target.value })}
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Mobile</label>
                  <input
                    type="text"
                    value={editingEmployee.mobile}
                    onChange={(e) => setEditingEmployee({ ...editingEmployee, mobile: e.target.value })}
                    className="w-full border border-neutral-300 rounded p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Monthly Salary (₹)</label>
                  <input
                    type="number"
                    value={editingEmployee.monthlySalary}
                    onChange={(e) => setEditingEmployee({ ...editingEmployee, monthlySalary: Number(e.target.value) })}
                    className="w-full border border-neutral-300 rounded p-2 font-mono"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingEmployee(null)}
                  className="px-3 py-1.5 border border-neutral-300 rounded text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded cursor-pointer shadow-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      <ConfirmModal
        isOpen={!!deletingEmployeeId}
        title="Delete Employee Record"
        message="Are you sure you want to delete this employee record?"
        confirmText="Delete"
        onConfirm={handleDeleteEmployeeConfirm}
        onClose={() => setDeletingEmployeeId(null)}
      />
    </div>
  );
};
