"use client";

import { useEffect, useState } from "react";
import { 
  getAdmins, 
  addAdmin, 
  updateAdmin, 
  deleteAdmin, 
  type AdminUser 
} from "@/lib/admins-store";
import { 
  IconUserPlus, 
  IconUsers, 
  IconShield, 
  IconSearch, 
  IconTrash, 
  IconEdit, 
  IconMail, 
  IconX, 
  IconLock,
  IconCheck,
  IconAlertCircle,
  IconUserCheck,
  IconUserCancel
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AddAdminPage() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  // Form dialog states
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);
  
  // Form fields state
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formRole, setFormRole] = useState<AdminUser["role"]>("Admin");
  const [formStatus, setFormStatus] = useState<AdminUser["status"]>("Active");
  
  // Feedback states
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Load admins on mount
  useEffect(() => {
    setAdmins(getAdmins());
  }, []);

  const refreshAdmins = () => {
    setAdmins(getAdmins());
  };

  const handleOpenAddDialog = () => {
    setEditingAdmin(null);
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setFormRole("Admin");
    setFormStatus("Active");
    setErrorMessage("");
    setIsDialogOpen(true);
  };

  const handleOpenEditDialog = (admin: AdminUser) => {
    setEditingAdmin(admin);
    setFormName(admin.name);
    setFormEmail(admin.email);
    setFormPassword(""); // Password optional on edit
    setFormRole(admin.role);
    setFormStatus(admin.status);
    setErrorMessage("");
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingAdmin(null);
  };

  const handleStatusToggle = (admin: AdminUser) => {
    const newStatus = admin.status === "Active" ? "Inactive" : "Active";
    updateAdmin(admin.id, { status: newStatus });
    showNotification(`Status updated for ${admin.name}`);
    refreshAdmins();
  };

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete admin "${name}"? This cannot be undone.`)) {
      const deleted = deleteAdmin(id);
      if (deleted) {
        showNotification(`Admin "${name}" deleted successfully.`);
        refreshAdmins();
      }
    }
  };

  const showNotification = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 4000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!formName.trim()) {
      setErrorMessage("Please enter a full name.");
      return;
    }
    if (!formEmail.trim() || !formEmail.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (!editingAdmin && !formPassword) {
      setErrorMessage("Password is required for new administrators.");
      return;
    }

    if (editingAdmin) {
      // Update
      const updated = updateAdmin(editingAdmin.id, {
        name: formName.trim(),
        email: formEmail.trim(),
        role: formRole,
        status: formStatus,
      });
      if (updated) {
        showNotification(`Admin "${formName}" updated successfully.`);
        handleCloseDialog();
        refreshAdmins();
      } else {
        setErrorMessage("Failed to update admin account.");
      }
    } else {
      // Create
      // Check if email already exists
      const emailExists = admins.some((a) => a.email.toLowerCase() === formEmail.trim().toLowerCase());
      if (emailExists) {
        setErrorMessage("An administrator with this email already exists.");
        return;
      }

      const created = addAdmin({
        name: formName.trim(),
        email: formEmail.trim(),
        role: formRole,
        status: formStatus,
      });
      if (created) {
        showNotification(`Admin "${formName}" created successfully.`);
        handleCloseDialog();
        refreshAdmins();
      } else {
        setErrorMessage("Failed to create admin account.");
      }
    }
  };

  // Filter & Search Logic
  const filteredAdmins = admins.filter((admin) => {
    const matchesSearch = 
      admin.name.toLowerCase().includes(search.toLowerCase()) ||
      admin.email.toLowerCase().includes(search.toLowerCase());
    
    const matchesRole = roleFilter === "All" || admin.role === roleFilter;
    const matchesStatus = statusFilter === "All" || admin.status === statusFilter;
    
    return matchesSearch && matchesRole && matchesStatus;
  });

  // Stats calculation
  const totalCount = admins.length;
  const activeCount = admins.filter((a) => a.status === "Active").length;
  const superAdminCount = admins.filter((a) => a.role === "Super Admin").length;
  const editorCount = admins.filter((a) => a.role === "Editor").length;

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-AU", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  const getRoleBadgeClass = (role: AdminUser["role"]) => {
    switch (role) {
      case "Super Admin":
        return "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-sm";
      case "Admin":
        return "bg-sky-50 text-sky-700 border border-sky-200 shadow-sm";
      case "Editor":
        return "bg-teal-50 text-teal-700 border border-teal-200 shadow-sm";
      default:
        return "bg-slate-50 text-slate-700 border border-slate-200 shadow-sm";
    }
  };

  // Avatar Initials + Gradient Colors
  const getAvatarFallback = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  const getAvatarGradient = (name: string) => {
    const sum = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const index = sum % 4;
    switch (index) {
      case 0:
        return "from-indigo-500 to-purple-500 text-white";
      case 1:
        return "from-blue-500 to-sky-500 text-white";
      case 2:
        return "from-teal-500 to-emerald-500 text-white";
      default:
        return "from-pink-500 to-rose-500 text-white";
    }
  };

  return (
    <div className="flex-1 p-6 md:p-8 space-y-8 bg-[#E8F1F8] min-h-screen text-slate-800">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight leading-none uppercase">
            Administrators
          </h1>
          <p className="text-slate-500 text-sm mt-2 font-medium">
            Manage administrative user roles, access control, and active accounts.
          </p>
        </div>
        <Button 
          onClick={handleOpenAddDialog}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-wider rounded-xl py-5 px-6 shadow-lg shadow-indigo-600/10 flex items-center gap-2"
        >
          <IconUserPlus className="w-4 h-4" />
          <span>Add Admin</span>
        </Button>
      </div>

      {/* Success Notification Alert */}
      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-2xl flex items-center gap-3 shadow-md animate-in fade-in slide-in-from-top-4 duration-300">
          <IconCheck className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <span className="text-xs font-bold uppercase tracking-wide">{successMessage}</span>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 border border-indigo-100">
            <IconUsers className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Admins</div>
            <div className="text-2xl font-black text-slate-900 leading-none mt-1">{totalCount}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 border border-emerald-100">
            <IconUserCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Admins</div>
            <div className="text-2xl font-black text-slate-900 leading-none mt-1">{activeCount}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center text-purple-600 border border-purple-100">
            <IconShield className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Super Admins</div>
            <div className="text-2xl font-black text-slate-900 leading-none mt-1">{superAdminCount}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
          <div className="w-12 h-12 bg-teal-50 rounded-xl flex items-center justify-center text-teal-600 border border-teal-100">
            <IconUserCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Editors</div>
            <div className="text-2xl font-black text-slate-900 leading-none mt-1">{editorCount}</div>
          </div>
        </div>
      </div>

      {/* Main List & Filters Section */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden">
        {/* Filter Toolbar */}
        <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50">
          {/* Search bar */}
          <div className="relative flex-1 max-w-md">
            <IconSearch className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input 
              type="text" 
              placeholder="Search by name or email..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-11 h-11 border-slate-200 bg-white rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:border-transparent text-sm"
            />
          </div>
          
          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Role</label>
              <select 
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="h-10 px-3 border border-slate-200 bg-white rounded-xl text-xs font-bold text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Roles</option>
                <option value="Super Admin">Super Admin</option>
                <option value="Admin">Admin</option>
                <option value="Editor">Editor</option>
              </select>
            </div>
            
            <div className="flex items-center gap-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Status</label>
              <select 
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 px-3 border border-slate-200 bg-white rounded-xl text-xs font-bold text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>

        {/* Admins Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/20">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Administrator</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Role</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Joined Date</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAdmins.length > 0 ? (
                filteredAdmins.map((admin) => (
                  <tr key={admin.id} className="hover:bg-slate-50/40 transition-colors">
                    {/* User profile details */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-full bg-gradient-to-tr ${getAvatarGradient(admin.name)} flex items-center justify-center font-bold text-sm tracking-wide shadow-sm`}>
                          {getAvatarFallback(admin.name)}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-800 leading-tight">{admin.name}</div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <IconMail className="w-3.5 h-3.5 text-slate-400" />
                            <span className="text-xs text-slate-500 font-medium">{admin.email}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    
                    {/* Role badge */}
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black tracking-wider uppercase ${getRoleBadgeClass(admin.role)}`}>
                        {admin.role}
                      </span>
                    </td>
                    
                    {/* Status pill/switch */}
                    <td className="px-6 py-4">
                      <button 
                        onClick={() => handleStatusToggle(admin)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase transition-all ${
                          admin.status === "Active" 
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100" 
                            : "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                        }`}
                      >
                        {admin.status === "Active" ? (
                          <>
                            <IconUserCheck className="w-3 h-3 text-emerald-600" />
                            <span>Active</span>
                          </>
                        ) : (
                          <>
                            <IconUserCancel className="w-3 h-3 text-amber-600" />
                            <span>Inactive</span>
                          </>
                        )}
                      </button>
                    </td>
                    
                    {/* Date */}
                    <td className="px-6 py-4 text-xs font-semibold text-slate-500">
                      {formatDate(admin.createdAt)}
                    </td>
                    
                    {/* Actions button group */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => handleOpenEditDialog(admin)}
                          title="Edit Admin"
                          className="p-2 hover:bg-indigo-50 hover:text-indigo-600 text-slate-400 rounded-xl transition-all"
                        >
                          <IconEdit className="w-4.5 h-4.5" />
                        </button>
                        <button 
                          onClick={() => handleDelete(admin.id, admin.name)}
                          title="Delete Admin"
                          className="p-2 hover:bg-rose-50 hover:text-rose-600 text-slate-400 rounded-xl transition-all"
                        >
                          <IconTrash className="w-4.5 h-4.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400 font-bold text-xs uppercase tracking-wider">
                    No administrators found matching criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Admin Dialog Modal */}
      {isDialogOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-100 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900 uppercase">
                  {editingAdmin ? "Edit Administrator" : "Add Administrator"}
                </h3>
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-1">
                  {editingAdmin ? `Updating admin account: ${editingAdmin.name}` : "Create a new portal administrator"}
                </p>
              </div>
              <button 
                onClick={handleCloseDialog}
                className="p-1.5 hover:bg-slate-100 rounded-xl transition-colors text-slate-400 hover:text-slate-700"
              >
                <IconX className="w-5 h-5" />
              </button>
            </div>
            
            {/* Modal Form */}
            <form onSubmit={handleSubmit}>
              <div className="p-6 space-y-4">
                {errorMessage && (
                  <div className="bg-rose-50 border border-rose-100 text-rose-800 p-3.5 rounded-xl flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                    <IconAlertCircle className="w-4.5 h-4.5 text-rose-600 flex-shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Name */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Full Name</label>
                  <Input 
                    type="text" 
                    placeholder="E.g., Jane Smith" 
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="h-11 border-slate-200 bg-slate-50/50 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:border-transparent text-sm"
                  />
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
                  <Input 
                    type="email" 
                    placeholder="jane.smith@sydneyfuneralprinting.com.au" 
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="h-11 border-slate-200 bg-slate-50/50 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:border-transparent text-sm"
                  />
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Password</label>
                    {editingAdmin && (
                      <span className="text-[9px] font-bold text-slate-400 italic">Leave empty to keep current</span>
                    )}
                  </div>
                  <div className="relative">
                    <IconLock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input 
                      type="password" 
                      placeholder={editingAdmin ? "••••••••" : "Enter account password"}
                      required={!editingAdmin}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      className="pl-10 h-11 border-slate-200 bg-slate-50/50 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:border-transparent text-sm"
                    />
                  </div>
                </div>

                {/* Role + Status row */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Role</label>
                    <select 
                      value={formRole}
                      onChange={(e) => setFormRole(e.target.value as any)}
                      className="w-full h-11 px-3 border border-slate-200 bg-slate-50/50 rounded-xl text-sm font-bold text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Super Admin">Super Admin</option>
                      <option value="Admin">Admin</option>
                      <option value="Editor">Editor</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</label>
                    <select 
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as any)}
                      className="w-full h-11 px-3 border border-slate-200 bg-slate-50/50 rounded-xl text-sm font-bold text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3">
                <Button 
                  type="button"
                  variant="outline" 
                  onClick={handleCloseDialog}
                  className="text-xs font-bold uppercase tracking-wider rounded-xl py-5 border-slate-200"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-xs font-bold uppercase tracking-wider rounded-xl py-5 shadow-md"
                >
                  {editingAdmin ? "Save Changes" : "Create Account"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
