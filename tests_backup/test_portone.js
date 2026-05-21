// 다른 조회 방법 테스트
async function testAlternative() {
    const API_KEY = "3475820257452863";
    const API_SECRET = "YRj6KpYNyz4NX8xFCBCnGT7Gm6zbZ7Ll32kiOXVcd4cFMGprCoMQUcsyDhhqvqSfDO6Q5o716L0m8UPX";
    
    const tokenRes = await fetch('https://api.iamport.kr/users/getToken', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imp_key: API_KEY, imp_secret: API_SECRET })
    });
    const tokenData = await tokenRes.json();
    const token = tokenData.response.access_token;
    
    const testUid = "imp_004527373654";
    
    // 방법 1: GET /payments/{imp_uid} (현재 실패하는 방법)
    console.log("=== 방법 1: GET /payments/{imp_uid} ===");
    const r1 = await fetch(`https://api.iamport.kr/payments/${testUid}`, {
        headers: { 'Authorization': token }
    });
    const d1 = await r1.json();
    console.log("status:", r1.status, "code:", d1.code, "message:", d1.message);
    
    // 방법 2: GET /payments/{imp_uid} with Bearer prefix
    console.log("\n=== 방법 2: Bearer prefix ===");
    const r2 = await fetch(`https://api.iamport.kr/payments/${testUid}`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const d2 = await r2.json();
    console.log("status:", r2.status, "code:", d2.code, "response:", d2.response ? `found! amount=${d2.response.amount}` : 'null');
    
    // 방법 3: POST /payments/find/{merchant_uid}
    console.log("\n=== 방법 3: find by merchant_uid (status/all에서 merchant_uid 확인) ===");
    const r3 = await fetch(`https://api.iamport.kr/payments/status/paid?limit=1`, {
        headers: { 'Authorization': token }
    });
    const d3 = await r3.json();
    if (d3.response && d3.response.list && d3.response.list[0]) {
        const p = d3.response.list[0];
        console.log("최근 paid 결제:", p.imp_uid, p.merchant_uid, p.amount);
        
        // merchant_uid로 조회
        const r4 = await fetch(`https://api.iamport.kr/payments/find/${p.merchant_uid}`, {
            headers: { 'Authorization': token }
        });
        const d4 = await r4.json();
        console.log("merchant_uid 조회:", d4.code, d4.response ? `found! imp=${d4.response.imp_uid}` : 'null');
    }

    // 방법 4: imp_uid를 배열로 조회
    console.log("\n=== 방법 4: POST /payments (배열 조회) ===");
    const r5 = await fetch(`https://api.iamport.kr/payments`, {
        method: 'POST',
        headers: { 'Authorization': token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ imp_uid: [testUid] })
    });
    const d5 = await r5.json();
    console.log("배열 조회 status:", r5.status, "code:", d5.code);
    if (d5.response && d5.response.length > 0) {
        console.log("✅ 찾음!", d5.response[0].imp_uid, d5.response[0].amount, d5.response[0].status);
    } else {
        console.log("response:", JSON.stringify(d5));
    }
}

testAlternative().catch(console.error);
