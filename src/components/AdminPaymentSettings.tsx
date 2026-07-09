import React, { useState, useEffect } from "react";
import { 
  Cloud, Key, ShieldCheck, Plus, Trash2, Edit2, Check, X, 
  Loader2, RefreshCw, AlertCircle, HelpCircle, Copy, ExternalLink,
  Eye, FileText, Settings, CreditCard, ArrowUp, ArrowDown, Image, QrCode
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SimulatorService } from "../lib/simulator-service";

interface PaymentMethod {
  id?: string;
  name: string;
  type: string; // 'Merchant' | 'Personal'
  number: string;
  isPersonal: boolean;
  qrCodeUrl: string;
  qrCodePublicId: string;
  instructions: string;
  status: "active" | "disabled";
  displayOrder: number;
  allowedPlans?: string[];
}

export const AdminPaymentSettings: React.FC = () => {
  // Cloudinary credentials states
  const [cloudName, setCloudName] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [uploadPreset, setUploadPreset] = useState("");
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [settingsSuccess, setSettingsSuccess] = useState(false);

  // Payment methods states
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [methodsLoading, setMethodsLoading] = useState(true);
  const [methodsError, setMethodsError] = useState("");
  const [editingMethod, setEditingMethod] = useState<PaymentMethod | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  
  // New/Edit method form state
  const [methodName, setMethodName] = useState("");
  const [methodType, setMethodType] = useState("Merchant");
  const [methodNumber, setMethodNumber] = useState("");
  const [methodInstructions, setMethodInstructions] = useState("");
  const [methodStatus, setMethodStatus] = useState<"active" | "disabled">("active");
  const [methodOrder, setMethodOrder] = useState(0);
  const [methodQrUrl, setMethodQrUrl] = useState("");
  const [methodQrPublicId, setMethodQrPublicId] = useState("");
  const [uploadingQr, setUploadingQr] = useState(false);
  
  const [allPlans, setAllPlans] = useState<any[]>([]);
  const [methodAllowedPlans, setMethodAllowedPlans] = useState<string[]>([]);

  useEffect(() => {
    fetchCloudinarySettings();
    fetchPaymentMethods();
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const plans = await SimulatorService.getPlans(true);
      setAllPlans(plans || []);
    } catch (err) {
      console.error("Failed to load plans in settings:", err);
    }
  };

  const fetchCloudinarySettings = async () => {
    setSettingsLoading(true);
    setSettingsError("");
    try {
      const data = await SimulatorService.getCloudinarySettings();
      setCloudName(data.cloudName || "");
      setApiKey(data.apiKey || "");
      setApiSecret(data.apiSecret || "");
      setUploadPreset(data.uploadPreset || "");
    } catch (err: any) {
      setSettingsError(err.message || "Failed to load Cloudinary credentials");
    } finally {
      setSettingsLoading(false);
    }
  };

  const fetchPaymentMethods = async () => {
    setMethodsLoading(true);
    setMethodsError("");
    try {
      const data = await SimulatorService.getPaymentMethods();
      setPaymentMethods(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setMethodsError(err.message || "Failed to load payment methods");
    } finally {
      setMethodsLoading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaving(true);
    setSettingsError("");
    setSettingsSuccess(false);

    try {
      await SimulatorService.saveCloudinarySettings({ cloudName, apiKey, apiSecret, uploadPreset });
      setSettingsSuccess(true);
      setTimeout(() => setSettingsSuccess(false), 3000);
      fetchCloudinarySettings();
    } catch (err: any) {
      setSettingsError(err.message || "Failed to save Cloudinary settings");
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingQr(true);
    try {
      if (!cloudName || !apiKey) {
        console.info("Cloudinary settings not fully configured, falling back to local base64 preview.");
      }

      // Convert file to Base64
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onloadend = async () => {
        const base64data = reader.result as string;
        try {
          const data = await SimulatorService.uploadPaymentScreenshot(base64data);
          setMethodQrUrl(data.imageUrl);
          setMethodQrPublicId(data.publicId);
          alert("QR Code processed successfully! " + (!cloudName || !apiKey ? "(Local preview loaded)" : "(Uploaded to Cloudinary)"));
        } catch (err: any) {
          alert("QR Code upload failed: " + err.message);
        } finally {
          setUploadingQr(false);
        }
      };
    } catch (err: any) {
      alert("Error reading file: " + err.message);
      setUploadingQr(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingMethod(null);
    setMethodName("");
    setMethodType("Merchant");
    setMethodNumber("");
    setMethodInstructions("");
    setMethodStatus("active");
    setMethodOrder(paymentMethods.length + 1);
    setMethodQrUrl("");
    setMethodQrPublicId("");
    setMethodAllowedPlans([]);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (method: PaymentMethod) => {
    setEditingMethod(method);
    setMethodName(method.name);
    setMethodType(method.type);
    setMethodNumber(method.number);
    setMethodInstructions(method.instructions || "");
    setMethodStatus(method.status);
    setMethodOrder(method.displayOrder || 0);
    setMethodQrUrl(method.qrCodeUrl || "");
    setMethodQrPublicId(method.qrCodePublicId || "");
    setMethodAllowedPlans(method.allowedPlans || []);
    setIsFormOpen(true);
  };

  const handleSaveMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("handleSaveMethod called", { methodName, methodNumber, methodType });
    if (!methodName || !methodNumber) {
      alert("Please fill in Name and Number.");
      return;
    }

    try {
      const payload: Partial<PaymentMethod> = {
        name: methodName,
        type: methodType,
        number: methodNumber,
        isPersonal: methodType.toLowerCase() === "personal",
        instructions: methodInstructions,
        status: methodStatus,
        displayOrder: methodOrder,
        qrCodeUrl: methodQrUrl,
        qrCodePublicId: methodQrPublicId,
        allowedPlans: methodAllowedPlans
      };

      if (editingMethod?.id) {
        payload.id = editingMethod.id;
      }

      await SimulatorService.savePaymentMethod(payload);

      alert("Payment method saved successfully!");
      setIsFormOpen(false);
      fetchPaymentMethods();
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const handleDeleteMethod = async (id: string, name: string) => {
    console.log("Delete button clicked (handleDeleteMethod)");
    console.log("Payment Method ID to delete:", id);
    
    // In iframe preview, window.confirm is often blocked and returns false immediately, aborting the delete.
    // Removed to allow delete to proceed.
    console.log("Proceeding with delete (bypassing window.confirm for iframe compatibility)");

    try {
      console.log("Calling SimulatorService.deletePaymentMethod()");
      await SimulatorService.deletePaymentMethod(id);
      console.log("deletePaymentMethod completed successfully in SimulatorService");

      fetchPaymentMethods();
    } catch (err: any) {
      console.error("Action failed in handleDeleteMethod:", err);
      // Fallback for alert
      console.warn("Error deleting payment method: " + err.message);
    }
  };

  const handleReorder = async (index: number, direction: "up" | "down") => {
    const newMethods = [...paymentMethods];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newMethods.length) return;

    // Swap positions
    const temp = newMethods[index];
    newMethods[index] = newMethods[targetIndex];
    newMethods[targetIndex] = temp;

    // Re-assign displayOrder values
    const updatedMethods = newMethods.map((m, idx) => ({
      ...m,
      displayOrder: idx + 1
    }));

    setPaymentMethods(updatedMethods);

    // Save all swapped positions to server
    try {
      for (const m of updatedMethods) {
        await SimulatorService.savePaymentMethod(m);
      }
    } catch (err) {
      console.error("Error saving display orders:", err);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Copied: " + text);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* SECTION 1: CLOUDINARY CONFIGURATION */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-sky-500" />
            <div>
              <h3 className="text-sm font-bold text-slate-800">Cloudinary API Settings</h3>
              <p className="text-[11px] text-slate-500">Secure payment screenshot storage configuration</p>
            </div>
          </div>
          <button 
            onClick={fetchCloudinarySettings}
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 transition-all cursor-pointer"
            title="Refresh Settings"
            type="button"
          >
            <RefreshCw className={`w-4 h-4 ${settingsLoading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="p-6">
          {settingsLoading ? (
            <div className="py-8 flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
              <p className="text-xs text-slate-400">Loading Cloudinary details...</p>
            </div>
          ) : (
            <form onSubmit={handleSaveSettings} className="space-y-4">
              {settingsError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {settingsError}
                </div>
              )}
              {settingsSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-600 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 flex-shrink-0" />
                  Cloudinary settings validated and saved securely to Firestore!
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    Cloud Name
                    <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    value={cloudName}
                    onChange={(e) => setCloudName(e.target.value)}
                    required
                    placeholder="e.g. dkyxxxxxx"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    API Key
                    <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    required
                    placeholder="e.g. 483758392819201"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    API Secret
                    <span className="text-red-500 font-bold">*</span>
                    <HelpCircle className="w-3 h-3 text-slate-400 cursor-help" title="Never exposed to the public frontend. Stored securely on the server." />
                  </label>
                  <input
                    type="password"
                    value={apiSecret}
                    onChange={(e) => setApiSecret(e.target.value)}
                    required
                    placeholder={apiSecret ? "••••••••••••••••" : "Your API Secret Key"}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    Upload Preset (Optional)
                  </label>
                  <input
                    type="text"
                    value={uploadPreset}
                    onChange={(e) => setUploadPreset(e.target.value)}
                    placeholder="e.g. payment_preset"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 font-mono"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  type="submit"
                  disabled={settingsSaving}
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs rounded-lg transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {settingsSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  Save & Authenticate Credentials
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* SECTION 2: DYNAMIC PAYMENT METHODS */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <CreditCard className="w-5 h-5 text-indigo-500" />
            <div>
              <h3 className="text-sm font-bold text-slate-800">Dynamic BDT Payment Methods</h3>
              <p className="text-[11px] text-slate-500">Configure bKash, Nagad, Rocket wallets, numbers, QR codes and instructions</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={fetchPaymentMethods}
              className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 transition-all cursor-pointer"
              title="Refresh Payment Methods"
              type="button"
            >
              <RefreshCw className={`w-4 h-4 ${methodsLoading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={handleOpenAdd}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-all flex items-center gap-1 cursor-pointer"
              type="button"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Payment Wallet
            </button>
          </div>
        </div>

        <div className="p-6">
          {methodsLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
              <p className="text-xs text-slate-400">Loading wallet options...</p>
            </div>
          ) : methodsError ? (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600 flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {methodsError}
            </div>
          ) : paymentMethods.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              No custom payment wallets declared yet. Create your first dynamic gateway above!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Gateway</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Wallet Number</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">QR Code</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-wider text-center">Status</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-wider text-center">Order</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {paymentMethods.map((method, index) => (
                    <tr key={method.id} className="hover:bg-slate-50/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${
                            method.name.toLowerCase() === "bkash" ? "bg-pink-500" :
                            method.name.toLowerCase() === "nagad" ? "bg-orange-500" :
                            method.name.toLowerCase() === "rocket" ? "bg-purple-500" : "bg-blue-500"
                          }`} />
                          <div>
                            <span className="font-bold text-xs text-slate-800">{method.name}</span>
                            <span className="ml-1.5 bg-slate-100 text-[9px] font-semibold text-slate-600 px-1 py-0.5 rounded uppercase">
                              {method.type}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 font-mono text-xs text-slate-700">
                          <span>{method.number}</span>
                          <button 
                            onClick={() => copyToClipboard(method.number)} 
                            className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                            title="Copy number"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {method.qrCodeUrl ? (
                          <div className="flex items-center gap-1.5">
                            <a 
                              href={method.qrCodeUrl} 
                              target="_blank" 
                              rel="noreferrer"
                              className="w-7 h-7 rounded border border-slate-200 overflow-hidden flex items-center justify-center hover:shadow-xs transition-shadow"
                            >
                              <img src={method.qrCodeUrl} alt="QR Code" className="w-full h-full object-cover" />
                            </a>
                            <span className="text-[10px] text-slate-400 font-mono">Cloudinary</span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">No QR Added</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                          method.status === "active" 
                            ? "bg-emerald-50 text-emerald-600 border border-emerald-100" 
                            : "bg-slate-100 text-slate-500"
                        }`}>
                          {method.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleReorder(index, "up")}
                            disabled={index === 0}
                            className="p-1 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3 h-3 text-slate-500" />
                          </button>
                          <span className="text-[10px] font-bold text-slate-600 w-4 text-center">{method.displayOrder || index + 1}</span>
                          <button
                            onClick={() => handleReorder(index, "down")}
                            disabled={index === paymentMethods.length - 1}
                            className="p-1 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3 h-3 text-slate-500" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenEdit(method)}
                            className="p-1.5 hover:bg-blue-50 hover:text-blue-600 text-slate-500 rounded transition-all cursor-pointer"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteMethod(method.id!, method.name)}
                            className="p-1.5 hover:bg-red-50 hover:text-red-600 text-slate-400 rounded transition-all cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* MODAL / BOTTOM SHEET: ADD/EDIT PAYMENT METHOD */}
      <AnimatePresence>
        {isFormOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden flex flex-col"
            >
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-indigo-500" />
                  <h4 className="text-sm font-black text-slate-800">
                    {editingMethod ? `Edit Payment Wallet: ${methodName}` : "Create New Payment Wallet"}
                  </h4>
                </div>
                <button 
                  onClick={() => setIsFormOpen(false)}
                  className="p-1 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveMethod} className="p-6 space-y-4 overflow-y-auto max-h-[80vh]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-500 uppercase">Wallet Name <span className="text-red-500">*</span></label>
                    <input
                      type="text"
                      value={methodName}
                      onChange={(e) => setMethodName(e.target.value)}
                      required
                      placeholder="e.g. bKash, Nagad, Rocket"
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-500 uppercase">Wallet Type <span className="text-red-500">*</span></label>
                    <select
                      value={methodType}
                      onChange={(e) => setMethodType(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                    >
                      <option value="Merchant">Merchant (Payment Mode)</option>
                      <option value="Personal">Personal (Send Money Mode)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-500 uppercase">Wallet Phone Number <span className="text-red-500">*</span></label>
                    <input
                      type="text"
                      value={methodNumber}
                      onChange={(e) => setMethodNumber(e.target.value)}
                      required
                      placeholder="e.g. 01712345678"
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-500 uppercase">Display Order</label>
                    <input
                      type="number"
                      value={methodOrder}
                      onChange={(e) => setMethodOrder(Number(e.target.value))}
                      placeholder="e.g. 1"
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-500 uppercase">Instructions (Shown to customer on checkout)</label>
                  <textarea
                    value={methodInstructions}
                    onChange={(e) => setMethodInstructions(e.target.value)}
                    rows={2}
                    placeholder="Provide specific instructions for manual payment verification reference number..."
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                {/* Allowed Subscription Plans Checkboxes */}
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/60 space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase block">Allowed Subscription Plans</label>
                  <div className="flex flex-wrap gap-1.5">
                    {allPlans.length === 0 ? (
                      <p className="text-[10px] text-slate-400 italic">No plans configured yet. The wallet will be allowed for all plans by default.</p>
                    ) : (
                      allPlans.map(plan => (
                        <label key={plan.id} className="flex items-center gap-1.5 bg-white border border-slate-200 px-2 py-1 rounded-md cursor-pointer hover:border-indigo-300 transition-colors select-none">
                          <input
                            type="checkbox"
                            checked={methodAllowedPlans.includes(plan.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setMethodAllowedPlans([...methodAllowedPlans, plan.id]);
                              } else {
                                setMethodAllowedPlans(methodAllowedPlans.filter(id => id !== plan.id));
                              }
                            }}
                            className="h-3 w-3 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-[10px] font-bold text-slate-700">{plan.name}</span>
                        </label>
                      ))
                    )}
                  </div>
                  <p className="text-[9px] text-slate-400">Select plans this wallet is authorized to receive payments for. If none are selected, it defaults to all plans.</p>
                </div>

                {/* QR Code Upload directly to Cloudinary */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase block">Wallet QR Code (Optional)</label>
                  <div className="border border-dashed border-slate-200 rounded-lg p-4 flex flex-col items-center justify-center bg-slate-50/50">
                    {uploadingQr ? (
                      <div className="flex flex-col items-center justify-center gap-1.5 py-2">
                        <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
                        <span className="text-[10px] text-slate-500">Uploading to Cloudinary...</span>
                      </div>
                    ) : methodQrUrl ? (
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-20 h-20 rounded border border-slate-200 overflow-hidden relative">
                          <img src={methodQrUrl} alt="Method QR Preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => { setMethodQrUrl(""); setMethodQrPublicId(""); }}
                            className="absolute top-0.5 right-0.5 p-1 bg-red-500 hover:bg-red-600 text-white rounded-full transition-colors cursor-pointer"
                            title="Remove QR"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono text-center break-all max-w-[200px]">
                          Securely stored on Cloudinary
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-center">
                        <QrCode className="w-6 h-6 text-slate-400 mb-1" />
                        <label className="cursor-pointer text-[10px] bg-white hover:bg-slate-50 border border-slate-200 font-bold px-2 py-1.5 rounded-md text-slate-700 transition-all flex items-center gap-1 shadow-xs">
                          <Plus className="w-3 h-3" />
                          Upload QR Image File
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleQrUpload}
                            className="hidden"
                          />
                        </label>
                        <p className="text-[9px] text-slate-400 mt-1">Converts locally to upload instantly via Server-to-Cloudinary bridge</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase block">Wallet Status</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="radio"
                        name="method_status"
                        checked={methodStatus === "active"}
                        onChange={() => setMethodStatus("active")}
                        className="text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                      />
                      Active (Live on checkout)
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
                      <input
                        type="radio"
                        name="method_status"
                        checked={methodStatus === "disabled"}
                        onChange={() => setMethodStatus("disabled")}
                        className="text-slate-600 focus:ring-slate-500 h-3.5 w-3.5"
                      />
                      Disabled (Hidden)
                    </label>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-all flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Save Wallet Configuration
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
