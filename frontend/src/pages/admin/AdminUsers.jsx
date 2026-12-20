import React, { useState, useEffect } from 'react'
import { adminAPI, doctorsAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import { formatDate } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiUsers,
  FiSearch,
  FiFilter,
  FiCheckCircle,
  FiXCircle,
  FiShield,
  FiUserCheck,
  FiRefreshCw,
  FiEdit2,
} from 'react-icons/fi'

export const AdminUsers = () => {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  // Edit role modal state
  const [selectedUser, setSelectedUser] = useState(null)
  const [newRole, setNewRole] = useState('')
  const [savingRole, setSavingRole] = useState(false)

  const fetchUsers = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await adminAPI.getUsers()
      setUsers(Array.isArray(data) ? data : data.users || data.items || [])
    } catch (err) {
      console.error('Failed to fetch users:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve user directory.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  const handleToggleStatus = async (user) => {
    const action = user.is_active ? 'deactivate' : 'activate'
    try {
      if (user.is_active) {
        await adminAPI.deactivateUser(user.id)
        toast.success(`Account for ${user.full_name || user.email} deactivated.`)
      } else {
        await adminAPI.activateUser(user.id)
        toast.success(`Account for ${user.full_name || user.email} activated.`)
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, is_active: !user.is_active } : u))
      )
    } catch (err) {
      console.error(`Failed to ${action} user:`, err)
      toast.error(err.response?.data?.detail || `Failed to ${action} user.`)
    }
  }

  const handleOpenRoleModal = (user) => {
    setSelectedUser(user)
    setNewRole(user.role)
  }

  const handleSaveRole = async () => {
    if (!selectedUser || !newRole) return
    setSavingRole(true)
    try {
      await adminAPI.changeRole(selectedUser.id, newRole)
      toast.success(`Updated role for ${selectedUser.full_name || selectedUser.email} to ${newRole}.`)
      setUsers((prev) =>
        prev.map((u) => (u.id === selectedUser.id ? { ...u, role: newRole } : u))
      )
      setSelectedUser(null)
    } catch (err) {
      console.error('Failed to update role:', err)
      toast.error(err.response?.data?.detail || 'Failed to update user role.')
    } finally {
      setSavingRole(false)
    }
  }

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.toLowerCase()
    const matchesSearch =
      (u.full_name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.role || '').toLowerCase().includes(q)

    const matchesRole = roleFilter === 'all' || u.role === roleFilter
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && u.is_active) ||
      (statusFilter === 'inactive' && !u.is_active)

    return matchesSearch && matchesRole && matchesStatus
  })

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold uppercase tracking-wider">
            Governance & RBAC
          </span>
          <h1 className="text-2xl font-black text-slate-900 mt-2">User Account Directory</h1>
          <p className="text-slate-500 text-xs mt-1">
            Manage credentials, activate/deactivate access, and oversee authorized clinical roles.
          </p>
        </div>
        <button
          onClick={fetchUsers}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors self-start md:self-auto"
        >
          <FiRefreshCw className="w-3.5 h-3.5" /> Refresh List
        </button>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <FiSearch className="absolute left-3.5 top-3.5 text-slate-400 w-4 h-4" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, or role..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
          />
        </div>

        <div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none text-slate-700"
          >
            <option value="all">All Roles (Doctor, Patient, Admin)</option>
            <option value="doctor">Doctors only</option>
            <option value="patient">Patients only</option>
            <option value="admin">Administrators only</option>
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none text-slate-700"
          >
            <option value="all">All Statuses (Active & Suspended)</option>
            <option value="active">Active Accounts</option>
            <option value="inactive">Suspended / Inactive</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      {loading ? (
        <LoadingSpinner text="Retrieving verified user registry..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchUsers} />
      ) : filteredUsers.length === 0 ? (
        <EmptyState
          icon={FiUsers}
          title="No users found"
          description="Try broadening your filter criteria or search query."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-6 py-3.5">User / Full Name</th>
                  <th className="px-6 py-3.5">Email Address</th>
                  <th className="px-6 py-3.5">Role</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Registered</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-xs uppercase">
                          {(u.full_name || u.email || 'U')[0]}
                        </div>
                        <span>{u.full_name || 'Unnamed Account'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-600 font-mono text-[11px]">{u.email}</td>
                    <td className="px-6 py-4">
                      <Badge
                        variant={
                          u.role === 'admin'
                            ? 'purple'
                            : u.role === 'doctor'
                            ? 'teal'
                            : 'blue'
                        }
                      >
                        {u.role ? u.role.toUpperCase() : 'UNKNOWN'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <FiCheckCircle className="w-3.5 h-3.5" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-500 font-semibold">
                          <FiXCircle className="w-3.5 h-3.5" /> Deactivated
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-500">
                      {formatDate(u.created_at)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => handleOpenRoleModal(u)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold transition-colors inline-flex items-center gap-1"
                        >
                          <FiEdit2 className="w-3 h-3" /> Role
                        </button>
                        <button
                          onClick={() => handleToggleStatus(u)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                            u.is_active
                              ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200'
                              : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200'
                          }`}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Role Change Modal */}
      {selectedUser && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedUser(null)}
          title={`Modify Role for ${selectedUser.full_name || selectedUser.email}`}
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Select the system role to assign to this account. Role changes immediately affect authorization permissions.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
              >
                <option value="patient">Patient</option>
                <option value="doctor">Doctor / Clinician</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRole}
                disabled={savingRole}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {savingRole ? 'Saving...' : 'Update Role'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

export default AdminUsers
