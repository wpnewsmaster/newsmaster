import React, { useState, useEffect } from "react";
import { ShieldCheck, Save, Clock, AlertTriangle, ShieldAlert } from "lucide-react";
import { SimulatorService } from "../lib/simulator-service";

export const AdminPluginSettings: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    gracePeriodEnabled: true,
    gracePeriodDays: 30,
    gracePeriodExpiresAt: "",
    minSupportedVersion: "1.0.0",
    latestVersion: "1.0.0",
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const data = await SimulatorService.getPluginVersionSettings();
      setSettings(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const calculateExpiry = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...settings };
      if (settings.gracePeriodEnabled && !settings.gracePeriodExpiresAt) {
        payload.gracePeriodExpiresAt = calculateExpiry(settings.gracePeriodDays);
      }
      await SimulatorService.updatePluginVersionSettings(payload);
      alert("Plugin version settings saved successfully!");
      fetchSettings();
    } catch (e: any) {
      alert("Error saving settings: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500 text-sm font-bold">Loading Plugin Settings...</div>;
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">
      <div className="flex justify-between items-center border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-indigo-500" />
            Plugin Version Management
          </h2>
          <p className="text-xs font-medium text-slate-500 mt-1">
            Enforce minimum supported plugin versions and configure the upgrade grace period for active users.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Latest Plugin Version</label>
            <input
              type="text"
              value={settings.latestVersion}
              onChange={(e) => setSettings({ ...settings, latestVersion: e.target.value })}
              className="w-full text-sm font-bold px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              placeholder="e.g. 2.1.0"
            />
            <p className="text-[10px] text-slate-500 mt-1">This version is recommended in update prompts.</p>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Minimum Supported Version</label>
            <input
              type="text"
              value={settings.minSupportedVersion}
              onChange={(e) => setSettings({ ...settings, minSupportedVersion: e.target.value })}
              className="w-full text-sm font-bold px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-rose-500 outline-none"
              placeholder="e.g. 1.5.0"
            />
            <p className="text-[10px] text-slate-500 mt-1">Versions below this will be rejected if Grace Period is expired or disabled.</p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-500" />
              Enable Grace Period
            </label>
            <div
              className={`w-10 h-5 rounded-full flex items-center px-1 cursor-pointer transition-colors ${
                settings.gracePeriodEnabled ? "bg-emerald-500" : "bg-slate-300"
              }`}
              onClick={() => {
                const enabled = !settings.gracePeriodEnabled;
                setSettings({ 
                  ...settings, 
                  gracePeriodEnabled: enabled,
                  gracePeriodExpiresAt: enabled ? calculateExpiry(settings.gracePeriodDays) : ""
                });
              }}
            >
              <div
                className={`w-3.5 h-3.5 bg-white rounded-full shadow-sm transition-transform ${
                  settings.gracePeriodEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </div>
          </div>
          
          <p className="text-[11px] text-slate-600 leading-relaxed">
            When enabled, users on outdated versions will receive an <strong>Update Warning</strong> but can still use the plugin until the Grace Period expires.
            If disabled, they will receive an immediate <strong>UPDATE_REQUIRED</strong> error and lose access.
          </p>

          {settings.gracePeriodEnabled && (
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Grace Period Length (Days)</label>
                <div className="flex gap-2">
                  {[15, 30, 60, 90].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setSettings({ 
                        ...settings, 
                        gracePeriodDays: days,
                        gracePeriodExpiresAt: calculateExpiry(days)
                      })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        settings.gracePeriodDays === days
                          ? "bg-indigo-100 text-indigo-700 border border-indigo-200"
                          : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {days} Days
                    </button>
                  ))}
                </div>
              </div>
              
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Grace Period Expiry Date</label>
                <input
                  type="datetime-local"
                  value={settings.gracePeriodExpiresAt ? new Date(settings.gracePeriodExpiresAt).toISOString().slice(0, 16) : ""}
                  onChange={(e) => setSettings({ ...settings, gracePeriodExpiresAt: new Date(e.target.value).toISOString() })}
                  className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg outline-none"
                />
              </div>
            </div>
          )}
          
          {!settings.gracePeriodEnabled && (
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 flex gap-2 text-rose-800 text-[11px] font-medium">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <p>Grace Period is disabled. Any user running a plugin version below <strong>v{settings.minSupportedVersion}</strong> will be blocked immediately.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
