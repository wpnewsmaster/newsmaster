const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const start = code.indexOf('  const handleDownloadPluginZip = async (isUpdate: boolean = false) => {');
const end = code.indexOf('  return (', start);

if (start !== -1 && end !== -1) {
    const newFunc = `  const handleDownloadPluginZip = async (isUpdate: boolean = false) => {
    try {
      const currentVer = getPluginVersionFromSource();
      if (isUpdate) {
        const updated = {
          ...settings,
          plugin_version: currentVer,
          update_available: false,
        } as SimulatedSettings;
        setSettings(updated);
        if (isClientOnlyMode) {
          localStorage.setItem("simulationSettings", JSON.stringify(updated));
        } else {
          await handleUpdateSettings({ plugin_version: currentVer, update_available: false });
        }
        addSimulatedLogClient(\`WordPress Plugin auto-updater triggered successfully.\`, "info");
      }

      const a = document.createElement("a");
      a.href = \`/wpnewsmaster-v\${currentVer}.zip\`;
      a.download = \`wpnewsmaster-v\${currentVer}.zip\`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

    } catch (err) {
      console.error("Client-side ZIP download failed:", err);
      alert("Failed to download ZIP: " + err);
    }
  };

`;
    code = code.substring(0, start) + newFunc + code.substring(end);
    fs.writeFileSync('src/App.tsx', code);
    console.log("Patched src/App.tsx successfully");
} else {
    console.log("Could not find bounds");
}
