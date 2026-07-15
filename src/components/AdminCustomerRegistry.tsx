import React, { useState, useEffect } from "react";
import { 
  Users, Search, Mail, User, Shield, Hash, Calendar, 
  ExternalLink, Loader2, RefreshCw, Filter, CheckCircle2, 
  Clock, XCircle, CreditCard, Gem, ChevronRight, Globe
} from "lucide-react";
import { collection, getDocs, query, orderBy, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { SimulatorService } from "../lib/simulator-service";

interface CustomerRecord {
  uid: string;
  name: string;
  username: string;
  email: string;
  role: string;
  premiumStatus?: "active" | "inactive";
  planName?: string;
  licenseKey?: string;
  boundDomain?: string; // New field
  registrationDate?: string;
  createdAt: any;
}

export const AdminCustomerRegistry: React.FC = () => {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState<"all" | "premium" | "free">("all");

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, "users"), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      const customerData = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      } as any));

      // Fetch all approved orders to find domain bindings
      const ordersQ = query(collection(db, "orders"), where("status", "==", "approved"));
      const ordersSnap = await getDocs(ordersQ);
      const orders = ordersSnap.docs.map(d => d.data());

      const dataWithBindings = customerData.map(c => {
        const userOrder = orders.find(o => o.email === c.email || o.userId === c.uid);
        return {
          ...c,
          boundDomain: userOrder?.boundDomain || null
        };
      });

      setCustomers(dataWithBindings);
    } catch (err) {
      console.error("Error fetching customers:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUnbindDomain = async (email: string) => {
    if (!window.confirm(`Are you sure you want to UNBIND the domain for ${email}? This will allow the customer to transfer their license to a new site.`)) return;
    
    setLoading(true);
    try {
      const ordersQ = query(collection(db, "orders"), where("email", "==", email), where("status", "==", "approved"));
      const snap = await getDocs(ordersQ);
      if (!snap.empty) {
        await SimulatorService.resetLicenseBinding(snap.docs[0].id);
        alert("Domain unbound successfully!");
        fetchCustomers();
      } else {
        alert("No active order found for this user.");
      }
    } catch (e: any) {
      alert(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const filteredCustomers = customers.filter(c => {
    const matchesSearch = 
      c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.uid?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesFilter = 
      filter === "all" ? true :
      filter === "premium" ? c.premiumStatus === "active" :
      c.premiumStatus !== "active";

    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative w-full sm:max-w-md group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
          <input 
            type="text"
            placeholder="Search by name, email, username or UID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 transition-all text-sm font-semibold"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button 
              onClick={() => setFilter("all")}
              className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all ${filter === "all" ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
            >
              All
            </button>
            <button 
              onClick={() => setFilter("premium")}
              className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all ${filter === "premium" ? "bg-white text-emerald-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
            >
              Premium
            </button>
            <button 
              onClick={() => setFilter("free")}
              className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all ${filter === "free" ? "bg-white text-slate-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
            >
              Free
            </button>
          </div>
          
          <button 
            onClick={fetchCustomers}
            disabled={loading}
            className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-500 transition-all shadow-sm disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-[2rem] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <th className="px-6 py-4">Customer / Identity</th>
                <th className="px-6 py-4">Account Status</th>
                <th className="px-6 py-4">Active Plan / License</th>
                <th className="px-6 py-4">Bound Domain</th>
                <th className="px-6 py-4">Registration Date</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Accessing Registry...</p>
                    </div>
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-20 text-center">
                    <div className="flex flex-col items-center gap-3 text-slate-300">
                      <Users className="w-12 h-12" />
                      <p className="text-sm font-semibold">No customers found matching your criteria.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr key={customer.uid} className="group hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center font-bold text-sm border border-slate-200 group-hover:border-blue-200 group-hover:bg-blue-50 group-hover:text-blue-600 transition-all">
                          {customer.name?.charAt(0) || "U"}
                        </div>
                        <div>
                          <div className="text-sm font-black text-slate-900 leading-tight flex items-center gap-1.5">
                            {customer.name}
                            <span className="text-[10px] font-mono text-slate-400 font-medium">@{customer.username}</span>
                          </div>
                          <div className="text-xs text-slate-500 font-medium mt-0.5">{customer.email}</div>
                          <div className="text-[9px] font-mono text-slate-400 mt-1 uppercase tracking-tighter">UID: {customer.uid}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${customer.premiumStatus === "active" ? "bg-emerald-500 animate-pulse" : "bg-slate-300"}`} />
                          <span className={`text-[10px] font-black uppercase tracking-wider ${customer.premiumStatus === "active" ? "text-emerald-700" : "text-slate-500"}`}>
                            {customer.premiumStatus === "active" ? "Premium Active" : "Standard User"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full w-fit border border-blue-100">
                          <Shield className="w-3 h-3" />
                          {customer.role?.toUpperCase()}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {customer.premiumStatus === "active" ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-900">
                            <Gem className="w-3.5 h-3.5 text-amber-500" />
                            {customer.planName}
                          </div>
                          <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            {customer.licenseKey}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">No Active Plan</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {customer.boundDomain ? (
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-900 bg-emerald-50 border border-emerald-100 px-2 py-1 rounded-lg w-fit">
                            <Globe className="w-3 h-3 text-emerald-600" />
                            {customer.boundDomain}
                          </div>
                          <button 
                            onClick={() => handleUnbindDomain(customer.email)}
                            className="text-[9px] font-black text-rose-600 hover:text-rose-700 uppercase tracking-tighter w-fit"
                          >
                            Unbind & Transfer
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Unbound</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {customer.registrationDate ? new Date(customer.registrationDate).toLocaleDateString() : (customer.createdAt?.seconds ? new Date(customer.createdAt.seconds * 1000).toLocaleDateString() : "N/A")}
                        </div>
                        <div className="text-[10px] text-slate-400 font-medium pl-5">
                          {customer.registrationDate ? new Date(customer.registrationDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (customer.createdAt?.seconds ? new Date(customer.createdAt.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "")}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          className="p-2 text-slate-400 hover:text-blue-600 bg-white border border-slate-200 rounded-xl transition-all shadow-sm hover:shadow-md hover:border-blue-200 cursor-pointer"
                          title="View Orders"
                        >
                          <CreditCard className="w-4 h-4" />
                        </button>
                        <button 
                          className="p-2 text-slate-400 hover:text-blue-600 bg-white border border-slate-200 rounded-xl transition-all shadow-sm hover:shadow-md hover:border-blue-200 cursor-pointer"
                          title="View Profile"
                        >
                          <User className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {!loading && filteredCustomers.length > 0 && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Showing {filteredCustomers.length} of {customers.length} total customers
            </p>
            <div className="flex items-center gap-1 text-[10px] text-slate-400 italic">
              <Shield className="w-3 h-3" />
              Verified Encrypted Registry
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
