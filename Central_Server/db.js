const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true }, // username/id
    role: { type: String, enum: ['consumer', 'host'], default: 'consumer' },
    gPoints: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    totalEarned: { type: Number, default: 0 },
    penaltyDeposit: { type: Number, default: 0 },
    isBanned: { type: Boolean, default: false },
    lastGpuName: { type: String, default: 'Unknown' },
    lastGpuUuid: { type: String, default: 'Unknown' },
    lastHwId: { type: String, default: 'Unknown' },
    lastIp: { type: String, default: 'Unknown' },
    lastVram: { type: Number, default: 0 },
    slaStrikes: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now }
});

const logSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true }, // Date.now().toString()
    timestamp: { type: Date, default: Date.now },
    type: { type: String, required: true },
    consumerId: { type: String },
    hostId: { type: String },
    details: { type: String },
    amount: { type: Number, default: 0 }
});

const User = mongoose.model('User', userSchema);
const Log = mongoose.model('Log', logSchema);

async function connectDB() {
    try {
        await mongoose.connect('mongodb://localhost:27017/computepool');
        console.log('[+] MongoDB 데이터베이스 연동 성공');
    } catch (error) {
        console.error('[-] MongoDB 연동 실패:', error);
        process.exit(1);
    }
}

module.exports = { User, Log, connectDB };
