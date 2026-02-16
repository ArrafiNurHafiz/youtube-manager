"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
const multer_1 = __importDefault(require("multer"));
const ws_1 = require("ws");
const uuid_1 = require("uuid");
const http_1 = __importDefault(require("http"));
const database_1 = require("./database");
const youtube_service_1 = __importDefault(require("./services/youtube-service"));
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3000;
// Initialize database
(0, database_1.initializeDatabase)();
// Middleware
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use(express_1.default.static(path_1.default.join(__dirname, '../public')));
// Multer configuration for file uploads
const storage = multer_1.default.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueName = `${(0, uuid_1.v4)()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});
const upload = (0, multer_1.default)({
    storage,
    limits: { fileSize: 256 * 1024 * 1024 * 1024 }, // 256GB max
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/flv', 'video/webm'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new Error('Invalid file type. Only video files are allowed.'));
        }
    }
});
// Create HTTP server
const server = http_1.default.createServer(app);
// WebSocket server for real-time updates
const wss = new ws_1.WebSocketServer({ server });
const clients = new Set();
wss.on('connection', (ws) => {
    clients.add(ws);
    console.log('🔌 Client connected to WebSocket');
    ws.on('close', () => {
        clients.delete(ws);
        console.log('🔌 Client disconnected from WebSocket');
    });
});
// Broadcast to all connected clients
function broadcast(data) {
    const message = JSON.stringify(data);
    clients.forEach(client => {
        if (client.readyState === ws_1.WebSocket.OPEN) {
            client.send(message);
        }
    });
}
// Routes
// Get OAuth URL
app.get('/api/auth/url', (req, res) => {
    try {
        const authUrl = youtube_service_1.default.getAuthUrl();
        res.json({ authUrl });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// OAuth callback
app.get('/auth/google/callback', async (req, res) => {
    try {
        const { code } = req.query;
        if (!code || typeof code !== 'string') {
            return res.status(400).send('Missing authorization code');
        }
        // Exchange code for tokens
        const tokens = await youtube_service_1.default.getTokensFromCode(code);
        // Create temporary OAuth client with tokens
        const { google } = require('googleapis');
        const tempClient = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, process.env.GOOGLE_REDIRECT_URI);
        tempClient.setCredentials(tokens);
        // Get channel info
        const channelInfo = await youtube_service_1.default.getChannelInfo(tempClient);
        if (!channelInfo || !channelInfo.id) {
            return res.status(400).send('Could not retrieve channel information');
        }
        // Save channel to database
        await database_1.channelDB.add({
            channel_id: channelInfo.id,
            channel_name: channelInfo.snippet?.title || 'Unknown',
            thumbnail_url: channelInfo.snippet?.thumbnails?.high?.url || '',
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            token_expiry: tokens.expiry_date
        });
        broadcast({ type: 'channel_added', channelId: channelInfo.id });
        res.send(`
      <html>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h2>✅ Channel "${channelInfo.snippet?.title}" berhasil ditambahkan!</h2>
          <p>Anda dapat menutup tab ini dan kembali ke dashboard.</p>
          <script>
            setTimeout(() => window.close(), 3000);
          </script>
        </body>
      </html>
    `);
    }
    catch (error) {
        console.error('OAuth callback error:', error);
        res.status(500).send(`Error: ${error.message}`);
    }
});
// Get all channels
app.get('/api/channels', async (req, res) => {
    try {
        const channels = await database_1.channelDB.getAll();
        res.json(channels);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Get channel analytics
app.get('/api/channels/:channelId/analytics', async (req, res) => {
    try {
        const { channelId } = req.params;
        const analytics = await youtube_service_1.default.getChannelAnalytics(channelId);
        res.json(analytics);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Get channel videos
app.get('/api/channels/:channelId/videos', async (req, res) => {
    try {
        const { channelId } = req.params;
        const videos = await youtube_service_1.default.getChannelVideos(channelId);
        res.json(videos);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Delete channel
app.delete('/api/channels/:channelId', async (req, res) => {
    try {
        const { channelId } = req.params;
        await database_1.channelDB.delete(channelId);
        broadcast({ type: 'channel_deleted', channelId });
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Upload video
app.post('/api/upload', upload.single('video'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No video file uploaded' });
        }
        const { channelId, title, description, tags, categoryId, privacyStatus, scheduledTime } = req.body;
        // Add to upload queue
        const result = await database_1.uploadQueueDB.add({
            channel_id: channelId,
            file_path: req.file.path,
            title,
            description,
            tags,
            category_id: categoryId,
            privacy_status: privacyStatus,
            scheduled_time: scheduledTime ? parseInt(scheduledTime) : undefined
        });
        const queueId = result.lastID;
        // Start upload process
        processUpload(queueId, channelId, req.file.path, {
            title,
            description,
            tags: tags ? tags.split(',') : [],
            categoryId,
            privacyStatus
        });
        res.json({ queueId, message: 'Upload started' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Get upload queue
app.get('/api/uploads', async (req, res) => {
    try {
        const uploads = await database_1.uploadQueueDB.getAll();
        res.json(uploads);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Get video stats
app.get('/api/videos/:videoId/stats', async (req, res) => {
    try {
        const { videoId } = req.params;
        const { channelId } = req.query;
        if (!channelId || typeof channelId !== 'string') {
            return res.status(400).json({ error: 'Channel ID required' });
        }
        const stats = await youtube_service_1.default.getVideoStats(channelId, videoId);
        res.json(stats);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Update video
app.put('/api/videos/:videoId', async (req, res) => {
    try {
        const { videoId } = req.params;
        const { channelId, ...updates } = req.body;
        await youtube_service_1.default.updateVideo(channelId, videoId, updates);
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Delete video
app.delete('/api/videos/:videoId', async (req, res) => {
    try {
        const { videoId } = req.params;
        const { channelId } = req.query;
        if (!channelId || typeof channelId !== 'string') {
            return res.status(400).json({ error: 'Channel ID required' });
        }
        await youtube_service_1.default.deleteVideo(channelId, videoId);
        await database_1.videoDB.delete(videoId);
        broadcast({ type: 'video_deleted', videoId });
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Upload thumbnail
app.post('/api/videos/:videoId/thumbnail', upload.single('thumbnail'), async (req, res) => {
    try {
        const { videoId } = req.params;
        const { channelId } = req.body;
        if (!req.file) {
            return res.status(400).json({ error: 'No thumbnail uploaded' });
        }
        await youtube_service_1.default.setThumbnail(channelId, videoId, req.file.path);
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Process video upload
async function processUpload(queueId, channelId, filePath, metadata) {
    try {
        await database_1.uploadQueueDB.updateStatus(queueId, 'uploading', 0);
        broadcast({ type: 'upload_progress', queueId, progress: 0, status: 'uploading' });
        const videoId = await youtube_service_1.default.uploadVideo(channelId, filePath, metadata, async (progress) => {
            await database_1.uploadQueueDB.updateStatus(queueId, 'uploading', progress);
            broadcast({ type: 'upload_progress', queueId, progress, status: 'uploading' });
        });
        // Add video to database
        await database_1.videoDB.add({
            video_id: videoId,
            channel_id: channelId,
            title: metadata.title,
            description: metadata.description,
            status: 'uploaded',
            privacy_status: metadata.privacyStatus
        });
        await database_1.uploadQueueDB.updateStatus(queueId, 'completed', 100, videoId);
        broadcast({ type: 'upload_completed', queueId, videoId });
        console.log(`✅ Video uploaded successfully: ${videoId}`);
    }
    catch (error) {
        console.error('Upload error:', error);
        await database_1.uploadQueueDB.updateStatus(queueId, 'failed', 0, undefined, error.message);
        broadcast({ type: 'upload_failed', queueId, error: error.message });
    }
}
// Serve index.html for all other routes (SPA)
app.get('*', (req, res) => {
    res.sendFile(path_1.default.join(__dirname, '../public/index.html'));
});
// Start server
server.listen(PORT, () => {
    console.log(`🚀 YouTube Multi-Channel Manager running on http://localhost:${PORT}`);
    console.log(`📊 Database initialized`);
    console.log(`🔌 WebSocket server ready`);
});
