/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  Play, RefreshCw, Terminal, Plus, Trash2, ArrowRight, Sparkles, 
  Settings, HelpCircle, CheckCircle2, AlertTriangle, ShieldAlert,
  KeyRound, ArrowUpRight, Facebook, MessageCircle, Mail,
  Globe, Activity, Check, X, XCircle, AlertCircle, Calendar, Wifi, WifiOff,
  Lock
} from "lucide-react";
import { motion } from "motion/react";
import jeehadAvatar from "../assets/images/jeehad_avatar_1782592292327.jpg";

function md5(string: string): string {
  function rotateLeft(lValue: number, iShiftBits: number) {
    return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits));
  }
  function addUnsigned(lX: number, lY: number) {
    const lX8 = lX & 0x80000000;
    const lY8 = lY & 0x80000000;
    const lX4 = lX & 0x40000000;
    const lY4 = lY & 0x40000000;
    const lResult = (lX & 0x3FFFFFFF) + (lY & 0x3FFFFFFF);
    if (lX4 & lY4) return lResult ^ 0x80000000 ^ lX8 ^ lY8;
    if (lX4 | lY4) {
      if (lResult & 0x40000000) return lResult ^ 0xC0000000 ^ lX8 ^ lY8;
      else return lResult ^ 0x40000000 ^ lX8 ^ lY8;
    } else return lResult ^ lX8 ^ lY8;
  }
  function F(x: number, y: number, z: number) { return (x & y) | (~x & z); }
  function G(x: number, y: number, z: number) { return (x & z) | (y & ~z); }
  function H(x: number, y: number, z: number) { return x ^ y ^ z; }
  function I(x: number, y: number, z: number) { return y ^ (x | ~z); }
  function FF(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(F(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function GG(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(G(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function HH(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(H(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function II(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(I(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function convertToWordArray(str: string) {
    const lMessageLength = str.length;
    const lNumberOfWords_temp1 = lMessageLength + 8;
    const lNumberOfWords_temp2 = (lNumberOfWords_temp1 - (lNumberOfWords_temp1 % 64)) / 64;
    const lNumberOfWords = (lNumberOfWords_temp2 + 1) * 16;
    const lWordArray = Array(lNumberOfWords).fill(0);
    let lByteCount = 0;
    while (lByteCount < lMessageLength) {
      const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
      const lBytePosition = (lByteCount % 4) * 8;
      lWordArray[lWordCount] = lWordArray[lWordCount] | (str.charCodeAt(lByteCount) << lBytePosition);
      lByteCount++;
    }
    const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
    const lBytePosition = (lByteCount % 4) * 8;
    lWordArray[lWordCount] = lWordArray[lWordCount] | (0x80 << lBytePosition);
    lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
    lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
    return lWordArray;
  }
  function wordToHex(lValue: number) {
    let WordToHexValue = "";
    for (let lCount = 0; lCount <= 3; lCount++) {
      const lByte = (lValue >>> (lCount * 8)) & 255;
      const WordToHexValue_temp = "0" + lByte.toString(16);
      WordToHexValue = WordToHexValue + WordToHexValue_temp.substring(WordToHexValue_temp.length - 2);
    }
    return WordToHexValue;
  }
  let x = convertToWordArray(string);
  let a = 0x67452301; let b = 0xEFCDAB89; let c = 0x98BADCFE; let d = 0x10325476;
  const S11 = 7, S12 = 12, S13 = 17, S14 = 22;
  const S21 = 5, S22 = 9, S23 = 14, S24 = 20;
  const S31 = 4, S32 = 11, S33 = 16, S34 = 23;
  const S41 = 6, S42 = 10, S43 = 15, S44 = 21;
  for (let k = 0; k < x.length; k += 16) {
    const AA = a; const BB = b; const CC = c; const DD = d;
    a = FF(a, b, c, d, x[k + 0], S11, 0xD76AA478); d = FF(d, a, b, c, x[k + 1], S12, 0xE8C7B756); c = FF(c, d, a, b, x[k + 2], S13, 0x242070DB); b = FF(b, c, d, a, x[k + 3], S14, 0xC1BDCEEE);
    a = FF(a, b, c, d, x[k + 4], S11, 0xF57C0FAF); d = FF(d, a, b, c, x[k + 5], S12, 0x4787C62A); c = FF(c, d, a, b, x[k + 6], S13, 0xA8304613); b = FF(b, c, d, a, x[k + 7], S14, 0xFD469501);
    a = FF(a, b, c, d, x[k + 8], S11, 0x698098D8); d = FF(d, a, b, c, x[k + 9], S12, 0x8B44F7AF); c = FF(c, d, a, b, x[k + 10], S13, 0xFFFF5BB1); b = FF(b, c, d, a, x[k + 11], S14, 0x895CD7BE);
    a = FF(a, b, c, d, x[k + 12], S11, 0x6B901122); d = FF(d, a, b, c, x[k + 13], S12, 0xFD987193); c = FF(c, d, a, b, x[k + 14], S13, 0xA679438E); b = FF(b, c, d, a, x[k + 15], S14, 0x49B40821);
    a = GG(a, b, c, d, x[k + 1], S21, 0xF61E2562); d = GG(d, a, b, c, x[k + 6], S22, 0xC040B340); c = GG(c, d, a, b, x[k + 11], S23, 0x265E5A51); b = GG(b, c, d, a, x[k + 0], S24, 0xE9B6C7AA);
    a = GG(a, b, c, d, x[k + 5], S21, 0xD62F105D); d = GG(d, a, b, c, x[k + 10], S22, 0x2441453); c = GG(c, d, a, b, x[k + 15], S23, 0xD8A1E681); b = GG(b, c, d, a, x[k + 4], S24, 0xE7D3FBC8);
    a = GG(a, b, c, d, x[k + 9], S21, 0x21E1CDE6); d = GG(d, a, b, c, x[k + 14], S22, 0xC33707D6); c = GG(c, d, a, b, x[k + 3], S23, 0xF4D50D87); b = GG(b, c, d, a, x[k + 8], S24, 0x455A14ED);
    a = GG(a, b, c, d, x[k + 13], S21, 0xA9E3E905); d = GG(d, a, b, c, x[k + 2], S22, 0xFCEFA3F8); c = GG(c, d, a, b, x[k + 7], S23, 0x676F02D9); b = GG(b, c, d, a, x[k + 12], S24, 0x8D2A4C8A);
    a = HH(a, b, c, d, x[k + 5], S31, 0xFFFA3942); d = HH(d, a, b, c, x[k + 8], S32, 0x8771F681); c = HH(c, d, a, b, x[k + 11], S33, 0x6D9D6122); b = HH(b, c, d, a, x[k + 14], S34, 0xFDE5380C);
    a = HH(a, b, c, d, x[k + 1], S31, 0xA4BEEA44); d = HH(d, a, b, c, x[k + 4], S32, 0x4BDECFA9); c = HH(c, d, a, b, x[k + 7], S33, 0xF6BB4B60); b = HH(b, c, d, a, x[k + 10], S34, 0xBEBFBC70);
    a = HH(a, b, c, d, x[k + 13], S31, 0x289B7EC6); d = HH(d, a, b, c, x[k + 0], S32, 0xEAA127FA); c = HH(c, d, a, b, x[k + 3], S33, 0xD4EF3085); b = HH(b, c, d, a, x[k + 6], S34, 0x4881D05);
    a = HH(a, b, c, d, x[k + 9], S31, 0xD9D4D039); d = HH(d, a, b, c, x[k + 12], S32, 0xE6DB99E5); c = HH(c, d, a, b, x[k + 15], S33, 0x1FA27CF8); b = HH(b, c, d, a, x[k + 2], S34, 0xC4AC5665);
    a = II(a, b, c, d, x[k + 0], S41, 0xF4292244); d = II(d, a, b, c, x[k + 7], S42, 0x432AFF97); c = II(c, d, a, b, x[k + 14], S43, 0xAB9423A7); b = II(b, c, d, a, x[k + 5], S44, 0xFC93A039);
    a = II(a, b, c, d, x[k + 12], S41, 0x655B59C3); d = II(d, a, b, c, x[k + 3], S42, 0x8F0CCC92); c = II(c, d, a, b, x[k + 10], S43, 0xFFEFF47D); b = II(b, c, d, a, x[k + 1], S44, 0x85845DD1);
    a = II(a, b, c, d, x[k + 8], S41, 0x6FA87E4F); d = II(d, a, b, c, x[k + 15], S42, 0xFE2CE6E0); c = II(c, d, a, b, x[k + 6], S43, 0xA3014314); b = II(b, c, d, a, x[k + 13], S44, 0x4E0811A1);
    a = II(a, b, c, d, x[k + 4], S41, 0xF7537E82); d = II(d, a, b, c, x[k + 11], S42, 0xBD3AF235); c = II(c, d, a, b, x[k + 2], S43, 0x2AD7D2BB); b = II(b, c, d, a, x[k + 9], S44, 0xEB86D391);
    a = addUnsigned(a, AA); b = addUnsigned(b, BB); c = addUnsigned(c, CC); d = addUnsigned(d, DD);
  }
  return (wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d)).toLowerCase();
}

interface SimulatedLog {
  time: string;
  type: "info" | "success" | "warning" | "error";
  message: string;
}

interface SimulatedLicenseSite {
  id: string;
  domain: string;
  activatedAt: string;
  expiryDate: string;
  status: "active" | "inactive";
  newsUploadStatus: "success" | "error";
  lastUploadError?: string;
  lastUploadTime?: string;
}

interface SimulatedSettings {
  api_key: string;
  rss_feeds: string[];
  post_status: string;
  author_id: number;
  default_category: number;
  default_category_name?: string;
  max_items_run: number;
  auto_tags: string;
  image_fallback: string;
  rewrite_tone?: string;
  rewrite_format?: string;
  cron_interval?: string;
  gemini_model?: string;
  xml_sitemap?: string;
  google_indexing_api?: string;
  indexnow_api?: string;
  auto_extract_source_image?: string;
  existing_categories?: string[];
  avoid_categories?: string[];
  license_key?: string;
  license_status?: "active" | "inactive";
  license_type?: string;
  license_email?: string;
  license_expiry?: string;
  plugin_version?: string;
  update_available?: boolean;
  latest_version?: string;
  changelog?: string;
}

interface FeedItem {
  title: string;
  link: string;
  guid: string;
  description: string;
  content: string;
  image: string;
  source_feed: string;
}

interface SimulatorConsoleProps {
  settings: SimulatedSettings;
  logs: SimulatedLog[];
  onUpdateSettings: (newSettings: Partial<SimulatedSettings>) => void;
  onClearLogs: () => void;
  onTriggerCron: () => Promise<void>;
  onFetchFeeds: () => Promise<FeedItem[]>;
  onProcessArticle: (item: FeedItem) => Promise<boolean>;
  isProcessing: boolean;
  isFetchingFeeds: boolean;
  onActivateLicense: (key: string, email: string) => Promise<{ success: boolean; error?: string }>;
  onDeactivateLicense: () => Promise<boolean>;
  onUpdatePlugin?: () => Promise<boolean>;
  licensePresetKey?: string;
  onClearPresetKey?: () => void;
  onNavigatePage?: (page: "home" | "about" | "contact" | "sandbox" | "guide") => void;
  language?: "en" | "bn";
  role?: "admin" | "guest";
  isClientOnlyMode?: boolean;
}

const FEED_PRESETS = [
  {
    name: "Google News (Bangladesh)",
    url: "https://news.google.com/rss/search?q=bangladesh+technology&hl=bn&gl=BD&ceid=BD:bn"
  },
  {
    name: "TechCrunch (General)",
    url: "https://techcrunch.com/feed/"
  },
  {
    name: "BBC News (World)",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml"
  }
];

export function SimulatorConsole({
  settings,
  logs,
  onUpdateSettings,
  onClearLogs,
  onTriggerCron,
  onFetchFeeds,
  onProcessArticle,
  isProcessing,
  isFetchingFeeds,
  onActivateLicense,
  onDeactivateLicense,
  onUpdatePlugin,
  licensePresetKey,
  onClearPresetKey,
  onNavigatePage,
  language = "en",
  role = "guest",
  isClientOnlyMode = false,
}: SimulatorConsoleProps) {
  const [newFeedUrl, setNewFeedUrl] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"control" | "feed" | "license-tracker">("control");
  const [fetchedItems, setFetchedItems] = useState<FeedItem[]>([]);
  const [visibleFeedItems, setVisibleFeedItems] = useState<number>(5);
  const [processedItemGuids, setProcessedItemGuids] = useState<Set<string>>(new Set());
  const [rewritingGuid, setRewritingGuid] = useState<string | null>(null);

  const [activationKey, setActivationKey] = useState<string>("");
  const [activationEmail, setActivationEmail] = useState<string>("");
  const [activationError, setActivationError] = useState<string>("");
  const [isActivating, setIsActivating] = useState<boolean>(false);
  const [isUpdatingPlugin, setIsUpdatingPlugin] = useState<boolean>(false);

  // Site Licensing States
  const [sites, setSites] = useState<SimulatedLicenseSite[]>([]);
  const [isSitesLoading, setIsSitesLoading] = useState<boolean>(false);
  const [newSiteDomain, setNewSiteDomain] = useState<string>("");
  const [newSiteExpiry, setNewSiteExpiry] = useState<string>("");
  const [newSiteUploadStatus, setNewSiteUploadStatus] = useState<"success" | "error">("success");
  const [newSiteCustomError, setNewSiteCustomError] = useState<string>("");
  const [siteErrorMsg, setSiteErrorMsg] = useState<string>("");
  const [siteSuccessMsg, setSiteSuccessMsg] = useState<string>("");
  const [testingSiteId, setTestingSiteId] = useState<string | null>(null);

  const fetchSites = async () => {
    setIsSitesLoading(true);
    if (isClientOnlyMode) {
      let localSitesStr = localStorage.getItem("licenseSites");
      let localSites: SimulatedLicenseSite[] = [];
      if (localSitesStr) {
        localSites = JSON.parse(localSitesStr);
      } else {
        localSites = [
          { id: "1", domain: "prothom-alo-clone.com", status: "active", expiryDate: "2027-12-31", newsUploadStatus: "success", lastUploadError: undefined, activatedAt: "2026-06-25" },
          { id: "2", domain: "bdnews24-sandbox.net", status: "active", expiryDate: "2028-06-15", newsUploadStatus: "success", lastUploadError: undefined, activatedAt: "2026-06-27" }
        ];
        localStorage.setItem("licenseSites", JSON.stringify(localSites));
      }
      setSites(localSites);
      setIsSitesLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/simulator/license-sites");
      const data = await res.json();
      if (data.sites) {
        setSites(data.sites);
      }
    } catch (err) {
      console.warn("Server unreachable. Falling back to local sites:", err);
      let localSitesStr = localStorage.getItem("licenseSites");
      let localSites: SimulatedLicenseSite[] = [];
      if (localSitesStr) {
        localSites = JSON.parse(localSitesStr);
      } else {
        localSites = [
          { id: "1", domain: "prothom-alo-clone.com", status: "active", expiryDate: "2027-12-31", newsUploadStatus: "success", lastUploadError: undefined, activatedAt: "2026-06-25" },
          { id: "2", domain: "bdnews24-sandbox.net", status: "active", expiryDate: "2028-06-15", newsUploadStatus: "success", lastUploadError: undefined, activatedAt: "2026-06-27" }
        ];
        localStorage.setItem("licenseSites", JSON.stringify(localSites));
      }
      setSites(localSites);
    } finally {
      setIsSitesLoading(false);
    }
  };

  useEffect(() => {
    fetchSites();
  }, [settings.license_key]);

  useEffect(() => {
    if (licensePresetKey) {
      setActivationKey(licensePresetKey);
      setActivationEmail("test-client@newsauto.com");
      setActivationError("");
      if (onClearPresetKey) {
        onClearPresetKey();
      }
    }
  }, [licensePresetKey, onClearPresetKey]);

  const handleToggleSiteStatus = async (id: string) => {
    setSiteErrorMsg("");
    setSiteSuccessMsg("");
    if (isClientOnlyMode) {
      const updated = sites.map(s => s.id === id ? { ...s, status: s.status === "active" ? "inactive" as const : "active" as const } : s);
      setSites(updated);
      localStorage.setItem("licenseSites", JSON.stringify(updated));
      setSiteSuccessMsg("Site active status toggled successfully!");
      setTimeout(() => setSiteSuccessMsg(""), 3000);
      return;
    }

    try {
      const res = await fetch("/api/simulator/license-sites/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (!res.ok) {
        setSiteErrorMsg(data.error || "Failed to toggle status.");
        return;
      }
      if (data.success && data.sites) {
        setSites(data.sites);
        setSiteSuccessMsg("Site active status toggled successfully!");
        setTimeout(() => setSiteSuccessMsg(""), 3000);
      }
    } catch (err) {
      console.error(err);
      setSiteErrorMsg("Network error toggling status.");
    }
  };

  const handleDeleteSite = async (id: string) => {
    if (!window.confirm("Are you sure you want to detach this site from your license?")) return;
    if (isClientOnlyMode) {
      const updated = sites.filter(s => s.id !== id);
      setSites(updated);
      localStorage.setItem("licenseSites", JSON.stringify(updated));
      setSiteSuccessMsg("Site successfully detached!");
      setTimeout(() => setSiteSuccessMsg(""), 3000);
      return;
    }

    try {
      const res = await fetch("/api/simulator/license-sites/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.success && data.sites) {
        setSites(data.sites);
        setSiteSuccessMsg("Site successfully detached!");
        setTimeout(() => setSiteSuccessMsg(""), 3000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSiteErrorMsg("");
    setSiteSuccessMsg("");
    if (!newSiteDomain) {
      setSiteErrorMsg("Please enter a domain name.");
      return;
    }

    if (isClientOnlyMode) {
      const domainNormalized = newSiteDomain.replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0].toLowerCase();
      const alreadyExists = sites.some(s => s.domain.toLowerCase() === domainNormalized);
      if (alreadyExists) {
        setSiteErrorMsg("Domain is already attached to this license key.");
        return;
      }

      const activeKey = settings?.license_key || "";
      const isTrial = activeKey.toUpperCase() === "WPMS-7DAY-PRO1-7777";
      const maxAllowed = isTrial ? 3 : 999;
      if (sites.length >= maxAllowed) {
        setSiteErrorMsg(`License domain limit reached. Trial plans are capped at ${maxAllowed} domains.`);
        return;
      }

      const newSite: SimulatedLicenseSite = {
        id: String(Date.now()),
        domain: domainNormalized,
        status: "active" as const,
        expiryDate: newSiteExpiry || (isTrial ? new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0] : "Never Expires"),
        newsUploadStatus: newSiteUploadStatus,
        lastUploadError: newSiteUploadStatus === "error" ? (newSiteCustomError || "REST API payload handshake timeout.") : undefined,
        activatedAt: new Date().toISOString().split("T")[0]
      };

      const updated = [...sites, newSite];
      setSites(updated);
      localStorage.setItem("licenseSites", JSON.stringify(updated));
      setNewSiteDomain("");
      setNewSiteExpiry("");
      setNewSiteCustomError("");
      setSiteSuccessMsg(`Domain "${newSiteDomain}" added to your license successfully!`);
      setTimeout(() => setSiteSuccessMsg(""), 4000);
      return;
    }

    try {
      const res = await fetch("/api/simulator/license-sites/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: newSiteDomain,
          expiryDate: newSiteExpiry || undefined,
          newsUploadStatus: newSiteUploadStatus,
          lastUploadError: newSiteUploadStatus === "error" ? newSiteCustomError : undefined
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setSiteErrorMsg(data.error || "Failed to add domain.");
        return;
      }
      if (data.success && data.sites) {
        setSites(data.sites);
        setNewSiteDomain("");
        setNewSiteExpiry("");
        setNewSiteCustomError("");
        setSiteSuccessMsg(`Domain "${newSiteDomain}" added to your license successfully!`);
        setTimeout(() => setSiteSuccessMsg(""), 4000);
      }
    } catch (err) {
      console.error(err);
      setSiteErrorMsg("Network error adding domain.");
    }
  };

  const handleTestSiteUpload = async (id: string, targetStatus: "success" | "error", customError?: string) => {
    setTestingSiteId(id);
    setSiteSuccessMsg("");
    setSiteErrorMsg("");
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      if (isClientOnlyMode) {
        const updated = sites.map(s => {
          if (s.id === id) {
            return {
              ...s,
              newsUploadStatus: targetStatus,
              lastUploadError: targetStatus === "error" ? (customError || "REST API payload handshake timeout.") : undefined
            };
          }
          return s;
        });
        setSites(updated);
        localStorage.setItem("licenseSites", JSON.stringify(updated));
        const targetSite = updated.find((s: any) => s.id === id);
        if (targetStatus === "success") {
          setSiteSuccessMsg(`⚡ Diagnostic successful for ${targetSite?.domain}! Automated news post created successfully.`);
        } else {
          setSiteErrorMsg(`⚠️ Diagnostic failed for ${targetSite?.domain}: ${customError || "REST API connection refused."}`);
        }
        return;
      }

      const res = await fetch("/api/simulator/license-sites/test-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, targetStatus, customError })
      });
      const data = await res.json();
      if (data.success && data.sites) {
        setSites(data.sites);
        const targetSite = data.sites.find((s: any) => s.id === id);
        if (targetStatus === "success") {
          setSiteSuccessMsg(`⚡ Diagnostic successful for ${targetSite?.domain}! Automated news post created successfully.`);
        } else {
          setSiteErrorMsg(`⚠️ Diagnostic failed for ${targetSite?.domain}: ${customError || "REST API connection refused."}`);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setTestingSiteId(null);
    }
  };

  const handlePluginUpdateAction = async () => {
    if (!onUpdatePlugin) return;
    setIsUpdatingPlugin(true);
    await new Promise(resolve => setTimeout(resolve, 1500));
    await onUpdatePlugin();
    setIsUpdatingPlugin(false);
  };

  const handleGenerateLicense = (tier: string) => {
    let prefix = "1MON";
    if (tier === "lifetime") prefix = "LIFE";
    else if (tier === "7day") prefix = "7DAY";
    else if (tier === "1mon") prefix = "1MON";
    else if (tier === "3mon") prefix = "3MON";
    else if (tier === "6mon") prefix = "6MON";
    else if (tier === "1yer") prefix = "1YER";
    else if (tier === "3yer") prefix = "3YER";
    
    const randPart1 = (Math.random().toString(36).substring(2, 6) + "ABCD").substring(0, 4).toUpperCase();
    const randPart2 = (Math.random().toString(36).substring(2, 6) + "EFGH").substring(0, 4).toUpperCase();
    
    const salt = "WPMS_SEC_SALT_2026";
    const stringToHash = prefix + randPart1 + randPart2 + salt;
    const checksum = md5(stringToHash).substring(0, 4).toUpperCase();
    
    const key = `WPMS-${prefix}-${randPart1}-${randPart2}-${checksum}`;
    setActivationKey(key);
    setActivationEmail("test-client@newsauto.com");
    setActivationError("");
  };

  const handleAddFeed = (url: string) => {
    if (!url || !url.startsWith("http")) return;
    if (settings.rss_feeds.includes(url)) return;
    onUpdateSettings({ rss_feeds: [...settings.rss_feeds, url] });
    setNewFeedUrl("");
  };

  const handleRemoveFeed = (idx: number) => {
    const updated = settings.rss_feeds.filter((_, i) => i !== idx);
    onUpdateSettings({ rss_feeds: updated });
  };

  const handleLoadPreset = (url: string) => {
    if (settings.rss_feeds.includes(url)) return;
    onUpdateSettings({ rss_feeds: [...settings.rss_feeds, url] });
  };

  const handleFetchClick = async () => {
    const items = await onFetchFeeds();
    setFetchedItems(items);
    setVisibleFeedItems(5);
    setActiveTab("feed");
  };

  const handleUpdateItemImage = (idx: number, newImageUrl: string) => {
    setFetchedItems(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], image: newImageUrl };
      return updated;
    });
  };

  const handleProcessClick = async (item: FeedItem) => {
    setRewritingGuid(item.guid);
    const success = await onProcessArticle(item);
    setRewritingGuid(null);
    if (success) {
      setProcessedItemGuids(prev => {
        const next = new Set(prev);
        next.add(item.guid);
        return next;
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="simulator-console-dashboard">
      {/* Left Column: Settings and Triggers (7 cols) */}
      <div className="lg:col-span-7 flex flex-col gap-6">
        
        {/* User Guide and Live Support CTA Banner */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center shrink-0 shadow-xs">
              <HelpCircle className="w-5 h-5 text-blue-600" />
            </div>
            <div className="text-xs">
              <strong className="text-slate-900 block mb-0.5 font-bold text-sm">
                {language === "bn" ? "সহায়তা প্রয়োজন? অফিশিয়াল ইউজার গাইডটি পড়ুন" : "Need Help? Read the Official User Guide"}
              </strong>
              <span className="text-slate-600 leading-normal block">
                {language === "bn" 
                  ? "প্লাগইন ইনস্টলেশন, আরএসএস সোর্সিং, রাইটিং টোন, সঠিক ক্যাটাগরি ম্যাপিং এবং লাইভ হোয়াটসঅ্যাপ সাপোর্ট (+৮৮০১৬০০২৯৪৪৯৪) পেতে এখনই গাইডটি ওপেন করুন।"
                  : "Read the setup instructions for plugin installation, RSS sourcing, custom categories, tone mapping, and access live WhatsApp support (+8801600294494)."}
              </span>
            </div>
          </div>
          {onNavigatePage && (
            <button
              onClick={() => onNavigatePage("guide")}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-sm transition-all cursor-pointer shrink-0 whitespace-nowrap"
              id="dashboard-open-guide-btn"
            >
              {language === "bn" ? "ইউজার গাইড ওপেন করুন ↗" : "Open User Guide ↗"}
            </button>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 border-b border-slate-200 pb-px">
          <button
            onClick={() => setActiveTab("control")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all ${
              activeTab === "control"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
            id="tab-btn-control"
          >
            Settings & Control Panel
          </button>
          <button
            onClick={() => {
              setActiveTab("feed");
              if (fetchedItems.length === 0) {
                handleFetchClick();
              }
            }}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative ${
              activeTab === "feed"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
            id="tab-btn-feed"
          >
            Discovered Feed Items
            {fetchedItems.length > 0 && (
              <span className="ml-2 bg-blue-100 text-blue-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {fetchedItems.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("license-tracker")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative ${
              activeTab === "license-tracker"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
            id="tab-btn-license-tracker"
          >
            License Sites Manager
            {settings.license_status === "active" && sites.filter(s => s.status === "active").length > 0 && (
              <span className="ml-2 bg-green-100 text-green-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {sites.filter(s => s.status === "active").length}
              </span>
            )}
          </button>
        </div>

        {activeTab === "control" && (
          /* Controls view */
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6" id="simulator-settings-panel">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="space-y-0.5">
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-slate-400" />
                  Plugin Parameters Simulation
                </h4>
                <p className="text-xs text-slate-500">Configure feed targets, post status controls, and limits.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-black bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md border border-slate-200 shadow-2xs">
                  VERSION: v{settings.plugin_version || "1.0.1"}
                </span>
                {onUpdatePlugin && (
                  <button
                    onClick={handlePluginUpdateAction}
                    disabled={isUpdatingPlugin}
                    className={`px-3 py-1.5 rounded-md text-[11px] font-bold text-white shadow-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                      isUpdatingPlugin 
                        ? "bg-slate-400 cursor-not-allowed" 
                        : settings.plugin_version === "1.0.2"
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    {isUpdatingPlugin ? (
                      <>
                        <svg className="animate-spin h-3 w-3 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Updating...
                      </>
                    ) : settings.plugin_version === "1.0.2" ? (
                      "Re-install Plugin"
                    ) : (
                      "Update Plugin"
                    )}
                  </button>
                )}
                {onNavigatePage && (
                  <button
                    type="button"
                    onClick={() => onNavigatePage("guide")}
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-md text-[11px] font-bold shadow-xs flex items-center gap-1 transition-all cursor-pointer"
                    id="dashboard-mid-guide-btn"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    {language === "bn" ? "ইউজার গাইড" : "User Guide"}
                  </button>
                )}
              </div>
            </div>

            {/* Premium License Verification Desk & Generator Block */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50/70 p-5 rounded-xl border border-blue-200/80 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-2.5 items-center">
                  <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center text-sm">
                    🔑
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      Premium License Verification Desk
                    </h5>
                    <p className="text-[11px] text-slate-500 leading-normal mt-0.5">
                      Verify your premium license key to unlock automated search indexing, XML-News sitemaps, and more.
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  {settings.license_status === "active" ? (
                    <span className="bg-green-100 text-green-800 text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-2xs">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                      Active
                    </span>
                  ) : (
                    <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-amber-400 rounded-full" />
                      Demo Mode
                    </span>
                  )}
                </div>
              </div>

              {settings.license_status === "active" ? (
                /* Active License details */
                <div className="bg-white p-4 rounded-lg border border-blue-100 space-y-3 shadow-2xs">
                  <div className="grid grid-cols-2 gap-3 text-[11px] leading-relaxed">
                    <div>
                      <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">License Key</span>
                      <span className="font-mono text-slate-700 select-all font-semibold">
                        {settings.license_key ? (role === "guest" ? settings.license_key.replace(/-[^-]+-[^-]+-[^-]+$/, "-••••-••••-••••") : settings.license_key) : ""}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">License Plan</span>
                      <span className="text-blue-700 font-bold">{settings.license_type}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">Licensed Email</span>
                      <span className="text-slate-700 font-semibold">{settings.license_email}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">Expiration Date</span>
                      <span className="text-slate-700 font-semibold">{settings.license_expiry}</span>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-3 flex justify-between items-center">
                    <span className="text-[10px] text-slate-400">
                      Unlocks Gemini models &amp; full auto-cron scheduling limits.
                    </span>
                    {role === "guest" ? (
                      <button
                        type="button"
                        disabled
                        className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-400 rounded-md text-[11px] font-bold cursor-not-allowed flex items-center gap-1"
                      >
                        <Lock className="w-3 h-3 text-amber-500" />
                        Active for Guest
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeactivateLicense();
                        }}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-md text-[11px] font-bold transition-all"
                      >
                        Deactivate License
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* Inactive / Activation form */
                <div className="bg-white p-4 rounded-lg border border-slate-200/80 space-y-3 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Activate a License Key</span>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-semibold text-slate-600">License Key (WPMS-XXXX-XXXX-XXXX-XXXX)</label>
                      <input
                        type="text"
                        placeholder="e.g. WPMS-LIFE-ABCD-EFGH-9999"
                        value={activationKey}
                        onChange={(e) => {
                          setActivationKey(e.target.value.toUpperCase());
                          setActivationError("");
                        }}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500 font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-semibold text-slate-600">Licensee Email address</label>
                      <input
                        type="email"
                        placeholder="member@domain.com"
                        value={activationEmail}
                        onChange={(e) => {
                          setActivationEmail(e.target.value);
                          setActivationError("");
                        }}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {activationError && (
                    <p className="text-[10px] text-rose-600 font-semibold">{activationError}</p>
                  )}

                  <div className="flex justify-between items-center pt-2">
                    <p className="text-[11px] text-slate-400">
                      🔑 <strong>Demo Key:</strong> Try <code className="bg-slate-100 px-1 py-0.5 rounded text-blue-600 font-semibold select-all font-mono">WPMS-LIFE-PRO1-9999</code> with any email.
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!activationKey || !activationEmail) {
                          setActivationError("Please enter both a license key and email address.");
                          return;
                        }
                        setIsActivating(true);
                        const res = await onActivateLicense(activationKey, activationEmail);
                        setIsActivating(false);
                        if (!res.success) {
                          setActivationError(res.error || "Activation failed.");
                        } else {
                          setActivationKey("");
                          setActivationEmail("");
                        }
                      }}
                      disabled={isActivating}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold transition-all shadow-2xs cursor-pointer"
                    >
                      {isActivating ? "Verifying..." : "Activate License Key"}
                    </button>
                  </div>
                </div>
              )}

              {/* ADMIN TOOLS: LICENSE KEY GENERATOR */}
              <div className="bg-white/60 p-4 rounded-lg border border-slate-200/80 shadow-2xs space-y-3 relative overflow-hidden">
                {role === "guest" && (
                  <div className="absolute inset-0 bg-slate-50/90 backdrop-blur-[1px] flex flex-col items-center justify-center text-center p-3 z-10">
                    <Lock className="w-5 h-5 text-amber-500 mb-1" />
                    <span className="text-[11px] font-bold text-slate-700">Generator Locked for Guest</span>
                    <span className="text-[9px] text-slate-400 mt-0.5">Only jeehad (Admin) can generate license keys.</span>
                  </div>
                )}
                <div className="flex items-start gap-2.5">
                  <div className="w-1.5 h-10 bg-blue-600 rounded-full shrink-0" />
                  <div>
                    <span className="text-[11px] font-black text-slate-700 block uppercase tracking-wider">
                      ADMIN TOOLS: LICENSE KEY GENERATOR
                    </span>
                    <span className="text-[10px] text-slate-500 block leading-normal mt-0.5">
                      Click below to generate a valid key format. Give these to your customers!
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {[
                    { label: "+ Pro 7 Days", tier: "7day" },
                    { label: "+ Pro 1 Month", tier: "1mon" },
                    { label: "+ Pro 3 Months", tier: "3mon" },
                    { label: "+ Pro 6 Months", tier: "6mon" },
                    { label: "+ Pro Yearly", tier: "1yer" },
                    { label: "+ Pro 3 Years", tier: "3yer" },
                    { label: "+ Lifetime", tier: "lifetime" },
                  ].map((preset) => (
                    <button
                      key={preset.tier}
                      type="button"
                      onClick={() => {
                        handleGenerateLicense(preset.tier);
                      }}
                      className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-md text-[11px] font-semibold transition-all hover:border-blue-300 hover:text-blue-600 shadow-3xs cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Gemini API Key Configuration Section */}
            <div className="bg-slate-50 p-4.5 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                    {language === "bn" ? "জেমিনি এআই এপিআই কি সেটআপ (Gemini AI API Key Setup)" : "Gemini AI API Key Setup"}
                  </h5>
                  <p className="text-[11px] text-slate-500 leading-normal mt-0.5">
                    {language === "bn"
                      ? "লাইভ জেমিনি মডেল ব্যবহার করে খবর অনুবাদ ও রিরাইট করতে নিচের সিক্রেট প্যানেলে আপনার এপিআই কি যুক্ত করুন অথবা ডেমো পরীক্ষার জন্য একটি কৃত্রিম কি জেনারেট করুন।"
                      : "To translate and paraphrase using the live Gemini model, add your key to the Secrets panel or generate a simulated key below for demonstration purposes."}
                  </p>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                  settings.api_key ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
                }`}>
                  {settings.api_key 
                    ? (language === "bn" ? "সক্রিয় (Active)" : "Active") 
                    : (language === "bn" ? "নিষ্ক্রিয় (Inactive)" : "Inactive")}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    disabled={role === "guest"}
                    placeholder={role === "guest" ? "🔒 Masked for Guest security" : (language === "bn" ? "আপনার জেমিনি এপিআই কি দিন (AIzaSy...)" : "Enter your Gemini API key (AIzaSy...)")}
                    value={role === "guest" ? (settings.api_key ? "••••••••••••••••••••••••" : "") : settings.api_key}
                    onChange={(e) => onUpdateSettings({ api_key: e.target.value })}
                    className={`w-full text-xs pl-3 pr-8 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white font-mono ${role === "guest" ? "bg-slate-50 cursor-not-allowed text-slate-400" : ""}`}
                  />
                  {settings.api_key && role !== "guest" && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ api_key: "" })}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                    >
                      &times;
                    </button>
                  )}
                </div>

                <div className="flex gap-2 shrink-0">
                  {role === "guest" ? (
                    <button
                      type="button"
                      onClick={() => alert("🔒 Security Block\n\nModifying Gemini credentials or generating secret API keys requires an authorized Admin session. Please login as Admin (jeehad).")}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-400 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5 text-amber-500" />
                      {language === "bn" ? "অ্যাডমিন লক" : "Key Locked"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const mockKey = "AIzaSySimulated_" + Math.random().toString(36).substring(2, 12).toUpperCase();
                        onUpdateSettings({ api_key: mockKey });
                      }}
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                      id="generate-simulated-key-btn"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {language === "bn" ? "কি তৈরি করুন" : "Generate Key"}
                    </button>
                  )}

                  {role === "guest" ? (
                    <span className="px-3 py-2 bg-slate-50 border border-slate-200 text-slate-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 select-none cursor-not-allowed">
                      {language === "bn" ? "মূল কি পান" : "Get Real Key"} <ArrowUpRight className="w-3 h-3 text-slate-300" />
                    </span>
                  ) : (
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs"
                    >
                      {language === "bn" ? "মূল কি পান" : "Get Real Key"} <ArrowUpRight className="w-3 h-3 text-slate-400" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* RSS Feed manager */}
            <div className="space-y-3">
              <label className="text-xs font-semibold text-slate-700 block">Registered RSS Source feeds</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="https://example.com/rss-feed"
                  value={newFeedUrl}
                  onChange={(e) => setNewFeedUrl(e.target.value)}
                  className="flex-1 text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
                <button
                  onClick={() => handleAddFeed(newFeedUrl)}
                  className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>

              {/* Presets shortcut */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                <span className="text-[10px] text-slate-400 font-bold uppercase mr-1">Presets:</span>
                {FEED_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => handleLoadPreset(preset.url)}
                    className="text-[11px] bg-slate-100 hover:bg-blue-50 hover:text-blue-600 px-2 py-1 rounded text-slate-600 border border-slate-200 transition-all font-medium"
                    disabled={settings.rss_feeds.includes(preset.url)}
                  >
                    + {preset.name}
                  </button>
                ))}
              </div>

              {/* Feed items list */}
              <div className="border border-slate-150 rounded-lg overflow-hidden bg-slate-25 max-h-40 overflow-y-auto">
                {settings.rss_feeds.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400 text-center italic">No RSS feeds defined. Add one above.</p>
                ) : (
                  <div className="divide-y divide-slate-150">
                    {settings.rss_feeds.map((feed, idx) => (
                      <div key={idx} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="text-slate-600 truncate max-w-sm font-mono text-[11px]" title={feed}>
                          {feed}
                        </span>
                        <button
                          onClick={() => handleRemoveFeed(idx)}
                          className="p-1 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-md transition-all shrink-0"
                          title="Remove Feed"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Config Fields Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Default Post Status</label>
                <select
                  value={settings.post_status}
                  onChange={(e) => onUpdateSettings({ post_status: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="draft">Draft (Recommended)</option>
                  <option value="pending">Pending Review</option>
                  <option value="publish">Publish Immediately</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Default Fallback Category</label>
                <select
                  value={settings.default_category_name || (settings.existing_categories && settings.existing_categories[0]) || "General"}
                  onChange={(e) => onUpdateSettings({ default_category_name: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                >
                  {settings.existing_categories?.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  {(!settings.existing_categories || settings.existing_categories.length === 0) && (
                    <option value="General">General</option>
                  )}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Max Articles per Run</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={settings.max_items_run}
                  onChange={(e) => onUpdateSettings({ max_items_run: Number(e.target.value) })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Model and Interval Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Gemini AI Model</label>
                <select
                  value={settings.gemini_model || "gemini-3.5-flash"}
                  onChange={(e) => onUpdateSettings({ gemini_model: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="gemini-3.5-flash">Gemini 3.5 Flash (Smarter & Ultra-Fast - Recommended)</option>
                  <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite (Lightweight & Fast)</option>
                  <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (State-of-the-art Reasoning & Quality)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Auto Publishing Interval (অটো পাবলিশিং সময়সীমা)</label>
                <select
                  value={settings.cron_interval === "one_minute" ? "five_minutes" : (settings.cron_interval || "thirty_minutes")}
                  onChange={(e) => onUpdateSettings({ cron_interval: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="five_minutes">Every 5 Minutes (প্রতি ৫ মিনিটে একবার)</option>
                  <option value="fifteen_minutes">Every 15 Minutes (প্রতি ১৫ মিনিটে একবার)</option>
                  <option value="thirty_minutes">Every 30 Minutes (প্রতি ৩০ মিনিটে একবার)</option>
                  <option value="one_hour">Every 1 Hour (প্রতি ১ ঘন্টায় একবার)</option>
                  <option value="two_hours">Every 2 Hours (প্রতি ২ ঘন্টায় একবার)</option>
                </select>
              </div>
            </div>

            {/* Custom Features Row: Tone and Keyword Filters */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">AI Writing Style & Tone (এআই লেখার ধরন ও টোন)</label>
                  <select
                    value={settings.rewrite_tone || "standard"}
                    onChange={(e) => onUpdateSettings({ rewrite_tone: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                  >
                    <option value="standard">Standard News Report (আদর্শ প্রতিবেদন)</option>
                    <option value="editorial" disabled={settings.license_status !== "active"}>
                      In-Depth Editorial (সম্পাদকীয় ও গভীর বিশ্লেষণ) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                    <option value="bulletin" disabled={settings.license_status !== "active"}>
                      Short Bulletins (সংক্ষিপ্ত ও আকর্ষণীয় বুলেটিন) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                    <option value="creative" disabled={settings.license_status !== "active"}>
                      Creative Headline Style (আকর্ষণীয় ও সৃজনশীল) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                  </select>
                  <span className="text-[10px] text-slate-400 mt-1 block leading-normal">
                    Instructs Gemini to adapt vocabulary, length, formatting, and perspective. (জেমিনি কীভাবে খবরগুলো রিরাইট করবে তার বিন্যাস ও শব্দভাণ্ডার নিয়ন্ত্রণ করুন।)
                  </span>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">AI Content Layout Format (এআই কন্টেন্ট লেআউট ফরম্যাট)</label>
                  <select
                    value={settings.rewrite_format || "standard"}
                    onChange={(e) => onUpdateSettings({ rewrite_format: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                  >
                    <option value="standard">Classic Paragraphs (আদর্শ অনুচ্ছেদ বিন্যাস)</option>
                    <option value="takeaways" disabled={settings.license_status !== "active"}>
                      Highlights & Key Takeaways (প্রধান বিষয় বোল্ড হাইলাইটসহ) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                    <option value="qa_style" disabled={settings.license_status !== "active"}>
                      Q&A Explainer Style (প্রশ্নোত্তর ও ব্যাখ্যামূলক স্টাইল) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                    <option value="chronological" disabled={settings.license_status !== "active"}>
                      Chronological Timeline (ঘটনাপঞ্জী ও ধারাবাহিক বিন্যাস) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                    <option value="editorial_quotes" disabled={settings.license_status !== "active"}>
                      Editorial Analysis with Quotes (সম্পাদকীয় ও উদ্ধৃতি বিশ্লেষণ) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                  </select>
                  <span className="text-[10px] text-slate-400 mt-1 block leading-normal">
                    Select different layout presets to ensure news rewrites are uniquely structured. (সার্চ ইঞ্জিন ও পাঠকদের জন্য বিভিন্ন কন্টেন্ট লেআউট প্রিসেট নির্বাচন করুন।)
                  </span>
                </div>
              </div>
            </div>

            {/* Avoid Categories / AI Exclusions */}
            <div className="border-t border-slate-100 pt-4">
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Avoid Categories / AI Exclusions (যেসব ক্যাটাগরি এআই পরিহার করবে)
              </label>
              <p className="text-[11px] text-slate-500 mb-3 leading-normal">
                Select the categories you want the AI to completely skip and avoid. Any incoming news articles classified into these categories will be automatically blocked or ignored. (যেসব ক্যাটাগরির খবর এআই সম্পূর্ণ পরিহার করবে তা সিলেক্ট করুন। নির্বাচিত ক্যাটাগরির কোনো খবর রিরাইট বা পাবলিশ হবে না।)
              </p>
              <div className="flex flex-wrap gap-2">
                {(settings.existing_categories || ["National", "International", "Technology", "Sports", "Business", "Entertainment", "Health", "Lifestyle", "General"]).map((cat) => {
                  const isAvoided = (settings.avoid_categories || []).some(c => c.toLowerCase().trim() === cat.toLowerCase().trim());
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        const currentAvoided = settings.avoid_categories || [];
                        let nextAvoided: string[];
                        if (isAvoided) {
                          nextAvoided = currentAvoided.filter(c => c.toLowerCase().trim() !== cat.toLowerCase().trim());
                        } else {
                          nextAvoided = [...currentAvoided, cat];
                        }
                        onUpdateSettings({ avoid_categories: nextAvoided });
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5 cursor-pointer ${
                        isAvoided
                          ? "bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      {isAvoided ? (
                        <span className="w-1.5 h-1.5 bg-rose-500 rounded-full shrink-0" />
                      ) : (
                        <span className="w-1.5 h-1.5 bg-slate-300 rounded-full shrink-0" />
                      )}
                      {cat}
                      {isAvoided && <X className="w-3 h-3 ml-0.5 text-rose-500" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Toggle checkboxes */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.auto_tags === "yes"}
                    onChange={(e) => onUpdateSettings({ auto_tags: e.target.checked ? "yes" : "no" })}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">AI Auto-Tagging (এআই অটো-ট্যাগিং)</span>
                    <span className="text-[11px] text-slate-500 leading-normal block">
                      Automatically generate relevant post tags using Gemini. (জেমিনি ব্যবহার করে খবরের বিষয়ের উপর ভিত্তি করে স্বয়ংক্রিয়ভাবে আকর্ষণীয় বাংলা ট্যাগ জেনারেট করুন।)
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.image_fallback === "yes"}
                    onChange={(e) => onUpdateSettings({ image_fallback: e.target.checked ? "yes" : "no" })}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">Attach RSS Featured Images</span>
                    <span className="text-[11px] text-slate-500 leading-normal block">
                      Sideload images discovered in RSS feed enclosures directly.
                    </span>
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.auto_extract_source_image !== "no"}
                    onChange={(e) => onUpdateSettings({ auto_extract_source_image: e.target.checked ? "yes" : "no" })}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">Extract Source Images</span>
                    <span className="text-[11px] text-slate-500 leading-normal block">
                      Automatically extract thumbnail/cover image from reference web page metadata if not in RSS feed.
                    </span>
                  </div>
                </label>
              </div>

              {/* SEO & Search Engine Setup */}
              <div className="border-t border-slate-100 pt-4 mt-2">
                <h5 className="text-xs font-bold text-slate-800 mb-3 flex items-center gap-1">
                  🌐 Search Engine & Google SEO Setup
                </h5>
                <div className="space-y-3.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.xml_sitemap === "yes"}
                      disabled={settings.license_status !== "active"}
                      onChange={(e) => onUpdateSettings({ xml_sitemap: e.target.checked ? "yes" : "no" })}
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                    />
                    <div className={settings.license_status !== "active" ? "opacity-60" : ""}>
                      <span className="text-xs font-semibold text-slate-800 block flex items-center gap-1.5">
                        Enable Google News XML Sitemap
                        {settings.license_status !== "active" && <span className="bg-orange-100 text-orange-700 text-[9px] font-bold px-1.5 py-0.5 rounded-sm">Premium</span>}
                      </span>
                      <span className="text-[11px] text-slate-500 leading-normal block">
                        Auto-generates news sitemap at <span className="font-mono bg-slate-200 px-1 py-0.2 rounded text-[10px]">/news-sitemap.xml</span> and pings search crawlers.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.google_indexing_api === "yes"}
                      disabled={settings.license_status !== "active"}
                      onChange={(e) => onUpdateSettings({ google_indexing_api: e.target.checked ? "yes" : "no" })}
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                    />
                    <div className={settings.license_status !== "active" ? "opacity-60" : ""}>
                      <span className="text-xs font-semibold text-slate-800 block flex items-center gap-1.5">
                        Google Indexing API
                        {settings.license_status !== "active" && <span className="bg-orange-100 text-orange-700 text-[9px] font-bold px-1.5 py-0.5 rounded-sm">Premium</span>}
                      </span>
                      <span className="text-[11px] text-slate-500 leading-normal block">
                        Auto-triggers instant index requests to Google API upon news publishing.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.indexnow_api === "yes"}
                      disabled={settings.license_status !== "active"}
                      onChange={(e) => onUpdateSettings({ indexnow_api: e.target.checked ? "yes" : "no" })}
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                    />
                    <div className={settings.license_status !== "active" ? "opacity-60" : ""}>
                      <span className="text-xs font-semibold text-slate-800 block flex items-center gap-1.5">
                        IndexNow Search Indexing Protocol
                        {settings.license_status !== "active" && <span className="bg-orange-100 text-orange-700 text-[9px] font-bold px-1.5 py-0.5 rounded-sm">Premium</span>}
                      </span>
                      <span className="text-[11px] text-slate-500 leading-normal block">
                        Instantly notifies Bing, Yandex, and other search engines about published updates.
                      </span>
                    </div>
                  </label>

                  {settings.license_status !== "active" && (
                    <div className="text-[10px] text-orange-600 bg-orange-50 border border-orange-150 p-2 rounded-lg leading-normal mt-1">
                      <strong>Note:</strong> Instant search indexing (Google Indexing API, XML News Sitemap, IndexNow) are premium/pro features. Activate a premium license key under the License Manager card to enable them.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Trigger actions panel */}
            <div className="border-t border-slate-100 pt-5 flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleFetchClick}
                disabled={isFetchingFeeds || isProcessing || settings.rss_feeds.length === 0}
                className="flex-1 bg-white hover:bg-slate-50 border border-slate-200 disabled:opacity-50 py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 flex items-center justify-center gap-2 transition-all cursor-pointer"
                id="fetch-now-trigger-btn"
              >
                {isFetchingFeeds ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Fetching Feeds...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" /> Fetch News
                  </>
                )}
              </button>

              <button
                onClick={onTriggerCron}
                disabled={isProcessing || isFetchingFeeds || settings.rss_feeds.length === 0}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                id="cron-dispatch-trigger-btn"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Rewriting & Publishing...
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" /> Simulate WP-Cron
                  </>
                )}
              </button>
            </div>

          </div>
        )}

        {activeTab === "feed" && (
          /* Discovered entries items list */
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex-1 flex flex-col h-[480px]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-blue-500 animate-pulse" />
                  News Feed Stream
                </h4>
                <p className="text-xs text-slate-500">Manual review dispatcher. Expand and publish individual entries.</p>
              </div>
              <button
                onClick={handleFetchClick}
                disabled={isFetchingFeeds || isProcessing}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-slate-800 transition-all"
                id="refresh-feed-list-btn"
              >
                <RefreshCw className={`w-4 h-4 ${isFetchingFeeds ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
              {fetchedItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400">
                  <Terminal className="w-8 h-8 text-slate-200 mb-2" />
                  <p className="text-xs">No active articles fetched. Check your registered feeds and hit refresh.</p>
                </div>
              ) : (
                <>
                  {fetchedItems.slice(0, visibleFeedItems).map((item, idx) => {
                    const hasProcessed = processedItemGuids.has(item.guid);
                    const isRewriting = rewritingGuid === item.guid;
                    
                    return (
                      <div
                        key={idx}
                        className="p-3.5 rounded-lg border border-slate-150 hover:border-slate-300 bg-slate-25/50 hover:bg-white transition-all flex flex-col justify-between gap-3"
                        id={`discovered-item-${idx}`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3 mb-1">
                            <h5 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                              {item.title}
                            </h5>
                            {item.image && (
                              <img
                                src={item.image}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 object-cover rounded-md border border-slate-200 shrink-0 shadow-sm"
                              />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed mb-2.5">
                            {item.description}
                          </p>

                          {/* Thumbnail Image Link Option */}
                          <div className="mt-2.5 flex flex-col gap-1.5 bg-slate-50/85 hover:bg-slate-50 p-2 rounded-lg border border-slate-150 transition-all">
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                                Thumbnail Image URL (Auto-Copied / Scraped)
                              </span>
                              {item.image ? (
                                <span className="text-[9px] bg-blue-50 text-blue-600 font-bold px-1.5 py-0.5 rounded border border-blue-100">
                                  Link Active
                                </span>
                              ) : (
                                <span className="text-[9px] bg-amber-50 text-amber-600 font-bold px-1.5 py-0.5 rounded border border-amber-100">
                                  No Image Selected
                                </span>
                              )}
                            </div>
                            <div className="flex gap-2 items-center">
                              <input
                                type="text"
                                value={item.image || ""}
                                onChange={(e) => handleUpdateItemImage(idx, e.target.value)}
                                placeholder="Enter thumbnail image URL or copy original's image link..."
                                className="flex-1 text-[11px] px-2 py-1.5 border border-slate-200 bg-white rounded-md focus:outline-none focus:border-blue-500 font-mono text-slate-600 truncate"
                              />
                              {item.image ? (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateItemImage(idx, "")}
                                  className="text-[10px] text-rose-600 hover:text-rose-700 font-bold shrink-0 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1.5 rounded-md transition-all"
                                >
                                  Clear
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const res = await fetch(`/api/simulator/get-og-image?url=${encodeURIComponent(item.link)}`);
                                      if (res.ok) {
                                        const data = await res.json();
                                        if (data.image) {
                                          handleUpdateItemImage(idx, data.image);
                                        }
                                      }
                                    } catch (err) {}
                                  }}
                                  className="text-[10px] text-blue-700 hover:text-white font-bold shrink-0 bg-blue-50 hover:bg-blue-600 border border-blue-200 px-2.5 py-1.5 rounded-md transition-all"
                                >
                                  Try Scrape
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-100/60 pt-2.5">
                          <span className="truncate max-w-[50%] font-mono text-[9px]">
                            {(item.source_feed || "Unknown RSS Source").replace("https://", "").substring(0, 30)}...
                          </span>

                          {hasProcessed ? (
                            <span className="text-emerald-600 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Translated Draft Published
                            </span>
                          ) : (
                            <button
                              onClick={() => handleProcessClick(item)}
                              disabled={isProcessing || isFetchingFeeds}
                              className="bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white px-2.5 py-1.5 rounded-lg border border-blue-150 font-semibold flex items-center gap-1 transition-all disabled:opacity-50"
                              id={`manual-process-btn-${idx}`}
                            >
                              {isRewriting ? (
                                <>
                                  <RefreshCw className="w-3 h-3 animate-spin" /> Summarizing...
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-3 h-3" /> Bengali Paraphrase <ArrowRight className="w-3 h-3" />
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  
                  {fetchedItems.length > visibleFeedItems && (
                    <div className="flex justify-center pt-2">
                      <button
                        onClick={() => setVisibleFeedItems(prev => prev + 5)}
                        className="px-4 py-2 bg-blue-50 hover:bg-blue-100 hover:border-blue-300 text-blue-700 font-bold border border-blue-150 rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-3xs"
                        id="load-more-feed-btn"
                      >
                        <RefreshCw className="w-3.5 h-3.5 animate-pulse" />
                        {language === "bn" ? "আরও খবর লোড করুন" : "Load More News"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === "license-tracker" && (
          role === "guest" ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 space-y-6 flex-1 flex flex-col items-center justify-center min-h-[500px] text-center">
              <div className="w-16 h-16 bg-amber-50 text-amber-500 border border-amber-200 rounded-full flex items-center justify-center mx-auto shadow-xs">
                <Lock className="w-8 h-8 animate-bounce" />
              </div>
              <div className="space-y-2">
                <h4 className="text-base font-bold text-slate-900">
                  License Sites Manager is Locked
                </h4>
                <p className="text-xs text-slate-500 max-w-sm leading-relaxed mx-auto">
                  Monitoring activated domain logs, viewing client server diagnostics, and executing ping triggers are reserved for authorized administrators.
                </p>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-left space-y-2 max-w-sm mx-auto">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-sans">
                  How to unlock?
                </span>
                <p className="text-xs text-slate-600 font-sans">
                  Click the <strong>Lock Sandbox</strong> button at the top right of this page, and log in with the admin credentials:
                </p>
                <div className="p-2.5 bg-white border border-slate-150 rounded-lg text-xs font-mono space-y-1">
                  <div><span className="text-slate-400">Username:</span> <strong className="text-blue-600">jeehad</strong></div>
                  <div><span className="text-slate-400">Password:</span> <strong className="text-blue-600">j0010300A</strong></div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6 flex-1 flex flex-col min-h-[500px]">
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-blue-600 animate-pulse" />
                  License Sites Manager
                </h4>
                <p className="text-xs text-slate-500">
                  Track WordPress client sites using your active license. Run automated news upload diagnostic pings.
                </p>
              </div>

            {/* Display message banners */}
            {siteSuccessMsg && (
              <div className="p-3 text-xs bg-emerald-50 text-emerald-800 rounded-lg border border-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{siteSuccessMsg}</span>
              </div>
            )}
            {siteErrorMsg && (
              <div className="p-3 text-xs bg-rose-50 text-rose-800 rounded-lg border border-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{siteErrorMsg}</span>
              </div>
            )}

            {settings.license_status !== "active" ? (
              /* Locked screen when license is not active */
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-50 rounded-xl border border-slate-150 border-dashed">
                <div className="w-12 h-12 bg-amber-50 text-amber-500 border border-amber-200 rounded-full flex items-center justify-center mb-3">
                  <ShieldAlert className="w-6 h-6 animate-bounce" />
                </div>
                <h5 className="text-xs font-bold text-slate-800 mb-1.5">
                  Premium License Required
                </h5>
                <p className="text-[11px] text-slate-500 max-w-sm leading-relaxed mb-4">
                  Domain licensing management, client diagnostics, and multi-site automated news feeds require an active premium license.
                </p>
                <button
                  onClick={() => setActiveTab("control")}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-all shadow-2xs cursor-pointer"
                >
                  Go to Activation Panel
                </button>
              </div>
            ) : (
              /* Active Licensing Console Workspace */
              <div className="space-y-6">
                
                {/* Summary Box & Limit tracker */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-150">
                  <div className="space-y-1.5">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Active License Details</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-100 font-bold select-all">
                        {settings.license_key}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-600 block leading-tight">
                      <strong>Type:</strong> {settings.license_type}
                    </span>
                    <span className="text-[10px] text-slate-500 block leading-tight">
                      <strong>Expiry:</strong> {settings.license_expiry}
                    </span>
                  </div>

                  <div className="flex flex-col justify-center items-start md:items-end border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-4">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Licensing Activation Limit</span>
                    
                    {/* Calculate limits and counts */}
                    {(() => {
                      const getLicenseLimit = () => {
                        return { num: 1, str: "1 Site" };
                      };

                      const { num: limitNum, str: limitStr } = getLicenseLimit();
                      const count = sites.filter(s => s.status === "active").length;
                      const pct = limitNum === 999 ? 0 : (count / limitNum) * 100;
                      const isAtLimit = limitNum !== 999 && count >= limitNum;

                      return (
                        <div className="w-full text-left md:text-right space-y-1">
                          <div className="flex items-baseline justify-between md:justify-end gap-2">
                            <span className="text-xl font-black text-slate-800">{count}</span>
                            <span className="text-xs text-slate-400">/ {limitStr} active</span>
                          </div>
                          
                          {/* Limit bar */}
                          {limitNum !== 999 && (
                            <div className="w-full md:w-32 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full transition-all ${isAtLimit ? "bg-rose-500" : "bg-blue-600"}`}
                                style={{ width: `${Math.min(pct, 100)}%` }}
                              />
                            </div>
                          )}

                          {isAtLimit && (
                            <span className="text-[9px] text-rose-600 font-semibold block animate-pulse">
                              ⚠️ License limit reached. Your current plan allows a maximum of {limitStr}!
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Form to add a new site */}
                <form onSubmit={handleAddSite} className="bg-white p-4 rounded-xl border border-slate-200 shadow-3xs space-y-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-3 bg-blue-600 rounded-full" />
                    <h5 className="text-xs font-bold text-slate-800">
                      Register & License New Domain
                    </h5>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Client Domain Name</label>
                      <div className="relative">
                        <Globe className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={newSiteDomain}
                          onChange={(e) => setNewSiteDomain(e.target.value)}
                          placeholder="e.g. mynewportal.com"
                          className="w-full text-xs pl-8 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">License Expiry Shortcut</label>
                      <div className="relative">
                        <Calendar className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                        <select
                          value={newSiteExpiry}
                          onChange={(e) => setNewSiteExpiry(e.target.value)}
                          className="w-full text-xs pl-8 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                        >
                          <option value="">Default (1 Year / License Period)</option>
                          <option value={new Date(Date.now() + 30 * 24 * 3600000).toISOString().substring(0,10)}>30 Days Short Trial</option>
                          <option value={new Date(Date.now() + 90 * 24 * 3600000).toISOString().substring(0,10)}>3 Months Plan</option>
                          <option value={new Date(Date.now() + 180 * 24 * 3600000).toISOString().substring(0,10)}>6 Months Plan</option>
                          <option value={new Date(Date.now() + 1095 * 24 * 3600000).toISOString().substring(0,10)}>3 Years (Agency Extended)</option>
                          <option value="2035-12-31">Lifetime Extension (2035)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Preset Diagnostic Status</label>
                      <select
                        value={newSiteUploadStatus}
                        onChange={(e) => setNewSiteUploadStatus(e.target.value as "success" | "error")}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                      >
                        <option value="success">🟢 Healthy Connection</option>
                        <option value="error">🔴 Trigger Connection Failure</option>
                      </select>
                    </div>
                  </div>

                  {/* Conditional Error Customizer */}
                  {newSiteUploadStatus === "error" && (
                    <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg space-y-1.5 animate-fadeIn">
                      <label className="text-[10px] font-bold text-rose-700 block">Custom Simulated Error Message</label>
                      <input
                        type="text"
                        value={newSiteCustomError}
                        onChange={(e) => setNewSiteCustomError(e.target.value)}
                        placeholder="e.g., XML-RPC is disabled on this server. Enable REST API to fix."
                        className="w-full text-xs px-3 py-1.5 border border-rose-200 rounded-md focus:outline-none focus:border-rose-400 bg-white text-rose-900"
                      />
                      <span className="text-[9px] text-rose-500 block leading-none">
                        Default: Connection error: Failed to authorize REST API keys on target WordPress.
                      </span>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-3xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Register & Connect Domain
                    </button>
                  </div>
                </form>

                {/* Directory list of active domains */}
                <div className="space-y-2.5">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Registered Domain Registry ({sites.filter(s => s.status === "active").length})</span>
                    <button 
                      type="button"
                      onClick={fetchSites}
                      className="text-[10px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Sync Registry
                    </button>
                  </div>

                  {isSitesLoading ? (
                    <div className="py-8 text-center text-slate-400 text-xs">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                      Synchronizing licensing index...
                    </div>
                  ) : sites.filter(s => s.status === "active").length === 0 ? (
                    <div className="py-8 text-center text-slate-400 text-xs italic bg-slate-50 border border-slate-150 border-dashed rounded-xl">
                      No active domains registered on this license key under your plan. Add your domain above.
                    </div>
                  ) : (
                    <div className="border border-slate-150 rounded-xl overflow-hidden shadow-3xs bg-white divide-y divide-slate-100">
                      {sites.filter(s => s.status === "active").map((site) => {
                        const isTesting = testingSiteId === site.id;
                        return (
                          <div key={site.id} className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:bg-slate-50/50">
                            
                            {/* Domain info & errors */}
                            <div className="space-y-1 flex-1">
                              <div className="flex items-center gap-2">
                                <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                                <span className="text-xs font-bold text-slate-800 select-all">{site.domain}</span>
                                {site.status === "active" ? (
                                  <span className="bg-green-50 text-green-700 border border-green-100 text-[9px] font-black px-1.5 py-0.5 rounded-full">
                                    Active
                                  </span>
                                ) : (
                                  <span className="bg-slate-100 text-slate-500 border border-slate-200 text-[9px] font-black px-1.5 py-0.5 rounded-full">
                                    Suspended
                                  </span>
                                )}
                              </div>
                              
                              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500">
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                  Expiry: <strong className="text-slate-700">{site.expiryDate}</strong>
                                </span>
                                <span>•</span>
                                <span>Activated: {site.activatedAt}</span>
                                {site.lastUploadTime && (
                                  <>
                                    <span>•</span>
                                    <span>Last Checked: {site.lastUploadTime}</span>
                                  </>
                                )}
                              </div>

                              {/* Error display if there is a problem uploading news */}
                              {site.status === "active" && site.newsUploadStatus === "error" && (
                                <div className="mt-1.5 p-2 bg-rose-50 border border-rose-100 rounded-lg flex items-start gap-1.5 text-[10px] text-rose-800 animate-fadeIn">
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                                  <div className="space-y-1">
                                    <p className="font-semibold leading-tight text-rose-900">
                                      ⚠️ Automated News Syncing FAILED:
                                    </p>
                                    <p className="font-mono text-[9px] bg-white/70 p-1 rounded border border-rose-150 leading-normal select-all">
                                      {site.lastUploadError || "Connection error: Failed to authorize REST API keys on target WordPress."}
                                    </p>
                                  </div>
                                </div>
                              )}
                              
                              {site.status === "active" && site.newsUploadStatus === "success" && (
                                <div className="mt-1 flex items-center gap-1 text-[10px] text-emerald-700">
                                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                                  <span>Automated WP feed publisher connected & active.</span>
                                </div>
                              )}
                            </div>

                            {/* Actions panel */}
                            <div className="flex items-center gap-2 self-start md:self-center shrink-0">
                              {/* Toggle Active Status */}
                              <button
                                type="button"
                                onClick={() => handleToggleSiteStatus(site.id)}
                                className={`px-2 py-1 border rounded text-[10px] font-semibold transition-all cursor-pointer ${
                                  site.status === "active"
                                    ? "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                                    : "bg-green-50 hover:bg-green-100 text-green-700 border-green-200"
                                }`}
                                title={site.status === "active" ? "Deactivate License" : "Activate License"}
                              >
                                {site.status === "active" ? "Suspend License" : "Re-activate"}
                              </button>

                              {/* Dynamic simulated diagnostic upload tester */}
                              {site.status === "active" && (
                                <button
                                  type="button"
                                  onClick={() => handleTestSiteUpload(site.id, site.newsUploadStatus, site.lastUploadError)}
                                  disabled={isTesting}
                                  className={`px-2 py-1 border rounded text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                    isTesting
                                      ? "bg-slate-100 text-slate-400 border-slate-200"
                                      : site.newsUploadStatus === "success"
                                      ? "bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border-emerald-200"
                                      : "bg-amber-50 hover:bg-amber-600 text-amber-700 hover:text-white border-amber-200"
                                  }`}
                                  title="Perform automated WordPress article publishing diagnostic test"
                                >
                                  {isTesting ? (
                                    <>
                                      <RefreshCw className="w-3 h-3 animate-spin" />
                                      Pinging REST...
                                    </>
                                  ) : (
                                    <>
                                      <Activity className="w-3 h-3" />
                                      Test Upload Diagnostic
                                    </>
                                  )}
                                </button>
                              )}

                              {/* Remove site from license records */}
                              <button
                                type="button"
                                onClick={() => handleDeleteSite(site.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-150 rounded bg-white hover:bg-rose-50 transition-all cursor-pointer"
                                title="Remove / Detach Domain"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>
          )
        )}
      </div>

      {/* Right Column: Logging Monitor Console Terminal (5 cols) & Developer Connections Profile */}
      <div className="lg:col-span-5 flex flex-col gap-6">
        <div className="flex flex-col bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-lg min-h-[420px]">
          {/* Terminal Header */}
          <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span className="font-mono text-xs font-semibold tracking-wide text-slate-300">
                WP-Cron Event Logger Output
              </span>
            </div>

            <button
              onClick={onClearLogs}
              className="px-2 py-1 text-[10px] bg-slate-800 hover:bg-slate-700 hover:text-rose-400 rounded text-slate-400 font-semibold transition-all border border-slate-700"
              id="clear-logs-btn"
            >
              Clear Log option
            </button>
          </div>

          {/* Terminal Console Stream Output */}
          <div className="flex-1 p-4 overflow-y-auto font-mono text-[11px] leading-relaxed text-slate-300 bg-slate-950 custom-scrollbar flex flex-col gap-2 h-[300px]">
            {logs.length === 0 ? (
              <p className="text-slate-600 text-center italic mt-4">Console terminal clear. Activity output is clean.</p>
            ) : (
              [...logs].reverse().map((log, idx) => {
                let textClass = "text-slate-300";
                let typeLabel = "[INFO]";
                
                if (log.type === "success") {
                  textClass = "text-emerald-400 font-semibold";
                  typeLabel = "[SUCCESS]";
                } else if (log.type === "warning") {
                  textClass = "text-yellow-400 font-semibold";
                  typeLabel = "[WARN]";
                } else if (log.type === "error") {
                  textClass = "text-rose-400 font-bold";
                  typeLabel = "[ERROR]";
                }

                return (
                  <div key={idx} className="border-b border-slate-900 pb-1.5 flex gap-1.5 items-start">
                    <span className="text-slate-600 shrink-0">[{log.time}]</span>
                    <span className={`${textClass} shrink-0`}>{typeLabel}</span>
                    <span className="text-slate-200 select-text break-words whitespace-pre-wrap">{log.message}</span>
                  </div>
                );
              })
            )}
          </div>

          {/* Terminal Help banner */}
          <div className="p-3 bg-slate-900 border-t border-slate-800 text-[10px] text-slate-400 flex items-start gap-1.5 font-sans leading-normal">
            <HelpCircle className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
            <span>
              Hourly WordPress schedule runs are simulation-safe. No live WordPress instances will be affected, but all checks, network connections, and Gemini rewrite hashes are accurately simulated!
            </span>
          </div>
        </div>

        {/* Developer Connections Profile Card (as hand-drawn by the user) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col items-center text-center">
          <div className="relative mb-3">
            <img 
              src={jeehadAvatar} 
              alt="Md. Ziarul Islam Jeehad" 
              className="w-20 h-20 rounded-full object-cover border-2 border-blue-500 shadow-sm"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = "https://secure.gravatar.com/avatar/60c0423bb0d970e5b77fb1849a71b12b?s=150&d=mm&r=g";
              }}
              referrerPolicy="no-referrer"
            />
            <span className="absolute bottom-0 right-1 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full animate-pulse" title="Online for support" />
          </div>
          
          <h4 className="text-sm font-bold text-slate-800">Md. Ziarul Islam Jeehad</h4>
          <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full mt-1 mb-2">Full Stack Digital Solution Expert</span>
          
          <p className="text-xs text-slate-600 leading-relaxed max-w-sm mb-3">
            Need help with custom RSS feeds, auto-publishing, API setups, or extending this plugin with premium features? Connect with me directly for expert assistance and tailored WordPress solutions.{"  "}
            <a 
              href="https://deshnetrow.com/wpexpert" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-blue-600 hover:text-blue-700 font-bold inline-flex items-center gap-0.5 underline hover:no-underline"
            >
              Check My Portfolio <ArrowUpRight className="w-3 h-3" />
            </a>
          </p>
          
          <div className="w-full border-t border-slate-100 pt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs font-semibold">
            <a 
              href="https://www.facebook.com/profile.php?id=61590264776851" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="flex items-center gap-1.5 text-[#1877F2] hover:opacity-80 transition-all"
            >
              <Facebook className="w-3.5 h-3.5" /> Facebook
            </a>
            <a 
              href="https://wa.me/8801600294494" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="flex items-center gap-1.5 text-[#25D366] hover:opacity-80 transition-all"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
            </a>
            <a 
              href="skype:Jeehad13?chat" 
              className="flex items-center gap-1 text-[#00AFF0] hover:opacity-80 transition-all font-sans"
              title="Skype Username: Jeehad13"
            >
              <span className="font-mono text-xs font-bold mr-0.5">S</span> Skype
            </a>
            <a 
              href="mailto:mdjeehad@gmail.com" 
              className="flex items-center gap-1 text-rose-600 hover:opacity-80 transition-all font-sans"
              title="Email: mdjeehad@gmail.com"
            >
              <Mail className="w-3.5 h-3.5" /> Email
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
