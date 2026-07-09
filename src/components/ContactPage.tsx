import React, { useState } from "react";
import { Mail, Phone, MapPin, MessageCircle, Send, CheckCircle, Sparkles, User, MessageSquare } from "lucide-react";

interface ContactPageProps {
  language: "en" | "bn";
}

export function ContactPage({ language }: ContactPageProps) {
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [formData, setFormData] = useState({ name: "", email: "", subject: "", message: "" });
  const [loading, setLoading] = useState(false);

  const t = {
    en: {
      title: "Contact Our Expert Team",
      subtitle: "Got Questions? We have answers. Reach out directly to Md Ziarul Islam Jeehad and team.",
      whatsAppTitle: "WhatsApp Support",
      whatsAppValue: "+880 1631-142394",
      whatsAppDesc: "Click to chat instantly with our digital solution manager.",
      emailTitle: "Email Us",
      emailValue: "realtimebd24@gmail.com",
      emailDesc: "Send your inquiries, custom requirements, or license support tickets.",
      officeTitle: "Main Office",
      officeValue: "Dhaka, Bangladesh",
      officeDesc: "Premium development and enterprise support hub.",
      formHeading: "Send a Secure Message",
      formSubheading: "We typically respond within 1-2 hours during business hours.",
      labelName: "Your Name",
      labelEmail: "Email Address",
      labelSubject: "Subject",
      labelMessage: "Message Description",
      btnSubmit: "Send Message Now",
      sending: "Sending message...",
      successTitle: "Message Sent Successfully!",
      successDesc: "Thank you for reaching out. Md Ziarul Islam Jeehad and our team will get back to you shortly via email or WhatsApp.",
      formNamePlaceholder: "e.g. Md Ziarul",
      formEmailPlaceholder: "e.g. user@domain.com",
      formSubjectPlaceholder: "How can we help you?",
      formMessagePlaceholder: "Type your detailed requirement or question here..."
    },
    bn: {
      title: "আমাদের বিশেষজ্ঞ টিমের সাথে যোগাযোগ করুন",
      subtitle: "কোনো প্রশ্ন আছে? মোঃ জিয়ারুল ইসলাম জিহাদ এবং টিমের সাথে সরাসরি যোগাযোগ করুন।",
      whatsAppTitle: "হোয়াটসঅ্যাপ সাপোর্ট",
      whatsAppValue: "+৮৮০ ১৬০০-২৯৪৪৯৪",
      whatsAppDesc: "আমাদের ডিজিটাল সলিউশন ম্যানেজারের সাথে সরাসরি চ্যাট করতে ক্লিক করুন।",
      emailTitle: "ইমেইল করুন",
      emailValue: "realtimebd24@gmail.com",
      emailDesc: "যেকোনো জিজ্ঞাসা, কাস্টম রিকোয়ারমেন্ট অথবা লাইসেন্স সংক্রান্ত মেইল পাঠান।",
      officeTitle: "প্রধান কার্যালয়",
      officeValue: "ঢাকা, বাংলাদেশ",
      officeDesc: "প্রিমিয়াম ডেভেলপমেন্ট এবং এন্টারপ্রাইজ সাপোর্ট হাব।",
      formHeading: "একটি নিরাপদ বার্তা পাঠান",
      formSubheading: "আমরা সাধারণত কার্যদিবসে ১-২ ঘণ্টার মধ্যে উত্তর দিয়ে থাকি।",
      labelName: "আপনার নাম",
      labelEmail: "ইমেইল এড্রেস",
      labelSubject: "বিষয়",
      labelMessage: "বার্তার বিবরণ",
      btnSubmit: "বার্তা পাঠান",
      sending: "পাঠানো হচ্ছে...",
      successTitle: "বার্তাটি সফলভাবে পাঠানো হয়েছে!",
      successDesc: "যোগাযোগ করার জন্য ধন্যবাদ। মোঃ জিয়ারুল ইসলাম জিহাদ এবং আমাদের টিম খুব শীঘ্রই আপনার ইমেইল বা হোয়াটসঅ্যাপ নম্বরে যোগাযোগ করবে।",
      formNamePlaceholder: "যেমন: মোঃ জিয়ারুল",
      formEmailPlaceholder: "যেমন: user@domain.com",
      formSubjectPlaceholder: "আমরা আপনাকে কীভাবে সাহায্য করতে পারি?",
      formMessagePlaceholder: "আপনার প্রশ্ন বা রিকোয়ারমেন্ট এখানে বিস্তারিত লিখুন..."
    }
  };

  const currentT = t[language] || t.en;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setFormSubmitted(true);
    }, 1000);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-12 space-y-12 animate-fade-in" id="contact-page-container">
      {/* Page Header */}
      <div className="text-center space-y-4 max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-100 rounded-full px-3.5 py-1 text-blue-700 text-xs font-bold uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          <span>CONTACT US</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
          {currentT.title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">
          {currentT.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Contact info channels (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* WhatsApp Channel */}
          <a
            href="https://wa.me/8801631142394"
            target="_blank"
            rel="noopener noreferrer"
            className="block p-6 bg-white border border-slate-200/80 rounded-2xl hover:border-emerald-300 hover:shadow-xs transition-all relative overflow-hidden group"
          >
            <div className="absolute right-0 top-0 w-24 h-24 bg-emerald-500/5 rounded-bl-full pointer-events-none transition-all group-hover:scale-110" />
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {currentT.whatsAppTitle}
                </h3>
                <p className="text-base font-extrabold text-slate-900">
                  {currentT.whatsAppValue}
                </p>
                <p className="text-[11px] text-slate-500">
                  {currentT.whatsAppDesc}
                </p>
              </div>
            </div>
          </a>

          {/* Email Channel */}
          <a
            href="mailto:realtimebd24@gmail.com"
            className="block p-6 bg-white border border-slate-200/80 rounded-2xl hover:border-blue-300 hover:shadow-xs transition-all relative overflow-hidden group"
          >
            <div className="absolute right-0 top-0 w-24 h-24 bg-blue-500/5 rounded-bl-full pointer-events-none transition-all group-hover:scale-110" />
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {currentT.emailTitle}
                </h3>
                <p className="text-base font-extrabold text-slate-900">
                  {currentT.emailValue}
                </p>
                <p className="text-[11px] text-slate-500">
                  {currentT.emailDesc}
                </p>
              </div>
            </div>
          </a>

          {/* Office Location Channel */}
          <div className="p-6 bg-white border border-slate-200/80 rounded-2xl relative overflow-hidden">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {currentT.officeTitle}
                </h3>
                <p className="text-base font-extrabold text-slate-900">
                  {currentT.officeValue}
                </p>
                <p className="text-[11px] text-slate-500">
                  {currentT.officeDesc}
                </p>
              </div>
            </div>
          </div>

        </div>

        {/* Contact Form Container (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xs">
          {formSubmitted ? (
            <div className="text-center py-12 space-y-4 max-w-md mx-auto">
              <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500 mx-auto border border-emerald-100 shadow-3xs">
                <CheckCircle className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">
                {currentT.successTitle}
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {currentT.successDesc}
              </p>
              <button
                onClick={() => {
                  setFormSubmitted(false);
                  setFormData({ name: "", email: "", subject: "", message: "" });
                }}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-slate-900">
                  {currentT.formHeading}
                </h2>
                <p className="text-xs text-slate-400">
                  {currentT.formSubheading}
                </p>
              </div>

              <hr className="border-slate-100 -mx-6 sm:-mx-8" />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Name */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1">
                    <User className="w-3.5 h-3.5 opacity-75 text-slate-400" />
                    <span>{currentT.labelName}</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder={currentT.formNamePlaceholder}
                    className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200/80 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500/10 placeholder-slate-400"
                  />
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 opacity-75 text-slate-400" />
                    <span>{currentT.labelEmail}</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder={currentT.formEmailPlaceholder}
                    className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200/80 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500/10 placeholder-slate-400"
                  />
                </div>
              </div>

              {/* Subject */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5 opacity-75 text-slate-400" />
                  <span>{currentT.labelSubject}</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  placeholder={currentT.formSubjectPlaceholder}
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200/80 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500/10 placeholder-slate-400"
                />
              </div>

              {/* Message */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  {currentT.labelMessage}
                </label>
                <textarea
                  required
                  rows={4}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder={currentT.formMessagePlaceholder}
                  className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200/80 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500/10 placeholder-slate-400 resize-none"
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{loading ? currentT.sending : currentT.btnSubmit}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
