// Copies the shared scene + network code from the website into the app (works on Mac and Windows).
const fs = require('fs');
const path = require('path');
const dest = path.join(__dirname, '..', 'renderer', 'shared');
fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(path.join(__dirname, '..', '..', 'web', 'shared'), dest, { recursive: true });
