const fs = require('fs');
const lines = fs.readFileSync('raw_search.txt', 'utf8').split('\n');

const arrayMethods = ['map', 'filter', 'reduce', 'slice', 'find', 'forEach'];
const unsafe = [];

for (const line of lines) {
  if (!line) continue;
  
  // We're looking for things like foo.map(
  // and we want to check if it's foo?.map or (foo || []).map
  
  let match = false;
  for (const method of arrayMethods) {
    if (line.includes('.' + method + '(') && !line.includes('?.' + method + '(')) {
      // It has a method call. 
      // Exclude safe patterns:
      // (foo || []).map
      // []).map
      // ).filter
      // }]).filter
      if (line.match(new RegExp(`\\]\\)\\.${method}\\(`))) continue;
      if (line.match(new RegExp(`\\|\\|\\s*\\[\\]\\)\\.${method}\\(`))) continue;
      
      // Let's print out lines that might be unsafe
      unsafe.push(line);
      match = true;
      break;
    }
  }
}
console.log(unsafe.join('\n'));
