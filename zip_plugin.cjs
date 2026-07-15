const fs = require('fs');
const archiver = require('archiver');
const output = fs.createWriteStream('public/wp-newsmaster.zip');
const archive = archiver('zip', { zlib: { level: 9 } });
output.on('close', function() { console.log(archive.pointer() + ' total bytes'); });
archive.on('error', function(err) { throw err; });
archive.pipe(output);
archive.directory('extracted_plugin_local/wp-newsmaster/', 'wp-newsmaster');
archive.finalize();
