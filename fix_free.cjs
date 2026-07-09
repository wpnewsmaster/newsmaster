const fs = require('fs');
let content = fs.readFileSync('src/plugin-files.ts', 'utf8');

const target = `            $output['target_lang1']     = 'same';
            $output['target_lang2']     = 'none';`;

const replacement = `            $output['translation_mode']   = 'single';
            $output['target_lang_single'] = 'same';
            $output['target_langs_multi'] = [];
            $output['target_lang1']     = 'same';
            $output['target_lang2']     = 'none';`;

if(content.includes(target)) {
    fs.writeFileSync('src/plugin-files.ts', content.replace(target, replacement));
    console.log('Free tier limits replacement successful');
} else {
    console.log('Target string not found for free tier limits');
}
