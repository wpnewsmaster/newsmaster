const fs = require('fs');
let content = fs.readFileSync('src/plugin-files.ts', 'utf8');

const regexItem = /<label class="ainap-multi-item" style="display: flex; align-items: center; gap: 8px; padding: 6px 10px; cursor: pointer; margin: 0;">/g;
const replacementItem = `<label class="ainap-multi-item" style="display: flex; align-items: center; gap: 8px; padding: 6px 10px; cursor: pointer; margin: 0;" onmouseover="this.style.background='#f0f0f1'" onmouseout="this.style.background='transparent'">`;

if(regexItem.test(content)) {
    content = content.replace(regexItem, replacementItem);
    fs.writeFileSync('src/plugin-files.ts', content);
    console.log('Item CSS replacement successful');
} else {
    console.log('Item CSS Regex not found');
}
