with open("src/components/LandingPage.tsx", "r") as f:
    lines = f.read().split('\n')

replacement = """          <div className="bg-white border border-slate-200/60 rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-slate-300 transition-all group shadow-2xs">
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold mb-4 group-hover:scale-110 transition-transform">
                  <Database className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-855 tracking-tight">
                    {currentT.benefit1Title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {currentT.benefit1Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Benefit 2: Lightning Fast Speed */}
          <div className="bg-white border border-slate-200/60 rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-slate-300 transition-all group shadow-2xs">
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold mb-4 animate-pulse">
                  <Zap className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-855 tracking-tight">
                    {currentT.benefit2Title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {currentT.benefit2Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>"""

new_content = '\n'.join(lines[:695]) + '\n' + replacement + '\n' + '\n'.join(lines[731:])

with open("src/components/LandingPage.tsx", "w") as f:
    f.write(new_content)
