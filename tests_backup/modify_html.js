const fs = require('fs');
const path = require('path');

const destDir = 'C:\\computepool\\Client_App';
const files = ['host_dashboard.html', 'consumer_market.html', 'mode_select.html'];

for (const fn of files) {
    const destPath = path.join(destDir, fn);
    
    if (fs.existsSync(destPath)) {
        let content = fs.readFileSync(destPath, 'utf8');
        
        if (fn === 'host_dashboard.html') {
            if (!content.includes('iamport.js')) {
                content = content.replace('</head>', '    <!-- PortOne PG SDK -->\n    <script src="https://cdn.iamport.kr/v1/iamport.js"></script>\n</head>');
            }
        }
        
        content = content.replace(/GPU-Grid/g, 'ComputePool');
        fs.writeFileSync(destPath, content, 'utf8');
        console.log(`Processed: ${fn}`);
    } else {
        console.log(`Not found: ${destPath}`);
    }
}
