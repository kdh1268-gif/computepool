const fs = require('fs');
const path = require('path');
const iconv = require('iconv-lite');

const srcDir = 'C:\\GPU-Grid 출시\\GPU_Grid_App';
const destDir = 'C:\\computepool\\Client_App';
const files = ['host_dashboard.html', 'consumer_market.html', 'mode_select.html'];

for (const fn of files) {
    const srcPath = path.join(srcDir, fn);
    const destPath = path.join(destDir, fn);
    
    if (fs.existsSync(srcPath)) {
        let rawBuffer = fs.readFileSync(srcPath);
        
        // Let's decode it as euc-kr (which is cp949 on windows usually)
        // If it's already utf-8, iconv decoding euc-kr might produce garbage, so let's check for UTF-8 BOM or validity first, but standard ANSI saves are euc-kr.
        let content = iconv.decode(rawBuffer, 'euc-kr');
        
        if (content.includes('') || content.includes('?')) {
            // Might be utf-8 originally
            content = rawBuffer.toString('utf8');
        }
        
        if (fn === 'host_dashboard.html') {
            if (!content.includes('iamport.js')) {
                content = content.replace('</head>', '    <!-- PortOne PG SDK -->\n    <script src="https://cdn.iamport.kr/v1/iamport.js"></script>\n</head>');
            }
        }
        
        // Replace GPU-Grid with ComputePool
        content = content.replace(/GPU-Grid/g, 'ComputePool');
        
        fs.writeFileSync(destPath, content, 'utf8');
        console.log(`Successfully restored and converted: ${fn}`);
    }
}
