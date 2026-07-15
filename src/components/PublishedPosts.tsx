/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  Database, Search, Calendar, User, Eye, X, Globe, Link2, Tag, ShieldCheck, Sparkles 
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface SimulatedPost {
  id: number;
  title: string;
  content: string;
  original_title: string;
  original_url: string;
  guid: string;
  status: string;
  author_id: number;
  categories: string[];
  tags: string[];
  image_url: string;
  published_at: string;
  // On-page SEO Metadata fields
  seo_title?: string;
  meta_description?: string;
  focus_keyword?: string;
  seo_keywords?: string;
  seo_score?: number;
  seo_suggestions?: string[];
}

interface PublishedPostsProps {
  posts: SimulatedPost[];
  onClear: () => void;
  onUpdatePost?: (updated: Partial<SimulatedPost> & { id: number }) => void;
}

export function PublishedPosts({ posts, onClear, onUpdatePost }: PublishedPostsProps) {
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [activePost, setActivePost] = useState<SimulatedPost | null>(null);

  const filteredPosts = posts.filter(
    (post) =>
      (post.title || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (post.original_title || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (post.tags || []).some((tag) => (tag || "").toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const updateLocalField = (key: string, value: any) => {
    if (!activePost) return;
    const updated = { ...activePost, [key]: value };
    setActivePost(updated);
    if (onUpdatePost) {
      onUpdatePost({ id: activePost.id, [key]: value });
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[600px]" id="simulated-wp-db-console">
      {/* Header bar */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
              Simulated wp_posts Table
              <span className="px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-800 rounded-full">
                {posts.length} Posts
              </span>
            </h3>
            <p className="text-xs text-slate-500">Live mock representation of your WordPress database entries.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search drafts or tags..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-500 w-44 transition-all"
            />
          </div>

          {posts.length > 0 && (
            <button
              onClick={onClear}
              className="text-xs px-2.5 py-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-medium rounded-lg transition-all border border-rose-100"
              id="truncate-wp-posts-btn"
            >
              Truncate Table
            </button>
          )}
        </div>
      </div>

      {/* Main post grid list */}
      <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
        {filteredPosts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 bg-slate-25 rounded-xl border border-dashed border-slate-150">
            <Database className="w-10 h-10 text-slate-300 mb-2.5" />
            <h4 className="text-sm font-semibold text-slate-700">Database Table Empty</h4>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              {searchTerm
                ? "No posts match your active search terms."
                : "No Bengali summaries have been auto-published yet. Run a manual sync or trigger the WP-Cron cycle to automatically convert RSS feeds!"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPosts.map((post) => (
              <motion.div
                key={post.id}
                layoutId={`post-card-${post.id}`}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-350 hover:shadow-md transition-all flex flex-col"
                id={`wp-post-card-${post.id}`}
              >
                {/* Image */}
                <div className="h-32 bg-slate-100 relative overflow-hidden">
                  <img
                    src={post.image_url}
                    alt={post.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 left-2 flex gap-1.5">
                    {(post.categories || []).map((cat) => (
                      <span key={cat} className="px-2 py-0.5 rounded bg-blue-600/90 text-[10px] font-bold text-white uppercase tracking-wider backdrop-blur-xs">
                        {cat}
                      </span>
                    ))}
                  </div>
                  {post.seo_score && (
                    <div className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-black text-white flex items-center gap-1 backdrop-blur-xs ${
                      post.seo_score >= 85 ? "bg-emerald-600/90" : post.seo_score >= 60 ? "bg-amber-600/90" : "bg-rose-600/90"
                    }`}>
                      <Sparkles className="w-2.5 h-2.5" />
                      SEO {post.seo_score}
                    </div>
                  )}
                  <div className="absolute bottom-2 right-2 bg-slate-900/80 backdrop-blur-xs text-[10px] text-white px-2 py-0.5 rounded font-mono">
                    ID: #{post.id}
                  </div>
                </div>

                {/* Body Content */}
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2 mb-2 font-sans">
                      {post.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 line-clamp-3 mb-3 leading-relaxed">
                      {post.content.replace(/<[^>]*>/g, "").substring(0, 150)}...
                    </p>
                  </div>

                  <div className="border-t border-slate-100 pt-3 flex items-center justify-between mt-2">
                    <div className="flex flex-wrap gap-1 max-w-[70%]">
                      {(post.tags || []).slice(0, 2).map((tag) => (
                        <span key={tag} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md truncate font-medium">
                          #{tag}
                        </span>
                      ))}
                      {post.tags && post.tags.length > 2 && (
                        <span className="text-[9px] text-slate-400 self-center">
                          +{post.tags.length - 2} more
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => setActivePost(post)}
                      className="text-xs px-2.5 py-1 text-blue-600 hover:bg-blue-50 font-semibold rounded-lg flex items-center gap-1 transition-all border border-blue-100"
                      id={`view-wp-post-btn-${post.id}`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View & SEO
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Gutenberg Reader Lightbox with Integrated RankMath SEO Panel */}
      <AnimatePresence>
        {activePost && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div
              layoutId={`post-card-${activePost.id}`}
              className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col max-h-[85vh]"
              id="gutenberg-post-modal"
            >
              {/* Header */}
              <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 text-xs font-semibold bg-blue-600 text-white rounded-md">
                    {activePost.status?.toUpperCase()}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">Gutenberg Block Editor & Yoast SEO Preview</span>
                </div>
                <button
                  onClick={() => setActivePost(null)}
                  className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
                  id="close-gutenberg-modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Dual Column Workspace Area */}
              <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                
                {/* LEFT COLUMN: Gutenberg Post Editor */}
                <div className="flex-1 overflow-y-auto p-6 custom-scrollbar max-h-[calc(85vh-112px)]">
                  {/* Editable Title */}
                  <input
                    type="text"
                    value={activePost.title}
                    onChange={(e) => updateLocalField("title", e.target.value)}
                    className="w-full text-2xl font-bold text-slate-900 leading-tight mb-4 font-sans focus:outline-none focus:border-b focus:border-slate-300 pb-1"
                    placeholder="Enter post title..."
                  />

                  {/* Meta Block */}
                  <div className="flex flex-wrap items-center gap-y-2 gap-x-5 text-xs text-slate-500 mb-6 bg-slate-50 p-3 rounded-lg border border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Published: {activePost.published_at}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Author ID: {activePost.author_id}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Categories:{" "}
                        <span className="font-semibold text-blue-600">
                          {activePost.categories.join(", ")}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Dynamic Post Cover Image */}
                  <div className="w-full h-64 rounded-xl overflow-hidden mb-6 bg-slate-100 border border-slate-200 relative group">
                    <img
                      src={activePost.image_url}
                      alt={activePost.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center">
                      <span className="text-white text-xs font-semibold bg-slate-900/80 px-3 py-1.5 rounded-md">
                        Featured Image Active
                      </span>
                    </div>
                  </div>

                  {/* Gutenberg Post Body Content */}
                  <div className="space-y-4 mb-6">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Post Content (Bengali Article)</label>
                    <textarea
                      value={activePost.content}
                      onChange={(e) => updateLocalField("content", e.target.value)}
                      className="w-full h-80 px-4 py-3 text-sm leading-relaxed border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 font-sans resize-y"
                    />
                  </div>

                  {/* Tags */}
                  {activePost.tags && activePost.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 items-center border-t border-slate-100 pt-5 mb-6">
                      <Tag className="w-4 h-4 text-slate-400" />
                      <span className="text-xs font-semibold text-slate-500 mr-1.5">Bengali Tags:</span>
                      {(activePost.tags || []).map((tag) => (
                        <span key={tag} className="text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md border border-slate-200">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Database Traceability Metadata */}
                  <div className="bg-blue-50/40 border border-blue-1.0.90 rounded-xl p-4">
                    <h4 className="text-xs font-bold text-blue-900 flex items-center gap-1.5 mb-2.5">
                      <ShieldCheck className="w-4 h-4 text-blue-600" />
                      wp_postmeta Keys (De-duplication Hashing)
                    </h4>
                    <div className="space-y-2 text-[11px] font-mono text-blue-900">
                      <div className="flex flex-col sm:flex-row sm:justify-between border-b border-blue-100/50 pb-1.5 gap-1">
                        <span className="font-semibold text-slate-500">_ainap_source_guid:</span>
                        <span className="text-slate-700 truncate max-w-sm" title={activePost.guid}>{activePost.guid}</span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:justify-between border-b border-blue-100/50 pb-1.5 gap-1">
                        <span className="font-semibold text-slate-500">_ainap_source_link:</span>
                        <a href={activePost.original_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-0.5 truncate max-w-sm">
                          {activePost.original_url}
                          <Link2 className="w-3 h-3 shrink-0" />
                        </a>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                        <span className="font-semibold text-slate-500">_ainap_source_image_url:</span>
                        <span className="text-slate-700 truncate max-w-sm select-all">{activePost.image_url}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: Yoast / RankMath SEO Panel */}
                <div className="w-full md:w-80 border-t md:border-t-0 md:border-l border-slate-200 bg-slate-50/80 flex flex-col max-h-[calc(85vh-112px)] overflow-y-auto">
                  {/* Panel Header */}
                  <div className="p-4 border-b border-slate-200 bg-white">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      RankMath SEO Engine
                    </h3>

                    {/* Circular Score Ring */}
                    <div className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
                        <svg className="w-full h-full transform -rotate-90">
                          <circle cx="22" cy="22" r="18" className="stroke-slate-200 fill-none" strokeWidth="3.5" />
                          <circle 
                            cx="22" 
                            cy="22" 
                            r="18" 
                            className={`fill-none transition-all duration-500 ${
                              (activePost.seo_score || 85) >= 85 ? "stroke-emerald-500" : (activePost.seo_score || 85) >= 60 ? "stroke-amber-500" : "stroke-rose-500"
                            }`} 
                            strokeWidth="3.5" 
                            strokeDasharray={2 * Math.PI * 18}
                            strokeDashoffset={2 * Math.PI * 18 * (1 - (activePost.seo_score || 85) / 100)}
                          />
                        </svg>
                        <span className="absolute text-[11px] font-black text-slate-800">{activePost.seo_score || 85}</span>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-800 block">অন-পেজ এসইও স্কোর</span>
                        <span className="text-[9px] text-slate-400 block font-medium">Yoast algorithm verified</span>
                      </div>
                    </div>
                  </div>

                  {/* Panel Fields */}
                  <div className="p-4 space-y-4 text-left">
                    {/* Manual Thumbnail URL override */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Manual Thumbnail URL (থাম্বনেইল ওভাররাইড)</label>
                      <input
                        type="text"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500 text-slate-700 font-mono"
                        value={activePost.image_url}
                        placeholder="Paste custom cover image URL..."
                        onChange={(e) => updateLocalField("image_url", e.target.value)}
                      />
                      <span className="text-[9px] text-slate-400 block leading-normal">
                        ফটো অটো জেনারেট না হলে এখানে সরাসরি নতুন ইউআরএল বসালে থাম্বনেইল হিসেবে অটো সেট হবে।
                      </span>
                    </div>

                    {/* Focus Keyword */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Primary Focus Keyword</label>
                      <input
                        type="text"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500 text-slate-700"
                        value={activePost.focus_keyword || ""}
                        placeholder="e.g. তথ্যপ্রযুক্তি"
                        onChange={(e) => updateLocalField("focus_keyword", e.target.value)}
                      />
                    </div>

                    {/* SEO Meta Title */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">SEO Title (মেটা শিরোনাম)</label>
                      <input
                        type="text"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500 text-slate-700"
                        value={activePost.seo_title || ""}
                        placeholder="মেটা টাইটেল..."
                        onChange={(e) => updateLocalField("seo_title", e.target.value)}
                      />
                    </div>

                    {/* Meta Description */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Meta Description (মেটা বর্ণনা)</label>
                      <textarea
                        className="w-full h-20 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500 text-slate-700 resize-none leading-normal"
                        value={activePost.meta_description || ""}
                        placeholder="বর্ণনা টাইপ করুন..."
                        onChange={(e) => updateLocalField("meta_description", e.target.value)}
                      />
                    </div>

                    {/* Google Snippet Live Preview */}
                    <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Google Search Result Preview</label>
                      <div className="text-left font-sans text-xs">
                        <div className="text-[9px] text-slate-500 truncate flex items-center gap-1">
                          <span>https://yourwpdomain.com</span>
                          <span>›</span>
                          <span className="truncate">{activePost.categories[0] || "news"}</span>
                        </div>
                        <div className="text-blue-800 font-medium hover:underline truncate leading-snug cursor-pointer font-sans text-[11px] mt-0.5">
                          {activePost.seo_title || activePost.title}
                        </div>
                        <div className="text-[10px] text-slate-600 leading-normal line-clamp-2 mt-0.5 font-sans">
                          {activePost.meta_description || activePost.content.replace(/<[^>]*>/g, "").substring(0, 130)}
                        </div>
                      </div>
                    </div>

                    {/* SEO Audit Checklist (Dynamic AI Suggestions) */}
                    {activePost.seo_suggestions && activePost.seo_suggestions.length > 0 && (
                      <div className="space-y-1.5 pt-3 border-t border-slate-200">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">On-Page SEO Suggestions</label>
                        <div className="space-y-2">
                          {activePost.seo_suggestions.map((sug, i) => (
                            <div key={i} className="flex gap-2 text-[10px] text-slate-600 leading-snug">
                              <input type="checkbox" defaultChecked className="mt-0.5 accent-emerald-600 shrink-0 cursor-pointer" />
                              <span>{sug}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* Footer */}
              <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-between items-center shrink-0">
                <span className="text-[10px] font-semibold text-slate-400">
                  ID: #{activePost.id} | Changes are automatically synced in-memory.
                </span>
                <button
                  onClick={() => setActivePost(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition-all"
                >
                  Save & Close Gutenberg view
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
