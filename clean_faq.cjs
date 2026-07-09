const fs = require('fs');
const content = fs.readFileSync('src/components/FAQSection.tsx', 'utf8');

const endIndex = content.indexOf('export default FAQSection;');
if (endIndex !== -1) {
  const newContent = content.substring(0, endIndex + 'export default FAQSection;'.length) + '\n';
  fs.writeFileSync('src/components/FAQSection.tsx', newContent);
}
