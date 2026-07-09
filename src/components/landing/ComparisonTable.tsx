import React from 'react';
import { motion } from 'motion/react';
import { Check, X, Minus } from 'lucide-react';

interface ComparisonTableProps {
  t: any;
}

const ComparisonTable: React.FC<ComparisonTableProps> = ({ t }) => {
  return (
    <section className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-black text-slate-900 tracking-tight">
            {t.comparison.title}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="p-6 text-left text-slate-400 font-bold uppercase tracking-widest text-xs border-b border-slate-100">{t.comparison.headers[0]}</th>
                <th className="p-6 text-center text-slate-900 font-black tracking-tight border-b border-slate-100">{t.comparison.headers[1]}</th>
                <th className="p-6 text-center text-slate-900 font-black tracking-tight border-b border-slate-100">{t.comparison.headers[2]}</th>
                <th className="p-6 text-center bg-blue-50/50 text-blue-600 font-black tracking-tight border-b border-blue-100 rounded-t-3xl">
                  {t.comparison.headers[3]}
                </th>
              </tr>
            </thead>
            <tbody>
              {t.comparison.rows.map((row: any, idx: number) => (
                <tr key={idx} className="group hover:bg-slate-50/50 transition-colors">
                  <td className="p-6 text-slate-700 font-bold border-b border-slate-100">{row.label}</td>
                  <td className="p-6 text-center text-slate-500 font-medium border-b border-slate-100">{row.values[0]}</td>
                  <td className="p-6 text-center text-slate-500 font-medium border-b border-slate-100">{row.values[1]}</td>
                  <td className="p-6 text-center bg-blue-50/50 text-blue-700 font-black border-b border-blue-50">
                    <div className="flex items-center justify-center gap-2">
                      <Check className="w-5 h-5 text-blue-600" />
                      {row.values[2]}
                    </div>
                  </td>
                </tr>
              ))}
              <tr>
                <td className="p-6 border-b border-slate-100"></td>
                <td className="p-6 border-b border-slate-100"></td>
                <td className="p-6 border-b border-slate-100"></td>
                <td className="p-6 bg-blue-50/50 rounded-b-3xl border-t border-blue-50"></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

export default ComparisonTable;
