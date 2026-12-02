import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Shield, Users, Database, CheckCircle, LogOut, Edit, MapPin, Upload, BarChart3, Truck, Search, Calendar, Image as ImageIcon, Trash2 } from 'lucide-react';

export default function AdminApp() {
  const [activeTab, setActiveTab] = useState('orders');
  const [message, setMessage] = useState('');
  
  const [users, setUsers] = useState([]);
  const [masterProducts, setMasterProducts] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [globalOrders, setGlobalOrders] = useState([]);
  
  const [staffForm, setStaffForm] = useState({ name: '', email: '', password: '', role: 'retailer', shopName: '', retailerCategory: 'Groceries', customCategory: '', address: '', contactNumber: '', lat: '', lng: '' });
  const [masterForm, setMasterForm] = useState({ name: '', description: '', category: 'Groceries', customCategory: '', imageUrl: '' });
  const [approvalPrices, setApprovalPrices] = useState({});
  const [editingUser, setEditingUser] = useState(null);
  const [editingMaster, setEditingMaster] = useState(null);
  
  // FILTERS
  const [orderFilter, setOrderFilter] = useState({ startDate: '', endDate: '', retailerId: '' });
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('All');

  const API_URL = import.meta.env.VITE_API_URL || '';
  const getAuth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });

  useEffect(() => {
    setMessage('');
    
    // Always fetch users so Retailer names & Fleet agents are available on every tab
    fetchUsers();
    if (activeTab === 'catalog') fetchMasterProducts();
    if (activeTab === 'approvals') fetchApprovals();
    if (activeTab === 'orders' || activeTab === 'summary') fetchGlobalOrders();

    // Background Auto-Sync every 5 seconds
    const interval = setInterval(() => {
      if (activeTab === 'orders' || activeTab === 'summary') {
        fetchGlobalOrders();
        fetchUsers();
      }
      if (activeTab === 'approvals') fetchApprovals();
    }, 5000);

    return () => clearInterval(interval);
  }, [activeTab, orderFilter]);

  const fetchUsers = async () => { try { setUsers((await axios.get(`${API_URL}/api/admin/users`, getAuth())).data || []); } catch (err) { setUsers([]); } };
  const fetchMasterProducts = async () => { try { setMasterProducts((await axios.get(`${API_URL}/api/admin/master-products`, getAuth())).data || []); } catch (err) { setMasterProducts([]); } };
  const fetchApprovals = async () => { 
    try { 
      const res = await axios.get(`${API_URL}/api/admin/pending-approvals`, getAuth()); 
      const safeData = Array.isArray(res.data) ? res.data : [];
      setApprovals(safeData);
      const prices = {}; safeData.forEach(p => prices[p._id] = p.retailerPrice); setApprovalPrices(prices);
    } catch (err) { setApprovals([]); } 
  };
  const fetchGlobalOrders = async () => { 
    try { 
      const query = new URLSearchParams();
      if (orderFilter.startDate) query.append('startDate', orderFilter.startDate);
      if (orderFilter.endDate) query.append('endDate', orderFilter.endDate);
      if (orderFilter.retailerId) query.append('retailerId', orderFilter.retailerId);
      setGlobalOrders((await axios.get(`${API_URL}/api/orders/all-orders?${query.toString()}`, getAuth())).data || []); 
    } catch (err) { setGlobalOrders([]); } 
  };

  // SMART DYNAMIC CATEGORIES
  const baseCategories = ['Groceries', 'Vegetables', 'Fruits', 'Dairy', 'Snacks', 'Beverages', 'Pharmacy', 'Meat & Seafood', 'Bakery', 'Personal Care', 'Home & Kitchen'];
  const dynamicCategories = Array.from(new Set([
    ...baseCategories,
    ...masterProducts.map(m => m.category),
    ...users.filter(u => u.role === 'retailer').map(u => u.retailerCategory)
  ])).filter(Boolean);

  const handleImageUpload = (e, formType) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (formType === 'master') setMasterForm({ ...masterForm, imageUrl: reader.result });
        if (formType === 'editMaster') setEditingMaster({ ...editingMaster, imageUrl: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    const payload = { ...staffForm };
    if (payload.retailerCategory === 'CUSTOM') payload.retailerCategory = payload.customCategory;

    try { 
      await axios.post(`${API_URL}/api/auth/admin-create-staff`, payload, getAuth()); 
      setMessage("Staff Created Successfully!"); 
      setStaffForm({ name: '', email: '', password: '', role: 'retailer', shopName: '', retailerCategory: 'Groceries', customCategory: '', address: '', contactNumber: '', lat: '', lng: '' });
      fetchUsers();
    } catch (err) { setMessage(err.response?.data?.message || 'Error creating staff'); }
  };

  const handleCreateMaster = async (e) => {
    e.preventDefault();
    const payload = { ...masterForm };
    if (payload.category === 'CUSTOM') payload.category = payload.customCategory;

    try { 
      await axios.post(`${API_URL}/api/admin/master-products`, payload, getAuth()); 
      setMessage('Master product added!'); 
      setMasterForm({ name: '', description: '', category: 'Groceries', customCategory: '', imageUrl: '' }); 
      fetchMasterProducts(); 
    } catch (err) {}
  };

  const handleUpdateMaster = async (e) => {
    e.preventDefault();
    const payload = { ...editingMaster };
    if (payload.category === 'CUSTOM') payload.category = payload.customCategory;

    try {
      await axios.put(`${API_URL}/api/admin/master-products/${editingMaster._id}`, payload, getAuth());
      setMessage('Master Product Updated Successfully!');
      setEditingMaster(null);
      fetchMasterProducts();
    } catch (err) { setMessage(err.response?.data?.message || 'Error updating product'); }
  };

  const handleApproval = async (id, action) => {
    try { await axios.put(`${API_URL}/api/admin/approve-product/${id}`, { action, sellingPrice: approvalPrices[id] }, getAuth()); fetchApprovals(); } catch (err) {}
  };

  // --- USER DIRECTORY ACTIONS ---
  const handleUpdateUser = async (e) => {
    e.preventDefault();
    try { 
      await axios.put(`${API_URL}/api/admin/users/${editingUser._id}`, editingUser, getAuth()); 
      setMessage('User Updated Successfully!');
      setEditingUser(null); 
      fetchUsers(); 
    } catch (err) {
      setMessage('Error updating user');
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm("CRITICAL WARNING: Are you sure you want to permanently delete this user? This cannot be undone.")) return;
    try {
      await axios.delete(`${API_URL}/api/admin/users/${userId}`, getAuth());
      setMessage('User Deleted Successfully');
      fetchUsers();
    } catch (err) {
      setMessage('Error deleting user');
    }
  };

  const handleAssignAgent = async (orderId, agentId) => {
    if (!agentId) return;
    try {
      await axios.put(`${API_URL}/api/orders/${orderId}/assign`, { agentId }, getAuth());
      setMessage('Fleet Agent Successfully Dispatched!');
      fetchGlobalOrders(); 
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setMessage('Failed to assign agent.');
    }
  };

  // --- DATA AGGREGATIONS ---
  const groupedOrders = {};
  let totalPlatformDeliveryFees = 0; let totalPlatformMarginItems = 0; let totalCustomerPaid = 0;

  if (Array.isArray(globalOrders)) {
    globalOrders.forEach(order => {
      let orderItemsTotalOurPrice = 0;
      if (order.subOrders) {
        order.subOrders.forEach(sub => {
          const rawRetailer = sub.retailerId;
          const rId = (typeof rawRetailer === 'object' ? rawRetailer?._id : rawRetailer) || 'unassigned';
          const matchedUser = users.find(u => u._id === rId);

          const shopName = (typeof rawRetailer === 'object' && rawRetailer?.shopName) || matchedUser?.shopName || 'Unknown Shop';
          const retailerName = (typeof rawRetailer === 'object' && rawRetailer?.name) || matchedUser?.name || 'Unknown Retailer';

          if (!groupedOrders[rId]) {
            groupedOrders[rId] = {
              shopName,
              retailerName,
              subOrders: [],
              totalOurPrice: 0,
              totalTheirPrice: 0
            };
          }
          
          let subOurPrice = 0; let subTheirPrice = 0;
          if (sub.items) {
            sub.items.forEach(item => { const qty = item.cartQty || 1; subOurPrice += (item.price || 0) * qty; subTheirPrice += (item.retailerPrice || item.price || 0) * qty; });
          }
          orderItemsTotalOurPrice += subOurPrice; groupedOrders[rId].totalOurPrice += subOurPrice; groupedOrders[rId].totalTheirPrice += subTheirPrice; totalPlatformMarginItems += (subOurPrice - subTheirPrice);
          groupedOrders[rId].subOrders.push({
            parentOrderId: order._id,
            displayOrderId: order.orderId || order._id?.slice(-6).toUpperCase() || 'N/A',
            date: order.createdAt,
            customerName: order.customerId?.name || 'Unknown',
            retailerName,
            shopName,
            status: sub.status,
            items: sub.items || [],
            ourPrice: subOurPrice,
            theirPrice: subTheirPrice
          });
        });
      }
      totalCustomerPaid += (order.totalAmount || 0);
      const calculatedFee = (order.totalAmount || 0) - orderItemsTotalOurPrice;
      if (calculatedFee > 0) totalPlatformDeliveryFees += calculatedFee;
    });
  }

  const filteredUsers = users.filter(u => {
    const matchesSearch = (u.name + u.email + (u.shopName||'') + (u.contactNumber||'')).toLowerCase().includes(userSearch.toLowerCase());
    const matchesRole = userRoleFilter === 'All' || u.role === userRoleFilter;
    return matchesSearch && matchesRole;
  });
  const retailersOnly = users.filter(u => u.role === 'retailer');
  const agentsOnly = users.filter(u => u.role === 'delivery_agent');

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col md:flex-row relative">
      
      {/* EDIT USER MODAL */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-lg shadow-2xl">
            <h2 className="text-xl font-bold mb-4">Edit User Profile</h2>
            <form onSubmit={handleUpdateUser} className="space-y-4">
              <input type="text" placeholder="Name" value={editingUser.name} onChange={e => setEditingUser({...editingUser, name: e.target.value})} className="w-full p-3 border rounded-lg outline-none" required/>
              <input type="email" placeholder="Email" value={editingUser.email} onChange={e => setEditingUser({...editingUser, email: e.target.value})} className="w-full p-3 border rounded-lg outline-none" required/>
              <input type="text" placeholder="Contact Number" value={editingUser.contactNumber || ''} onChange={e => setEditingUser({...editingUser, contactNumber: e.target.value})} className="w-full p-3 border rounded-lg outline-none" />
              {editingUser.role === 'retailer' && (
                <input type="text" placeholder="Shop Name" value={editingUser.shopName || ''} onChange={e => setEditingUser({...editingUser, shopName: e.target.value})} className="w-full p-3 border rounded-lg outline-none" />
              )}
              <div className="flex gap-4 mt-6">
                <button type="submit" className="flex-1 bg-indigo-600 text-white py-3 rounded-lg font-bold">Save Changes</button>
                <button type="button" onClick={() => setEditingUser(null)} className="flex-1 bg-gray-300 text-gray-800 py-3 rounded-lg font-bold">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MASTER CATALOG MODAL */}
      {editingMaster && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-lg shadow-2xl animate-fade-in">
            <h2 className="text-xl font-bold mb-4 text-indigo-900">Edit Master Product</h2>
            <form onSubmit={handleUpdateMaster} className="space-y-4">
              <input type="text" placeholder="Product Name" value={editingMaster.name} onChange={e => setEditingMaster({...editingMaster, name: e.target.value})} className="w-full p-3 border rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" required/>
              
              <select value={editingMaster.category} onChange={(e) => setEditingMaster({...editingMaster, category: e.target.value})} className="w-full p-3 border rounded-lg bg-white outline-none focus:ring-2 focus:ring-indigo-500">
                {dynamicCategories.map(c => <option key={c} value={c}>{c}</option>)}
                <option value="CUSTOM">➕ Add Custom Category</option>
              </select>
              {editingMaster.category === 'CUSTOM' && (
                <input type="text" placeholder="Type Custom Category" required value={editingMaster.customCategory} onChange={(e) => setEditingMaster({...editingMaster, customCategory: e.target.value})} className="w-full p-3 border rounded-lg outline-none bg-indigo-50 focus:ring-2 focus:ring-indigo-500" />
              )}

              <input type="text" placeholder="Description" value={editingMaster.description} onChange={e => setEditingMaster({...editingMaster, description: e.target.value})} className="w-full p-3 border rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" />
              
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                <label className="block text-xs font-bold text-gray-500 mb-2">Update Image</label>
                <input type="text" placeholder="Paste Image URL" value={editingMaster.imageUrl} onChange={(e) => setEditingMaster({...editingMaster, imageUrl: e.target.value})} className="w-full p-2 border rounded-lg outline-none mb-2 text-sm" />
                <div className="text-center font-bold text-gray-400 text-xs mb-2">OR</div>
                <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, 'editMaster')} className="w-full text-xs text-gray-500 file:mr-4 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-indigo-100 file:text-indigo-700" />
              </div>

              <div className="flex gap-4 mt-6">
                <button type="submit" className="flex-1 bg-green-600 text-white py-3 rounded-lg font-bold shadow-md hover:bg-green-700">Save Changes</button>
                <button type="button" onClick={() => setEditingMaster(null)} className="flex-1 bg-gray-300 text-gray-800 py-3 rounded-lg font-bold hover:bg-gray-400">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SIDEBAR NAVIGATION */}
      <div className="w-full md:w-64 bg-gray-900 text-white min-h-full p-4 shadow-xl z-10 flex flex-col">
        <div className="flex items-center gap-2 mb-8 mt-4 px-2"><Shield className="w-8 h-8 text-pink-500"/><h1 className="text-xl font-extrabold tracking-widest uppercase">Admin Core</h1></div>
        <nav className="space-y-2 flex-1">
          <button onClick={() => setActiveTab('summary')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeTab === 'summary' ? 'bg-indigo-600' : 'hover:bg-gray-800'}`}><BarChart3 className="w-5 h-5"/> Financial Summary</button>
          <button onClick={() => setActiveTab('orders')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeTab === 'orders' ? 'bg-indigo-600' : 'hover:bg-gray-800'}`}><MapPin className="w-5 h-5"/> Live Orders</button>
          <button onClick={() => setActiveTab('agents')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeTab === 'agents' ? 'bg-indigo-600' : 'hover:bg-gray-800'}`}><Truck className="w-5 h-5"/> Agent Logistics</button>
          <div className="border-t border-gray-700 my-4"></div>
          <button onClick={() => setActiveTab('staff')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeTab === 'staff' ? 'bg-indigo-600' : 'hover:bg-gray-800'}`}><Users className="w-5 h-5"/> Create Staff</button>
          <button onClick={() => setActiveTab('users')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeTab === 'users' ? 'bg-indigo-600' : 'hover:bg-gray-800'}`}><Search className="w-5 h-5"/> Directory</button>
          <div className="border-t border-gray-700 my-4"></div>
          <button onClick={() => setActiveTab('catalog')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeTab === 'catalog' ? 'bg-indigo-600' : 'hover:bg-gray-800'}`}><Database className="w-5 h-5"/> Master Catalog</button>
          <button onClick={() => setActiveTab('approvals')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeTab === 'approvals' ? 'bg-indigo-600' : 'hover:bg-gray-800'}`}><CheckCircle className="w-5 h-5"/> Approvals</button>
        </nav>
        <button onClick={() => { localStorage.clear(); window.location.href='/'; }} className="w-full mt-8 bg-red-600 py-3 rounded-lg font-bold hover:bg-red-700 flex justify-center items-center gap-2 shadow-lg"><LogOut className="w-4 h-4"/> Logout</button>
      </div>

      <div className="flex-1 p-4 md:p-8 h-screen overflow-y-auto">
        {message && <div className="mb-6 p-4 rounded-lg bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold flex justify-between items-center">{message} <button onClick={()=>setMessage('')} className="text-indigo-500 hover:text-indigo-800">X</button></div>}

        {/* TAB 1: FINANCIAL SUMMARY */}
        {activeTab === 'summary' && (
          <div className="animate-fade-in">
            <h2 className="text-3xl font-black text-gray-800 mb-6">Financial Summary</h2>
            <div className="flex flex-wrap items-end gap-4 mb-8 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
              <div><label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Start Date</label><input type="date" value={orderFilter.startDate} onChange={e=>setOrderFilter({...orderFilter, startDate: e.target.value})} className="border border-gray-300 p-2 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" /></div>
              <div><label className="block text-xs font-bold text-gray-500 mb-1 uppercase">End Date</label><input type="date" value={orderFilter.endDate} onChange={e=>setOrderFilter({...orderFilter, endDate: e.target.value})} className="border border-gray-300 p-2 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" /></div>
